/**
 * Email Health Monitor
 * =============================================================================
 *
 * PURPOSE:
 * Turns the outcomes recorded by `MailTransportHealth` into email health
 * alerts (plan.md, section 4) and hands each alert to every configured
 * channel, so that a mail outage is reported within minutes instead of being
 * discovered weeks later through missing quote requests.
 *
 * RESPONSIBILITIES:
 * - Follow every verification and send outcome through
 *   `MailTransportHealth.observe()`.
 * - Raise `degraded` on the first failure after a period of health.
 * - Raise `down` once the consecutive failures reach the threshold, or as
 *   soon as a periodic check fails, and repeat it no more often than once per
 *   cooldown while the outage lasts.
 * - Raise `recovered` on the first success after `down`. A success after
 *   `degraded` alone returns to health silently.
 * - Deliver each event to every channel. A channel that throws or rejects is
 *   logged and never prevents delivery to the others, nor reaches the code
 *   that sent the email.
 *
 * ALERT STATE MACHINE:
 *   healthy  --failure-->                          degraded  (emit degraded)
 *   degraded --failure, threshold or periodic-->   down      (emit down)
 *   down     --failure, cooldown elapsed-->        down      (emit down)
 *   down     --success-->                          healthy   (emit recovered)
 *   degraded --success-->                          healthy   (no event)
 * A single failure can emit both `degraded` and `down` (threshold of 1, or a
 * failed periodic check after a period of health).
 *
 * COLLABORATORS:
 * - `MailTransportHealth` (`../mail-transport-health.ts`): the source of
 *   outcomes.
 * - `EmailHealthAlertChannel` implementations: the destinations.
 * - `config.alerts` (`../../config/env.ts`): default threshold and cooldown.
 * - `server.ts`: builds the monitor with the configured channels and
 *   attaches it to the shared mailer's health tracker.
 *
 * EXTENSION POINTS:
 * - New destinations are new channel classes passed in `channels`; the
 *   monitor has no per-channel branches.
 * - The clock and the logger are injected (`EmailHealthMonitorOptions`).
 *
 * =============================================================================
 */

import { config } from '../../config/env.js';
import { logger as applicationLogger } from '../../middleware/logger.js';
import type {
  MailTransportFailure,
  MailTransportHealthSnapshot,
  MailTransportOutcome,
  MailTransportOutcomeListener,
} from '../mail-transport-health.js';
import { EMAIL_HEALTH_ALERT_TAG, type EmailHealthLogger } from './log-alert-channel.js';
import type {
  EmailHealthAlertChannel,
  EmailHealthErrorSummary,
  EmailHealthEvent,
  EmailHealthEventType,
} from './email-health.types.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Time source of the monitor. `MailClock` satisfies it. */
export interface EmailHealthMonitorClock {
  /** Current time in milliseconds since the Unix epoch. */
  now(): number;
}

/**
 * Source of outcomes the monitor can attach to. `MailTransportHealth`
 * satisfies it.
 */
export interface EmailHealthOutcomeSource {
  /** Registers an observer of every outcome and returns its removal function. */
  observe(observer: MailTransportOutcomeListener): () => void;
}

/** Collaborators and settings of `EmailHealthMonitor`. */
export interface EmailHealthMonitorOptions {
  /** Destinations of the events, notified in order. */
  channels: readonly EmailHealthAlertChannel[];
  /**
   * Consecutive failures that raise `down`.
   * @default config.alerts.failureThreshold (EMAIL_ALERT_FAILURE_THRESHOLD, 3)
   */
  failureThreshold?: number;
  /**
   * Minimum time between two `down` events, in milliseconds.
   * @default config.alerts.cooldownMs (EMAIL_ALERT_COOLDOWN_MS, 3600000)
   */
  cooldownMs?: number;
  /**
   * Time source for `occurredAt` and the cooldown.
   * @default the system clock (`Date.now`)
   */
  clock?: EmailHealthMonitorClock;
  /**
   * Destination of the entries that report a failing channel.
   * @default the application logger
   */
  logger?: EmailHealthLogger;
}

/** Structured fields of the entry written when a channel fails. */
export interface EmailHealthChannelFailureLogFields {
  /** Constant tag that groups every email health alert in log search. */
  alert: typeof EMAIL_HEALTH_ALERT_TAG;
  /** Name of the channel that failed. */
  channel: string;
  /** Kind of event the channel failed to deliver. */
  event: EmailHealthEventType;
  /** Message of the channel's error; channels never put secrets in it. */
  error: string;
}

/** Alert phase of the monitor; see the state machine in the file header. */
type EmailHealthPhase = 'healthy' | 'degraded' | 'down';

/** Wall-clock implementation of `EmailHealthMonitorClock`. */
const SYSTEM_MONITOR_CLOCK: EmailHealthMonitorClock = { now: () => Date.now() };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Keeps the codes of a recorded failure and drops its message. */
function toErrorSummary(failure: MailTransportFailure | null): EmailHealthErrorSummary | null {
  if (failure === null) {
    return null;
  }
  const summary: EmailHealthErrorSummary = {};
  if (failure.code !== undefined) {
    summary.code = failure.code;
  }
  if (failure.responseCode !== undefined) {
    summary.responseCode = failure.responseCode;
  }
  return summary;
}

// ---------------------------------------------------------------------------
// EmailHealthMonitor
// ---------------------------------------------------------------------------

export class EmailHealthMonitor {
  private readonly channels: readonly EmailHealthAlertChannel[];
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;
  private readonly clock: EmailHealthMonitorClock;
  private readonly log: EmailHealthLogger;

  private phase: EmailHealthPhase = 'healthy';
  /** Time of the last `down` event, used for the cooldown. */
  private lastDownAtMs: number | null = null;
  /** Deliveries still in progress, awaited by `flush()`. */
  private readonly pending = new Set<Promise<void>>();

  /**
   * @param options - Channels and optional settings; see
   *   `EmailHealthMonitorOptions`.
   */
  constructor(options: EmailHealthMonitorOptions) {
    this.channels = options.channels;
    this.failureThreshold = options.failureThreshold ?? config.alerts.failureThreshold;
    this.cooldownMs = options.cooldownMs ?? config.alerts.cooldownMs;
    this.clock = options.clock ?? SYSTEM_MONITOR_CLOCK;
    this.log = options.logger ?? applicationLogger;
  }

  /**
   * Starts following a source of outcomes.
   *
   * @returns A function that stops following it.
   */
  attach(source: EmailHealthOutcomeSource): () => void {
    return source.observe((outcome) => this.handleOutcome(outcome));
  }

  /**
   * Resolves once every delivery started so far has settled. Used by tests
   * and on shutdown; never rejects.
   */
  async flush(): Promise<void> {
    while (this.pending.size > 0) {
      await Promise.all(this.pending);
    }
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  /** Applies one outcome to the state machine and emits the resulting events. */
  private handleOutcome(outcome: MailTransportOutcome): void {
    if (outcome.success) {
      if (this.phase === 'down') {
        this.emit('recovered', outcome.snapshot);
      }
      this.phase = 'healthy';
      this.lastDownAtMs = null;
      return;
    }

    if (this.phase === 'healthy') {
      this.phase = 'degraded';
      this.emit('degraded', outcome.snapshot);
    }

    // A failed periodic check is decisive: the background check runs only
    // every few minutes, so it is not a passing glitch of a single message.
    const outageConfirmed =
      outcome.snapshot.consecutiveFailures >= this.failureThreshold ||
      (outcome.source === 'check' && outcome.periodic);
    if (!outageConfirmed) {
      return;
    }

    const now = this.clock.now();
    const cooldownElapsed = this.lastDownAtMs === null || now - this.lastDownAtMs >= this.cooldownMs;
    if (this.phase !== 'down' || cooldownElapsed) {
      this.phase = 'down';
      this.lastDownAtMs = now;
      this.emit('down', outcome.snapshot);
    }
  }

  /** Builds an event from the snapshot and starts its delivery. */
  private emit(type: EmailHealthEventType, snapshot: MailTransportHealthSnapshot): void {
    const event: EmailHealthEvent = {
      type,
      occurredAt: new Date(this.clock.now()),
      consecutiveFailures: snapshot.consecutiveFailures,
      lastError: toErrorSummary(snapshot.lastError),
      lastSuccessAt: snapshot.lastSuccessAt,
    };

    // Delivery is asynchronous so that a slow channel (for example a webhook
    // with a 5 second timeout) never delays the send that produced the
    // outcome. The promise is tracked so that `flush()` can await it.
    const delivery = this.deliver(event);
    this.pending.add(delivery);
    // `deliver()` never rejects, so the derived promise cannot reject either
    // and needs no handler of its own.
    void delivery.finally(() => {
      this.pending.delete(delivery);
    });
  }

  /** Notifies every channel, isolating each one's failure. Never rejects. */
  private async deliver(event: EmailHealthEvent): Promise<void> {
    await Promise.all(
      this.channels.map(async (channel) => {
        try {
          // `await` inside the `try` catches both a synchronous throw and a
          // rejected promise.
          await channel.notify(event);
        } catch (error) {
          const fields: EmailHealthChannelFailureLogFields = {
            alert: EMAIL_HEALTH_ALERT_TAG,
            channel: channel.name,
            event: event.type,
            error: error instanceof Error ? error.message : 'Unknown error',
          };
          try {
            this.log.error(fields, 'Email health alert channel failed');
          } catch {
            // A failing logger leaves nothing else to report to. Swallowing
            // the error keeps `deliver()` from rejecting, which would
            // otherwise surface as an unhandled rejection and stop the
            // process (see the handlers in `server.ts`).
          }
        }
      })
    );
  }
}

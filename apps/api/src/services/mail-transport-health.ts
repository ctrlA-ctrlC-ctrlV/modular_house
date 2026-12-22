/**
 * Mail Transport Health
 * =============================================================================
 *
 * PURPOSE:
 * Owns the readiness of the outbound mail transport. Before this class, the
 * transport was verified once at boot and the result was cached for the life
 * of the process, so a single failed verification (network not yet up, a
 * DNS error, a short provider outage) silently stopped every quote email
 * until the next restart (cause A in plan.md, section 2).
 *
 * RESPONSIBILITIES:
 * - Hold the transport state (`unknown`, `up` or `down`) together with the
 *   time of the last verification, the last successful send, the last error
 *   and the number of consecutive failures.
 * - Verify on demand through `check()`: a fresh `up` is reused for the TTL;
 *   a stale `up` is still reported as `up` while it is re-verified in the
 *   background, so a momentary verification failure never holds back a
 *   send; a `down` or `unknown` state is verified at once and awaited.
 *   Concurrent callers share one verification, so polling cannot flood the
 *   provider.
 * - Answer external pollers through `probe()`, which verifies at most once
 *   per TTL whatever the state, so `/health/email` cannot flood the
 *   provider even while the transport is down.
 * - Fold send outcomes into the state through `recordSendResult()`. A
 *   failure caused only by a rejected recipient says nothing about the
 *   transport and is ignored.
 * - Redact email addresses from the recorded error message.
 * - Notify subscribers when, and only when, the state changes.
 * - Report every recorded outcome, whether or not it changes the state, to
 *   observers, marking the verifications started by the periodic timer.
 * - Run a periodic check on an `unref()`ed timer (`start()` / `stop()`).
 *
 * COLLABORATORS:
 * - `MailerService` (`./mailer.ts`): supplies the verification function and
 *   the clock, delegates `ensureReady()` and `ready` here and reports every
 *   send outcome.
 * - `server.ts`: starts the periodic check and stops it on shutdown.
 *
 * EXTENSION POINTS:
 * - `subscribe()` reports changes of state; `observe()` reports every
 *   outcome. They are the hooks for alerting (`EmailHealthMonitor`, task
 *   E08). New consumers subscribe or observe; this class does not change.
 *
 * =============================================================================
 */

import { logger } from '../middleware/logger.js';
import { redactEmailAddresses } from '../lib/redact-email-addresses.js';
import type { MailClock } from './mailer.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Transport state: not yet verified, working, or failing. */
export type MailTransportState = 'unknown' | 'up' | 'down';

/** What produced a state change: a verification or a send outcome. */
export type MailTransportChangeSource = 'check' | 'send';

/**
 * Details of the most recent failure. Held in memory only; consumers that
 * publish health information expose the codes, never the message.
 */
export interface MailTransportFailure {
  /** Error message as reported by the transport, with email addresses redacted. */
  message: string;
  /** Nodemailer or Node.js error code, for example `EAUTH` or `ECONNRESET`. */
  code?: string;
  /** SMTP reply code, for example 535 or 550. */
  responseCode?: number;
}

/** Point-in-time view of the transport health. */
export interface MailTransportHealthSnapshot {
  /** Current state. */
  state: MailTransportState;
  /** Time of the last verification attempt, successful or not. */
  lastVerifiedAt: Date | null;
  /** Time of the last successful send. */
  lastSuccessAt: Date | null;
  /** Most recent failure, cleared by the next success. */
  lastError: MailTransportFailure | null;
  /** Failed verifications and sends since the last success. */
  consecutiveFailures: number;
}

/** Notification delivered to subscribers when the state changes. */
export interface MailTransportStateChange {
  /** State before the change. */
  previous: MailTransportState;
  /** State after the change. */
  current: MailTransportState;
  /** Whether a verification or a send outcome caused the change. */
  source: MailTransportChangeSource;
  /** Health immediately after the change. */
  snapshot: MailTransportHealthSnapshot;
}

/** Callback invoked on each change of state. */
export type MailTransportStateListener = (change: MailTransportStateChange) => void;

/**
 * One recorded outcome, reported to observers whether or not it changed the
 * state. A send that failed only because its recipient was rejected is not
 * recorded and therefore not reported.
 */
export interface MailTransportOutcome {
  /** Whether a verification or a send produced the outcome. */
  source: MailTransportChangeSource;
  /**
   * True when the verification was started by the periodic timer, or when
   * the timer joined a verification already in progress. Always false for a
   * send.
   */
  periodic: boolean;
  /** Whether the verification or send succeeded. */
  success: boolean;
  /** Health immediately after the outcome was recorded. */
  snapshot: MailTransportHealthSnapshot;
}

/** Callback invoked on each recorded outcome. */
export type MailTransportOutcomeListener = (outcome: MailTransportOutcome) => void;

/**
 * Outcome of one send, as reported by `MailerService`. `EmailResult`
 * satisfies this shape.
 */
export interface MailSendOutcome {
  /** Whether the message was accepted. */
  success: boolean;
  /** Failure message, when the send failed. */
  error?: string;
  /** Nodemailer or Node.js error code, when known. */
  code?: string;
  /** SMTP reply code, when known. */
  responseCode?: number;
  /**
   * True when the server rejected the recipient (SMTP `RCPT TO`). The
   * failure concerns the message, not the transport, so the health state is
   * left unchanged.
   */
  recipientRejected?: boolean;
}

/** Collaborators and settings of `MailTransportHealth`. */
export interface MailTransportHealthOptions {
  /** Verifies the transport; resolves when it works and rejects when it does not. */
  verify: () => Promise<void>;
  /** Time source for the TTL and the recorded timestamps. */
  clock: MailClock;
  /** Time for which a successful verification is reused, in milliseconds. */
  ttlMs: number;
  /** Period of the background check started by `start()`, in milliseconds. */
  intervalMs: number;
}

/**
 * Periodic mark of one verification. It belongs to that verification alone,
 * so a mark set while one verification runs can never carry over to the next.
 */
interface VerificationMark {
  /** Whether the periodic timer started or joined the verification. */
  periodic: boolean;
  /** Whether the outcome has been recorded; later joins no longer mark it. */
  recorded: boolean;
}

/** Handle of the periodic check (Node.js `Timeout`, which supports `unref`). */
export type MailTransportHealthTimer = ReturnType<typeof setInterval>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Converts an unknown thrown value into failure details. Each Nodemailer
 * field is narrowed by type; anything else is ignored.
 */
function toFailure(error: unknown): MailTransportFailure {
  const failure: MailTransportFailure = {
    message: redactEmailAddresses(error instanceof Error ? error.message : 'Unknown error'),
  };
  if (typeof error === 'object' && error !== null) {
    if ('code' in error && typeof error.code === 'string') {
      failure.code = error.code;
    }
    if ('responseCode' in error && typeof error.responseCode === 'number') {
      failure.responseCode = error.responseCode;
    }
  }
  return failure;
}

// ---------------------------------------------------------------------------
// MailTransportHealth
// ---------------------------------------------------------------------------

export class MailTransportHealth {
  private readonly options: MailTransportHealthOptions;
  private readonly listeners = new Set<MailTransportStateListener>();
  private readonly observers = new Set<MailTransportOutcomeListener>();

  private state: MailTransportState = 'unknown';
  private lastVerifiedAt: Date | null = null;
  private lastSuccessAt: Date | null = null;
  private lastError: MailTransportFailure | null = null;
  private consecutiveFailures = 0;

  /** Time of the last successful verification, used for the TTL. */
  private lastVerifySuccessMs: number | null = null;
  /** Verification in progress, shared by concurrent `check()` calls. */
  private inFlight: Promise<MailTransportState> | null = null;
  /** Periodic mark of the verification in progress, while there is one. */
  private inFlightMark: VerificationMark | null = null;
  /** Handle of the periodic check, while it runs. */
  private timer: MailTransportHealthTimer | null = null;

  /**
   * @param options - Verification function, clock, TTL and check interval;
   *   see `MailTransportHealthOptions`.
   */
  constructor(options: MailTransportHealthOptions) {
    this.options = options;
  }

  /**
   * Returns the current state, verifying the transport when needed.
   *
   * - `up`, verified within the TTL: returned without contacting the
   *   provider.
   * - `up`, older than the TTL: returned as `up` at once while a
   *   verification runs in the background (stale-while-revalidate), so a
   *   momentary verification failure cannot hold back a send. A failed
   *   refresh moves the state to `down` for the following calls.
   * - `down` or `unknown`: verified at once and awaited, so a failure is
   *   never cached past the next call (cause A).
   *
   * Never rejects: a failed verification resolves to `down`.
   */
  async check(): Promise<MailTransportState> {
    return this.checkWith(false);
  }

  /**
   * Returns the state for an external poller (`GET /health/email`).
   *
   * Unlike `check()`, which re-verifies a `down` transport at once so that a
   * send is never blocked by a cached failure, `probe()` verifies only when
   * the last verification attempt, successful or not, is older than the TTL
   * (or there has been none), and otherwise returns the current state, which
   * also reflects send outcomes recorded since. Polling therefore causes at
   * most one verification per TTL. Concurrent calls share one verification.
   * Never rejects.
   */
  async probe(): Promise<MailTransportState> {
    const lastAttempt = this.lastVerifiedAt;
    if (lastAttempt !== null && this.options.clock.now() - lastAttempt.getTime() < this.options.ttlMs) {
      return this.state;
    }
    return this.startVerification(false);
  }

  /**
   * Runs the check that the periodic timer runs, with the same TTL rules as
   * `check()`. The resulting verification, if any, is reported to observers
   * with `periodic: true`, so that alerting can treat a failed background
   * check as an outage. Never rejects.
   */
  async runPeriodicCheck(): Promise<MailTransportState> {
    return this.checkWith(true);
  }

  /**
   * Folds the outcome of one send into the health state. A success marks
   * the transport `up`; a failure marks it `down`, which makes the next
   * `check()` verify again.
   */
  recordSendResult(outcome: MailSendOutcome): void {
    // A rejected recipient (for example a mistyped customer address) proves
    // nothing about the transport, so neither success nor failure is recorded.
    if (!outcome.success && outcome.recipientRejected === true) {
      return;
    }

    if (outcome.success) {
      this.lastSuccessAt = new Date(this.options.clock.now());
      this.recordSuccess('send');
      return;
    }

    const failure: MailTransportFailure = {
      message: redactEmailAddresses(outcome.error ?? 'Unknown error'),
    };
    if (outcome.code !== undefined) {
      failure.code = outcome.code;
    }
    if (outcome.responseCode !== undefined) {
      failure.responseCode = outcome.responseCode;
    }
    this.recordFailure(failure, 'send', false);
  }

  /**
   * Registers a listener for changes of state.
   *
   * @returns A function that removes the listener.
   */
  subscribe(listener: MailTransportStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Registers an observer of every recorded outcome. Unlike `subscribe()`,
   * which reports changes of state only, an observer also hears repeated
   * failures and successes, which the email health monitor counts.
   *
   * @returns A function that removes the observer.
   */
  observe(observer: MailTransportOutcomeListener): () => void {
    this.observers.add(observer);
    return () => {
      this.observers.delete(observer);
    };
  }

  /** Returns a copy of the current health. */
  snapshot(): MailTransportHealthSnapshot {
    return {
      state: this.state,
      lastVerifiedAt: this.lastVerifiedAt,
      lastSuccessAt: this.lastSuccessAt,
      lastError: this.lastError === null ? null : { ...this.lastError },
      consecutiveFailures: this.consecutiveFailures,
    };
  }

  /**
   * Starts the periodic check. The timer is `unref()`ed so that it never
   * keeps the process alive. Calling `start()` again while it runs returns
   * the existing timer.
   *
   * @returns The timer handle.
   */
  start(): MailTransportHealthTimer {
    if (this.timer === null) {
      this.timer = setInterval(() => {
        // `runPeriodicCheck()` never rejects, so the promise needs no handler.
        void this.runPeriodicCheck();
      }, this.options.intervalMs);
      this.timer.unref();
    }
    return this.timer;
  }

  /** Stops the periodic check, if it runs. */
  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  /**
   * Shared body of `check()` and `runPeriodicCheck()`; see `check()` for the
   * TTL rules.
   *
   * @param periodic - Whether the periodic timer requested the check.
   */
  private async checkWith(periodic: boolean): Promise<MailTransportState> {
    if (this.state === 'up') {
      if (!this.isVerificationFresh()) {
        // `startVerification()` never rejects, so the promise needs no handler.
        void this.startVerification(periodic);
      }
      return 'up';
    }
    return this.startVerification(periodic);
  }

  /**
   * Starts a verification, or joins the one already in progress, so that
   * concurrent callers never trigger more than one. A periodic caller marks
   * the shared verification as periodic, whichever caller started it.
   */
  private startVerification(periodic: boolean): Promise<MailTransportState> {
    if (this.inFlight === null) {
      // The mark is created, and kept, before the verification starts, so
      // that the verification reads its own mark even if it settles at once.
      const mark: VerificationMark = { periodic, recorded: false };
      this.inFlightMark = mark;
      this.inFlight = this.verifyNow(mark).finally(() => {
        this.inFlight = null;
        this.inFlightMark = null;
      });
      return this.inFlight;
    }

    // Joining: a periodic caller marks the shared verification, unless its
    // outcome is already recorded (a check requested by a listener or
    // observer during notification), in which case the mark has no effect.
    if (periodic && this.inFlightMark !== null && !this.inFlightMark.recorded) {
      this.inFlightMark.periodic = true;
    }
    return this.inFlight;
  }

  /** True while the last successful verification is younger than the TTL. */
  private isVerificationFresh(): boolean {
    return (
      this.lastVerifySuccessMs !== null &&
      this.options.clock.now() - this.lastVerifySuccessMs < this.options.ttlMs
    );
  }

  /** Runs one verification and records its outcome. */
  private async verifyNow(mark: VerificationMark): Promise<MailTransportState> {
    let error: unknown = null;
    let succeeded = false;
    try {
      await this.options.verify();
      succeeded = true;
    } catch (caught) {
      error = caught;
    }

    // The mark is read and closed before the outcome is recorded: listeners
    // and observers run during recording, and a periodic check they request
    // must not change a mark that has already been read.
    const periodic = mark.periodic;
    mark.recorded = true;

    const now = this.options.clock.now();
    this.lastVerifiedAt = new Date(now);
    if (succeeded) {
      this.lastVerifySuccessMs = now;
      this.recordSuccess('check', periodic);
    } else {
      this.lastVerifySuccessMs = null;
      this.recordFailure(toFailure(error), 'check', periodic);
    }
    return this.state;
  }

  /** Applies a success: clears the failure count and error, state `up`. */
  private recordSuccess(source: MailTransportChangeSource, periodic = false): void {
    this.consecutiveFailures = 0;
    this.lastError = null;
    this.transitionTo('up', source);
    this.reportOutcome({ source, periodic, success: true, snapshot: this.snapshot() });
  }

  /** Applies a failure: counts it, keeps its details, state `down`. */
  private recordFailure(
    failure: MailTransportFailure,
    source: MailTransportChangeSource,
    periodic: boolean
  ): void {
    this.consecutiveFailures += 1;
    this.lastError = failure;
    this.lastVerifySuccessMs = null;
    this.transitionTo('down', source);
    this.reportOutcome({ source, periodic, success: false, snapshot: this.snapshot() });
  }

  /**
   * Hands an outcome to every observer. Observers run after the state
   * listeners, so both see the same, settled snapshot.
   */
  private reportOutcome(outcome: MailTransportOutcome): void {
    for (const observer of this.observers) {
      try {
        observer(outcome);
      } catch (error) {
        // A faulty observer must not affect the others or the caller.
        logger.error(
          {
            alert: 'email-health',
            error: error instanceof Error ? error.message : 'Unknown error',
          },
          'Mail transport outcome observer failed'
        );
      }
    }
  }

  /** Sets the state and notifies listeners when it actually changes. */
  private transitionTo(next: MailTransportState, source: MailTransportChangeSource): void {
    const previous = this.state;
    this.state = next;
    if (previous === next) {
      return;
    }

    const change: MailTransportStateChange = {
      previous,
      current: next,
      source,
      snapshot: this.snapshot(),
    };
    for (const listener of this.listeners) {
      try {
        listener(change);
      } catch (error) {
        // A faulty listener must not affect the others or the caller.
        logger.error(
          {
            alert: 'email-health',
            error: error instanceof Error ? error.message : 'Unknown error',
          },
          'Mail transport state listener failed'
        );
      }
    }
  }
}

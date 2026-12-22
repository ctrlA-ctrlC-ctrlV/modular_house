/**
 * Serial Task Queue
 * =============================================================================
 *
 * PURPOSE:
 * Runs asynchronous tasks one at a time, in the order they were submitted.
 * Used where concurrent work must not pile up on an external service, such
 * as manual email resends against the SMTP provider (email-delivery E12).
 *
 * RESPONSIBILITIES:
 * - Start each task only after the previous one has settled, whether it
 *   resolved or rejected.
 * - Hand each caller the outcome of its own task, unchanged.
 *
 * COLLABORATORS:
 * - `SubmissionEmailResendService` (`../services/submission-email-resend.ts`).
 *
 * EXTENSION POINTS:
 * - Any caller may own a queue; queues are independent of one another.
 *
 * =============================================================================
 */

export class SerialTaskQueue {
  /** Settles when the most recently submitted task has settled. */
  private tail: Promise<void> = Promise.resolve();

  /**
   * Runs `task` after every task submitted before it has settled.
   *
   * @returns The task's own result or rejection.
   */
  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.tail.then(task);
    // The chain must survive a rejected task, so the tail swallows the
    // outcome; the caller still receives it through `result`.
    this.tail = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  }
}

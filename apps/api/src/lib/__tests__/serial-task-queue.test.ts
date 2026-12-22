/**
 * Unit tests for SerialTaskQueue (task E12).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that tasks run one at a time in submission order, that each
 * caller receives its own task's outcome, and that a rejected task does not
 * stop the tasks queued after it.
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import { SerialTaskQueue } from '../serial-task-queue.js';

/** Resolves after the given number of macrotask turns. */
function turns(count: number): Promise<void> {
  return new Promise((resolve) => {
    let remaining = count;
    const step = (): void => {
      remaining -= 1;
      if (remaining <= 0) {
        resolve();
      } else {
        setImmediate(step);
      }
    };
    setImmediate(step);
  });
}

describe('SerialTaskQueue', () => {
  it('runs tasks one at a time, in submission order', async () => {
    const queue = new SerialTaskQueue();
    const events: string[] = [];
    let active = 0;
    let maxActive = 0;

    const task = (name: string, length: number) => async (): Promise<string> => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      events.push(`start ${name}`);
      await turns(length);
      events.push(`end ${name}`);
      active -= 1;
      return name;
    };

    const results = await Promise.all([queue.run(task('a', 3)), queue.run(task('b', 1)), queue.run(task('c', 2))]);

    expect(results).toEqual(['a', 'b', 'c']);
    expect(maxActive).toBe(1);
    expect(events).toEqual(['start a', 'end a', 'start b', 'end b', 'start c', 'end c']);
  });

  it('passes a rejection to its caller and keeps running later tasks', async () => {
    const queue = new SerialTaskQueue();

    const failed = queue.run(async () => {
      throw new Error('task failed');
    });
    const next = queue.run(async () => 'next');

    await expect(failed).rejects.toThrow('task failed');
    await expect(next).resolves.toBe('next');
  });
});

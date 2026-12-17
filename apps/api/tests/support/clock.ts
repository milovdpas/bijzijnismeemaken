import { afterEach, beforeEach, vi } from 'vitest';
import type { IsoDateString } from '@bzim/types';

/**
 * Gives every test in the file the same today, whatever day the suite runs.
 *
 * For code that only looks from today on, such as the calendar sync: a test
 * with written-out dates passes until those dates are behind us, and then fails
 * without a change to the code. Only `Date` is replaced. The timers stay real,
 * because the database driver and the HTTP client wait on them.
 */
export function runOn(date: IsoDateString): void {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${date}T12:00:00Z`) });
    });
    afterEach(() => {
        vi.useRealTimers();
    });
}

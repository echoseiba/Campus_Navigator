/**
 * Tests for the clock override (?now=) used to preview other dates.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { now, setClockOverride } from '../src/utils/clock.js';
import { readNowParam } from '../src/utils/url.js';

afterEach(() => setClockOverride(null));

describe('clock', () => {
  it('uses the override when set', () => {
    setClockOverride(new Date('2027-03-10T10:00:00+09:00'));
    expect(now().toISOString()).toBe('2027-03-10T01:00:00.000Z');
  });

  it('returns a copy, not the stored override', () => {
    setClockOverride(new Date('2027-03-10T10:00:00+09:00'));
    now().setFullYear(2000);
    expect(now().getUTCFullYear()).toBe(2027);
  });

  it('returns a fresh real date otherwise', () => {
    expect(Math.abs(now().getTime() - Date.now())).toBeLessThan(1000);
  });

  it('readNowParam parses ?now= as Seoul time', () => {
    expect(readNowParam('?now=2027-03-10T10:00').toISOString()).toBe('2027-03-10T01:00:00.000Z');
    expect(readNowParam('?now=2027-03-10').toISOString()).toBe('2027-03-09T15:00:00.000Z');
  });

  it('readNowParam rejects invalid values', () => {
    expect(readNowParam('?now=tomorrow')).toBeNull();
    expect(readNowParam('?now=')).toBeNull();
    expect(readNowParam('?now=2027-13-45')).toBeNull();
    expect(readNowParam('')).toBeNull();
  });
});

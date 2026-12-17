/**
 * Tests for Inha's 30-minute class periods.
 */
import { describe, expect, it } from 'vitest';
import { periodEnd, periodStart, periodsToRange, timeToPeriod } from '../src/utils/periods.js';

describe('periods', () => {
  it('maps periods to slot times', () => {
    expect(periodStart(1)).toBe('09:00');
    expect(periodEnd(1)).toBe('09:30');
    expect(periodStart(24)).toBe('20:30');
    expect(periodEnd(24)).toBe('21:00');
    expect(periodStart(0)).toBeNull();
    // Evening periods continue the 30-minute grid (the catalog uses up to 30+).
    expect(periodStart(25)).toBe('21:00');
    expect(periodEnd(30)).toBe('24:00');
    expect(periodStart(31)).toBeNull();
  });

  it('finds the period containing a time', () => {
    expect(timeToPeriod('09:00')).toBe(1);
    expect(timeToPeriod('09:29')).toBe(1);
    expect(timeToPeriod('10:30')).toBe(4);
    expect(timeToPeriod('20:59')).toBe(24);
    expect(timeToPeriod('21:00')).toBe(25);
    expect(timeToPeriod('23:59')).toBe(30);
    expect(timeToPeriod('08:59')).toBeNull();
    expect(timeToPeriod('noon')).toBeNull();
  });

  it('turns consecutive periods into class times', () => {
    expect(periodsToRange([1, 2, 3])).toEqual({ start: '09:00', end: '10:15' });
    expect(periodsToRange([5, 6])).toEqual({ start: '11:00', end: '11:50' });
    expect(periodsToRange([3, 1, 2])).toEqual({ start: '09:00', end: '10:15' });
    expect(periodsToRange([21, 22, 23, 24, 25, 26])).toEqual({ start: '19:00', end: '21:30' });
  });

  it('rejects gaps, empty and out-of-range lists', () => {
    expect(periodsToRange([1, 3])).toBeNull();
    expect(periodsToRange([])).toBeNull();
    expect(periodsToRange([30, 31])).toBeNull();
  });

  it('rejects classes that would run past midnight', () => {
    // 21–32 would be 19:00 + 12 × 25 min = 24:00 but uses periods 31–32.
    expect(periodsToRange([21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32])).toBeNull();
  });
});

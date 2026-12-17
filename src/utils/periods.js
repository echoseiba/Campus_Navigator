import { toMinutes } from './classes.js';

/**
 * Inha class periods (교시): 30-minute slots from 09:00, 1교시 = 09:00–09:30
 * … 24교시 = 20:30–21:00. A class of n periods lasts n × 25 minutes
 * (2 periods = 50 min + 10 min break, 3 periods = 75 min + 15 min break).
 * Evening and graduate classes in the catalog continue the same grid past
 * 24교시 (e.g. 25교시 = 21:00), so periods run up to 30 (23:30–24:00).
 */
export const PERIOD_COUNT = 30;
const FIRST_START = 9 * 60;
const SLOT = 30;
const CLASS_MINUTES_PER_PERIOD = 25;

const isPeriod = (n) => Number.isInteger(n) && n >= 1 && n <= PERIOD_COUNT;
const format = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Start of period n ("09:00" for 1); null if n is not a period. */
export function periodStart(n) {
  return isPeriod(n) ? format(FIRST_START + (n - 1) * SLOT) : null;
}

/** End of period n's 30-minute slot ("09:30" for 1); null if n is not a period. */
export function periodEnd(n) {
  return isPeriod(n) ? format(FIRST_START + n * SLOT) : null;
}

/** The period containing a "HH:MM" time, or null outside 09:00–24:00. */
export function timeToPeriod(time) {
  const minutes = toMinutes(time);
  if (minutes === null) return null;
  const n = Math.floor((minutes - FIRST_START) / SLOT) + 1;
  return isPeriod(n) && minutes >= FIRST_START ? n : null;
}

/**
 * Class time for a set of consecutive periods, e.g. [1, 2, 3] → 09:00–10:15.
 * @param {number[]} periods
 * @returns {{start: string, end: string}|null} null for gaps, empty or invalid lists.
 */
export function periodsToRange(periods) {
  if (!Array.isArray(periods) || periods.length === 0 || !periods.every(isPeriod)) return null;
  const sorted = [...periods].sort((a, b) => a - b);
  if (sorted.some((n, i) => i > 0 && n !== sorted[i - 1] + 1)) return null;
  const start = FIRST_START + (sorted[0] - 1) * SLOT;
  return {
    start: format(start),
    end: format(start + sorted.length * CLASS_MINUTES_PER_PERIOD),
  };
}

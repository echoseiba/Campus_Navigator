/**
 * The app's notion of "now". A debug override (?now=…) lets us preview
 * semester, exam and vacation states on any day.
 */
let override = null;

/** @param {Date|null} date */
export function setClockOverride(date) {
  override = date instanceof Date && !Number.isNaN(date.getTime()) ? new Date(date) : null;
}

/** @returns {Date} The override (a copy) or the real current time. */
export function now() {
  return override ? new Date(override) : new Date();
}

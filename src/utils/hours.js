/**
 * Office hours that can differ between semester and vacation.
 *
 * Accepted shapes:
 * - plain `{en, ko}`: the same all year (shown as before, without a label);
 * - `{semester: {en, ko}, vacation: {en, ko}|null}`: `vacation: null` means
 *   closed during vacation.
 */

const isText = (o) =>
  o !== null && typeof o === 'object' && typeof o.en === 'string' && typeof o.ko === 'string';
const isStructured = (h) => h !== null && typeof h === 'object' && 'semester' in h;

/** True for null, plain `{en, ko}` or structured semester/vacation hours. */
export function isValidHours(hours) {
  if (hours === null || hours === undefined) return true;
  if (isStructured(hours))
    return isText(hours.semester) && (hours.vacation === null || isText(hours.vacation));
  return isText(hours);
}

/**
 * The hours that apply in a semester phase.
 * @param {object|null|undefined} hours
 * @param {'classes'|'exams'|'holiday'|'vacation'|'unknown'} phase
 * @returns {{text: {en: string, ko: string}|null, period: 'semester'|'vacation'|null, closed: boolean}|null}
 */
export function pickHours(hours, phase) {
  if (!hours) return null;
  if (!isStructured(hours)) return { text: hours, period: null, closed: false };
  if (phase === 'vacation') {
    return hours.vacation
      ? { text: hours.vacation, period: 'vacation', closed: false }
      : { text: null, period: 'vacation', closed: true };
  }
  return { text: hours.semester, period: 'semester', closed: false };
}

/**
 * One line of text for the hours, e.g. "Vacation hours: Mon–Fri 09:00–17:00".
 * @param {(key: string) => string} t
 * @param {(value: object) => string} localize
 * @returns {string|null}
 */
export function describeHours(hours, phase, t, localize) {
  const picked = pickHours(hours, phase);
  if (!picked) return null;
  if (picked.closed) return t('hours.closedVacation');
  const text = localize(picked.text);
  return picked.period ? `${t(`hours.${picked.period}`)}: ${text}` : text;
}

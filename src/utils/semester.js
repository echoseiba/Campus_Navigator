/**
 * Semester calendar: which semester a date falls in, its phase (classes,
 * exams, holiday, vacation) and week number. Dates are campus dates in
 * Asia/Seoul, stored as "YYYY-MM-DD" strings (which compare as text).
 *
 * @typedef {{from: string, to: string}} DateRange
 * @typedef {Object} Semester
 * @property {string} id          e.g. "2026-2"
 * @property {{ko: string, en: string}} name
 * @property {string} start       First day of the semester.
 * @property {string} classesEnd  Last day of classes.
 * @property {string} end         Last day of the semester.
 * @property {DateRange|null} midterm
 * @property {DateRange|null} finals
 * @property {{date: string, name: {ko: string, en: string}}[]} holidays
 * @property {string} sourceUrl
 * @property {string} retrieved
 */

/** How long after a semester we still call it "vacation" without newer data. */
export const VACATION_MAX_DAYS = 80;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const seoulFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** "YYYY-MM-DD" of the date in Seoul, whatever the device's time zone. */
export function seoulDateKey(date) {
  return seoulFormat.format(date);
}

const seoulTimeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Weekday (0 = Sunday, like Date#getDay) and minutes after midnight in Seoul.
 * @param {Date} date
 * @returns {{day: number, minute: number}}
 */
export function seoulClock(date) {
  const parts = Object.fromEntries(
    seoulTimeFormat.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return {
    day: WEEKDAYS.indexOf(parts.weekday),
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/** Days since 1970-01-01 for a date key. */
const dayNumber = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};
const inRange = (key, from, to) => from <= key && key <= to;

/** @returns {Semester|null} The semester containing the date. */
export function currentSemester(semesters, date) {
  const key = seoulDateKey(date);
  return (semesters ?? []).find((s) => inRange(key, s.start, s.end)) ?? null;
}

/** Week number (week 1 = the Monday–Sunday week of `start`); null outside the semester. */
export function weekOfSemester(semester, date) {
  const key = seoulDateKey(date);
  if (!semester || !inRange(key, semester.start, semester.end)) return null;
  const start = dayNumber(semester.start);
  // 1970-01-01 was a Thursday: (day + 3) % 7 is 0 on Mondays.
  const monday = start - ((start + 3) % 7);
  return Math.floor((dayNumber(key) - monday) / 7) + 1;
}

/**
 * Where a date sits in the academic year.
 * @param {Semester[]} semesters
 * @param {Date} date
 * @returns {{phase: 'classes'|'exams'|'holiday'|'vacation'|'unknown', semester: Semester|null,
 *   week: number|null, holiday: {date: string, name: {ko: string, en: string}}|null}}
 */
export function semesterPhase(semesters, date) {
  const key = seoulDateKey(date);
  const list = semesters ?? [];
  const semester = currentSemester(list, date);
  if (semester) {
    const holiday = (semester.holidays ?? []).find((h) => h.date === key) ?? null;
    const exams = [semester.midterm, semester.finals].some((r) => r && inRange(key, r.from, r.to));
    return {
      phase: holiday ? 'holiday' : exams ? 'exams' : 'classes',
      semester,
      week: weekOfSemester(semester, date),
      holiday,
    };
  }
  const today = dayNumber(key);
  const earlier = list.filter((s) => s.end < key);
  const later = list.some((s) => s.start > key);
  const recent = earlier.some((s) => today - dayNumber(s.end) <= VACATION_MAX_DAYS);
  const vacation = recent || (earlier.length > 0 && later);
  return {
    phase: vacation ? 'vacation' : 'unknown',
    semester: null,
    week: null,
    holiday: null,
  };
}

/**
 * Checks a semester file. Returns problem messages (empty = valid).
 * @param {Semester} s
 * @returns {string[]}
 */
export function validateSemester(s) {
  const problems = [];
  const id = s?.id ?? '(no id)';
  const date = (value, what) => {
    if (typeof value === 'string' && DATE_RE.test(value) && !Number.isNaN(dayNumber(value))) {
      return true;
    }
    problems.push(`${id}: ${what} must be a YYYY-MM-DD date`);
    return false;
  };
  if (!s || typeof s !== 'object') return ['semester must be an object'];
  if (!s.id) problems.push('semester has no id');
  if (!s.name?.ko || !s.name?.en) problems.push(`${id}: name needs ko and en`);
  if (!s.sourceUrl) problems.push(`${id}: sourceUrl is missing`);
  if (!s.retrieved) problems.push(`${id}: retrieved is missing`);
  const ok = [date(s.start, 'start'), date(s.classesEnd, 'classesEnd'), date(s.end, 'end')];
  if (ok.every(Boolean) && !(s.start <= s.classesEnd && s.classesEnd <= s.end)) {
    problems.push(`${id}: dates must be in order start ≤ classesEnd ≤ end`);
  }
  for (const what of ['midterm', 'finals']) {
    const r = s[what];
    if (r === null || r === undefined) continue;
    if (date(r.from, `${what}.from`) && date(r.to, `${what}.to`)) {
      if (r.from > r.to) problems.push(`${id}: ${what} ends before it starts`);
      if (ok.every(Boolean) && !(s.start <= r.from && r.to <= s.end)) {
        problems.push(`${id}: ${what} is outside the semester`);
      }
    }
  }
  if (!Array.isArray(s.holidays)) problems.push(`${id}: holidays must be a list`);
  for (const h of s.holidays ?? []) {
    if (!date(h.date, 'holiday date')) continue;
    if (ok.every(Boolean) && !inRange(h.date, s.start, s.end)) {
      problems.push(`${id}: holiday ${h.date} is outside the semester`);
    }
    if (!h.name?.ko || !h.name?.en) problems.push(`${id}: holiday ${h.date} needs ko and en names`);
  }
  return problems;
}

/**
 * One short line about where today sits in the academic year, e.g.
 * "Fall 2026 · Week 7", "Fall 2026 · Exam week", "Vacation"; "" when unknown.
 * @param {ReturnType<typeof semesterPhase>} result
 * @param {(key: string, params?: object) => string} t
 * @param {(value: object) => string} localize
 */
export function semesterStatus(result, t, localize) {
  const { phase, semester, week, holiday } = result;
  if (phase === 'vacation') return t('today.vacation');
  if (!semester) return '';
  const detail =
    phase === 'exams'
      ? t('today.exams')
      : phase === 'holiday'
        ? t('today.holiday', { name: localize(holiday.name) })
        : t('today.week', { n: week });
  return `${localize(semester.name)} · ${detail}`;
}

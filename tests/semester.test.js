/**
 * Tests for the semester calendar: phases, weeks and Seoul dates.
 * The calendars here are test fixtures, not Inha's real dates.
 */
import { describe, expect, it } from 'vitest';
import {
  currentSemester,
  semesterPhase,
  semesterStatus,
  seoulDateKey,
  validateSemester,
  weekOfSemester,
} from '../src/utils/semester.js';

const fall = {
  id: '2026-2',
  name: { ko: '2026학년도 2학기', en: 'Fall 2026' },
  start: '2026-09-01',
  classesEnd: '2026-12-14',
  end: '2026-12-21',
  midterm: { from: '2026-10-20', to: '2026-10-26' },
  finals: { from: '2026-12-15', to: '2026-12-21' },
  holidays: [{ date: '2026-10-09', name: { ko: '한글날', en: 'Hangul Day' } }],
  sourceUrl: 'https://example.test',
  retrieved: '2026-12-17',
};
const spring = {
  ...fall,
  id: '2027-1',
  start: '2027-03-02',
  classesEnd: '2027-06-14',
  end: '2027-06-21',
  midterm: null,
  finals: null,
  holidays: [],
};
const all = [fall, spring];
const seoul = (s) => new Date(`${s}+09:00`);

describe('seoulDateKey', () => {
  it('uses Seoul date, not device date', () => {
    expect(seoulDateKey(new Date('2026-12-31T16:00:00Z'))).toBe('2027-01-01');
    expect(seoulDateKey(new Date('2026-12-31T14:59:00Z'))).toBe('2026-12-31');
  });
});

describe('semesterPhase', () => {
  const phase = (s, data = all) => semesterPhase(data, seoul(s)).phase;

  it('start and end days are inside', () => {
    expect(phase('2026-09-01T09:00')).toBe('classes');
    expect(phase('2026-12-21T23:00')).toBe('exams');
  });
  it('holiday beats everything', () => expect(phase('2026-10-09T12:00')).toBe('holiday'));
  it('exam weeks', () => expect(phase('2026-10-21T12:00')).toBe('exams'));
  it('day after end is vacation', () => expect(phase('2026-12-22T09:00')).toBe('vacation'));
  it('between semesters is vacation', () => expect(phase('2027-01-15T12:00')).toBe('vacation'));
  it('shortly after the last semester is vacation', () =>
    expect(phase('2027-07-01T12:00')).toBe('vacation'));
  it('unknown long after last semester', () => expect(phase('2027-10-01T12:00')).toBe('unknown'));
  it('unknown before the first semester', () => expect(phase('2026-08-01T12:00')).toBe('unknown'));
  it('unknown when no data', () => {
    expect(semesterPhase([], seoul('2026-10-01T12:00'))).toEqual({
      phase: 'unknown',
      semester: null,
      week: null,
      holiday: null,
    });
  });
  it('reports semester, week and holiday', () => {
    const r = semesterPhase(all, seoul('2026-10-09T12:00'));
    expect(r.semester.id).toBe('2026-2');
    expect(r.week).toBe(6);
    expect(r.holiday.name.en).toBe('Hangul Day');
  });
});

describe('weekOfSemester', () => {
  it('counts Monday-based weeks from the start week', () => {
    expect(weekOfSemester(fall, seoul('2026-09-01T12:00'))).toBe(1); // Tuesday
    expect(weekOfSemester(fall, seoul('2026-09-06T12:00'))).toBe(1); // Sunday
    expect(weekOfSemester(fall, seoul('2026-09-07T12:00'))).toBe(2); // Monday
    expect(weekOfSemester(fall, seoul('2026-12-22T12:00'))).toBeNull();
  });
});

describe('currentSemester', () => {
  it('finds the semester containing the date', () => {
    expect(currentSemester(all, seoul('2027-04-01T12:00')).id).toBe('2027-1');
    expect(currentSemester(all, seoul('2027-01-01T12:00'))).toBeNull();
  });
});

describe('validateSemester', () => {
  it('accepts a complete semester', () => expect(validateSemester(fall)).toEqual([]));
  it('rejects bad dates and order', () => {
    expect(validateSemester({ ...fall, start: '2026-9-1' }).length).toBeGreaterThan(0);
    expect(validateSemester({ ...fall, end: '2026-08-01' }).length).toBeGreaterThan(0);
    expect(validateSemester({ ...fall, sourceUrl: undefined }).length).toBeGreaterThan(0);
  });
  it('rejects exams and holidays outside the semester', () => {
    expect(
      validateSemester({
        ...fall,
        finals: { from: '2026-12-15', to: '2026-12-30' },
      }).length,
    ).toBeGreaterThan(0);
    expect(
      validateSemester({
        ...fall,
        holidays: [{ date: '2026-08-15', name: fall.holidays[0].name }],
      }).length,
    ).toBeGreaterThan(0);
  });
});

describe('semesterStatus', () => {
  const en = {
    'today.week': 'Week {n}',
    'today.exams': 'Exam week',
    'today.holiday': '{name} (no classes)',
    'today.vacation': 'Vacation',
  };
  const t = (key, params = {}) => en[key].replace(/\{(\w+)\}/g, (_, k) => params[k]);
  const localize = (o) => o?.en ?? '';
  const status = (s, data = all) => semesterStatus(semesterPhase(data, seoul(s)), t, localize);

  it('class weeks', () => expect(status('2026-10-14T12:00')).toBe('Fall 2026 · Week 7'));
  it('exam weeks', () => expect(status('2026-10-21T12:00')).toBe('Fall 2026 · Exam week'));
  it('holidays', () =>
    expect(status('2026-10-09T12:00')).toBe('Fall 2026 · Hangul Day (no classes)'));
  it('vacation', () => expect(status('2026-12-22T12:00')).toBe('Vacation'));
  it('nothing when unknown', () => expect(status('2026-10-14T12:00', [])).toBe(''));
});

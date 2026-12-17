/**
 * Tests for choosing the semester's course file and reading courses.
 */
import { describe, expect, it } from 'vitest';
import { coursesInBuilding, formatMeeting, pickCourseSemester } from '../src/utils/courses.js';

const fall = { id: '2026-2', start: '2026-09-01', classesEnd: '2026-12-14', end: '2026-12-21' };
const spring = { id: '2027-1', start: '2027-03-02', classesEnd: '2027-06-14', end: '2027-06-21' };
const semesters = [fall, spring];
const seoul = (s) => new Date(`${s}T12:00+09:00`);

describe('pickCourseSemester', () => {
  it('current semester file wins', () => {
    expect(pickCourseSemester(['2026-2', '2027-1'], semesters, seoul('2026-10-01'))).toEqual({
      id: '2026-2',
      current: true,
    });
  });

  it('vacation uses the upcoming semester', () => {
    expect(pickCourseSemester(['2026-2', '2027-1'], semesters, seoul('2027-01-15'))).toEqual({
      id: '2027-1',
      current: false,
    });
  });

  it('falls back to newest file', () => {
    expect(pickCourseSemester(['2026-2'], semesters, seoul('2027-04-01'))).toEqual({
      id: '2026-2',
      current: false,
    });
    // A semester with a file but no calendar entry still counts.
    expect(pickCourseSemester(['2026-2'], [], seoul('2026-10-01'))).toEqual({
      id: '2026-2',
      current: false,
    });
  });

  it('nothing available', () => {
    expect(pickCourseSemester([], semesters, seoul('2026-10-01'))).toBeNull();
  });
});

const course = (id, buildingIds) => ({
  id,
  meetings: buildingIds.map((buildingId) => ({
    day: 1,
    start: '09:00',
    end: '10:15',
    periods: [1, 2, 3],
    room: '5남238',
    buildingId,
  })),
});

describe('coursesInBuilding', () => {
  it('returns only courses meeting in the building', () => {
    const list = [
      course('A', ['b-5']),
      course('B', ['b-2']),
      course('C', [null, 'b-5']),
      course('D', []),
    ];
    expect(coursesInBuilding(list, 'b-5').map((c) => c.id)).toEqual(['A', 'C']);
  });
});

describe('formatMeeting', () => {
  it('shows day, time and room', () => {
    const t = (key) => ({ 'classes.day.1': 'Mon' })[key];
    expect(formatMeeting(course('A', ['b-5']).meetings[0], t)).toBe('Mon 09:00–10:15 · 5남238');
    expect(formatMeeting({ day: 1, start: '09:00', end: '10:15', room: null }, t)).toBe(
      'Mon 09:00–10:15',
    );
  });
});

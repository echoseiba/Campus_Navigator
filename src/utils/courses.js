/**
 * The semester course catalog (src/data/courses/<id>.json): which file to
 * use today, and helpers for showing courses.
 */
import { currentSemester, seoulDateKey } from './semester.js';

/**
 * Picks the course file for a date: the current semester's file if there is
 * one; otherwise the next semester's (vacation), else the newest file.
 * @param {string[]} available Semester ids with a course file, e.g. ["2026-2"].
 * @param {object[]} semesters Calendar (src/data/semesters.json).
 * @param {Date} date
 * @returns {{id: string, current: boolean}|null}
 */
export function pickCourseSemester(available, semesters, date) {
  if (!available?.length) return null;
  const ids = [...available].sort();
  const current = currentSemester(semesters, date);
  if (current && ids.includes(current.id)) return { id: current.id, current: true };
  const key = seoulDateKey(date);
  const upcoming = (semesters ?? [])
    .filter((s) => s.start > key && ids.includes(s.id))
    .sort((a, b) => (a.start < b.start ? -1 : 1))[0];
  return { id: upcoming?.id ?? ids.at(-1), current: false };
}

/** Courses with at least one meeting in the building. */
export function coursesInBuilding(courses, buildingId) {
  return (courses ?? []).filter((c) => c.meetings.some((m) => m.buildingId === buildingId));
}

/**
 * "Mon 09:00–10:15 · 5남238" (the room is left out when unknown).
 * @param {{day: number, start: string, end: string, room: string|null}} meeting
 * @param {(key: string) => string} t
 */
export function formatMeeting(meeting, t) {
  const when = `${t(`classes.day.${meeting.day}`)} ${meeting.start}–${meeting.end}`;
  return meeting.room ? `${when} · ${meeting.room}` : when;
}

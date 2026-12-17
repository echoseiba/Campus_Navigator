/**
 * Timetable maths on the semester catalog and My Classes: free rooms,
 * how busy a building is, and whether you can walk between classes in time.
 */
import { toMinutes } from './classes.js';

const hhmm = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const DAY_END = 24 * 60;

/** Rooms with a building, each with its meetings: Map "buildingId|room" → entry. */
export function roomIndex(courses) {
  const index = new Map();
  for (const course of courses ?? []) {
    for (const m of course.meetings ?? []) {
      if (!m.buildingId || !m.room) continue;
      const key = `${m.buildingId}|${m.room}`;
      if (!index.has(key)) index.set(key, { buildingId: m.buildingId, room: m.room, meetings: [] });
      index
        .get(key)
        .meetings.push({ day: m.day, start: toMinutes(m.start), end: toMinutes(m.end) });
    }
  }
  return index;
}

/**
 * Rooms with no class at `minute` on `day`, and when the next one starts
 * (null = free for the rest of the day). Longest-free first.
 */
export function freeRooms(index, { day, minute, buildingId = null }) {
  const out = [];
  for (const r of index.values()) {
    if (buildingId && r.buildingId !== buildingId) continue;
    const today = r.meetings.filter((m) => m.day === day);
    if (today.some((m) => m.start <= minute && minute < m.end)) continue;
    const next = Math.min(DAY_END, ...today.filter((m) => m.start > minute).map((m) => m.start));
    out.push({
      buildingId: r.buildingId,
      room: r.room,
      freeUntil: next < DAY_END ? hhmm(next) : null,
    });
  }
  const rank = (r) => (r.freeUntil ? toMinutes(r.freeUntil) : DAY_END);
  return out.sort((a, b) => rank(b) - rank(a) || a.room.localeCompare(b.room));
}

/** Classes in session in a building now, and the first half hour when it drops to half or less. */
export function buildingLoad(courses, buildingId, { day, minute }) {
  const meetings = (courses ?? []).flatMap((c) =>
    (c.meetings ?? []).filter((m) => m.buildingId === buildingId && m.day === day),
  );
  const count = (t) =>
    meetings.filter((m) => toMinutes(m.start) <= t && t < toMinutes(m.end)).length;
  const now = count(minute);
  if (!now) return { now: 0, quieterAt: null };
  for (let t = Math.ceil((minute + 1) / 30) * 30; t < DAY_END; t += 30) {
    if (count(t) <= now / 2) return { now, quieterAt: hhmm(t) };
  }
  return { now, quieterAt: null };
}

/**
 * Back-to-back classes on the same day (break ≤ 60 min) in different
 * buildings: walk minutes vs the break. ok = 2+ min to spare, tight = just
 * enough, late = the walk is longer than the break.
 * @param {{id: string, day: number, start: string, end: string, buildingId: string|null}[]} classes
 * @param {(fromId: string, toId: string) => number|null} walkMinutes
 */
export function transfers(classes, walkMinutes) {
  const sorted = [...classes]
    .filter((c) => c.buildingId)
    .sort((a, b) => a.day - b.day || toMinutes(a.start) - toMinutes(b.start));
  const out = [];
  for (let i = 1; i < sorted.length; i++) {
    const [from, to] = [sorted[i - 1], sorted[i]];
    const gap = toMinutes(to.start) - toMinutes(from.end);
    if (from.day !== to.day || gap < 0 || gap > 60 || from.buildingId === to.buildingId) continue;
    const walk = walkMinutes(from.buildingId, to.buildingId);
    if (walk == null) continue;
    out.push({
      from,
      to,
      gap,
      walk,
      status: walk + 2 <= gap ? 'ok' : walk <= gap ? 'tight' : 'late',
    });
  }
  return out;
}

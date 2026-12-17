/**
 * Turns captured sugang rows (data-raw/courses/<id>.raw.json) into the
 * app's course list. Pure: no file or network access.
 */
import { buildPrefixTable, floorFromRoom, parseRoomCode } from '../../src/utils/roomCode.js';
import { periodsToRange } from '../../src/utils/periods.js';
import { parseTimeRoom } from './sugang-parse.mjs';

/** Cell positions in the site's result table. */
const COL = { id: 0, name: 2, grade: 3, credits: 4, kind: 5, time: 6, professor: 7 };

const orNull = (text) => (text && text.trim() ? text.trim() : null);

/**
 * @param {{semester: string, fetched?: string, searches: {label: string, rows: string[][]}[]}} raw
 * @param {{id: string, roomPrefixes?: string[]}[]} buildings
 * @param {{prefix: string, buildingId: string, source: string}[]} aliases
 *   Extra room prefixes, e.g. "서-" → a building, each backed by a source.
 */
export function buildCourses(raw, buildings, aliases = []) {
  const prefixes = buildPrefixTable(buildings);
  const byId = new Map();
  const unreadable = new Set();
  const unresolved = new Map();
  let rowCount = 0;

  /** Building, room number and floor for a room string such as "5남238". */
  function resolveRoom(room) {
    if (!room) return { buildingId: null, roomNo: null, floor: null };
    // Longest alias first, so "하-강당" could override "하-" if ever added.
    const alias = [...aliases]
      .sort((a, b) => b.prefix.length - a.prefix.length)
      .find((a) => room.startsWith(a.prefix));
    if (alias) {
      // A room number after the prefix ("224A") gives the floor; places such
      // as "운동장" have none.
      const rest = room.slice(alias.prefix.length).trim();
      const roomNo = /^B?\d+[A-Z]?$/i.test(rest) ? rest : null;
      return { buildingId: alias.buildingId, roomNo, floor: roomNo ? floorFromRoom(roomNo) : null };
    }
    const parsed = parseRoomCode(room, prefixes);
    if (!parsed) {
      unresolved.set(room, (unresolved.get(room) ?? 0) + 1);
      return { buildingId: null, roomNo: null, floor: null };
    }
    return {
      buildingId: parsed.buildingId,
      roomNo: parsed.room ?? null,
      floor: parsed.floor ?? null,
    };
  }

  for (const search of raw.searches ?? []) {
    for (const cells of search.rows ?? []) {
      rowCount += 1;
      const id = cells[COL.id]?.trim();
      if (!id) continue;
      const known = byId.get(id);
      if (known) {
        if (!known.depts.includes(search.label)) known.depts.push(search.label);
        continue;
      }
      const [code, section = null] = id.split('-');
      const time = cells[COL.time] ?? '';
      const parsed = parseTimeRoom(time);
      if (!parsed) unreadable.add(time);
      const meetings = (parsed?.slots ?? [])
        .map((slot) => {
          const range = periodsToRange(slot.periods);
          if (!range) {
            unreadable.add(time);
            return null;
          }
          return {
            day: slot.day,
            ...range,
            periods: slot.periods,
            room: slot.room,
            ...resolveRoom(slot.room),
          };
        })
        .filter(Boolean);
      const credits = Number.parseFloat(cells[COL.credits]);
      byId.set(id, {
        id,
        code,
        section,
        name: { ko: cells[COL.name]?.trim() ?? '' },
        professor: orNull(cells[COL.professor]),
        credits: Number.isFinite(credits) ? credits : null,
        kind: orNull(cells[COL.kind]),
        grade: orNull(cells[COL.grade]),
        depts: [search.label],
        online: Boolean(parsed?.online),
        meetings,
      });
    }
  }

  const courses = [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return {
    semester: raw.semester,
    courses,
    report: {
      rows: rowCount,
      courses: courses.length,
      unreadableTimes: [...unreadable],
      unresolvedRooms: [...unresolved]
        .map(([room, count]) => ({ room, count }))
        .sort((a, b) => b.count - a.count || (a.room < b.room ? -1 : 1)),
    },
  };
}

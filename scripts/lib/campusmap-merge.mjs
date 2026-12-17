/**
 * Merges Inha's official campus map (data-raw/official/campusmap.json) into
 * the campus data: which building each page is about, its room directory,
 * estimated floors and a short description line. Pure functions.
 */
import { floorFromRoom, floorLabel, parseRoomCode } from '../../src/utils/roomCode.js';

const norm = (text) =>
  String(text ?? '')
    .normalize('NFKC')
    .replace(/[\s()·,/]/g, '')
    .toLowerCase();

/**
 * The building a campus-map page is about, e.g. "2호관(2남)" → "b-2".
 * Tries the whole name first, then without the bracketed part, then each
 * part around "/".
 * @param {string} name
 * @param {{id: string, name: {ko: string}, aliases?: string[]}[]} buildings
 * @returns {string|null}
 */
export function matchBuilding(name, buildings) {
  const candidates = [
    name,
    name.replace(/\(.*?\)/g, ''),
    /\((.*?)\)/.exec(name)?.[1],
    ...name.split('/'),
  ].filter(Boolean);
  for (const candidate of candidates) {
    const key = norm(candidate);
    if (!key) continue;
    const hit = buildings.find(
      (b) => norm(b.name?.ko) === key || (b.aliases ?? []).some((a) => norm(a) === key),
    );
    if (hit) return hit.id;
  }
  return null;
}

/** Entries that are no longer current: "(2017.05~2022.02)", "(22.02.28까지)", "(사용중)". */
const EXPIRED = /(\d{2,4}\.\d{2}(\.\d{2})?\s*~|까지\)|\(사용중\))/;
const WINGS = { E: '동', W: '서', S: '남', N: '북' };
const roomKey = (text) =>
  String(text ?? '')
    .replace(/[^0-9A-Z]/gi, '')
    .toUpperCase();
const floorOrder = (label) =>
  label == null ? 999 : /^B(\d+)/.test(label) ? -Number(label.slice(1)) : parseInt(label, 10);

/**
 * Adds the official room directory to a building's floor list.
 * Rooms are placed by their own code ("1-112" → building 1, floor 1), so a
 * room listed on another building's page still lands in the right place.
 * Rooms numbered 0xx are basement rooms (B1).
 * @param {object} building  A campus.json building (not modified).
 * @param {{code: string, name: string}[]} rooms
 * @param {ReturnType<import('../../src/utils/roomCode.js').buildPrefixTable>} prefixTable
 * @returns {{floorDirectory: object[], floors: object, added: number, offices: string[]}}
 */
export function mergeDirectory(building, rooms, prefixTable) {
  const floorDirectory = structuredClone(building.floorDirectory ?? []);
  const items = () => floorDirectory.flatMap((f) => f.items);
  const knownNames = new Set(items().map((i) => i.ko?.replace(/\s/g, '')));
  // Existing labels like "9호관 409호": compare by the room number itself.
  const roomOf = (label) => roomKey(parseRoomCode(label, prefixTable)?.room ?? label);
  const knownRooms = new Set(items().map((i) => i.room?.ko && roomOf(i.room.ko)).filter(Boolean));
  const levels = [];
  const offices = [];
  let added = 0;

  for (const { code, name, pageBuildingId } of rooms) {
    // "2S212" → "2남212" (E/W/S/N wings); unknown prefixes ("서-224A") fall
    // back to the building whose page listed the room.
    const wingCode = code.replace(/^(\d+)([EWSN])(?=\d)/i, (_, n, w) => n + WINGS[w.toUpperCase()]);
    let parsed = parseRoomCode(wingCode, prefixTable);
    if (!parsed?.room && pageBuildingId === building.id) {
      const room = /(B?\d{3,4}[A-Z]?)[^\d]*$/i.exec(code)?.[1] ?? null;
      parsed = room ? { buildingId: building.id, room, floor: floorFromRoom(room) } : null;
    }
    if (!parsed || parsed.buildingId !== building.id || parsed.floor == null) continue;
    const floor = parsed.floor === 0 ? -1 : parsed.floor; // 0xx = basement
    levels.push(floor);
    if (EXPIRED.test(name)) continue;
    if (knownNames.has(name.replace(/\s/g, '')) || knownRooms.has(roomKey(parsed.room))) continue;
    const label = floorLabel(floor);
    let group = floorDirectory.find((f) => f.floor === label);
    if (!group) {
      group = { floor: label, items: [] };
      floorDirectory.push(group);
    }
    group.items.push({
      ko: name,
      en: name,
      room: { ko: `${code}호`, en: `Room ${code}` },
      phone: null,
      type: 'room',
      status: 'official-directory',
    });
    knownNames.add(name.replace(/\s/g, ''));
    knownRooms.add(roomKey(parsed.room));
    offices.push(name);
    added += 1;
  }
  floorDirectory.sort((a, b) => floorOrder(a.floor) - floorOrder(b.floor));

  const floors =
    building.floors?.status === 'verified' || !levels.length
      ? building.floors
      : {
          above: Math.max(0, ...levels),
          below: Math.max(0, ...levels.map((l) => -l)),
          status: 'estimated',
        };
  return { floorDirectory, floors, added, offices };
}

/**
 * One sentence naming a few offices from the official directory, for the
 * building description; null when there are none.
 * @param {string[]} offices
 * @returns {{en: string, ko: string}|null}
 */
export function officesSentence(offices) {
  const names = offices
    .map((n) => n.replace(/\(.*\)$/, '').trim())
    .filter(Boolean)
    .slice(0, 3);
  if (!names.length) return null;
  const en = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return {
    en: `Offices here include ${en}.`,
    ko: `${names.join(', ')} 등이 있습니다.`,
  };
}

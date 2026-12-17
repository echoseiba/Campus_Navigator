/**
 * Builds src/data/courses/<semester>.json from data-raw/courses/<semester>.raw.json.
 *
 *   npm run courses:build            # newest raw file
 *   npm run courses:build -- 2026-2
 *
 * Rooms are matched to buildings with the campus room prefixes plus
 * data-raw/courses/room-aliases.json. Unmatched rooms are listed in
 * data-raw/courses/<semester>.report.json.
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { buildCourses } from './lib/course-build.mjs';

const ROOT = new URL('../', import.meta.url);
const RAW_DIR = new URL('data-raw/courses/', ROOT);
const OUT_DIR = new URL('src/data/courses/', ROOT);
const readJson = async (url) => JSON.parse(await readFile(url, 'utf8'));

const rawIds = existsSync(RAW_DIR)
  ? (await readdir(RAW_DIR))
      .filter((f) => f.endsWith('.raw.json'))
      .map((f) => f.replace('.raw.json', ''))
      .sort()
  : [];
const id = process.argv[2] ?? rawIds.at(-1);
if (!id || !rawIds.includes(id)) {
  console.error(
    id
      ? `No data-raw/courses/${id}.raw.json.`
      : 'No raw course files; run npm run courses:fetch first.',
  );
  process.exit(1);
}

const raw = await readJson(new URL(`${id}.raw.json`, RAW_DIR));
const campus = await readJson(new URL('src/data/campus.json', ROOT));
const aliasUrl = new URL('room-aliases.json', RAW_DIR);
const aliases = existsSync(aliasUrl) ? ((await readJson(aliasUrl)).aliases ?? []) : [];
const known = new Set(campus.buildings.map((b) => b.id));
for (const a of aliases) {
  if (!known.has(a.buildingId) || !a.source) {
    console.error(`room-aliases.json: "${a.prefix}" needs an existing buildingId and a source.`);
    process.exit(1);
  }
}

const { semester, courses, report } = buildCourses(raw, campus.buildings, aliases);
await mkdir(OUT_DIR, { recursive: true });
await writeFile(
  new URL(`${semester}.json`, OUT_DIR),
  `${JSON.stringify({ semester, fetched: raw.fetched ?? null, courses })}\n`,
);
await writeFile(
  new URL(`${semester}.report.json`, RAW_DIR),
  `${JSON.stringify(report, null, 2)}\n`,
);

const meetings = courses.flatMap((c) => c.meetings);
const mapped = meetings.filter((m) => m.buildingId).length;
const byPrefix = new Map();
for (const { room, count } of report.unresolvedRooms) {
  const prefix = /^[^\d]*/.exec(room)[0] || room;
  byPrefix.set(prefix, (byPrefix.get(prefix) ?? 0) + count);
}
console.log(
  `${semester}: ${courses.length} courses, ${meetings.length} meetings, ` +
    `${meetings.length ? Math.round((mapped / meetings.length) * 100) : 0}% mapped to a building.`,
);
if (byPrefix.size) {
  console.log(
    `Unmatched room prefixes: ${[...byPrefix]
      .sort((a, b) => b[1] - a[1])
      .map(([p, n]) => `${p} (${n})`)
      .join(', ')}`,
  );
}
if (report.unreadableTimes.length)
  console.log(`Unreadable times: ${report.unreadableTimes.join(' | ')}`);

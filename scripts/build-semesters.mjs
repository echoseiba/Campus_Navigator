/**
 * Builds src/data/semesters.json from the hand-entered calendars in
 * data-raw/semesters/*.json (one file per semester, e.g. 2027-1.json).
 * Fails on any invalid or overlapping semester.
 */
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { validateSemester } from '../src/utils/semester.js';

const ROOT = new URL('../', import.meta.url);
const DIR = new URL('data-raw/semesters/', ROOT);
const OUT = new URL('src/data/semesters.json', ROOT);

const files = existsSync(DIR) ? (await readdir(DIR)).filter((f) => f.endsWith('.json')).sort() : [];
const semesters = [];
const problems = [];
for (const file of files) {
  const semester = JSON.parse(await readFile(new URL(file, DIR), 'utf8'));
  problems.push(...validateSemester(semester).map((p) => `${file}: ${p}`));
  semesters.push(semester);
}
semesters.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
const ids = new Set();
semesters.forEach((s, i) => {
  if (ids.has(s.id)) problems.push(`duplicate semester id ${s.id}`);
  ids.add(s.id);
  const prev = semesters[i - 1];
  if (prev && s.start <= prev.end) problems.push(`${s.id} overlaps ${prev.id}`);
});

if (problems.length) {
  console.error(`Semester data has problems:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
await writeFile(OUT, `${JSON.stringify(semesters)}\n`);
console.log(
  semesters.length
    ? `Wrote ${semesters.length} semester(s): ${semesters.map((s) => s.id).join(', ')}`
    : 'No semester files found; wrote an empty list.',
);

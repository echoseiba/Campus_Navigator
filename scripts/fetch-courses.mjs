/**
 * Captures the current term's course timetable (강의시간표) from
 * sugang.inha.ac.kr into data-raw/courses/<semester>.raw.json.
 *
 *   npm run courses:fetch            # whatever term the site shows
 *   npm run courses:fetch -- 2027-1  # stop unless the site shows 2027-1
 *
 * Polite: one request at a time, DELAY_MS apart, run once per semester.
 * The previous raw file is only replaced when every search succeeded
 * (add --force to save a partial capture anyway).
 */
import { mkdir, rename, writeFile } from 'node:fs/promises';
import {
  checkSearch,
  parseHiddenFields,
  parseOptions,
  parseResultTable,
  parseTermLabel,
} from './lib/sugang-parse.mjs';

const URL_SEARCH = 'https://sugang.inha.ac.kr/sugang/SU_51001/Lec_Time_Search.aspx';
const USER_AGENT = 'Mozilla/5.0 (campus-navigator data script)';
const DELAY_MS = 1500;
const OUT_DIR = new URL('../data-raw/courses/', import.meta.url);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cookies = new Map();

async function request(body) {
  const headers = { 'User-Agent': USER_AGENT, Referer: URL_SEARCH };
  if (cookies.size) headers.Cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  const response = await fetch(URL_SEARCH, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? new URLSearchParams(body).toString() : undefined,
    redirect: 'manual',
  });
  for (const line of response.headers.getSetCookie?.() ?? []) {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    if (eq > 0) cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
  }
  if (response.status !== 200) throw new Error(`HTTP ${response.status} from ${URL_SEARCH}`);
  return response.text();
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const expected = args.find((a) => !a.startsWith('--')) ?? null;
const first = await request();
const termLabel = /id="lblYearTerm">([^<]*)</.exec(first)?.[1]?.trim() ?? '';
const semester = parseTermLabel(termLabel);
if (!semester) {
  console.error(`Could not read the term from the page ("${termLabel}").`);
  process.exit(1);
}
if (expected && expected !== semester) {
  console.error(`The site shows ${semester} ("${termLabel}"), not ${expected}. Nothing written.`);
  process.exit(1);
}

const depts = parseOptions(first, 'ddlDept');
const kitas = parseOptions(first, 'ddlKita');
const defaultRows = JSON.stringify(parseResultTable(first));
const baseFields = {
  ddlDept: depts[0]?.value ?? '',
  ddlKita: kitas[0]?.value ?? '',
  rdoKwamokGubun: '99',
  rdoSearchGubun: 'KWAMOK',
  txtSearchKeyword: '',
  ddlTime1: '선택',
  ddlTime2: '선택',
  ddlTime3: '선택',
};
const jobs = [
  ...depts.map((o) => ({ kind: 'dept', ...o, fields: { ddlDept: o.value, ibtnSearch1: '조회' } })),
  ...kitas.map((o) => ({ kind: 'kita', ...o, fields: { ddlKita: o.value, ibtnSearch2: '조회' } })),
];
console.log(
  `Term ${semester}: ${jobs.length} searches, about ${Math.ceil((jobs.length * DELAY_MS) / 60000)} min.`,
);

let hidden = parseHiddenFields(first);
const searches = [];
const warnings = [];
let total = 0;
for (const [i, job] of jobs.entries()) {
  await sleep(DELAY_MS);
  const html = await request({ ...hidden, ...baseFields, ...job.fields });
  hidden = parseHiddenFields(html);
  // The page opens with the first liberal-arts list (E-Learning) already shown,
  // so only other searches that repeat it have silently failed.
  const isDefaultSearch = job.kind === 'kita' && job.value === baseFields.ddlKita;
  const { rows, problem } = checkSearch(html, defaultRows, isDefaultSearch);
  if (problem) warnings.push(`${job.kind} "${job.label}": ${problem}`);
  total += rows.length;
  searches.push({ kind: job.kind, value: job.value, label: job.label, rows });
  process.stdout.write(`\r${i + 1}/${jobs.length} searches, ${total} rows`);
}
process.stdout.write('\n');

// A partial capture would drop whole departments on the next build, so keep
// the previous file unless every search worked (or --force is given).
for (const w of warnings) console.log(`  warning: ${w}`);
if (warnings.length && !force) {
  console.error(
    `${warnings.length} search(es) failed; nothing written. Try again later, or run with --force.`,
  );
  process.exit(1);
}

await mkdir(OUT_DIR, { recursive: true });
const out = new URL(`${semester}.raw.json`, OUT_DIR);
const tmp = new URL(`${semester}.raw.json.tmp`, OUT_DIR);
const raw = {
  semester,
  termLabel,
  fetched: new Date().toISOString(),
  source: URL_SEARCH,
  searches,
};
await writeFile(tmp, `${JSON.stringify(raw)}\n`);
await rename(tmp, out);
console.log(
  `Wrote data-raw/courses/${semester}.raw.json (${total} rows, ${warnings.length} warnings).`,
);

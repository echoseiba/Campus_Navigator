/**
 * Captures Inha's official campus map (건물안내): each building's photo and
 * room directory, into data-raw/official/campusmap.json and
 * data-raw/photos/official/seq-<N>.jpg.
 *
 *   npm run data:fetch-campusmap
 *
 * Polite: one request at a time, DELAY_MS apart. The previous capture is
 * only replaced when the whole run succeeds.
 */
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { parseBuildingDetail, parseBuildingTabs } from './lib/campusmap-parse.mjs';

const ROOT = new URL('../', import.meta.url);
const TABS_URL = 'https://www.inha.ac.kr/kr/964/subview.do';
const DETAIL_URL = 'https://www.inha.ac.kr/campusMap/kr/getMap.do';
const USER_AGENT = 'Mozilla/5.0 (campus-navigator data script)';
const DELAY_MS = 1500;
const PHOTO_DIR = new URL('data-raw/photos/official/', ROOT);
const OUT = new URL('data-raw/official/campusmap.json', ROOT);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { 'User-Agent': USER_AGENT, Referer: TABS_URL, ...init.headers },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response;
}

const tabs = parseBuildingTabs(await (await get(TABS_URL)).text());
if (!tabs.length) {
  console.error('No building tabs found on the page; nothing written.');
  process.exit(1);
}
console.log(`${tabs.length} buildings`);

await mkdir(PHOTO_DIR, { recursive: true });
const buildings = [];
for (const tab of tabs) {
  await sleep(DELAY_MS);
  const html = await (
    await get(DETAIL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ artclSeq: tab.seq }).toString(),
    })
  ).text();
  const { photo, rooms } = parseBuildingDetail(html);
  let photoFile = null;
  if (photo) {
    await sleep(DELAY_MS);
    const bytes = Buffer.from(await (await get(photo)).arrayBuffer());
    const ext = /\.(jpe?g|png|webp)$/i.exec(photo)?.[1]?.toLowerCase() ?? 'jpg';
    photoFile = `data-raw/photos/official/seq-${tab.seq}.${ext}`;
    await writeFile(new URL(photoFile, ROOT), bytes);
  }
  buildings.push({ seq: tab.seq, name: tab.name, photo, photoFile, rooms });
  console.log(
    `  ${tab.seq.padStart(2)} ${tab.name}: ${rooms.length} rooms${photo ? ', photo' : ''}`,
  );
}

const tmp = new URL('campusmap.json.tmp', OUT);
await writeFile(
  tmp,
  `${JSON.stringify(
    {
      _note:
        'Official campus map (건물안내): building photos (© Inha University) and room directories.',
      source: TABS_URL,
      retrieved: new Date().toISOString().slice(0, 10),
      buildings,
    },
    null,
    2,
  )}\n`,
);
await rename(tmp, OUT);
console.log(`Wrote data-raw/official/campusmap.json (${buildings.length} buildings).`);

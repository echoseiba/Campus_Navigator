/**
 * Readers for sugang.inha.ac.kr (강의시간표) pages. Plain string/regex code:
 * the site's markup is flat and these functions are pinned by tests.
 */

/** Korean weekday → Date#getDay number. */
export const DAY_INDEX = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Decodes the HTML entities the site uses (named + numeric). */
export function decodeEntities(text) {
  return String(text).replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

const cellText = (html) =>
  decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

const attr = (tag, name) => {
  const m = new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(tag);
  return m ? decodeEntities(m[1]) : null;
};

/** Splits sorted periods into runs of consecutive numbers. */
function runs(periods) {
  const sorted = [...new Set(periods)].sort((a, b) => a - b);
  const out = [];
  for (const p of sorted) {
    const last = out.at(-1);
    if (last && p === last.at(-1) + 1) last.push(p);
    else out.push([p]);
  }
  return out;
}

const ONLINE_RE = /^셀\d+\(웹강의\)$/;
// Days and periods, then an optional room in brackets. The site sometimes
// nests or cuts off the brackets ("5남125(5남)", "운동장(트"), so the room is
// everything after "(" up to the next bracket.
const SEGMENT_RE = /^((?:[일월화수목금토][\d,]+)+)(?:\(([^()]*)(?:[()].*)?)?$/;
const DAY_RE = /([일월화수목금토])([\d,]+)/g;

/**
 * Reads a "시간 및 강의실" cell, e.g. "화7,8,9,목7,8,9(2북364)" or
 * "셀0(웹강의) /월13,14,15,16(60주년-511)". A part without a room ("토23,24")
 * gets `room: null`.
 * @param {string} text
 * @returns {{online: boolean, slots: {day: number, periods: number[], room: string|null}[]}|null}
 *   null when a non-online part can't be read.
 */
export function parseTimeRoom(text) {
  const result = { online: false, slots: [] };
  const segments = String(text ?? '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const segment of segments) {
    if (ONLINE_RE.test(segment)) {
      result.online = true;
      continue;
    }
    const match = SEGMENT_RE.exec(segment);
    if (!match) return null;
    const room = match[2]?.trim() || null;
    for (const [, day, list] of match[1].matchAll(DAY_RE)) {
      const periods = list.split(',').filter(Boolean).map(Number);
      for (const run of runs(periods)) {
        result.slots.push({ day: DAY_INDEX[day], periods: run, room });
      }
    }
  }
  return result;
}

/** "2026 학년도 2학기" → "2026-2"; null for anything else (e.g. 계절학기). */
export function parseTermLabel(text) {
  const m = /(\d{4})\s*학년도\s*([12])\s*학기/.exec(String(text ?? ''));
  return m ? `${m[1]}-${m[2]}` : null;
}

/** Data rows (header dropped) of the first <table>, as clean cell text. */
export function parseResultTable(html) {
  const table = /<table[\s\S]*?<\/table>/i.exec(html)?.[0] ?? '';
  const rows = [...table.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(([row]) =>
    [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(([, cell]) => cellText(cell)),
  );
  return rows.slice(1);
}

/** Hidden inputs of form#form1 (ASP.NET state) as name → value. */
export function parseHiddenFields(html) {
  const form = /<form[^>]*id="form1"[\s\S]*?<\/form>/i.exec(html)?.[0] ?? '';
  const fields = {};
  for (const [tag] of form.matchAll(/<input[^>]*>/gi)) {
    if (!/type="hidden"/i.test(tag)) continue;
    const name = attr(tag, 'name');
    if (name) fields[name] = attr(tag, 'value') ?? '';
  }
  return fields;
}

/** Options of <select name="…"> as {value, label}. */
export function parseOptions(html, name) {
  const select = new RegExp(`<select[^>]*name="${name}"[^>]*>([\\s\\S]*?)</select>`, 'i').exec(
    html,
  );
  if (!select) return [];
  return [...select[1].matchAll(/<option([^>]*)>([^<]*)/gi)].map(([, attrs, label]) => ({
    value: attr(attrs, 'value') ?? cellText(label),
    label: cellText(label),
  }));
}

/**
 * Checks one search response. A page without a result table (error, expired
 * session) or one that repeats the page's default list means the search
 * failed; the caller should not save a partial capture.
 * @param {string} html
 * @param {string} defaultRows JSON of the rows the page opens with.
 * @param {boolean} isDefaultSearch The search the page opens with (its rows equal the default).
 * @returns {{rows: string[][], problem: string|null}}
 */
export function checkSearch(html, defaultRows, isDefaultSearch) {
  if (!/<table[\s\S]*?<\/table>/i.test(html)) return { rows: [], problem: 'no result table' };
  const rows = parseResultTable(html);
  if (!isDefaultSearch && rows.length && JSON.stringify(rows) === defaultRows) {
    return { rows: [], problem: 'returned the default list' };
  }
  return { rows, problem: null };
}

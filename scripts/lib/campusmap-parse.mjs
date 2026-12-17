/**
 * Readers for Inha's official campus map (인하소개 > 캠퍼스 안내 > 건물안내):
 * the building tabs on /kr/964/subview.do and the per-building fragment from
 * POST /campusMap/kr/getMap.do (photo + room directory).
 */
import { decodeEntities } from './sugang-parse.mjs';

const SITE = 'https://www.inha.ac.kr';
const text = (html) =>
  decodeEntities(String(html).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
const withoutScripts = (html) => String(html).replace(/<script[\s\S]*?<\/script>/gi, '');

/** Building tabs: `jf_mapChange('kr', 'N')` links → [{seq, name}]. */
export function parseBuildingTabs(html) {
  return [...String(html).matchAll(/jf_mapChange\('kr',\s*'(\d+)'\);?"[^>]*>([^<]+)<\/a>/g)].map(
    ([, seq, name]) => ({ seq, name: text(name) }),
  );
}

/**
 * One building's fragment: its photo and the room directory
 * (`<li><span>1-112</span> 국제처장실</li>`).
 * @returns {{photo: string|null, rooms: {code: string, name: string}[]}}
 */
export function parseBuildingDetail(html) {
  const body = withoutScripts(html);
  const src = /<img[^>]+src="([^"]*\/campusMap\/[^"]+)"/i.exec(body)?.[1] ?? null;
  const rooms = [...body.matchAll(/<li>\s*<span>([^<]+)<\/span>([\s\S]*?)<\/li>/gi)]
    .map(([, code, name]) => ({ code: text(code), name: text(name) }))
    .filter((room) => room.code && room.name);
  return { photo: src ? new URL(src, SITE).href : null, rooms };
}

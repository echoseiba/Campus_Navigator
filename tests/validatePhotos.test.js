/**
 * The data check must refuse official Inha photos that have no permission.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateData } from '../scripts/validate-data.mjs';

const load = () =>
  JSON.parse(readFileSync(new URL('../src/data/campus.json', import.meta.url), 'utf8'));
const officialPhoto = {
  src: 'photos/web/b-1-1.webp',
  thumb: 'photos/web/b-1-1-400.webp',
  author: '© Inha University',
  license: 'Used with permission',
  sourceUrl: 'https://www.inha.ac.kr/kr/964/subview.do',
  kind: 'official',
};
const photoErrors = (campus, options) =>
  validateData(campus, options).errors.filter((e) => e.includes('photo'));

describe('photo checks', () => {
  it('official photos without permission are an error', () => {
    const campus = load();
    const b = campus.buildings.find((x) => x.id === 'b-1');
    b.photos = [officialPhoto];
    b.photo = officialPhoto;
    expect(photoErrors(campus, { officialPermitted: new Set() })).toEqual([
      'building b-1: official photo used without a permission record (data-raw/photos/official.json)',
    ]);
    expect(photoErrors(campus, { officialPermitted: new Set(['b-1']) })).toEqual([]);
  });

  it('checks every photo in the list', () => {
    const campus = load();
    const b = campus.buildings.find((x) => x.id === 'b-1');
    b.photos = [b.photo, { ...b.photo, src: 'photos/web/missing.webp', author: null }];
    expect(photoErrors(campus, { officialPermitted: new Set() })).toEqual([
      'building b-1: missing photos/web/missing.webp',
      'building b-1: photo has no author',
    ]);
  });
});

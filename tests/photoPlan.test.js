/**
 * Tests for choosing which photos each building shows, in which order.
 */
import { describe, expect, it } from 'vitest';
import { planPhotos } from '../scripts/lib/photo-plan.mjs';

const official = (permission) => ({
  credit: '© Inha University',
  sourceUrl: 'https://www.inha.ac.kr/kr/964/subview.do',
  photos: [
    { buildingId: 'b-2', files: ['official/seq-28.jpg', 'official/seq-29.jpg'], permission },
    { buildingId: 'b-1', files: ['official/seq-1.jpg'], permission },
  ],
});
const commons = [
  {
    buildingId: 'b-1',
    file: 'commons/b-1.jpg',
    author: 'Ifflies',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:x.jpg',
  },
];
const own = { 'b-1': [{ file: 'own/b-1.jpg', author: 'Team', license: null }] };
const permission = { grantedBy: 'Inha PR team', date: '2027-01-05', note: 'email' };

describe('planPhotos', () => {
  it('own beats official beats commons', () => {
    const plan = planPhotos({ own, official: official(permission), commons });
    expect(plan.get('b-1').map((p) => p.kind)).toEqual(['own', 'official', 'commons']);
    expect(plan.get('b-1')[1]).toMatchObject({
      file: 'official/seq-1.jpg',
      author: '© Inha University',
      sourceUrl: 'https://www.inha.ac.kr/kr/964/subview.do',
      license: 'Used with permission',
    });
  });

  it('official photos need permission', () => {
    const plan = planPhotos({ own: {}, official: official(null), commons });
    expect(plan.get('b-1').map((p) => p.kind)).toEqual(['commons']);
    expect(plan.has('b-2')).toBe(false);
  });

  it('several photos keep their order', () => {
    const plan = planPhotos({ own: {}, official: official(permission), commons: [] });
    expect(plan.get('b-2').map((p) => p.file)).toEqual([
      'official/seq-28.jpg',
      'official/seq-29.jpg',
    ]);
  });

  it('buildings without photos are absent', () => {
    expect([...planPhotos({ own: {}, official: official(null), commons: [] }).keys()]).toEqual([]);
  });
});

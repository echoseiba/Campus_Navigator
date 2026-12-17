/**
 * Tests for merging the official campus map into the campus data.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { matchBuilding, mergeDirectory } from '../scripts/lib/campusmap-merge.mjs';
import { buildPrefixTable } from '../src/utils/roomCode.js';

const campus = JSON.parse(
  readFileSync(new URL('../src/data/campus.json', import.meta.url), 'utf8'),
);

describe('matchBuilding', () => {
  it.each([
    ['본관 1호관', 'b-1'],
    ['2호관(2남)', 'b-2'],
    ['2호관(2동)', 'b-2'],
    ['5호관(5서)', 'b-5'],
    ['60주년기념관', 'b-60th'],
    ['7호관(학생회관)', 'b-7'],
    ['평생교육관/미래융합대학', 'b-lifelong'],
    ['정석학술정보관', 'b-library'],
    ['제2, 3생활관(비룡재)', 'b-biryong'],
    ['김현태 인하드림센터', 'b-dream'],
    ['인하드림센터 2·3관', 'b-dream23'],
    ['대운동장', 'b-field'],
    ['로스쿨관', 'b-law'],
  ])('%s → %s', (name, id) => {
    expect(matchBuilding(name, campus.buildings)).toBe(id);
  });

  it('unknown names → null', () => {
    expect(matchBuilding('없는건물', campus.buildings)).toBeNull();
  });
});

describe('mergeDirectory', () => {
  const prefixes = buildPrefixTable(campus.buildings);
  const fresh = (id) => structuredClone(campus.buildings.find((b) => b.id === id));
  const rooms = (...pairs) => pairs.map(([code, name]) => ({ code, name }));

  it('rooms are assigned by their own code', () => {
    const b2 = fresh('b-2');
    const result = mergeDirectory(
      b2,
      rooms(['5-101', '다른 건물 방'], ['2-301', '테스트실']),
      prefixes,
    );
    const names = result.floorDirectory.flatMap((f) => f.items.map((i) => i.ko));
    expect(names).toContain('테스트실');
    expect(names).not.toContain('다른 건물 방');
  });

  it('adds rooms on their floor with the official status', () => {
    const result = mergeDirectory(fresh('b-1'), rooms(['1-112', '국제처장실']), prefixes);
    const floor = result.floorDirectory.find((f) => f.floor === '1F');
    expect(floor.items).toContainEqual({
      ko: '국제처장실',
      en: '국제처장실',
      room: { ko: '1-112호', en: 'Room 1-112' },
      phone: null,
      type: 'room',
      status: 'official-directory',
    });
  });

  it('does not duplicate existing items', () => {
    const b1 = fresh('b-1');
    const existing = b1.floorDirectory.flatMap((f) => f.items).find((i) => i.room);
    const before = b1.floorDirectory.flatMap((f) => f.items).length;
    const code = existing.room.ko.replace(/[^0-9A-Z]/g, '');
    const result = mergeDirectory(b1, rooms([`1-${code}`, existing.ko]), prefixes);
    expect(result.floorDirectory.flatMap((f) => f.items).length).toBe(before);
  });

  it('skips expired entries', () => {
    const result = mergeDirectory(
      fresh('b-1'),
      rooms(
        ['1-607', 'I-GPS사업단(2017.05~2022.02)'],
        ['1-511', '재단사무실(사용중)'],
        ['1-512A', '사업단(22.02.28까지)'],
      ),
      prefixes,
    );
    expect(result.added).toBe(0);
  });

  it('estimates floors from rooms', () => {
    const b = fresh('b-1');
    b.floors = { above: null, below: null, status: 'unknown' };
    const result = mergeDirectory(
      b,
      rooms(['1-112', 'A'], ['1-607', 'B'], ['1-B101', 'C']),
      prefixes,
    );
    expect(result.floors).toEqual({ above: 6, below: 1, status: 'estimated' });
    const verified = { ...fresh('b-1'), floors: { above: 5, below: 1, status: 'verified' } };
    expect(mergeDirectory(verified, rooms(['1-607', 'B']), prefixes).floors.status).toBe(
      'verified',
    );
  });
});

describe('mergeDirectory fixes', () => {
  const prefixes = buildPrefixTable(campus.buildings);
  const fresh = (id) => structuredClone(campus.buildings.find((b) => b.id === id));

  it('reads Latin wing letters (2S212 → 2남 212)', () => {
    const b2 = { ...fresh('b-2'), floorDirectory: [] };
    const r = mergeDirectory(b2, [{ code: '2S212', name: '테스트실A' }], prefixes);
    expect(r.added).toBe(1);
    expect(r.floorDirectory.find((f) => f.floor === '2F').items.map((i) => i.ko)).toContain('테스트실A');
  });

  it('uses the page building when the code prefix is unknown', () => {
    const r = mergeDirectory(
      { ...fresh('b-seoho'), floorDirectory: [] },
      [{ code: '서-224A', name: '테스트실B', pageBuildingId: 'b-seoho' }],
      prefixes,
    );
    expect(r.added).toBe(1);
    expect(r.floorDirectory.find((f) => f.floor === '2F').items.map((i) => i.ko)).toContain('테스트실B');
  });

  it('matches an existing room by its number, not the whole label', () => {
    const b = fresh('b-9');
    b.floorDirectory = [{ floor: '4F', items: [{ ko: '어떤 사무실', room: { ko: '9호관 409호' } }] }];
    expect(mergeDirectory(b, [{ code: '9-409', name: '다른 이름' }], prefixes).added).toBe(0);
  });
});

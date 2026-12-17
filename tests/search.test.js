/**
 * Tests for course entries in the search index.
 */
import { describe, expect, it } from 'vitest';
import { buildSearchIndex, search } from '../src/utils/search.js';

const campus = {
  buildings: [
    { id: 'b-5', number: '5', name: { en: 'Building 5', ko: '5호관' }, category: 'academic' },
  ],
  pois: [],
  nodes: [],
};
const labelFor = (key) => ({ en: key, ko: key });
const meeting = (buildingId) => ({
  day: 1,
  start: '09:00',
  end: '10:15',
  periods: [1, 2, 3],
  room: buildingId ? '5남238' : '송-101',
  buildingId,
});
const cLang = {
  id: 'ACE1906-001',
  code: 'ACE1906',
  section: '001',
  name: { ko: 'C언어' },
  professor: '홍길동',
  meetings: [meeting(null), meeting('b-5')],
};
const offCampus = {
  ...cLang,
  id: 'OFF1000-001',
  code: 'OFF1000',
  name: { ko: '외부실습' },
  meetings: [meeting(null)],
};

describe('course search', () => {
  const index = buildSearchIndex(campus, [cLang, offCampus], labelFor);
  const ids = (query) => search(index, query).map((r) => r.entry.id);

  it('courses are searchable by code, name and professor', () => {
    expect(ids('ACE1906')).toContain('course:ACE1906-001');
    expect(ids('C언어')).toContain('course:ACE1906-001');
    expect(ids('홍길동')).toContain('course:ACE1906-001');
  });

  it('uses the first meeting with a mapped room', () => {
    const entry = index.find((e) => e.id === 'course:ACE1906-001');
    expect(entry).toMatchObject({
      buildingId: 'b-5',
      room: '5남238',
      subtitle: campus.buildings[0].name,
      highlight: { type: 'course', value: 'ACE1906-001' },
    });
    expect(entry.title).toEqual({ en: 'ACE1906-001 · C언어', ko: 'ACE1906-001 · C언어' });
  });

  it('courses without a mapped room are left out', () => {
    expect(index.some((e) => e.id === 'course:OFF1000-001')).toBe(false);
  });
});

/**
 * Tests for turning captured sugang rows into the app's course list.
 */
import { describe, expect, it } from 'vitest';
import { buildCourses } from '../scripts/lib/course-build.mjs';

const buildings = [
  { id: 'b-5', roomPrefixes: ['5호관', '5'] },
  { id: 'b-60th', roomPrefixes: ['60주년'] },
];

/** A table row as the site shows it (14 cells). */
const row = (id, name, time, prof = '홍길동', credits = '3.0') => [
  id,
  '',
  name,
  '1',
  credits,
  '전공기초',
  time,
  prof,
  '상대평가',
  '',
  'Y',
  'N',
  '',
  'N',
];
const raw = (...searches) => ({
  semester: '2026-2',
  fetched: '2026-12-17T00:00:00.000Z',
  searches: searches.map(([label, rows]) => ({ kind: 'dept', value: label, label, rows })),
});

describe('buildCourses', () => {
  it('builds a course with meetings', () => {
    const { courses } = buildCourses(
      raw(['기계공학과 / 기계공학', [row('ACE1906-001', 'C언어', '월1,2,3(5남238)')]]),
      buildings,
      [],
    );
    expect(courses).toHaveLength(1);
    const [c] = courses;
    expect(c).toMatchObject({
      id: 'ACE1906-001',
      code: 'ACE1906',
      section: '001',
      name: { ko: 'C언어' },
      professor: '홍길동',
      credits: 3,
      kind: '전공기초',
      grade: '1',
      depts: ['기계공학과 / 기계공학'],
      online: false,
    });
    expect(c.meetings).toEqual([
      {
        day: 1,
        start: '09:00',
        end: '10:15',
        periods: [1, 2, 3],
        room: '5남238',
        buildingId: 'b-5',
        roomNo: '238',
        floor: 2,
      },
    ]);
  });

  it('dedupes sections found by several searches', () => {
    const r = row('ACE1906-001', 'C언어', '월1,2,3(5남238)');
    const { courses, report } = buildCourses(
      raw(['기계공학과 / 기계공학', [r]], ['전자공학과 / 전자공학', [r]]),
      buildings,
      [],
    );
    expect(courses).toHaveLength(1);
    expect(courses[0].depts).toEqual(['기계공학과 / 기계공학', '전자공학과 / 전자공학']);
    expect(report).toMatchObject({ rows: 2, courses: 1 });
  });

  it('keeps unresolved rooms', () => {
    const { courses, report } = buildCourses(
      raw(['x', [row('A-001', 'A', '화1,2(송-101)')]]),
      buildings,
      [],
    );
    expect(courses[0].meetings[0]).toMatchObject({ room: '송-101', buildingId: null });
    expect(report.unresolvedRooms).toEqual([{ room: '송-101', count: 1 }]);
  });

  it('applies aliases', () => {
    const { courses, report } = buildCourses(
      raw(['x', [row('A-001', 'A', '화1,2(송-101)')]]),
      buildings,
      [{ prefix: '송-', buildingId: 'b-5', source: 'test' }],
    );
    expect(courses[0].meetings[0]).toMatchObject({
      room: '송-101',
      buildingId: 'b-5',
      roomNo: '101',
      floor: 1,
    });
    expect(report.unresolvedRooms).toEqual([]);
  });

  it('aliases work for places without room numbers or prefixes', () => {
    const places = [...buildings, { id: 'b-field', roomPrefixes: [] }];
    const { courses, report } = buildCourses(
      raw(['x', [row('P-001', 'P', '월4,5,6,7(운동장(트)'), row('Q-001', 'Q', '화1,2(서-224A)')]]),
      places,
      [
        { prefix: '운동장', buildingId: 'b-field', source: 'guess' },
        { prefix: '서-', buildingId: 'b-60th', source: 'guess' },
      ],
    );
    expect(courses[0].meetings[0]).toMatchObject({
      room: '운동장',
      buildingId: 'b-field',
      roomNo: null,
      floor: null,
    });
    expect(courses[1].meetings[0]).toMatchObject({ buildingId: 'b-60th', roomNo: '224A', floor: 2 });
    expect(report.unresolvedRooms).toEqual([]);
  });

  it('keeps meetings without a room, not counted as unresolved', () => {
    const { courses, report } = buildCourses(
      raw(['x', [row('N-001', 'N', '토23,24')]]),
      buildings,
      [],
    );
    expect(courses[0].meetings).toEqual([
      {
        day: 6,
        start: '20:00',
        end: '20:50',
        periods: [23, 24],
        room: null,
        buildingId: null,
        roomNo: null,
        floor: null,
      },
    ]);
    expect(report.unresolvedRooms).toEqual([]);
  });

  it('online-only courses have no meetings', () => {
    const { courses } = buildCourses(raw(['x', [row('W-001', 'W', '셀0(웹강의)')]]), buildings, []);
    expect(courses[0]).toMatchObject({ online: true, meetings: [] });
  });

  it('reports unreadable times', () => {
    const { courses, report } = buildCourses(
      raw(['x', [row('U-001', 'U', '미정')]]),
      buildings,
      [],
    );
    expect(courses[0].meetings).toEqual([]);
    expect(report.unreadableTimes).toEqual(['미정']);
  });

  it('empty professor and credits become null', () => {
    const { courses } = buildCourses(
      raw(['x', [row('E-001', 'E', '월1,2(5남238)', '', '')]]),
      buildings,
      [],
    );
    expect(courses[0]).toMatchObject({ professor: null, credits: null });
  });
});

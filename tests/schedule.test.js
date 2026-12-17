import { describe, expect, it } from 'vitest';
import { buildingLoad, freeRooms, roomIndex, transfers } from '../src/utils/schedule.js';

const m = (day, start, end, buildingId, room) => ({ day, start, end, buildingId, room });
const courses = [
  {
    id: 'A',
    meetings: [m(1, '09:00', '10:15', 'b-5', '5남238'), m(3, '09:00', '10:15', 'b-5', '5남238')],
  },
  { id: 'B', meetings: [m(1, '13:00', '14:15', 'b-5', '5남238')] },
  {
    id: 'C',
    meetings: [m(1, '09:30', '11:45', 'b-5', '5남240'), m(1, '10:00', '11:00', null, null)],
  },
  { id: 'D', meetings: [m(1, '10:30', '11:45', 'b-2', '2북364')] },
];
const index = roomIndex(courses);
const at = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));

describe('freeRooms', () => {
  it('lists rooms free now with the time they are taken next', () => {
    expect(freeRooms(index, { day: 1, minute: at('11:00') })).toEqual([
      { buildingId: 'b-5', room: '5남238', freeUntil: '13:00' },
    ]);
  });
  it('free for the rest of the day → null', () => {
    expect(freeRooms(index, { day: 1, minute: at('15:00'), buildingId: 'b-5' })).toEqual([
      { buildingId: 'b-5', room: '5남238', freeUntil: null },
      { buildingId: 'b-5', room: '5남240', freeUntil: null },
    ]);
  });
  it('class end time counts as free', () => {
    expect(
      freeRooms(index, { day: 1, minute: at('10:15'), buildingId: 'b-5' }).map((r) => r.room),
    ).toEqual(['5남238']);
  });
});

describe('buildingLoad', () => {
  it('counts classes in session and when it gets quieter', () => {
    expect(buildingLoad(courses, 'b-5', { day: 1, minute: at('10:00') })).toEqual({
      now: 2,
      quieterAt: '10:30',
    });
    expect(buildingLoad(courses, 'b-5', { day: 0, minute: at('10:00') })).toEqual({
      now: 0,
      quieterAt: null,
    });
  });
});

describe('transfers', () => {
  const classes = [
    { id: '1', name: 'X', day: 1, start: '09:00', end: '10:15', buildingId: 'b-5' },
    { id: '2', name: 'Y', day: 1, start: '10:30', end: '11:45', buildingId: 'b-2' },
    { id: '3', name: 'Z', day: 1, start: '12:00', end: '13:00', buildingId: 'b-9' },
    { id: '4', name: 'W', day: 2, start: '09:00', end: '10:00', buildingId: 'b-1' },
  ];
  const walk = (a, b) => ({ 'b-5>b-2': 4, 'b-2>b-9': 14 })[`${a}>${b}`] ?? null;
  it('rates back-to-back classes by walk time against the break', () => {
    expect(
      transfers(classes, walk).map((t) => [t.from.id, t.to.id, t.gap, t.walk, t.status]),
    ).toEqual([
      ['1', '2', 15, 4, 'ok'],
      ['2', '3', 15, 14, 'tight'],
    ]);
  });
  it('late when the walk is longer than the break', () => {
    expect(transfers(classes, () => 20)[0].status).toBe('late');
  });
});

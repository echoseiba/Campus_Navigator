/**
 * Tests for semester/vacation office hours.
 */
import { describe, expect, it } from 'vitest';
import { describeHours, isValidHours, pickHours } from '../src/utils/hours.js';

const t = (k) =>
  ({
    'hours.semester': 'Semester hours',
    'hours.vacation': 'Vacation hours',
    'hours.closedVacation': 'Closed during vacation',
  })[k];
const localize = (o) => o?.en ?? null;
const plain = { en: '09:00–18:00', ko: '09:00–18:00' };
const health = {
  semester: { en: 'Mon–Fri 09:00–18:00', ko: '월–금 09:00–18:00' },
  vacation: { en: 'Mon–Fri 09:00–17:00', ko: '월–금 09:00–17:00' },
};
const lounge = {
  semester: { en: '09:00–18:00', ko: '09:00–18:00' },
  vacation: null,
};

describe('hours', () => {
  it('plain hours unchanged', () => {
    expect(describeHours(plain, 'vacation', t, localize)).toBe('09:00–18:00');
    expect(pickHours(plain, 'classes')).toEqual({
      text: plain,
      period: null,
      closed: false,
    });
  });
  it('switches with the phase', () => {
    expect(describeHours(health, 'classes', t, localize)).toBe(
      'Semester hours: Mon–Fri 09:00–18:00',
    );
    expect(describeHours(health, 'exams', t, localize)).toBe('Semester hours: Mon–Fri 09:00–18:00');
    expect(describeHours(health, 'vacation', t, localize)).toBe(
      'Vacation hours: Mon–Fri 09:00–17:00',
    );
  });
  it('closed during vacation', () => {
    expect(pickHours(lounge, 'vacation')).toEqual({
      text: null,
      period: 'vacation',
      closed: true,
    });
    expect(describeHours(lounge, 'vacation', t, localize)).toBe('Closed during vacation');
  });
  it('unknown phase shows semester text labelled', () => {
    expect(describeHours(health, 'unknown', t, localize)).toBe(
      'Semester hours: Mon–Fri 09:00–18:00',
    );
  });
  it('no hours → null', () => {
    expect(describeHours(null, 'classes', t, localize)).toBeNull();
    expect(pickHours(undefined, 'classes')).toBeNull();
  });
  it('validates shapes', () => {
    expect(isValidHours(null)).toBe(true);
    expect(isValidHours(plain)).toBe(true);
    expect(isValidHours(health)).toBe(true);
    expect(isValidHours(lounge)).toBe(true);
    expect(isValidHours({ semester: 'x' })).toBe(false);
    expect(isValidHours({ en: 'x' })).toBe(false);
  });
});

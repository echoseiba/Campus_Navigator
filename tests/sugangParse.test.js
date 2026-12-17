/**
 * Tests for reading sugang.inha.ac.kr pages and timetable cells.
 */
import { describe, expect, it } from 'vitest';
import {
  checkSearch,
  parseHiddenFields,
  parseOptions,
  parseResultTable,
  parseTermLabel,
  parseTimeRoom,
} from '../scripts/lib/sugang-parse.mjs';

describe('parseTimeRoom', () => {
  it('simple', () => {
    expect(parseTimeRoom('월1,2,3,4,5,6(5남238)')).toEqual({
      online: false,
      slots: [{ day: 1, periods: [1, 2, 3, 4, 5, 6], room: '5남238' }],
    });
  });

  it('two days one room', () => {
    expect(parseTimeRoom('화7,8,9,목7,8,9(2북364)').slots).toEqual([
      { day: 2, periods: [7, 8, 9], room: '2북364' },
      { day: 4, periods: [7, 8, 9], room: '2북364' },
    ]);
  });

  it('online only', () => {
    expect(parseTimeRoom('셀0(웹강의)')).toEqual({ online: true, slots: [] });
    expect(parseTimeRoom('셀14(웹강의)')).toEqual({ online: true, slots: [] });
  });

  it('mixed online and classroom', () => {
    expect(parseTimeRoom('셀0(웹강의) /월13,14,15,16(60주년-511)')).toEqual({
      online: true,
      slots: [{ day: 1, periods: [13, 14, 15, 16], room: '60주년-511' }],
    });
  });

  it('splits gaps into separate meetings', () => {
    expect(parseTimeRoom('월1,2,7,8(5남238)').slots).toEqual([
      { day: 1, periods: [1, 2], room: '5남238' },
      { day: 1, periods: [7, 8], room: '5남238' },
    ]);
  });

  it('times without a room', () => {
    expect(parseTimeRoom('토23,24')).toEqual({
      online: false,
      slots: [{ day: 6, periods: [23, 24], room: null }],
    });
    expect(parseTimeRoom('화1,2,토19,20,21,22').slots).toEqual([
      { day: 2, periods: [1, 2], room: null },
      { day: 6, periods: [19, 20, 21, 22], room: null },
    ]);
  });

  it('nested or cut-off brackets keep the outer room', () => {
    expect(parseTimeRoom('화4,5,6,7,8,9(5남125(5남)').slots[0].room).toBe('5남125');
    expect(parseTimeRoom('월4,5,6,7(운동장(트)').slots[0].room).toBe('운동장');
  });

  it('unreadable', () => {
    expect(parseTimeRoom('미정')).toBeNull();
    expect(parseTimeRoom('')).toEqual({ online: false, slots: [] });
  });
});

describe('parseTermLabel', () => {
  it('reads year and term', () => {
    expect(parseTermLabel('2026 학년도 2학기')).toBe('2026-2');
    expect(parseTermLabel('2027학년도 1학기')).toBe('2027-1');
    expect(parseTermLabel('2026 동계 계절학기')).toBeNull();
  });
});

describe('parseResultTable', () => {
  it('returns clean data rows of the first table', () => {
    const html = `<table><tr><th>학수번호</th><th>과목명</th></tr>
      <tr><td>ACE1906-001</td><td>C언어 &amp; 실습</td></tr>
      <tr><td> MEG1075-001 </td><td>기계<br/>공학입문</td></tr></table><table><tr><td>x</td></tr></table>`;
    expect(parseResultTable(html)).toEqual([
      ['ACE1906-001', 'C언어 & 실습'],
      ['MEG1075-001', '기계 공학입문'],
    ]);
  });
});

describe('parseHiddenFields', () => {
  it('reads hidden inputs of form1 only', () => {
    const html = `<input type="hidden" name="outside" value="x" />
      <form name="form1" method="post" id="form1">
      <input type="hidden" name="__VIEWSTATE" id="__VIEWSTATE" value="a&amp;b" />
      <input type="hidden" name="__EVENTTARGET" id="__EVENTTARGET" value="" />
      <input type="text" name="txt" value="no" /></form>`;
    expect(parseHiddenFields(html)).toEqual({ __VIEWSTATE: 'a&b', __EVENTTARGET: '' });
  });
});

describe('checkSearch', () => {
  const table = (...ids) =>
    `<table><tr><th>학수번호</th></tr>${ids.map((id) => `<tr><td>${id}</td></tr>`).join('')}</table>`;
  const defaults = JSON.stringify([['W-001']]);

  it('returns the rows of a normal search', () => {
    expect(checkSearch(table('A-001', 'B-001'), defaults, false)).toEqual({
      rows: [['A-001'], ['B-001']],
      problem: null,
    });
  });

  it('a page without a result table is a failure, not zero rows', () => {
    expect(checkSearch('<html>Session expired</html>', defaults, false)).toEqual({
      rows: [],
      problem: 'no result table',
    });
  });

  it('a search that repeats the default list failed', () => {
    expect(checkSearch(table('W-001'), defaults, false).problem).toBe('returned the default list');
    // …unless it is the search the page opens with.
    expect(checkSearch(table('W-001'), defaults, true).problem).toBeNull();
  });

  it('an empty table is fine (some categories have no courses)', () => {
    expect(checkSearch(table(), defaults, false)).toEqual({ rows: [], problem: null });
  });
});

describe('parseOptions', () => {
  it('reads a select', () => {
    const html = `<select name="ddlDept" id="ddlDept"><option selected="selected" value="0194002">기계공학과 / 기계공학</option>
      <option value="1013446">조선해양공학과 &amp; 해양</option></select><select name="other"><option value="z">z</option></select>`;
    expect(parseOptions(html, 'ddlDept')).toEqual([
      { value: '0194002', label: '기계공학과 / 기계공학' },
      { value: '1013446', label: '조선해양공학과 & 해양' },
    ]);
  });
});

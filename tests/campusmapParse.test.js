/**
 * Tests for reading Inha's official campus-map pages (건물안내).
 */
import { describe, expect, it } from 'vitest';
import { parseBuildingDetail, parseBuildingTabs } from '../scripts/lib/campusmap-parse.mjs';

describe('parseBuildingTabs', () => {
  it('reads the building tabs', () => {
    const html = `<ul id="tabNav_building">
      <li><a id="tap_1" href="javascript:jf_mapChange('kr', '1');" class="active">본관 1호관</a></li>
      <li><a id="tap_29" href="javascript:jf_mapChange('kr', '29');" >2호관(2남)</a></li>
    </ul>`;
    expect(parseBuildingTabs(html)).toEqual([
      { seq: '1', name: '본관 1호관' },
      { seq: '29', name: '2호관(2남)' },
    ]);
  });
});

describe('parseBuildingDetail', () => {
  it('reads photo and rooms', () => {
    const html = `<script>var x = "<li><span>9-999</span> fake</li>";</script>
      <div class="con">
        <img src="/sites/kr/atchmnfl_mngr/campusMap/temp_1.jpg" alt="본관1호관">
        <ul tabindex="0">
<li><span>1-112</span> 국제처장실</li>
<li><span>1-130A</span> 입학처 통합사무실</li>
<li><span>1-101A</span> 사무처통합사무실(자산,구매,총무,시설안전팀)</li>
        </ul>
      </div>`;
    expect(parseBuildingDetail(html)).toEqual({
      photo: 'https://www.inha.ac.kr/sites/kr/atchmnfl_mngr/campusMap/temp_1.jpg',
      rooms: [
        { code: '1-112', name: '국제처장실' },
        { code: '1-130A', name: '입학처 통합사무실' },
        { code: '1-101A', name: '사무처통합사무실(자산,구매,총무,시설안전팀)' },
      ],
    });
  });

  it('no photo', () => {
    expect(parseBuildingDetail('<div class="con"><ul></ul></div>')).toEqual({
      photo: null,
      rooms: [],
    });
  });
});

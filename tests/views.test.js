/**
 * Tests for which panel view shows (tabs and the building panel).
 */
import { describe, expect, it } from 'vitest';
import { closeBuildingState, syncInfo, visibleView } from '../src/utils/views.js';

describe('visibleView', () => {
  it('building wins', () => {
    expect(visibleView({ tab: 'classes', selectedBuilding: 'b-5' })).toBe('building');
  });

  it('tab otherwise', () => {
    for (const tab of ['explore', 'classes', 'info']) {
      expect(visibleView({ tab, selectedBuilding: null })).toBe(tab);
    }
    expect(visibleView({ tab: 'nope', selectedBuilding: null })).toBe('explore');
  });
});

describe('closeBuildingState', () => {
  it('back returns to the previous tab', () => {
    expect(
      closeBuildingState({ tab: 'classes', selectedBuilding: 'b-5', returnTab: 'classes' }),
    ).toEqual({
      selectedBuilding: null,
      highlight: null,
      tab: 'classes',
    });
  });

  it('falls back to explore', () => {
    expect(closeBuildingState({ tab: 'info', selectedBuilding: 'b-5', returnTab: null }).tab).toBe(
      'explore',
    );
  });
});

describe('syncInfo', () => {
  it('info closes back to explore', () => {
    expect(syncInfo({ tab: 'info', infoOpen: false }, ['infoOpen'])).toEqual({ tab: 'explore' });
  });

  it('opening info (old entry points) switches to the info tab', () => {
    expect(syncInfo({ tab: 'explore', infoOpen: true }, ['infoOpen'])).toEqual({ tab: 'info' });
  });

  it('switching tabs keeps infoOpen in step', () => {
    expect(syncInfo({ tab: 'info', infoOpen: false }, ['tab'])).toEqual({ infoOpen: true });
    expect(syncInfo({ tab: 'classes', infoOpen: true }, ['tab'])).toEqual({ infoOpen: false });
  });

  it('nothing to do when in step', () => {
    expect(syncInfo({ tab: 'info', infoOpen: true }, ['tab'])).toBeNull();
    expect(syncInfo({ tab: 'explore', infoOpen: false }, ['lang'])).toBeNull();
  });
});

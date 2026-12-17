/**
 * Which panel view is shown: the main tabs (Explore, Classes, Info) and the
 * building panel, which opens over any tab and returns to it on Back.
 */

export const TABS = ['explore', 'classes', 'rooms', 'info'];

/**
 * @param {{tab: string, selectedBuilding: string|null}} state
 * @returns {'building'|'explore'|'classes'|'info'}
 */
export function visibleView({ tab, selectedBuilding }) {
  if (selectedBuilding) return 'building';
  return TABS.includes(tab) ? tab : 'explore';
}

/**
 * State change for the building panel's Back button: close the building and
 * return to the tab it was opened from.
 * @param {{returnTab?: string|null}} state
 */
export function closeBuildingState({ returnTab }) {
  return {
    selectedBuilding: null,
    highlight: null,
    tab: TABS.includes(returnTab) ? returnTab : 'explore',
  };
}

/**
 * Keeps the older `infoOpen` flag (used by the Info panel) and the Info tab
 * in step. Returns the state change to apply, or null.
 * @param {{tab: string, infoOpen: boolean}} state
 * @param {string[]} changed Keys that just changed.
 */
export function syncInfo({ tab, infoOpen }, changed) {
  const onInfo = tab === 'info';
  if (onInfo === Boolean(infoOpen)) return null;
  if (changed.includes('tab')) return { infoOpen: onInfo };
  if (changed.includes('infoOpen')) return { tab: infoOpen ? 'info' : 'explore' };
  return null;
}

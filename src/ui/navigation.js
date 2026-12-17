/**
 * Main navigation: Explore · Classes · Info. A rail on desktop, a tab bar on
 * phones (the same element, styled by layout.css). Also the one place that
 * decides which panel view is visible.
 */
import { getState, setState, subscribe } from '../state.js';
import { t } from '../i18n/index.js';
import { el } from '../utils/dom.js';
import { syncInfo, TABS, visibleView } from '../utils/views.js';
import { createIcon } from './icons.js';

const ICONS = { explore: 'compass', classes: 'book', rooms: 'door', info: 'info' };
const VIEW_IDS = {
  explore: 'route-view',
  classes: 'classes-view',
  rooms: 'rooms-view',
  info: 'info-view',
  building: 'building-view',
};

/**
 * @param {Object} options
 * @param {HTMLElement} options.container
 * @param {{getSnap: () => string, snapTo: (name: string) => void}} options.sheet
 * @param {MediaQueryList} options.mobileQuery
 */
export function createNavigation({ container, sheet, mobileQuery }) {
  const views = Object.fromEntries(
    Object.entries(VIEW_IDS).map(([name, id]) => [name, document.getElementById(id)]),
  );

  function select(tab, { focus = false } = {}) {
    setState({ tab, selectedBuilding: null, highlight: null });
    // On phones, make sure the newly chosen tab is visible.
    if (mobileQuery.matches && sheet.getSnap() === 'peek') sheet.snapTo('half');
    if (focus) container.querySelector(`[data-tab="${tab}"]`)?.focus();
  }

  function render() {
    const { tab } = getState();
    const list = el(
      'div',
      { class: 'nav-list', role: 'tablist', 'aria-label': t('nav.label') },
      TABS.map((name) =>
        el(
          'button',
          {
            class: 'nav-tab',
            type: 'button',
            role: 'tab',
            id: `tab-${name}`,
            'data-tab': name,
            'aria-controls': VIEW_IDS[name],
            'aria-selected': String(name === tab),
            tabindex: name === tab ? '0' : '-1',
            onClick: () => select(name),
          },
          createIcon(ICONS[name], { size: 22 }),
          el('span', { class: 'nav-label', text: t(`nav.${name}`) }),
        ),
      ),
    );
    // Arrow keys move between tabs (WAI-ARIA tabs pattern).
    list.addEventListener('keydown', (event) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      const index = TABS.indexOf(getState().tab);
      let next = null;
      if (step) next = TABS[(index + step + TABS.length) % TABS.length];
      if (event.key === 'Home') next = TABS[0];
      if (event.key === 'End') next = TABS.at(-1);
      if (!next) return;
      event.preventDefault();
      select(next, { focus: true });
    });
    container.setAttribute('aria-label', t('nav.label'));
    // The brand mark sits at the top of the desktop rail (hidden on phones).
    const mark = document.querySelector('.app-header .brand-icon')?.cloneNode(true);
    container.replaceChildren(...(mark ? [el('div', { class: 'nav-brand' }, mark)] : []), list);
  }

  function showView() {
    const visible = visibleView(getState());
    for (const [name, view] of Object.entries(views)) {
      if (view) view.hidden = name !== visible;
    }
    document.querySelector('.app')?.setAttribute('data-view', visible);
  }

  subscribe((state, changed) => {
    // Keep infoOpen and the Info tab in step (after this change is handled).
    const sync = syncInfo(state, changed);
    if (sync) {
      // Re-check against the state at that moment, in case the tab changed again.
      queueMicrotask(() => {
        const current = syncInfo(getState(), changed);
        if (current) setState(current);
      });
    }
    // Remember where a building was opened from, for its Back button.
    if (
      changed.includes('selectedBuilding') &&
      state.selectedBuilding &&
      !changed.includes('tab')
    ) {
      if (state.returnTab !== state.tab) setState({ returnTab: state.tab });
    }
    if (changed.includes('tab') || changed.includes('lang')) render();
    if (changed.includes('tab') || changed.includes('selectedBuilding')) showView();
  });

  render();
  showView();
}

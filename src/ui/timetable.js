/** Classes tab: a week grid of My Classes and the walks between them. */
import { getState, subscribe } from '../state.js';
import { t } from '../i18n/index.js';
import { el } from '../utils/dom.js';
import { toMinutes } from '../utils/classes.js';
import { buildPrefixTable, parseRoomCode } from '../utils/roomCode.js';
import { transfers } from '../utils/schedule.js';

const DAYS = [1, 2, 3, 4, 5, 6];

/**
 * @param {Object} options
 * @param {(fromId: string, toId: string) => number|null} options.walkMinutes
 * @param {(fromId: string, toId: string) => void} options.showRoute
 */
export function createTimetable({ container, campus, walkMinutes, showRoute }) {
  const prefixes = buildPrefixTable(campus.buildings);
  const buildingOf = (c) => parseRoomCode(c.room, prefixes)?.buildingId ?? c.buildingId ?? null;

  function render() {
    const classes = getState().myClasses.filter((c) => DAYS.includes(c.day));
    if (!classes.length) {
      container.replaceChildren();
      return;
    }
    const first = Math.min(9 * 60, ...classes.map((c) => toMinutes(c.start)));
    const last = Math.max(18 * 60, ...classes.map((c) => toMinutes(c.end)));
    const span = last - first;
    const pos = (c) =>
      `top:${((toMinutes(c.start) - first) / span) * 100}%;height:${((toMinutes(c.end) - toMinutes(c.start)) / span) * 100}%`;
    const grid = el(
      'div',
      { class: 'week' },
      DAYS.map((d) =>
        el(
          'div',
          { class: 'week-day' },
          el('span', { class: 'week-label', text: t(`classes.day.${d}`) }),
          el(
            'div',
            { class: 'week-col' },
            classes
              .filter((c) => c.day === d)
              .map((c) =>
                el(
                  'div',
                  {
                    class: 'week-class',
                    style: pos(c),
                    title: `${c.name} ${c.start}–${c.end} ${c.room}`,
                  },
                  el('span', { class: 'week-time', text: c.start }),
                  el('span', { class: 'week-name', text: c.name }),
                ),
              ),
          ),
        ),
      ),
    );
    const moves = transfers(
      classes.map((c) => ({ ...c, buildingId: buildingOf(c) })),
      walkMinutes,
    );
    container.replaceChildren(
      el('h2', { class: 'card-title', text: t('timetable.title') }),
      grid,
      moves.length
        ? el(
            'section',
            {},
            el('h3', { class: 'section-title', text: t('timetable.transfers') }),
            el(
              'ul',
              { class: 'transfer-list' },
              moves.map((m) =>
                el(
                  'li',
                  {},
                  el(
                    'button',
                    {
                      class: `transfer is-${m.status}`,
                      type: 'button',
                      onClick: () => showRoute(m.from.buildingId, m.to.buildingId),
                    },
                    el('span', {
                      class: 'item-title',
                      text: `${t(`classes.day.${m.from.day}`)} ${m.from.end} → ${m.to.start} · ${m.from.name} → ${m.to.name}`,
                    }),
                    el('span', {
                      class: 'item-meta',
                      text: t('timetable.walk', { walk: m.walk, gap: m.gap }),
                    }),
                    el('span', { class: 'transfer-status', text: t(`timetable.${m.status}`) }),
                  ),
                ),
              ),
            ),
          )
        : '',
    );
  }

  subscribe((state, changed) => {
    if (changed.includes('myClasses') || changed.includes('lang')) render();
  });
  render();
}

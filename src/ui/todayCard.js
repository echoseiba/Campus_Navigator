/**
 * Top of the Explore tab: today's date, where we are in the semester, and
 * the next class from My Classes with a button to walk there.
 */
import { getState, subscribe } from '../state.js';
import { localize, t } from '../i18n/index.js';
import { el } from '../utils/dom.js';
import { now } from '../utils/clock.js';
import { nextClass } from '../utils/classes.js';
import { buildPrefixTable, parseRoomCode } from '../utils/roomCode.js';
import { semesterPhase, semesterStatus } from '../utils/semester.js';
import { createIcon } from './icons.js';
import { plate } from './plate.js';

/**
 * @param {Object} options
 * @param {HTMLElement} options.container
 * @param {object} options.campus
 * @param {(buildingId: string, room: object) => void} options.routeTo
 */
export function createTodayCard({ container, campus, routeTo }) {
  const buildingsById = new Map(campus.buildings.map((b) => [b.id, b]));
  const prefixes = buildPrefixTable(campus.buildings);

  function dateLine(date) {
    return new Intl.DateTimeFormat(getState().lang === 'ko' ? 'ko-KR' : 'en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      timeZone: 'Asia/Seoul',
    }).format(date);
  }

  function nextClassCard(date) {
    const next = nextClass(getState().myClasses, date);
    if (!next) return null;
    const { item } = next;
    const parsed =
      parseRoomCode(item.room, prefixes) ??
      (item.buildingId ? { buildingId: item.buildingId, floorLabel: null } : null);
    const building = parsed && buildingsById.get(parsed.buildingId);
    const when = next.ongoing
      ? t('classes.now')
      : next.daysAhead === 0
        ? t('classes.inMinutes', {
            time:
              next.minutesUntil < 60
                ? t('classes.minutes', { n: next.minutesUntil })
                : t('classes.hours', { n: Math.round(next.minutesUntil / 6) / 10 }),
          })
        : t(`classes.day.${item.day}`);
    return el(
      'section',
      { class: 'next-class-card', 'aria-label': t('classes.next') },
      el(
        'div',
        { class: 'next-class-top' },
        el('span', { class: 'next-class-when', text: `${t('classes.next')} · ${when}` }),
        el('span', { class: 'next-class-time', text: `${item.start}–${item.end}` }),
      ),
      el('p', { class: 'next-class-name', text: item.name }),
      el(
        'div',
        { class: 'next-class-place' },
        plate(building),
        el('span', {
          text: building
            ? `${localize(building.name)} · ${item.room}${parsed.floorLabel ? ` · ${parsed.floorLabel}` : ''}`
            : item.room,
        }),
        parsed
          ? el(
              'button',
              {
                class: 'btn btn-on-navy btn-sm',
                type: 'button',
                onClick: () => routeTo(parsed.buildingId, parsed),
              },
              createIcon('walk', { size: 16 }),
              getState().from ? t('classes.route') : t('classes.show'),
            )
          : null,
      ),
    );
  }

  function render() {
    const date = now();
    const status = semesterStatus(semesterPhase(getState().semesters, date), t, localize);
    container.replaceChildren(
      el(
        'header',
        { class: 'today' },
        el('p', { class: 'today-date', text: dateLine(date) }),
        status ? el('p', { class: 'today-status', text: status }) : null,
      ),
      nextClassCard(date) ?? '',
    );
  }

  subscribe((state, changed) => {
    if (['lang', 'semesters', 'myClasses', 'from'].some((key) => changed.includes(key))) render();
  });
  // Keep "in 20 min" and the date current while the page stays open.
  setInterval(render, 60_000);
  render();
}

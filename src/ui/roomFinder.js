/** Rooms tab: classrooms with no class at a chosen day and time. */
import { getState, subscribe } from '../state.js';
import { localize, t } from '../i18n/index.js';
import { el } from '../utils/dom.js';
import { now } from '../utils/clock.js';
import { toMinutes } from '../utils/classes.js';
import { freeRooms, roomIndex } from '../utils/schedule.js';
import { seoulClock, semesterPhase } from '../utils/semester.js';
import { plate } from './plate.js';

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const LIMIT = 40;

export function createRoomFinder({ container, campus, openBuilding }) {
  const buildingsById = new Map(campus.buildings.map((b) => [b.id, b]));
  const clock = seoulClock(now());
  let day = clock.day;
  let time = `${String(Math.floor(clock.minute / 60)).padStart(2, '0')}:${String(clock.minute % 60).padStart(2, '0')}`;
  let buildingId = '';
  let index = roomIndex(getState().courses);

  function notice() {
    const { courses, courseSemester, semesters } = getState();
    if (!courses.length) return t('rooms.noData');
    if (courseSemester && !courseSemester.current) {
      const s = semesters.find((x) => x.id === courseSemester.id);
      return t('rooms.notCurrent', { semester: s ? localize(s.name) : courseSemester.id });
    }
    return semesterPhase(semesters, now()).phase === 'vacation' ? t('rooms.vacation') : null;
  }

  function results() {
    const minute = toMinutes(time);
    if (minute === null || !getState().courses.length) return null;
    const rooms = freeRooms(index, { day, minute, buildingId: buildingId || null });
    if (!rooms.length) return el('p', { class: 'muted', text: t('rooms.none') });
    return el(
      'ul',
      { class: 'room-results' },
      rooms.slice(0, LIMIT).map((r) => {
        const b = buildingsById.get(r.buildingId);
        return el(
          'li',
          {},
          el(
            'button',
            { class: 'room-result', type: 'button', onClick: () => openBuilding(r.buildingId) },
            plate(b),
            el('span', { class: 'item-title', text: r.room }),
            el('span', {
              class: 'item-meta',
              text: r.freeUntil ? t('rooms.until', { time: r.freeUntil }) : t('rooms.restOfDay'),
            }),
          ),
        );
      }),
    );
  }

  function render() {
    const field = (label, input) =>
      el('label', { class: 'field' }, el('span', { text: label }), input);
    const daySelect = el(
      'select',
      { class: 'input', onChange: (e) => ((day = Number(e.target.value)), render()) },
      DAYS.map((d) =>
        el('option', {
          value: String(d),
          selected: d === day ? '' : null,
          text: t(`classes.day.${d}`),
        }),
      ),
    );
    const timeInput = el('input', {
      class: 'input',
      type: 'time',
      value: time,
      onChange: (e) => ((time = e.target.value), render()),
    });
    const ids = [...new Set([...index.values()].map((r) => r.buildingId))];
    const buildingSelect = el(
      'select',
      { class: 'input', onChange: (e) => ((buildingId = e.target.value), render()) },
      el('option', { value: '', text: t('rooms.all') }),
      ids
        .map((id) => buildingsById.get(id))
        .filter(Boolean)
        .map((b) =>
          el('option', {
            value: b.id,
            selected: b.id === buildingId ? '' : null,
            text: localize(b.name),
          }),
        ),
    );
    const note = notice();
    container.replaceChildren(
      el('h2', { class: 'card-title', text: t('rooms.title') }),
      el('p', { class: 'muted', text: t('rooms.hint') }),
      note ? el('p', { class: 'notice', text: note }) : '',
      el(
        'div',
        { class: 'field-row' },
        field(t('rooms.day'), daySelect),
        field(t('rooms.time'), timeInput),
      ),
      field(t('rooms.building'), buildingSelect),
      results() ?? '',
    );
  }

  subscribe((state, changed) => {
    if (changed.includes('courses')) index = roomIndex(state.courses);
    if (['courses', 'lang', 'courseSemester'].some((k) => changed.includes(k))) render();
  });
  render();
}

import { getState, setState, subscribe } from '../state.js';
import { localize, t } from '../i18n/index.js';
import { el } from '../utils/dom.js';
import { buildPrefixTable, parseRoomCode } from '../utils/roomCode.js';
import { loadClasses, saveClasses, sortClasses, validateClass } from '../utils/classes.js';
import { createIcon } from './icons.js';
import { showToast } from './toast.js';

/** Days in form order (Monday first); values match Date#getDay. */
const DAYS = [1, 2, 3, 4, 5, 6, 0];

/**
 * @param {Object} options
 * @param {HTMLElement} options.container
 * @param {object} options.campus
 * @param {(buildingId: string, room: object) => void} options.openRoom Open the building at that room.
 */
export function createMyClasses({ container, campus, openRoom }) {
  const buildingsById = new Map(campus.buildings.map((b) => [b.id, b]));
  const prefixes = buildPrefixTable(campus.buildings);
  let classes = loadClasses();
  let formOpen = false;
  let open = true; // it has its own tab now

  // Catalog rooms such as "하-224" carry their building from the course build.
  const parse = (room, item) =>
    parseRoomCode(room, prefixes) ??
    (item?.buildingId ? { buildingId: item.buildingId, room: null, floorLabel: null } : null);

  function placeText(item) {
    const parsed = parse(item.room, item);
    const building = parsed && buildingsById.get(parsed.buildingId);
    return building
      ? `${item.room} · ${localize(building.name)}${parsed.floorLabel ? ` · ${parsed.floorLabel}` : ''}`
      : item.room;
  }

  function when(item) {
    return `${t(`classes.day.${item.day}`)} ${item.start}–${item.end}`;
  }

  function persist(next) {
    classes = sortClasses(next);
    if (!saveClasses(classes)) showToast(t('classes.notSaved'), { type: 'error' });
    setState({ myClasses: classes });
    render();
  }

  function list() {
    if (classes.length === 0) {
      return el('p', { class: 'muted', text: t('classes.empty') });
    }
    return el(
      'ul',
      { class: 'class-list' },
      classes.map((item) => {
        const parsed = parse(item.room, item);
        return el(
          'li',
          { class: 'class-item' },
          el(
            'button',
            {
              class: 'class-open',
              type: 'button',
              disabled: parsed ? null : '',
              onClick: () => parsed && openRoom(parsed.buildingId, parsed),
            },
            el('span', { class: 'item-title', text: item.name }),
            el('span', { class: 'item-meta', text: `${when(item)} · ${placeText(item)}` }),
            parsed
              ? null
              : el('span', { class: 'item-meta is-warning', text: t('classes.unknownRoom') }),
          ),
          el(
            'button',
            {
              class: 'icon-btn',
              type: 'button',
              'aria-label': t('classes.remove', { name: item.name }),
              title: t('classes.remove', { name: item.name }),
              onClick: () => persist(classes.filter((c) => c.id !== item.id)),
            },
            createIcon('trash', { size: 16 }),
          ),
        );
      }),
    );
  }

  function form() {
    const roomHint = el('span', { class: 'field-hint', 'aria-live': 'polite' });
    const errors = el('p', { class: 'field-error', role: 'alert', hidden: '' });
    const field = (label, input) =>
      el('label', { class: 'field' }, el('span', { text: label }), input);
    const name = el('input', { class: 'input', name: 'name', autocomplete: 'off', required: '' });
    const room = el('input', {
      class: 'input',
      name: 'room',
      autocomplete: 'off',
      placeholder: t('classes.roomPlaceholder'),
      required: '',
      onInput: () => {
        const parsed = parse(room.value);
        const building = parsed && buildingsById.get(parsed.buildingId);
        roomHint.textContent = !room.value.trim()
          ? t('classes.roomHelp')
          : building
            ? `✓ ${localize(building.name)}${parsed.floorLabel ? ` · ${parsed.floorLabel}` : ''}`
            : t('classes.unknownRoom');
        roomHint.classList.toggle('is-warning', Boolean(room.value.trim() && !building));
      },
    });
    roomHint.textContent = t('classes.roomHelp');
    const day = el(
      'select',
      { class: 'input', name: 'day' },
      DAYS.map((d) => el('option', { value: String(d), text: t(`classes.day.${d}`) })),
    );
    const start = el('input', { class: 'input', type: 'time', name: 'start', value: '09:00' });
    const end = el('input', { class: 'input', type: 'time', name: 'end', value: '10:15' });

    return el(
      'form',
      {
        class: 'class-form',
        onSubmit: (event) => {
          event.preventDefault();
          const item = {
            id: `c${Date.now().toString(36)}`,
            name: name.value.trim(),
            room: room.value.trim(),
            day: Number(day.value),
            start: start.value,
            end: end.value,
          };
          const problems = validateClass(item);
          if (problems.length) {
            errors.textContent = problems.map((key) => t(key)).join(' ');
            errors.hidden = false;
            return;
          }
          formOpen = false;
          persist([...classes, item]);
          showToast(t('classes.added', { name: item.name }), { type: 'success' });
        },
      },
      field(t('classes.name'), name),
      el('label', { class: 'field' }, el('span', { text: t('classes.room') }), room, roomHint),
      el(
        'div',
        { class: 'field-row' },
        field(t('classes.dayLabel'), day),
        field(t('classes.start'), start),
        field(t('classes.end'), end),
      ),
      errors,
      el(
        'div',
        { class: 'form-actions' },
        el(
          'button',
          {
            class: 'btn btn-secondary btn-sm',
            type: 'button',
            onClick: () => {
              formOpen = false;
              render();
            },
          },
          t('classes.cancel'),
        ),
        el('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, t('classes.save')),
      ),
      el('p', { class: 'field-hint', text: t('classes.privacy') }),
    );
  }

  /** Search this semester's catalog and add a course's meetings in one go. */
  function catalogSearch() {
    const results = el('ul', { class: 'catalog-results' });
    const input = el('input', {
      class: 'input',
      type: 'search',
      placeholder: t('classes.catalogPlaceholder'),
      'aria-label': t('classes.fromCatalog'),
      onInput: () => {
        const q = input.value.trim().toLowerCase().replace(/\s+/g, '');
        if (q.length < 2) return results.replaceChildren();
        const hits = getState()
          .courses.filter((c) =>
            [c.id, c.name?.ko, c.professor].some((v) =>
              v?.toLowerCase().replace(/\s+/g, '').includes(q),
            ),
          )
          .filter((c) => c.meetings.length)
          .slice(0, 8);
        results.replaceChildren(
          ...(hits.length
            ? hits.map((c) =>
                el(
                  'li',
                  {},
                  el(
                    'button',
                    { class: 'catalog-hit', type: 'button', onClick: () => addCourse(c) },
                    el('span', { class: 'item-title', text: `${c.name.ko} · ${c.id}` }),
                    el('span', {
                      class: 'item-meta',
                      text: [
                        c.professor,
                        ...c.meetings.map((m) => `${t(`classes.day.${m.day}`)} ${m.start}`),
                      ]
                        .filter(Boolean)
                        .join(' · '),
                    }),
                  ),
                ),
              )
            : [el('li', { class: 'muted', text: t('classes.catalogNone') })]),
        );
      },
    });
    return el(
      'div',
      { class: 'catalog-search' },
      el('span', { class: 'field-label', text: t('classes.fromCatalog') }),
      input,
      results,
    );
  }

  function addCourse(course) {
    const semester = getState().courseSemester?.id ?? null;
    const items = course.meetings.map((m, i) => ({
      id: `c${Date.now().toString(36)}${i}`,
      name: course.name.ko,
      room: m.room ?? '',
      buildingId: m.buildingId ?? null,
      day: m.day,
      start: m.start,
      end: m.end,
      course: course.id,
      semester,
    }));
    persist([...classes.filter((c) => c.course !== course.id), ...items.filter((x) => x.room)]);
    showToast(t('classes.added', { name: course.name.ko }), { type: 'success' });
  }

  function render() {
    const details = el(
      'details',
      {
        class: 'my-classes',
        open: open ? '' : null,
        onToggle: (event) => {
          open = event.currentTarget.open;
        },
      },
      el(
        'summary',
        { class: 'my-classes-summary' },
        createIcon('book', { size: 18 }),
        el('span', { text: t('classes.title') }),
        classes.length
          ? el('span', { class: 'building-list-count', text: String(classes.length) })
          : null,
      ),
      list(),
      getState().courses.length ? catalogSearch() : null,
      formOpen
        ? form()
        : el(
            'button',
            {
              class: 'btn btn-ghost btn-sm class-add',
              type: 'button',
              onClick: () => {
                formOpen = true;
                open = true;
                render();
                container.querySelector('.class-form input')?.focus();
              },
            },
            createIcon('plus', { size: 16 }),
            t('classes.add'),
          ),
    );
    container.replaceChildren(details);
  }

  subscribe((state, changed) => {
    if (changed.includes('lang') || changed.includes('courses')) render();
  });

  // The Explore tab's "next class" card reads the list from the state.
  setState({ myClasses: classes });
  render();
}

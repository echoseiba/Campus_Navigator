/** Building panel */
import { getState, setState, subscribe } from '../state.js';
import { getLanguage, localize, t } from '../i18n/index.js';
import { el } from '../utils/dom.js';
import { resolveAssetUrl } from '../map/renderMap.js';
import { createIcon } from './icons.js';
import { reportUrl } from '../config.js';
import { describeHours } from '../utils/hours.js';
import { semesterPhase, seoulClock } from '../utils/semester.js';
import { buildingLoad } from '../utils/schedule.js';
import { now } from '../utils/clock.js';
import { coursesInBuilding, formatMeeting } from '../utils/courses.js';
import { closeBuildingState } from '../utils/views.js';
import { plate } from './plate.js';

/**
 * @param {Object} options
 * @param {HTMLElement} options.container   The building view element.
 * @param {object} options.campus
 * @param {{ startHere: (id: string) => void, goHere: (id: string) => void, zoomTo: (id: string) => void }} options.actions
 */
export function createBuildingPanel({ container, campus, actions }) {
  const buildings = new Map(campus.buildings.map((b) => [b.id, b]));
  let renderedId = null;

  function close() {
    const hadFocus = container.contains(document.activeElement);
    setState(closeBuildingState(getState()));
    // Don't leave keyboard focus on a removed element.
    if (hadFocus) document.getElementById('sheet-content')?.focus({ preventScroll: true });
  }

  function isHighlighted(type, value) {
    const { highlight } = getState();
    return highlight?.type === type && highlight.value === String(value);
  }

  function render(focusHeading) {
    const { selectedBuilding } = getState();
    const building = buildings.get(selectedBuilding);
    renderedId = building?.id ?? null;
    if (!building) {
      container.replaceChildren();
      return;
    }

    const lang = getLanguage();
    const otherLang = lang === 'en' ? 'ko' : 'en';
    const category = building.category ?? 'other';
    const otherName = building.name?.[otherLang];

    const heading = el('h2', {
      class: 'building-name',
      id: 'building-name',
      tabindex: '-1',
      text: localize(building.name),
    });

    // The building's number plate (like the sign on the building) overlaps
    // the photo's lower edge; the name and category sit beside it.
    const numberPlate = plate(building, { size: 'lg' });
    if (numberPlate) {
      numberPlate.removeAttribute('aria-hidden');
      numberPlate.setAttribute('role', 'img');
      numberPlate.setAttribute('aria-label', t('building.number', { number: building.number }));
    }
    const header = el(
      'header',
      { class: `building-header${numberPlate ? ' has-plate' : ''}` },
      numberPlate,
      el(
        'div',
        { class: 'building-title' },
        heading,
        otherName && otherName !== localize(building.name)
          ? el('p', { class: 'building-alt-name', lang: otherLang, text: otherName })
          : null,
        el(
          'p',
          { class: 'building-category', 'data-category': category },
          t(`category.${category}`),
          building.categoryStatus && building.categoryStatus !== 'verified'
            ? statusTag(building.categoryStatus)
            : null,
        ),
      ),
    );

    const photo = photoGallery(building, category);

    const buttons = el(
      'div',
      { class: 'building-actions' },
      el(
        'button',
        {
          class: 'btn btn-secondary',
          type: 'button',
          onClick: () => actions.startHere(building.id),
        },
        el('span', { class: 'route-dot is-start', 'aria-hidden': 'true', text: 'A' }),
        t('building.startHere'),
      ),
      el(
        'button',
        { class: 'btn btn-primary', type: 'button', onClick: () => actions.goHere(building.id) },
        el('span', { class: 'route-dot is-end', 'aria-hidden': 'true', text: 'B' }),
        t('building.goHere'),
      ),
      el(
        'button',
        {
          class: 'icon-btn building-zoom',
          type: 'button',
          'aria-label': t('building.zoom'),
          title: t('building.zoom'),
          onClick: () => actions.zoomTo(building.id),
        },
        createIcon('target'),
      ),
    );

    const roomCard = roomCodeCard(building);
    const floors = floorsAbove(building);
    const hours = hoursText(building);
    const facts = el(
      'dl',
      { class: 'facts' },
      building.kind === 'area'
        ? null
        : fact(
            'building',
            t('building.floors'),
            floors ? t('building.floorsValue', { n: floors }) : t('status.unknown'),
            building.floors?.status,
          ),
      fact(
        'clock',
        t('building.hours'),
        hours || t('status.unknown'),
        hours ? building.openingHours?.status : 'unknown',
      ),
    );

    const sections = [];

    if (localize(building.description)) {
      sections.push(
        section(
          t('building.about'),
          el('p', { class: 'building-description', text: localize(building.description) }),
        ),
      );
    }

    if (building.departments?.length) {
      sections.push(
        section(
          t('building.departments'),
          el(
            'ul',
            { class: 'item-list' },
            building.departments.map((department, i) =>
              el(
                'li',
                {
                  class: `item item-rich${isHighlighted('department', i) ? ' is-highlighted' : ''}`,
                },
                createIcon('users', { size: 16 }),
                el(
                  'div',
                  { class: 'item-body' },
                  department.url
                    ? el('a', {
                        class: 'item-title',
                        href: department.url,
                        target: '_blank',
                        rel: 'noopener',
                        text: localize(department),
                      })
                    : el('span', { class: 'item-title', text: localize(department) }),
                  el('span', {
                    class: 'item-meta',
                    text: [department.floorLabel, localize(department.office), department.phone]
                      .filter(Boolean)
                      .join(' · '),
                  }),
                ),
              ),
            ),
          ),
        ),
      );
    }

    if (building.floorDirectory?.length) {
      sections.push(
        section(
          t('building.directory'),
          el(
            'div',
            { class: 'floor-directory' },
            building.floorDirectory.map((floor, f) =>
              el(
                'div',
                { class: 'floor' },
                el('span', { class: 'floor-label', text: floor.floor ?? '?' }),
                el(
                  'ul',
                  { class: 'floor-items' },
                  floor.items.map((item, i) =>
                    el(
                      'li',
                      {
                        class: `floor-item${isHighlighted('directory', `${f}:${i}`) ? ' is-highlighted' : ''}`,
                      },
                      el('span', { class: 'item-title', text: localize(item) }),
                      el('span', {
                        class: 'item-meta',
                        text: [localize(item.room), item.phone].filter(Boolean).join(' · '),
                      }),
                      hoursLine(item.hours),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    if (building.amenities) sections.push(amenitiesSection(building.amenities));

    if (building.rooms?.length) {
      sections.push(
        section(
          t('building.rooms'),
          el(
            'ul',
            { class: 'chip-list' },
            building.rooms.map((room) =>
              el(
                'li',
                { class: `chip room-chip${isHighlighted('room', room) ? ' is-highlighted' : ''}` },
                room,
              ),
            ),
          ),
        ),
      );
    }

    const classesSection = coursesSection(building);
    if (classesSection) sections.push(classesSection);

    if (building.sources?.length) sections.push(sourcesSection(building));
    sections.push(footer(building));

    container.replaceChildren(
      el(
        'article',
        { class: 'building-panel', 'aria-labelledby': 'building-name' },
        el(
          'button',
          { class: 'btn btn-ghost btn-sm building-back', type: 'button', onClick: close },
          createIcon('back', { size: 16 }),
          t('building.back'),
        ),
        photo,
        header,
        facts.childElementCount ? facts : null,
        occupancyLine(building),
        roomCard,
        ...sections,
        // Start/Go stay in reach while scrolling the details.
        buttons,
      ),
    );

    if (focusHeading) heading.focus({ preventScroll: true });
    container.closest('.sheet-content')?.scrollTo({ top: 0 });
    // Bring the highlighted search result into view.
    requestAnimationFrame(() => {
      container
        .querySelector('.is-highlighted')
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  /**
   * Classes from the semester catalog: how many are held here, and the course
   * the panel was opened for (from search), with its meetings.
   */
  function coursesSection(building) {
    const { courses, courseSemester, semesters, highlight } = getState();
    const here = coursesInBuilding(courses, building.id);
    if (!here.length || !courseSemester) return null;
    const semester = semesters.find((s) => s.id === courseSemester.id);
    const count = el('p', {
      class: 'muted',
      text: [
        t('building.classesCount', {
          n: here.length,
          semester: semester ? localize(semester.name) : courseSemester.id,
        }),
        courseSemester.current ? null : t('building.notCurrentSemester'),
      ]
        .filter(Boolean)
        .join(' '),
    });
    const course =
      highlight?.type === 'course' ? here.find((c) => c.id === highlight.value) : null;
    const card = course
      ? el(
          'ul',
          { class: 'course-list' },
          el(
            'li',
            { class: 'course is-highlighted' },
            el('span', { class: 'course-code', text: course.id }),
            el('span', { class: 'course-name', text: localize(course.name) }),
            course.professor
              ? el('span', { class: 'course-room', text: course.professor })
              : null,
            ...course.meetings.map((m) =>
              el('span', { class: 'course-room', text: formatMeeting(m, t) }),
            ),
          ),
        )
      : null;
    return section(t('building.classes'), card, count);
  }

  /** "12 classes in session now · quieter after 15:00", during the semester only. */
  function occupancyLine(building) {
    const { courses, courseSemester, semesters } = getState();
    if (!courseSemester?.current || !courses.length) return null;
    const date = now();
    if (!['classes', 'exams'].includes(semesterPhase(semesters, date).phase)) return null;
    const load = buildingLoad(courses, building.id, seoulClock(date));
    if (!load.now) return null;
    const parts = [t('occupancy.now', { n: load.now })];
    if (load.quieterAt) parts.push(t('occupancy.quieter', { time: load.quieterAt }));
    return el('p', { class: 'occupancy', text: parts.join(' · ') });
  }

  /** A room found by its code ("2남 212호"): wing, floor and how to find it. */
  function roomCodeCard(building) {
    const { highlight } = getState();
    if (highlight?.type !== 'roomCode') return null;
    let room;
    try {
      room = JSON.parse(highlight.value);
    } catch {
      return null;
    }
    if (room.buildingId !== building.id) return null;
    const facts = [
      room.wing ? t(`room.wing.${room.wing}`) : null,
      room.floorLabel ? t('room.floor', { floor: room.floorLabel }) : null,
    ].filter(Boolean);
    return el(
      'div',
      { class: 'room-card is-highlighted', role: 'status' },
      createIcon('door', { size: 20 }),
      el(
        'div',
        { class: 'item-body' },
        el('span', { class: 'item-title', text: t('room.title', { room: room.room }) }),
        facts.length ? el('span', { class: 'item-meta', text: facts.join(' · ') }) : null,
        el('span', { class: 'item-meta', text: t('room.howTo') }),
      ),
    );
  }

  function fact(icon, label, value, status) {
    return el(
      'div',
      { class: 'fact' },
      el('dt', {}, createIcon(icon, { size: 16 }), label),
      status === 'unknown'
        ? el('dd', { class: 'is-unknown', text: t('status.unknown') })
        : el('dd', {}, value, status && status !== 'verified' ? statusTag(status) : null),
    );
  }

  function amenitiesSection(amenities) {
    const known = [];
    const unknown = [];
    for (const key of AMENITY_ORDER) {
      const amenity = amenities[key];
      if (!amenity) continue;
      const detail = amenityDetail(key, amenity);
      if (amenity.status === 'unknown' || detail === null) unknown.push(key);
      else known.push({ key, amenity, detail });
    }
    return section(
      t('building.amenities'),
      known.length
        ? el(
            'ul',
            { class: 'item-list' },
            known.map(({ key, amenity, detail }) =>
              el(
                'li',
                {
                  class: `item item-rich${isHighlighted('amenity', key) ? ' is-highlighted' : ''}`,
                },
                createIcon(AMENITY_ICONS[key], { size: 16 }),
                el(
                  'div',
                  { class: 'item-body' },
                  el(
                    'span',
                    { class: 'item-title' },
                    t(`amenity.${key}`),
                    amenity.status !== 'verified' ? statusTag(amenity.status) : null,
                  ),
                  ...detail.map((line) => el('span', { class: 'item-meta', text: line })),
                ),
              ),
            ),
          )
        : null,
      unknown.length
        ? el('p', {
            class: 'muted unverified',
            text: t('building.unverified', {
              list: unknown.map((key) => t(`amenity.${key}`)).join(', '),
            }),
          })
        : null,
    );
  }

  function sourcesSection(building) {
    const titles = new Map((campus.meta.sources ?? []).map((s) => [s.url, s.title]));
    const byUrl = new Map();
    for (const source of building.sources) {
      if (!byUrl.has(source.url)) byUrl.set(source.url, { ...source, fields: [] });
      byUrl.get(source.url).fields.push(source.field);
    }
    return el(
      'details',
      { class: 'building-sources' },
      el('summary', { text: t('building.sources', { n: byUrl.size }) }),
      el(
        'ul',
        {},
        [...byUrl.values()].map((source) =>
          el(
            'li',
            {},
            el('a', {
              href: source.url,
              target: '_blank',
              rel: 'noopener',
              text: titles.get(source.url) ?? source.url.replace(/^https?:\/\//, ''),
            }),
            el('span', {
              class: 'item-meta',
              text: t('building.sourceMeta', {
                fields: source.fields.join(', '),
                date: source.retrieved,
              }),
            }),
          ),
        ),
      ),
      building.osmNote ? el('p', { class: 'item-meta', text: building.osmNote }) : null,
    );
  }

  /** "Last verified" and the "Report a mistake" link. */
  function footer(building) {
    return el(
      'div',
      { class: 'building-footer' },
      el('span', {
        class: 'muted',
        text: building.lastVerified
          ? t('building.lastVerified', { date: building.lastVerified })
          : t('building.notVerifiedOnSite'),
      }),
      el(
        'a',
        {
          class: 'report-link',
          href: reportUrl(
            t('report.subjectBuilding', { name: building.name.en, id: building.id }),
            reportBody(building),
          ),
          target: '_blank',
          rel: 'noopener',
        },
        createIcon('flag', { size: 14 }),
        t('report.link'),
      ),
    );
  }

  /** Pre-filled report: a short template plus the current data for reference. */
  function reportBody(building) {
    const amenities = Object.entries(building.amenities ?? {})
      .map(([key, value]) => `${key}: ${value.status}`)
      .join(', ');
    const entrances = (building.entrances ?? []).map((id) => {
      const node = campus.nodes.find((n) => n.id === id);
      return `${id} (${node?.status ?? '?'})`;
    });
    return [
      `**Building:** ${building.name.en} / ${building.name.ko} (\`${building.id}\`${building.number ? `, no. ${building.number}` : ''})`,
      '',
      '**What is wrong?**',
      '',
      '',
      '**What should it be? (a source or photo helps)**',
      '',
      '',
      '---',
      'Current data, for reference:',
      `- Category: ${building.category} (${building.categoryStatus ?? '?'})`,
      `- Floors: ${building.floors?.above ?? '?'} (${building.floors?.status ?? '?'})`,
      `- Departments: ${(building.departments ?? []).map((d) => `${d.en} ${d.office?.ko ?? ''}`.trim()).join('; ') || 'none'}`,
      `- Amenities: ${amenities}`,
      `- Entrances: ${entrances.join(', ') || 'none'}`,
      `- Data updated: ${campus.meta.dataUpdated ?? '?'}`,
      `- Page: ${window.location.origin}${window.location.pathname}`,
    ].join('\n');
  }

  function section(title, ...content) {
    return el(
      'section',
      { class: 'building-section' },
      el('h3', { class: 'section-title', text: title }),
      ...content,
    );
  }

  subscribe((state, changed) => {
    if (changed.includes('selectedBuilding')) {
      render(Boolean(state.selectedBuilding) && state.selectedBuilding !== renderedId);
    } else if (
      renderedId &&
      (changed.includes('lang') || changed.includes('highlight') || changed.includes('courses'))
    ) {
      render(false);
    }
  });

  // Escape closes the panel.
  container.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });

  return { close };
}

/** Amenities in display order, with their icons. */
const AMENITY_ORDER = [
  'wifi',
  'food',
  'atm',
  'studySpace',
  'printers',
  'restrooms',
  'elevator',
  'accessibleEntrance',
  'waterFountain',
  'vending',
  'lockers',
];
const AMENITY_ICONS = {
  wifi: 'wifi',
  food: 'restaurant',
  atm: 'atm',
  studySpace: 'lounge',
  printers: 'printer',
  restrooms: 'restroom',
  elevator: 'elevator',
  accessibleEntrance: 'door',
  waterFountain: 'water',
  vending: 'convenience_store',
  lockers: 'lockers',
};

/**
 * Detail lines for a known amenity, or null when nothing is known.
 * @param {string} key
 * @param {object} amenity
 * @returns {string[]|null}
 */
function amenityDetail(key, amenity) {
  if (key === 'wifi') {
    if (amenity.available === null) return null;
    if (!amenity.available) return [t('amenity.none')];
    return [[amenity.networks?.join(', '), localize(amenity.note)].filter(Boolean).join(' · ')];
  }
  if (key === 'food') {
    if (!amenity.places?.length) return null;
    return amenity.places.map((place) =>
      [
        localize(place),
        ...(place.hours ?? []).map((h) => `${localize(h)} ${h.time}`),
        place.status === 'osm' ? t('status.osm') : null,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }
  if (key === 'restrooms') {
    if (!amenity.floors?.length) return null;
    return [amenity.floors.join(', ')];
  }
  if ('available' in amenity) {
    if (amenity.available === null) return null;
    return [amenity.available ? t('amenity.yes') : t('amenity.none')];
  }
  if (!amenity.locations?.length) return null;
  return amenity.locations.map((location) => localize(location));
}

/**
 * A small label for data that is not confirmed by an official source.
 * @param {'verified'|'osm'|'estimated'|'unknown'} status
 */
function statusTag(status) {
  if (status === 'osm' || status === 'estimated') {
    // Shown normally, with a subtle info icon explaining where it comes from.
    const hint = t(`status.${status}Hint`);
    return el(
      'span',
      { class: 'status-info', 'data-status': status, title: hint, 'aria-label': hint, role: 'img' },
      createIcon('info', { size: 13 }),
    );
  }
  return el('span', { class: 'status-tag', 'data-status': status, text: t(`status.${status}`) });
}

/**
 * The building photo with its credit line, or, when there is no photo yet, a
 * fallback card in the category color with the building number and name.
 */
function photoBlock(building, category, photo = building.photo) {
  const src = typeof photo === 'string' ? photo : photo?.src;
  if (!src) {
    return el(
      'div',
      {
        class: 'building-photo is-placeholder',
        'data-category': category,
        role: 'img',
        'aria-label': `${localize(building.name)} — ${t('building.photo')}`,
      },
      el(
        'div',
        { class: 'placeholder-art', 'aria-hidden': 'true' },
        createIcon('building', { size: 40, strokeWidth: 1.4 }),
        building.number ? el('span', { class: 'placeholder-number', text: building.number }) : null,
      ),
      el(
        'div',
        { class: 'placeholder-text', 'aria-hidden': 'true' },
        el('span', { class: 'placeholder-name', text: localize(building.name) }),
        el('span', { class: 'placeholder-note', text: t('building.photo') }),
      ),
    );
  }
  const small = photo?.width && photo.width < 300;
  const credit = photo?.author
    ? el(
        'figcaption',
        { class: 'photo-credit' },
        `${t('building.photoBy')} `,
        photo.sourceUrl
          ? el('a', {
              href: photo.sourceUrl,
              target: '_blank',
              rel: 'noopener',
              text: photo.author,
            })
          : photo.author === 'own work'
            ? t('building.ownWork')
            : photo.author,
        photo.license ? ' · ' : null,
        photo.license
          ? photo.licenseUrl
            ? el('a', {
                href: photo.licenseUrl,
                target: '_blank',
                rel: 'noopener license',
                text: photo.license,
              })
            : photo.license
          : null,
      )
    : null;
  return el(
    'figure',
    { class: 'building-figure' },
    el('img', {
      class: `building-photo${small ? ' is-small' : ''}`,
      src: resolveAssetUrl(src),
      ...(photo?.thumb && !small
        ? {
            srcset: `${resolveAssetUrl(photo.thumb)} 400w, ${resolveAssetUrl(src)} 1200w`,
            sizes: '(max-width: 899.98px) 100vw, 340px',
          }
        : {}),
      alt: localize(building.name),
      loading: 'lazy',
      decoding: 'async',
      ...(photo?.width ? { width: photo.width, height: photo.height } : {}),
    }),
    credit,
  );
}

/** Floors above ground, from the current ({above, …}) or older (number) schema. */
function floorsAbove(building) {
  const floors = building.floors;
  return typeof floors === 'object' && floors !== null ? floors.above : floors;
}

/** Opening hours text, from the current ({text, status}) or older ({en, ko}) schema. */
function hoursText(building) {
  const hours = building.openingHours;
  if (!hours) return '';
  return 'status' in hours ? localize(hours.text) : localize(hours);
}

/** Office hours for today's semester phase, or null when there are none. */
function hoursLine(hours) {
  const text = describeHours(hours, semesterPhase(getState().semesters, now()).phase, t, localize);
  return text ? el('span', { class: 'item-meta', text }) : null;
}

/**
 * One photo, or a swipeable gallery when the building has several: a
 * scroll-snap strip with a "1 / 3" counter, previous/next buttons and ←/→ keys.
 */
function photoGallery(building, category) {
  const photos = (building.photos ?? [building.photo]).filter((p) => p && (p.src || typeof p === 'string'));
  if (photos.length <= 1) return photoBlock(building, category, photos[0] ?? building.photo);
  const counter = el('span', { class: 'gallery-count', 'aria-live': 'polite' });
  const track = el(
    'div',
    { class: 'gallery-track', tabindex: '0', 'aria-label': t('building.photo') },
    photos.map((p) => photoBlock(building, category, p)),
  );
  const current = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  const update = () => {
    counter.textContent = t('building.photoCount', { n: current() + 1, total: photos.length });
  };
  const go = (step) => {
    const index = Math.min(photos.length - 1, Math.max(0, current() + step));
    track.scrollTo({ left: index * track.clientWidth, behavior: 'smooth' });
  };
  track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  track.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    go(step);
  });
  const button = (step, label, icon) =>
    el(
      'button',
      { class: `gallery-btn is-${step < 0 ? 'prev' : 'next'}`, type: 'button', 'aria-label': label, title: label, onClick: () => go(step) },
      createIcon(icon, { size: 18 }),
    );
  update();
  return el(
    'div',
    { class: 'building-gallery', role: 'group', 'aria-roledescription': 'carousel' },
    track,
    button(-1, t('building.prevPhoto'), 'back'),
    button(1, t('building.nextPhoto'), 'chevron-right'),
    counter,
  );
}

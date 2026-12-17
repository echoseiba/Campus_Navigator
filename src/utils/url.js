/**
 * Reads the route parameters from the current URL.
 * @param {string} [search=location.search]
 * @returns {{from: string|null, to: string|null, edit: boolean, preview: boolean}}
 */
export function readRouteParams(search = window.location.search) {
  const params = new URLSearchParams(search);
  return {
    from: params.get('from'),
    to: params.get('to'),
    edit: params.get('edit') === '1',
    preview: params.get('preview') === '1',
  };
}

/**
 * Builds a full URL for a route (or the plain app URL when ids are missing).
 * Other query parameters are kept.
 * @param {string|null} from
 * @param {string|null} to
 * @returns {string}
 */
export function buildRouteUrl(from, to) {
  const url = new URL(window.location.href);
  url.searchParams.delete('from');
  url.searchParams.delete('to');
  if (from && to) {
    url.searchParams.set('from', from);
    url.searchParams.set('to', to);
  }
  url.hash = '';
  return url.toString();
}

/**
 * Updates the address bar without reloading or adding a history entry.
 * @param {string|null} from
 * @param {string|null} to
 */
export function writeRouteParams(from, to) {
  const next = buildRouteUrl(from, to);
  if (next !== window.location.href) window.history.replaceState(null, '', next);
}

/**
 * Copies text to the clipboard, with a fallback for older browsers.
 * @param {string} text
 * @returns {Promise<boolean>} Whether copying succeeded.
 */
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

/**
 * Reads the debug ?now= parameter as Seoul time: "2027-03-10" or
 * "2027-03-10T10:00". Returns null when absent or not a real date.
 * @param {string} [search=location.search]
 * @returns {Date|null}
 */
export function readNowParam(search = window.location.search) {
  const value = new URLSearchParams(search).get('now') ?? '';
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  const [, y, mo, d, h = '00', mi = '00'] = match;
  const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:00+09:00`);
  if (Number.isNaN(date.getTime())) return null;
  // Reject dates the parser rolled over (e.g. 02-30 → 03-02).
  const seoul = new Date(date.getTime() + 9 * 3600_000);
  const same =
    seoul.getUTCFullYear() === Number(y) &&
    seoul.getUTCMonth() + 1 === Number(mo) &&
    seoul.getUTCDate() === Number(d) &&
    seoul.getUTCHours() === Number(h) &&
    seoul.getUTCMinutes() === Number(mi);
  return same ? date : null;
}

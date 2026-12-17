/** The building number plate: the navy sign with the building's number. */
import { el } from '../utils/dom.js';

/**
 * @param {{number?: string}|null|undefined} building
 * @param {{size?: 'sm'|'lg'}} [options]
 * @returns {HTMLElement|null} null for unnumbered places.
 */
export function plate(building, { size = 'sm' } = {}) {
  if (!building?.number) return null;
  return el('span', { class: `plate plate-${size}`, 'aria-hidden': 'true', text: building.number });
}

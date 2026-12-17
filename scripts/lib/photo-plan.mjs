/**
 * Decides which photos each building shows, in order: own photos, then
 * official Inha photos (only with a recorded permission), then Wikimedia
 * Commons photos. Pure: file paths in, plan out.
 */

/**
 * @param {Object} sources
 * @param {Record<string, {file: string, author?: string, license?: string|null}[]>} sources.own
 * @param {{credit: string, sourceUrl: string, photos: {buildingId: string, files: string[], permission: object|null}[]}} sources.official
 * @param {{buildingId: string, file: string, author: string, license: string, licenseUrl?: string, sourceUrl: string, retrieved?: string, note?: string}[]} sources.commons
 * @returns {Map<string, {kind: 'own'|'official'|'commons', file: string, author: string|null, license: string|null, licenseUrl?: string|null, sourceUrl: string|null}[]>}
 */
export function planPhotos({ own = {}, official = { photos: [] }, commons = [] }) {
  const plan = new Map();
  const add = (id, photo) => {
    if (!plan.has(id)) plan.set(id, []);
    plan.get(id).push(photo);
  };

  for (const [id, photos] of Object.entries(own)) {
    for (const p of photos) {
      add(id, {
        kind: 'own',
        file: p.file,
        author: p.author ?? 'own work',
        license: p.license ?? null,
        sourceUrl: null,
      });
    }
  }
  for (const entry of official.photos ?? []) {
    if (!entry.permission) continue; // © Inha University: never published without permission
    for (const file of entry.files) {
      add(entry.buildingId, {
        kind: 'official',
        file,
        author: official.credit,
        license: 'Used with permission',
        licenseUrl: null,
        sourceUrl: official.sourceUrl,
      });
    }
  }
  for (const c of commons) {
    add(c.buildingId, {
      kind: 'commons',
      file: c.file,
      author: c.author,
      license: c.license,
      licenseUrl: c.licenseUrl ?? null,
      sourceUrl: c.sourceUrl,
      ...(c.retrieved ? { retrieved: c.retrieved } : {}),
      ...(c.note ? { note: c.note } : {}),
    });
  }
  return plan;
}

import { one, ident, tableExists } from '../../db.js';
import { CATEGORIES, MEDIA_CATEGORIES } from '../../config.js';

/** Row counts for the sidebar badges (repeated at the top of every admin/*.php). */
export async function categoryStats() {
  const stats = {};
  for (const table of Object.keys(CATEGORIES)) {
    const r = await one(`SELECT COUNT(*) AS total FROM ${ident(table)}`).catch(() => null);
    stats[table] = Number(r?.total ?? 0);
  }
  for (const table of Object.keys(MEDIA_CATEGORIES)) {
    stats[table] = (await tableExists(table))
      ? Number((await one(`SELECT COUNT(*) AS total FROM ${ident(table)}`))?.total ?? 0)
      : 0;
  }
  const totalPub = Object.keys(CATEGORIES).reduce((s, k) => s + stats[k], 0);
  const totalMedia = Object.keys(MEDIA_CATEGORIES).reduce((s, k) => s + stats[k], 0);
  return { stats, totalPub, totalMedia };
}

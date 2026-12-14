// Cross-section search behind the command palette (Ctrl+K).
//
// The sidebar can reach every page, but not every record: finding one
// publication among three hundred meant choosing a tab, then a filter, then a
// page. This answers the other question — "where is the thing called X?" —
// across publications, media and terms at once.
import express from 'express';
import { q, ident, tableExists } from '../../db.js';
import { ah, str, likeEscape } from '../../utils/http.js';
import { CATEGORIES, MEDIA_CATEGORIES } from '../../config.js';

const router = express.Router();

const PER_SECTION = 5;   // keeps one crowded section from filling the list
const TOTAL = 24;

/**
 * One section's worth of results.
 *
 * Every table is a key of CATEGORIES / MEDIA_CATEGORIES or a literal below —
 * never anything from the request — so the interpolated name is a constant in
 * practice; ident() quotes it regardless. The search term stays a parameter.
 */
async function section({ table, term, columns, build }) {
  if (!(await tableExists(table))) return [];
  const like = `%${likeEscape(term)}%`;
  const where = columns.map((c) => `${ident(c)} LIKE ?`).join(' OR ');
  const rows = await q(
    `SELECT * FROM ${ident(table)} WHERE ${where} ORDER BY id_auto DESC LIMIT ${PER_SECTION}`,
    columns.map(() => like),
  ).catch(() => []);
  return rows.map(build);
}

router.get('/search', ah(async (req, res) => {
  const term = str(req.query.q);
  if (term.length < 2) return res.json({ results: [], term });

  const jobs = [];

  for (const [table, info] of Object.entries(CATEGORIES)) {
    jobs.push(section({
      table, term, columns: ['title_ms', 'title_en'],
      build: (r) => ({
        type: info.label,
        icon: info.icon,
        label: r.title_ms || r.title_en,
        sub: [r.year, r.status].filter(Boolean).join(' · '),
        url: `/admin/penerbitan?tab=${encodeURIComponent(table)}&s=${encodeURIComponent(r.title_ms || r.title_en || '')}`,
      }),
    }));
  }

  for (const [table, info] of Object.entries(MEDIA_CATEGORIES)) {
    const kind = table === 'kenyataan_media' ? 'kenyataan' : 'liputan';
    jobs.push(section({
      table, term, columns: ['tajuk', 'sumber'],
      build: (r) => ({
        type: info.label,
        icon: info.icon,
        label: r.tajuk,
        sub: [r.sumber, r.tahun, r.status].filter(Boolean).join(' · '),
        url: `/admin/media?tab=${kind}&${kind === 'kenyataan' ? 'k' : 'l'}q=${encodeURIComponent(r.tajuk || '')}`,
      }),
    }));
  }

  jobs.push(section({
    table: 'terma_teknikal', term, columns: ['term_ms', 'term_en'],
    build: (r) => ({
      type: 'Terma Teknikal',
      icon: 'ti-bulb',
      label: r.term_ms || r.term_en,
      sub: [r.category, r.status].filter(Boolean).join(' · '),
      url: `/admin/terma?q=${encodeURIComponent(r.term_ms || r.term_en || '')}`,
    }),
  }));

  const results = (await Promise.all(jobs)).flat().filter((r) => r.label).slice(0, TOTAL);
  res.json({ results, term });
}));

export default router;

import express from 'express';
import { q, one, exec, ident, tableExists, columns } from '../db.js';
import { ah, HttpError, str, int } from '../utils/http.js';
import { feedbackLimiter, hitsLimiter } from '../middleware/security.js';
import { PUBLIC_DATA_TABLES, HAS_HITS } from '../config.js';

const router = express.Router();

function todayKL() {
  // PHP: date_default_timezone_set('Asia/Kuala_Lumpur'); date('Y-m-d')
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.TZ || 'Asia/Kuala_Lumpur',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

// ── get_visitor_count.php (+ track_visitor.php) ─────────────────────────────
// Every page footer called this, so each page view counts as one visit.
router.get('/visitors/count', ah(async (req, res) => {
  const increment = req.query.increment !== '0';
  if (increment) {
    await exec('UPDATE visitor_counter SET counts = counts + 1 WHERE id = 1');
    // Daily log used by the admin dashboard trend chart (was track_visitor.php)
    if (await tableExists('visitor_logs')) {
      await exec(
        'INSERT INTO visitor_logs (visit_date, visit_count) VALUES (?, 1) ON DUPLICATE KEY UPDATE visit_count = visit_count + 1',
        [todayKL()],
      );
    }
  }
  const row = await one('SELECT counts FROM visitor_counter WHERE id = 1');
  const total = Number(row?.counts ?? 0);
  res.json({ count: total, formatted: String(total).padStart(6, '0') });
}));

// ── get_latest_publications.php ─────────────────────────────────────────────
router.get('/publications/latest', ah(async (_req, res) => {
  const cols = await columns('penerbitan-dosm');
  const where = cols.has('status') ? "WHERE status = 'publish'" : '';
  const rows = await q(
    `SELECT title_ms, title_en, url_ms, url_en, released_date FROM \`penerbitan-dosm\` ${where}
     ORDER BY released_date DESC LIMIT 5`,
  );
  res.json(rows);
}));

// ── get_infografik.php ──────────────────────────────────────────────────────
router.get('/infografik/latest', ah(async (_req, res) => {
  const cols = await columns('infografik');
  const thumbCol = cols.has('thumbnail_ms') ? 'thumbnail_ms' : 'thumbnails';
  const where = [`${thumbCol} IS NOT NULL`, `${thumbCol} != ''`];
  if (cols.has('status')) where.push("status = 'publish'");
  const order = cols.has('released_date') ? 'released_date DESC, id_auto DESC' : 'id_auto DESC';
  const rows = await q(`SELECT * FROM infografik WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 5`);
  // Always expose thumbnail_ms so the client does not care which schema is in use
  res.json(rows.map((r) => ({ ...r, thumbnail_ms: r.thumbnail_ms ?? r.thumbnails ?? null })));
}));

// ── get_terms.php ───────────────────────────────────────────────────────────
router.get('/terms', ah(async (req, res) => {
  const sortColumn = req.query.lang === 'en' ? 'term_en' : 'term_ms';
  // The original queried `status = 1`, while the admin panel stores 'aktif'.
  // Accept both so the glossary works before and after the migration.
  const rows = await q(
    `SELECT category, term_ms, term_en, definition_ms, definition_en
       FROM terma_teknikal
      WHERE status IN ('aktif', '1')
      ORDER BY ${sortColumn} ASC`,
  );
  res.json(rows);
}));

// ── submit_feedback.php ─────────────────────────────────────────────────────
router.post('/feedback', feedbackLimiter, ah(async (req, res) => {
  const b = req.body || {};
  const required = ['category', 'fullname', 'phone', 'email', 'subject', 'message'];
  for (const k of required) {
    if (!str(b[k])) throw new HttpError(400, 'Sila lengkapkan semua medan wajib.');
  }
  await exec(
    `INSERT INTO feedback (category, fullname, phone, email, organization, occupation, subject, message, related_url)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    ['category', 'fullname', 'phone', 'email', 'organization', 'occupation', 'subject', 'message', 'related_url']
      .map((k) => str(b[k])),
  );
  res.json({ success: true, message: 'Maklum balas anda telah berjaya dihantar. Terima kasih!' });
}));

// ── penerbitan/get_data.php (file was not in the upload — rebuilt from the JS that called it) ──
router.get('/data', ah(async (req, res) => {
  const category = str(req.query.category);
  if (!PUBLIC_DATA_TABLES.includes(category)) throw new HttpError(400, 'Kategori tidak sah.');
  const cols = await columns(category);
  const where = cols.has('status') ? "WHERE status = 'publish' OR status IS NULL" : '';
  const order = cols.has('id_auto') ? 'ORDER BY id_auto DESC' : '';
  const rows = await q(`SELECT * FROM ${ident(category)} ${where} ${order}`);

  // Attach tag names so the search box can match tags (card.tags in the JS)
  if (cols.has('id_auto') && rows.length && (await tableExists('global_item_tags')) && (await tableExists('tags'))) {
    const tagRows = await q(
      `SELECT g.id_item, t.tag_name_ms, t.tag_name_en
         FROM global_item_tags g JOIN tags t ON t.id_tag = g.id_tag
        WHERE g.item_type = ?`,
      [category],
    );
    const map = new Map();
    for (const t of tagRows) {
      const list = map.get(t.id_item) || [];
      if (t.tag_name_ms) list.push(t.tag_name_ms);
      if (t.tag_name_en) list.push(t.tag_name_en);
      map.set(t.id_item, list);
    }
    rows.forEach((r) => { r.tags = map.get(r.id_auto) || []; });
  }
  res.json(rows);
}));

// ── penerbitan/update_hits.php (also missing from the upload — rebuilt) ─────
router.post('/hits', hitsLimiter, ah(async (req, res) => {
  const category = str(req.body?.category);
  const id = int(req.body?.id);
  if (!PUBLIC_DATA_TABLES.includes(category) || !id) throw new HttpError(400, 'Data tidak sah.');
  const cols = await columns(category);
  if (!cols.has('hits') || !cols.has('id_auto')) return res.json({ success: false });
  await exec(`UPDATE ${ident(category)} SET hits = COALESCE(hits,0) + 1 WHERE id_auto = ?`, [id]);
  const row = await one(`SELECT hits FROM ${ident(category)} WHERE id_auto = ?`, [id]);
  res.json({ success: true, new_hits: Number(row?.hits ?? 0), tracked: HAS_HITS.includes(category) });
}));

// ── Public media lists (admin-managed tables) ───────────────────────────────
// The PHP pages read static JS files (js/data_berita.js, js/data_kenyataan.js).
// These endpoints let the React pages use the database instead when the tables exist.
router.get('/media/:kind', ah(async (req, res) => {
  const table = req.params.kind === 'liputan' ? 'liputan_media' : req.params.kind === 'kenyataan' ? 'kenyataan_media' : null;
  if (!table) throw new HttpError(404, 'Tidak dijumpai.');
  if (!(await tableExists(table))) return res.json([]);
  const rows = await q(`SELECT * FROM ${table} WHERE status = 'aktif' ORDER BY tahun DESC, id_auto DESC`);
  res.json(rows);
}));

export default router;

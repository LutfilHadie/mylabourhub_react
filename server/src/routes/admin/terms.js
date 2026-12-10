// Port of admin/admin_terma.php
import express from 'express';
import { q, one, exec } from '../../db.js';
import { ah, HttpError, str, int, orNull, page as pageOf, oneOf, likeEscape } from '../../utils/http.js';
import { logActivity } from '../../utils/activityLog.js';
import { CONTENT_STATUSES } from '../../config.js';
import { parseBulkIds, loadBulkRows, applyBulkColumn } from './bulk.js';

const router = express.Router();
const PER = 15;
const count = async (sql, params = []) => Number((await one(sql, params))?.c ?? 0);

router.get('/terms', ah(async (req, res) => {
  const search = str(req.query.q);
  const cat = str(req.query.cat);
  const status = str(req.query.status);
  const page = pageOf(req.query.p);

  const where = [];
  const params = [];
  if (search) {
    const like = `%${likeEscape(search)}%`;
    where.push('(term_ms LIKE ? OR term_en LIKE ? OR definition_ms LIKE ? OR category LIKE ?)');
    params.push(like, like, like, like);
  }
  if (cat) { where.push('category = ?'); params.push(cat); }
  if (status) { where.push('status = ?'); params.push(status); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = await count(`SELECT COUNT(*) AS c FROM terma_teknikal ${whereSql}`, params);
  const list = await q(`SELECT * FROM terma_teknikal ${whereSql} ORDER BY id_auto DESC LIMIT ? OFFSET ?`, [...params, PER, (page - 1) * PER]);
  const stats = {
    total: await count('SELECT COUNT(*) AS c FROM terma_teknikal'),
    aktif: await count("SELECT COUNT(*) AS c FROM terma_teknikal WHERE status = 'aktif'"),
    draf: await count("SELECT COUNT(*) AS c FROM terma_teknikal WHERE status = 'draf'"),
    tidak_aktif: await count("SELECT COUNT(*) AS c FROM terma_teknikal WHERE status = 'tidak_aktif'"),
  };
  const categories = (await q("SELECT DISTINCT category FROM terma_teknikal WHERE category != '' ORDER BY category ASC")).map((r) => r.category);
  res.json({ list, total, page, pages: Math.max(1, Math.ceil(total / PER)), per: PER, stats, categories });
}));

function read(b) {
  const d = {
    category: str(b.category),
    term_ms: str(b.term_ms),
    term_en: str(b.term_en),
    definition_ms: str(b.definition_ms),
    definition_en: str(b.definition_en),
    released_date: orNull(b.released_date),
    status: oneOf(str(b.status), CONTENT_STATUSES, 'draf'),
    publish_at: orNull(b.publish_at),
  };
  if (!d.term_ms || !d.term_en || !d.definition_ms || !d.definition_en) {
    throw new HttpError(400, 'Sila lengkapkan semua medan wajib (Istilah & Definisi BM/EN).');
  }
  return d;
}

router.post('/terms', ah(async (req, res) => {
  const d = read(req.body || {});
  const keys = Object.keys(d);
  const r = await exec(`INSERT INTO terma_teknikal (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, keys.map((k) => d[k]));
  await logActivity(req.session.user.id, 'TAMBAH', 'terma_teknikal', r.insertId, `Tambah terma: ${d.term_ms}`);
  res.json({ success: true, message: `Terma "${d.term_ms}" berjaya ditambah.` });
}));

router.put('/terms/:id', ah(async (req, res) => {
  const id = int(req.params.id);
  if (!id) throw new HttpError(400, 'Sila lengkapkan semua medan wajib.');
  const d = read(req.body || {});
  const keys = Object.keys(d);
  await exec(`UPDATE terma_teknikal SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id_auto = ?`, [...keys.map((k) => d[k]), id]);
  await logActivity(req.session.user.id, 'KEMASKINI', 'terma_teknikal', id, `Kemaskini terma #${id}: ${d.term_ms}`);
  res.json({ success: true, message: 'Terma berjaya dikemaskini.' });
}));

router.patch('/terms/:id/status', ah(async (req, res) => {
  const id = int(req.params.id);
  const to = oneOf(str(req.body?.to_status), CONTENT_STATUSES, 'draf');
  await exec('UPDATE terma_teknikal SET status = ? WHERE id_auto = ?', [to, id]);
  await logActivity(req.session.user.id, 'KEMASKINI', 'terma_teknikal', id, `Tukar status kepada: ${to}`);
  res.json({ success: true, message: 'Status terma berjaya dikemaskini.' });
}));

router.delete('/terms/:id', ah(async (req, res) => {
  const id = int(req.params.id);
  const row = await one('SELECT term_ms FROM terma_teknikal WHERE id_auto = ?', [id]);
  await exec('DELETE FROM terma_teknikal WHERE id_auto = ?', [id]);
  await logActivity(req.session.user.id, 'PADAM', 'terma_teknikal', id, `Padam terma: ${row?.term_ms ?? `#${id}`}`);
  res.json({ success: true, message: 'Terma berjaya dipadam.' });
}));

// ── TINDAKAN PUKAL ──────────────────────────────────────────────────────────
router.post('/terms/bulk', ah(async (req, res) => {
  const ids = parseBulkIds(req.body?.ids);
  const value = oneOf(str(req.body?.value), CONTENT_STATUSES, '');
  if (!value) throw new HttpError(400, 'Status tidak sah.');

  const rows = await loadBulkRows({ table: 'terma_teknikal', ids, columns: ['id_auto', 'term_ms', 'status'] });
  res.json(await applyBulkColumn({
    table: 'terma_teknikal', logName: 'terma_teknikal', rows, column: 'status', value,
    titleOf: (r) => r.term_ms, userId: req.session.user.id, label: `Status → ${value}`,
  }));
}));

export default router;

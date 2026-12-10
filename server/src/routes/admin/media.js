// Port of admin/admin_media.php (Kenyataan Media + Liputan Media)
import express from 'express';
import { q, one, exec, tableExists } from '../../db.js';
import { ah, HttpError, str, int, orNull, page as pageOf, oneOf, likeEscape } from '../../utils/http.js';
import { logActivity } from '../../utils/activityLog.js';
import { CONTENT_STATUSES } from '../../config.js';
import { parseBulkIds, loadBulkRows, applyBulkColumn } from './bulk.js';

const router = express.Router();
const PER = 12;
const JENIS = ['akhbar', 'portal', 'tv', 'radio', 'majalah', 'lain'];
const BAHASA = ['melayu', 'inggeris', 'cina', 'lain'];
const SENTIMEN = ['positif', 'neutral', 'negatif'];

const TABLES = { kenyataan: 'kenyataan_media', liputan: 'liputan_media' };
const tableOf = async (kind) => {
  const t = TABLES[kind];
  if (!t) throw new HttpError(404, 'Tidak dijumpai.');
  if (!(await tableExists(t))) throw new HttpError(500, `Jadual ${t} belum wujud. Jalankan "npm run migrate".`);
  return t;
};
const count = async (sql, params = []) => Number((await one(sql, params))?.c ?? 0);

router.get('/media/:kind', ah(async (req, res) => {
  const kind = req.params.kind;
  const table = await tableOf(kind);
  const qStr = str(req.query.q);
  const tema = str(req.query.tema);
  const status = str(req.query.status);
  const tahun = str(req.query.tahun);
  const jenis = str(req.query.jenis);
  const page = pageOf(req.query.p);

  const where = [];
  const params = [];
  if (qStr) {
    const like = `%${likeEscape(qStr)}%`;
    if (kind === 'kenyataan') { where.push('(tajuk LIKE ? OR sumber LIKE ? OR ringkasan LIKE ?)'); params.push(like, like, like); }
    else { where.push('(tajuk LIKE ? OR sumber LIKE ?)'); params.push(like, like); }
  }
  if (tema) { where.push('tema = ?'); params.push(tema); }
  if (status) { where.push('status = ?'); params.push(status); }
  if (tahun) { where.push('tahun = ?'); params.push(tahun); }
  if (jenis && kind === 'liputan') { where.push('jenis_media = ?'); params.push(jenis); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = await count(`SELECT COUNT(*) AS c FROM ${table} ${whereSql}`, params);
  const list = await q(`SELECT * FROM ${table} ${whereSql} ORDER BY id_auto DESC LIMIT ? OFFSET ?`, [...params, PER, (page - 1) * PER]);

  const stats = {
    total: await count(`SELECT COUNT(*) AS c FROM ${table}`),
    aktif: await count(`SELECT COUNT(*) AS c FROM ${table} WHERE status = 'aktif'`),
    draf: await count(`SELECT COUNT(*) AS c FROM ${table} WHERE status = 'draf'`),
  };
  if (kind === 'kenyataan') {
    stats.hits = Number((await one(`SELECT COALESCE(SUM(hits),0) AS h FROM ${table}`))?.h ?? 0);
  } else {
    stats.kekerapan = Number((await one(`SELECT COALESCE(SUM(kekerapan),0) AS s FROM ${table}`))?.s ?? 0);
  }
  const jenisBreakdown = kind === 'liputan'
    ? await q(`SELECT jenis_media, COUNT(*) AS c FROM ${table} GROUP BY jenis_media ORDER BY c DESC`)
    : [];
  const temaOpts = (await q(`SELECT DISTINCT tema FROM ${table} WHERE tema != '' ORDER BY tema`)).map((r) => r.tema);
  const tahunOpts = (await q(`SELECT DISTINCT tahun FROM ${table} ORDER BY tahun DESC`)).map((r) => r.tahun);
  const otherTable = kind === 'kenyataan' ? 'liputan_media' : 'kenyataan_media';
  const otherTotal = (await tableExists(otherTable)) ? await count(`SELECT COUNT(*) AS c FROM ${otherTable}`) : 0;

  res.json({
    kind, list, total, page, pages: Math.max(1, Math.ceil(total / PER)), per: PER,
    stats, jenisBreakdown, temaOpts, tahunOpts,
    tabTotals: kind === 'kenyataan' ? { kenyataan: stats.total, liputan: otherTotal } : { kenyataan: otherTotal, liputan: stats.total },
  });
}));

function readKenyataan(b) {
  return {
    tajuk: str(b.tajuk),
    tema: str(b.tema),
    tahun: int(b.tahun, new Date().getFullYear()),
    tarikh_keluar: orNull(b.tarikh_keluar),
    sumber: str(b.sumber),
    link: str(b.link),
    file_pdf: str(b.file_pdf),
    ringkasan: str(b.ringkasan),
    status: oneOf(str(b.status), CONTENT_STATUSES, 'draf'),
  };
}
function readLiputan(b) {
  return {
    tajuk: str(b.tajuk),
    tema: str(b.tema),
    tahun: int(b.tahun, new Date().getFullYear()),
    tarikh_liputan: orNull(b.tarikh_liputan),
    sumber: str(b.sumber),
    link: str(b.link),
    kekerapan: Math.max(1, int(b.kekerapan, 1)),
    jenis_media: oneOf(str(b.jenis_media), JENIS, 'portal'),
    bahasa: oneOf(str(b.bahasa), BAHASA, 'melayu'),
    sentimen: oneOf(str(b.sentimen), SENTIMEN, 'neutral'),
    status: oneOf(str(b.status), CONTENT_STATUSES, 'draf'),
  };
}

function validate(kind, d) {
  if (kind === 'kenyataan' && !d.tajuk) throw new HttpError(400, 'Tajuk kenyataan media wajib diisi.');
  if (kind === 'liputan' && (!d.tajuk || !d.sumber)) throw new HttpError(400, 'Tajuk dan Sumber wajib diisi.');
}

router.post('/media/:kind', ah(async (req, res) => {
  const kind = req.params.kind;
  const table = await tableOf(kind);
  const d = kind === 'kenyataan' ? readKenyataan(req.body) : readLiputan(req.body);
  validate(kind, d);
  const keys = Object.keys(d);
  const r = await exec(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, keys.map((k) => d[k]));
  await logActivity(req.session.user.id, 'TAMBAH', table, r.insertId, `Tambah: ${d.tajuk}`);
  const label = kind === 'kenyataan' ? 'Kenyataan' : 'Liputan';
  res.json({ success: true, message: `${label} "${d.tajuk}" berjaya ditambah.` });
}));

router.put('/media/:kind/:id', ah(async (req, res) => {
  const kind = req.params.kind;
  const table = await tableOf(kind);
  const id = int(req.params.id);
  const d = kind === 'kenyataan' ? readKenyataan(req.body) : readLiputan(req.body);
  validate(kind, d);
  const keys = Object.keys(d);
  await exec(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id_auto = ?`, [...keys.map((k) => d[k]), id]);
  await logActivity(req.session.user.id, 'KEMASKINI', table, id, `Kemaskini: ${d.tajuk}`);
  res.json({ success: true, message: kind === 'kenyataan' ? 'Kenyataan berjaya dikemaskini.' : 'Liputan berjaya dikemaskini.' });
}));

router.patch('/media/:kind/:id/status', ah(async (req, res) => {
  const table = await tableOf(req.params.kind);
  const id = int(req.params.id);
  const to = oneOf(str(req.body?.to_status), CONTENT_STATUSES, 'draf');
  await exec(`UPDATE ${table} SET status = ? WHERE id_auto = ?`, [to, id]);
  await logActivity(req.session.user.id, 'KEMASKINI', table, id, `Tukar status: ${to}`);
  res.json({ success: true, message: 'Status dikemaskini.' });
}));

router.delete('/media/:kind/:id', ah(async (req, res) => {
  const kind = req.params.kind;
  const table = await tableOf(kind);
  const id = int(req.params.id);
  const row = await one(`SELECT tajuk FROM ${table} WHERE id_auto = ?`, [id]);
  await exec(`DELETE FROM ${table} WHERE id_auto = ?`, [id]);
  await logActivity(req.session.user.id, 'PADAM', table, id, `Padam: ${row?.tajuk ?? `#${id}`}`);
  res.json({ success: true, message: kind === 'kenyataan' ? 'Kenyataan berjaya dipadam.' : 'Liputan berjaya dipadam.' });
}));

// ── TINDAKAN PUKAL ──────────────────────────────────────────────────────────
router.post('/media/:kind/bulk', ah(async (req, res) => {
  const table = await tableOf(req.params.kind);
  const ids = parseBulkIds(req.body?.ids);
  const value = oneOf(str(req.body?.value), CONTENT_STATUSES, '');
  if (!value) throw new HttpError(400, 'Status tidak sah.');

  const rows = await loadBulkRows({ table, ids, columns: ['id_auto', 'tajuk', 'status'] });
  res.json(await applyBulkColumn({
    table, logName: table, rows, column: 'status', value,
    titleOf: (r) => r.tajuk, userId: req.session.user.id, label: `Status → ${value}`,
  }));
}));

export default router;

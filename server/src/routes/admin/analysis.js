// Modul Analisis Data — datasets, saved queries, charts and reports.
//
// Query execution (SQL / Python / R / SAS subset) happens in the browser
// (DuckDB-WASM, Pyodide, WebR), so this API only stores and serves data:
// nothing a user types is ever executed on the server or against MySQL.
//
// Access rules (same for every object type):
//   - superadmin sees and edits everything
//   - other admins see their own items plus items marked "shared",
//     and can only edit / delete their own.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { q, one, exec, ident, tableExists, columns as tableColumns, SCHEMA_FN } from '../../db.js';
import { CATEGORIES, MEDIA_CATEGORIES, isSuperadmin } from '../../config.js';
import { ah, HttpError, str, int, oneOf } from '../../utils/http.js';
import { logActivity } from '../../utils/activityLog.js';
import { aiStatus, writeNarrative } from '../../utils/aiNarrative.js';
import { aiLimiter } from '../../middleware/security.js';
import * as storage from '../../storage/index.js';

const router = express.Router();

// Local scratch space: uploads land here before being handed to storage, and
// the portal export is assembled here. Not where datasets finally live.
export const DATASETS_DIR = storage.DATASETS_DIR;
const MAX_UPLOAD_MB = Number(process.env.DATASET_MAX_MB || 200);
const VISIBILITY = ['private', 'shared'];
const LANGS = ['sql', 'python', 'r', 'sas'];
const REPORT_STATUS = ['draf', 'siap'];

fs.mkdirSync(DATASETS_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: DATASETS_DIR,
    filename: (_req, _file, cb) => cb(null, `tmp_${Date.now()}_${Math.random().toString(36).slice(2)}.csv`),
  }),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
});

// ── helpers ────────────────────────────────────────────────────────────────
const me = (req) => req.session.user;
const visibleWhere = (req, alias = 't') => (isSuperadmin(me(req))
  ? { sql: '1=1', params: [] }
  : { sql: `(${alias}.owner_id = ? OR ${alias}.visibility = 'shared')`, params: [me(req).id] });

function canSee(req, row) {
  return !!row && (isSuperadmin(me(req)) || Number(row.owner_id) === Number(me(req).id) || row.visibility === 'shared');
}
function canEdit(req, row) {
  return !!row && (isSuperadmin(me(req)) || Number(row.owner_id) === Number(me(req).id));
}
async function getVisible(req, table, id) {
  const row = await one(`SELECT * FROM ${ident(table)} WHERE id = ?`, [id]);
  if (!canSee(req, row)) throw new HttpError(404, 'Rekod tidak dijumpai.');
  return row;
}
async function getEditable(req, table, id) {
  const row = await getVisible(req, table, id);
  if (!canEdit(req, row)) throw new HttpError(403, 'Anda hanya boleh mengubah rekod milik anda sendiri.');
  return row;
}
const parseJson = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

/** "Data Guna Tenaga 2024!" → "data_guna_tenaga_2024" (a safe SQL / Python / R identifier). */
function toAlias(name) {
  let a = String(name || '').normalize('NFKD').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase();
  if (!a) a = 'dataset';
  if (/^\d/.test(a)) a = 'd_' + a;
  return a.slice(0, 48);
}
async function uniqueAlias(base, exceptId = 0) {
  let alias = base;
  for (let i = 2; await one('SELECT id FROM da_datasets WHERE table_alias = ? AND id != ?', [alias, exceptId]); i++) {
    alias = `${base}_${i}`;
  }
  return alias;
}

const datasetOut = (r) => ({
  id: r.id, name: r.name, description: r.description, alias: r.table_alias, source: r.source,
  originalName: r.original_name, sizeBytes: Number(r.size_bytes), rowCount: Number(r.row_count),
  columns: parseJson(r.columns_json, []), ownerId: r.owner_id, ownerName: r.owner_name ?? null,
  visibility: r.visibility, createdAt: r.created_at, updatedAt: r.updated_at,
  canEdit: undefined,
});

// ── summary (hub page) ─────────────────────────────────────────────────────
router.get('/analysis/summary', ah(async (req, res) => {
  const counts = {};
  for (const [key, table] of [['datasets', 'da_datasets'], ['queries', 'da_queries'], ['charts', 'da_charts'], ['reports', 'da_reports']]) {
    const v = visibleWhere(req);
    counts[key] = Number((await one(`SELECT COUNT(*) AS c FROM ${table} t WHERE ${v.sql}`, v.params))?.c ?? 0);
  }
  const v = visibleWhere(req);
  const recent = await q(
    `SELECT t.id, t.name, t.table_alias, t.row_count, t.updated_at, u.fullname AS owner_name
       FROM da_datasets t LEFT JOIN users u ON u.id = t.owner_id
      WHERE ${v.sql} ORDER BY t.updated_at DESC LIMIT 5`, v.params);
  const reports = await q(
    `SELECT t.id, t.title, t.status, t.updated_at, u.fullname AS owner_name
       FROM da_reports t LEFT JOIN users u ON u.id = t.owner_id
      WHERE ${v.sql} ORDER BY t.updated_at DESC LIMIT 5`, v.params);
  res.json({ counts, recent, reports, ai: aiStatus(), maxUploadMb: MAX_UPLOAD_MB, isSuperadmin: isSuperadmin(me(req)) });
}));

// ── datasets ───────────────────────────────────────────────────────────────
router.get('/analysis/datasets', ah(async (req, res) => {
  const v = visibleWhere(req);
  const rows = await q(
    `SELECT t.*, u.fullname AS owner_name FROM da_datasets t LEFT JOIN users u ON u.id = t.owner_id
      WHERE ${v.sql} ORDER BY t.updated_at DESC`, v.params);
  res.json({ datasets: rows.map((r) => ({ ...datasetOut(r), canEdit: canEdit(req, r) })), maxUploadMb: MAX_UPLOAD_MB });
}));

router.get('/analysis/datasets/:id', ah(async (req, res) => {
  const r = await getVisible(req, 'da_datasets', int(req.params.id));
  res.json({ dataset: { ...datasetOut(r), canEdit: canEdit(req, r) } });
}));

router.get('/analysis/datasets/:id/file', ah(async (req, res) => {
  const r = await getVisible(req, 'da_datasets', int(req.params.id));
  const stream = r.file_name ? await storage.getStream(`datasets/${path.basename(r.file_name)}`) : null;
  if (!stream) throw new HttpError(404, 'Fail set data tidak dijumpai pada storan.');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${r.table_alias}.csv"`);
  res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
  stream.pipe(res);
}));

/**
 * Upload a dataset. The browser has already converted CSV / Excel / JSON /
 * Parquet into a clean CSV and worked out the columns, so the server only
 * stores the file and the metadata.
 */
router.post('/analysis/datasets', upload.single('file'), ah(async (req, res) => {
  const file = req.file;
  try {
    if (!file) throw new HttpError(400, 'Sila pilih fail set data.');
    const name = str(req.body.name);
    if (!name) throw new HttpError(400, 'Nama set data diperlukan.');
    const head = await readHead(file.path);
    if (head.includes('\u0000')) throw new HttpError(400, 'Fail tidak sah — set data mesti dalam bentuk CSV teks.');

    const alias = await uniqueAlias(toAlias(str(req.body.alias) || name));
    const cols = parseJson(req.body.columns, []);
    const r = await exec(
      `INSERT INTO da_datasets (name, description, table_alias, source, original_name, size_bytes, row_count, columns_json, owner_id, visibility)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [name, str(req.body.description) || null, alias, oneOf(str(req.body.source), ['upload', 'query', 'portal'], 'upload'),
        str(req.body.originalName) || file.originalname || null, file.size, int(req.body.rowCount),
        JSON.stringify(Array.isArray(cols) ? cols.slice(0, 2000) : []), me(req).id,
        oneOf(str(req.body.visibility), VISIBILITY, 'private')],
    );
    const fileName = `${r.insertId}.csv`;
    await storage.put(`datasets/${fileName}`, await fsp.readFile(file.path), { contentType: 'text/csv' });
    await fsp.unlink(file.path).catch(() => {});
    await exec('UPDATE da_datasets SET file_name = ? WHERE id = ?', [fileName, r.insertId]);
    await logActivity(me(req).id, 'TAMBAH', 'da_datasets', r.insertId, `Tambah set data: ${name}`);
    res.json({ success: true, id: r.insertId, alias, message: `Set data "${name}" berjaya dimuat naik.` });
  } catch (err) {
    if (file) await fsp.unlink(file.path).catch(() => {});
    throw err;
  }
}));

async function readHead(file) {
  const fh = await fsp.open(file, 'r');
  try {
    const buf = Buffer.alloc(4096);
    const { bytesRead } = await fh.read(buf, 0, 4096, 0);
    return buf.subarray(0, bytesRead).toString('utf8');
  } finally { await fh.close(); }
}

router.put('/analysis/datasets/:id', ah(async (req, res) => {
  const row = await getEditable(req, 'da_datasets', int(req.params.id));
  const name = str(req.body?.name) || row.name;
  const alias = req.body?.alias ? await uniqueAlias(toAlias(req.body.alias), row.id) : row.table_alias;
  const cols = req.body?.columns;
  await exec(
    `UPDATE da_datasets SET name = ?, description = ?, table_alias = ?, visibility = ?
       ${Array.isArray(cols) ? ', columns_json = ?' : ''} ${req.body?.rowCount != null ? ', row_count = ?' : ''}
     WHERE id = ?`,
    [name, req.body?.description !== undefined ? (str(req.body.description) || null) : row.description, alias,
      oneOf(str(req.body?.visibility), VISIBILITY, row.visibility),
      ...(Array.isArray(cols) ? [JSON.stringify(cols.slice(0, 2000))] : []),
      ...(req.body?.rowCount != null ? [int(req.body.rowCount)] : []), row.id],
  );
  await logActivity(me(req).id, 'KEMASKINI', 'da_datasets', row.id, `Kemaskini set data: ${name}`);
  res.json({ success: true, alias, message: 'Set data berjaya dikemaskini.' });
}));

router.delete('/analysis/datasets/:id', ah(async (req, res) => {
  const row = await getEditable(req, 'da_datasets', int(req.params.id));
  const used = Number((await one('SELECT COUNT(*) AS c FROM da_charts WHERE dataset_id = ?', [row.id]))?.c ?? 0);
  await exec('DELETE FROM da_charts WHERE dataset_id = ?', [row.id]);
  await exec('DELETE FROM da_datasets WHERE id = ?', [row.id]);
  if (row.file_name) await storage.remove(`datasets/${path.basename(row.file_name)}`);
  await logActivity(me(req).id, 'PADAM', 'da_datasets', row.id, `Padam set data: ${row.name}${used ? ` (+${used} carta)` : ''}`);
  res.json({ success: true, message: `Set data "${row.name}" dipadam${used ? ` bersama ${used} carta` : ''}.` });
}));

// ── import from the portal's own MySQL tables (whitelisted, read-only) ─────
function portalTables(req) {
  const list = [
    ...Object.entries(CATEGORIES).map(([t, c]) => ({ table: t, label: `Penerbitan — ${c.label}`, group: 'Penerbitan' })),
    ...Object.entries(MEDIA_CATEGORIES).map(([t, c]) => ({ table: t, label: c.label, group: 'Media' })),
    { table: 'terma_teknikal', label: 'Terma Teknikal', group: 'Sokongan' },
    { table: 'tags', label: 'Tags', group: 'Sokongan' },
    { table: 'global_item_tags', label: 'Perkaitan Tags', group: 'Sokongan' },
    { table: 'visitor_logs', label: 'Log Pelawat Harian', group: 'Statistik Portal' },
  ];
  if (isSuperadmin(me(req))) list.push({ table: 'activity_logs', label: 'Log Audit Aktiviti', group: 'Statistik Portal' });
  return list;
}

router.get('/analysis/portal-tables', ah(async (req, res) => {
  const out = [];
  for (const t of portalTables(req)) {
    if (!(await tableExists(t.table))) continue;
    const c = await one(`SELECT COUNT(*) AS c FROM ${ident(t.table)}`).catch(() => null);
    out.push({ ...t, rows: Number(c?.c ?? 0) });
  }
  res.json({ tables: out });
}));

const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) v = v.toISOString();
  else if (Buffer.isBuffer(v)) v = v.toString('utf8');
  const s = String(v);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const mysqlType = (t) => {
  t = String(t).toLowerCase();
  if (/int|decimal|float|double|numeric|real|bit/.test(t)) return 'number';
  if (/date|time|year/.test(t)) return 'date';
  return 'text';
};

router.post('/analysis/datasets/portal', ah(async (req, res) => {
  const table = str(req.body?.table);
  const entry = portalTables(req).find((t) => t.table === table);
  if (!entry || !(await tableExists(table))) throw new HttpError(400, 'Jadual portal tidak dibenarkan.');
  const name = str(req.body?.name) || entry.label;

  const colInfo = await q(
    `SELECT column_name AS name, data_type AS type FROM information_schema.columns
      WHERE table_schema = ${SCHEMA_FN()} AND table_name = ? ORDER BY ordinal_position`, [table]);
  const cols = colInfo.map((c) => ({ name: c.name ?? c.COLUMN_NAME, type: mysqlType(c.type ?? c.DATA_TYPE) }));
  await tableColumns(table); // warm cache, also validates the table once more

  const r = await exec(
    `INSERT INTO da_datasets (name, description, table_alias, source, original_name, columns_json, owner_id, visibility)
     VALUES (?,?,?,?,?,?,?,?)`,
    [name, `Diimport daripada jadual portal \`${table}\`.`, await uniqueAlias(toAlias(str(req.body?.alias) || table)),
      'portal', table, JSON.stringify(cols), me(req).id, oneOf(str(req.body?.visibility), VISIBILITY, 'private')],
  );
  const fileName = `${r.insertId}.csv`;
  // Built on local disk first, then handed to storage: the CSV can be large, so
  // it is never held in memory in one piece.
  const scratch = path.join(DATASETS_DIR, `${fileName}.building`);
  const out = fs.createWriteStream(scratch, { encoding: 'utf8' });
  let rows = 0;
  try {
    out.write(cols.map((c) => csvCell(c.name)).join(',') + '\n');
    // Read in pages rather than all at once, so a large table does not sit in
    // memory. Paged rather than streamed because the two drivers expose
    // streaming differently; the ordering key keeps the pages stable.
    const PAGE = 1000;
    const orderBy = cols.some((c) => c.name === 'id_auto') ? ident('id_auto')
      : cols.some((c) => c.name === 'id') ? ident('id')
        : cols.map((c) => ident(c.name)).slice(0, 1).join('');
    for (let offset = 0; ; offset += PAGE) {
      const page = await q(`SELECT * FROM ${ident(table)} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [PAGE, offset]);
      if (!page.length) break;
      for (const row of page) {
        if (!out.write(cols.map((c) => csvCell(row[c.name])).join(',') + '\n')) {
          await new Promise((resolve) => out.once('drain', resolve));
        }
        rows++;
      }
      if (page.length < PAGE) break;
    }
    await new Promise((resolve, reject) => out.end((e) => (e ? reject(e) : resolve())));
    await storage.put(`datasets/${fileName}`, await fsp.readFile(scratch), { contentType: 'text/csv' });
  } catch (err) {
    out.destroy();
    await exec('DELETE FROM da_datasets WHERE id = ?', [r.insertId]);
    await storage.remove(`datasets/${fileName}`);
    await fsp.unlink(scratch).catch(() => {});
    throw err;
  }
  const size = (await fsp.stat(scratch)).size;
  await fsp.unlink(scratch).catch(() => {});
  await exec('UPDATE da_datasets SET file_name = ?, row_count = ?, size_bytes = ? WHERE id = ?', [fileName, rows, size, r.insertId]);
  await logActivity(me(req).id, 'TAMBAH', 'da_datasets', r.insertId, `Import set data dari jadual portal: ${table}`);
  res.json({ success: true, id: r.insertId, message: `Jadual "${entry.label}" diimport (${rows.toLocaleString('en-US')} baris).` });
}));

// ── generic CRUD for queries / charts / reports ────────────────────────────
// `afterSave(req, id)` and `expand(item, row)` let reports keep their (large)
// block content in a file instead of MySQL, whose max_allowed_packet is often 1 MB.
function crud({ path: p, table, label, fields, out, orderBy = 't.updated_at DESC', afterSave, expand, afterDelete }) {
  router.get(`/analysis/${p}`, ah(async (req, res) => {
    const v = visibleWhere(req);
    const rows = await q(
      `SELECT t.*, u.fullname AS owner_name FROM ${table} t LEFT JOIN users u ON u.id = t.owner_id
        WHERE ${v.sql} ORDER BY ${orderBy}`, v.params);
    res.json({ items: rows.map((r) => ({ ...out(r, false), ownerName: r.owner_name, canEdit: canEdit(req, r) })) });
  }));

  router.get(`/analysis/${p}/:id`, ah(async (req, res) => {
    const r = await getVisible(req, table, int(req.params.id));
    const owner = await one('SELECT fullname FROM users WHERE id = ?', [r.owner_id]).catch(() => null);
    let item = { ...out(r, true), ownerName: owner?.fullname ?? null, canEdit: canEdit(req, r) };
    if (expand) item = await expand(item, r);
    res.json({ item });
  }));

  router.post(`/analysis/${p}`, ah(async (req, res) => {
    const vals = await fields(req, null);
    const keys = Object.keys(vals);
    const r = await exec(
      `INSERT INTO ${table} (${keys.map(ident).join(', ')}, owner_id) VALUES (${keys.map(() => '?').join(', ')}, ?)`,
      [...keys.map((k) => vals[k]), me(req).id]);
    if (afterSave) {
      try { await afterSave(req, r.insertId); } catch (e) { await exec(`DELETE FROM ${table} WHERE id = ?`, [r.insertId]); throw e; }
    }
    await logActivity(me(req).id, 'TAMBAH', table, r.insertId, `Tambah ${label}: ${vals.name ?? vals.title}`);
    res.json({ success: true, id: r.insertId, message: `${label[0].toUpperCase() + label.slice(1)} berjaya disimpan.` });
  }));

  router.put(`/analysis/${p}/:id`, ah(async (req, res) => {
    const row = await getEditable(req, table, int(req.params.id));
    const vals = await fields(req, row);
    const keys = Object.keys(vals);
    if (afterSave) await afterSave(req, row.id);
    await exec(`UPDATE ${table} SET ${keys.map((k) => `${ident(k)} = ?`).join(', ')} WHERE id = ?`, [...keys.map((k) => vals[k]), row.id]);
    await logActivity(me(req).id, 'KEMASKINI', table, row.id, `Kemaskini ${label}: ${vals.name ?? vals.title}`);
    res.json({ success: true, id: row.id, message: `${label[0].toUpperCase() + label.slice(1)} berjaya dikemaskini.` });
  }));

  router.delete(`/analysis/${p}/:id`, ah(async (req, res) => {
    const row = await getEditable(req, table, int(req.params.id));
    await exec(`DELETE FROM ${table} WHERE id = ?`, [row.id]);
    if (afterDelete) await afterDelete(row.id).catch(() => {});
    await logActivity(me(req).id, 'PADAM', table, row.id, `Padam ${label}: ${row.name ?? row.title}`);
    res.json({ success: true, message: `${label[0].toUpperCase() + label.slice(1)} dipadam.` });
  }));
}

const need = (v, msg) => { if (!v) throw new HttpError(400, msg); return v; };
const MAX_JSON = 20 * 1024 * 1024;
const jsonField = (v, msg) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v ?? null);
  if (s.length > MAX_JSON) throw new HttpError(413, msg);
  return s;
};

crud({
  path: 'queries', table: 'da_queries', label: 'kueri',
  fields: async (req, row) => ({
    name: need(str(req.body?.name) || row?.name, 'Nama kueri diperlukan.'),
    language: oneOf(str(req.body?.language), LANGS, row?.language || 'sql'),
    code: String(req.body?.code ?? row?.code ?? ''),
    dataset_ids: JSON.stringify((Array.isArray(req.body?.datasetIds) ? req.body.datasetIds : parseJson(row?.dataset_ids, [])).map(Number).filter(Boolean)),
    visibility: oneOf(str(req.body?.visibility), VISIBILITY, row?.visibility || 'private'),
  }),
  out: (r) => ({
    id: r.id, name: r.name, language: r.language, code: r.code, datasetIds: parseJson(r.dataset_ids, []),
    ownerId: r.owner_id, visibility: r.visibility, createdAt: r.created_at, updatedAt: r.updated_at,
  }),
});

crud({
  path: 'charts', table: 'da_charts', label: 'carta',
  fields: async (req, row) => {
    const datasetId = int(req.body?.datasetId) || row?.dataset_id;
    await getVisible(req, 'da_datasets', need(datasetId, 'Sila pilih set data.'));
    return {
      name: need(str(req.body?.name) || row?.name, 'Nama carta diperlukan.'),
      dataset_id: datasetId,
      config: jsonField(req.body?.config ?? parseJson(row?.config, {}), 'Konfigurasi carta terlalu besar.'),
      visibility: oneOf(str(req.body?.visibility), VISIBILITY, row?.visibility || 'private'),
    };
  },
  out: (r) => ({
    id: r.id, name: r.name, datasetId: r.dataset_id, config: parseJson(r.config, {}),
    ownerId: r.owner_id, visibility: r.visibility, createdAt: r.created_at, updatedAt: r.updated_at,
  }),
});

// Report blocks (with chart snapshots, tables and images) live in
// storage/reports/<id>.json; da_reports.content only holds {"count": n}.
const reportKey = (id) => `reports/${Number(id)}.json`;
const blockCount = (content) => {
  const c = parseJson(content, null);
  return Array.isArray(c) ? c.length : Number(c?.count ?? 0);
};

crud({
  path: 'reports', table: 'da_reports', label: 'laporan',
  fields: async (req, row) => {
    const vals = {
      title: need(str(req.body?.title) || row?.title, 'Tajuk laporan diperlukan.'),
      summary: req.body?.summary !== undefined ? (str(req.body.summary) || null) : (row?.summary ?? null),
      status: oneOf(str(req.body?.status), REPORT_STATUS, row?.status || 'draf'),
      visibility: oneOf(str(req.body?.visibility), VISIBILITY, row?.visibility || 'private'),
    };
    if (req.body?.blocks !== undefined || !row) {
      const blocks = Array.isArray(req.body?.blocks) ? req.body.blocks : [];
      req.reportJson = jsonField(blocks, 'Laporan terlalu besar (had 20 MB). Kurangkan bilangan baris jadual atau imej.');
      vals.content = JSON.stringify({ count: blocks.length });
    }
    return vals;
  },
  afterSave: async (req, id) => {
    if (req.reportJson === undefined) return;
    await storage.put(reportKey(id), req.reportJson, { contentType: 'application/json' });
  },
  expand: async (item, row) => {
    let blocks = [];
    try { blocks = JSON.parse((await storage.get(reportKey(row.id))).toString('utf8')); } catch {
      const legacy = parseJson(row.content, null); // content stored inline
      if (Array.isArray(legacy)) blocks = legacy;
    }
    return { ...item, blocks };
  },
  afterDelete: (id) => storage.remove(reportKey(id)),
  out: (r) => ({
    id: r.id, title: r.title, summary: r.summary, status: r.status, blockCount: blockCount(r.content),
    ownerId: r.owner_id, visibility: r.visibility, createdAt: r.created_at, updatedAt: r.updated_at,
  }),
});

// ── AI narrative (Claude) ──────────────────────────────────────────────────
router.get('/analysis/ai/status', (_req, res) => res.json(aiStatus()));

router.post('/analysis/ai/narrative', aiLimiter, ah(async (req, res) => {
  const result = await writeNarrative({
    title: str(req.body?.title),
    language: oneOf(str(req.body?.language), ['ms', 'en'], 'ms'),
    style: oneOf(str(req.body?.style), ['ringkasan', 'penemuan', 'kesimpulan'], 'penemuan'),
    instructions: str(req.body?.instructions).slice(0, 2000),
    evidence: Array.isArray(req.body?.evidence) ? req.body.evidence : [],
  });
  await logActivity(me(req).id, 'AI', 'da_reports', int(req.body?.reportId), `Jana naratif AI (${result.model})`);
  res.json(result);
}));

export default router;

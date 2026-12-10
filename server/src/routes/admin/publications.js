// Port of admin/admin_penerbitan.php
import express from 'express';
import { pool, q, one, exec, ident, tableExists, columns, withTransaction } from '../../db.js';
import { ah, HttpError, str, int, orNull, page as pageOf, oneOf, likeEscape } from '../../utils/http.js';
import { upload, uploadThumb, uploadThumbDual } from '../../utils/uploads.js';
import { logActivity } from '../../utils/activityLog.js';
import {
  CATEGORIES, HAS_HITS, HAS_THUMB, HAS_THUMB_DUAL, HAS_THEME, HAS_QUARTER, HAS_MONTH, HAS_SERIES,
  MANAGED_THEME, FREQ_OPTIONS, PUB_STATUSES, isSuperadmin,
} from '../../config.js';
import { categoryStats } from './common.js';

const router = express.Router();
const LIMIT = 20;

const checkTable = (t) => {
  if (!CATEGORIES[t]) throw new HttpError(400, 'Data tidak sah.');
  return t;
};

/** save_tags() */
async function saveTags(conn, itemId, itemType, tagIds) {
  if (!(await tableExists('global_item_tags'))) return;
  await exec('DELETE FROM global_item_tags WHERE id_item = ? AND item_type = ?', [itemId, itemType], conn);
  for (const tid of tagIds) {
    if (tid > 0) await exec('INSERT INTO global_item_tags (id_item, item_type, id_tag) VALUES (?,?,?)', [itemId, itemType, tid], conn);
  }
}

const tagIdsFrom = (v) => [].concat(v ?? []).map((x) => int(x)).filter((x) => x > 0);

// ── Lookups for the add/edit modals ─────────────────────────────────────────
router.get('/publications-meta', ah(async (_req, res) => {
  const allTags = (await tableExists('tags')) ? await q('SELECT * FROM tags ORDER BY tag_name_ms ASC') : [];
  const themes = (await q(
    "SELECT DISTINCT theme FROM `penerbitan-dosm` WHERE theme IS NOT NULL AND theme != '' ORDER BY theme ASC",
  )).map((r) => r.theme);
  res.json({
    allTags,
    allThemes: themes,
    managedTheme: MANAGED_THEME,
    freqOptions: FREQ_OPTIONS,
    flags: {
      HAS_HITS, HAS_THUMB, HAS_THUMB_DUAL, HAS_THEME, HAS_QUARTER, HAS_MONTH, HAS_SERIES,
    },
  });
}));

// ── List records for a tab ──────────────────────────────────────────────────
router.get('/publications/:table', ah(async (req, res) => {
  const table = checkTable(req.params.table);
  const cols = await columns(table);
  const page = pageOf(req.query.p);
  const search = str(req.query.s);
  const fYear = str(req.query.f_year);
  const fStatus = str(req.query.f_status);
  const fTema = str(req.query.f_tema);

  const where = [];
  const params = [];
  if (search) {
    where.push('(title_ms LIKE ? OR title_en LIKE ?)');
    params.push(`%${likeEscape(search)}%`, `%${likeEscape(search)}%`);
  }
  if (fYear) { where.push('year = ?'); params.push(fYear); }
  if (fStatus && cols.has('status')) { where.push('status = ?'); params.push(fStatus); }
  if (fTema && HAS_THEME.includes(table)) { where.push('theme = ?'); params.push(fTema); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = Number((await one(`SELECT COUNT(*) AS c FROM ${ident(table)} ${whereSql}`, params))?.c ?? 0);
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  const order = cols.has('id_auto') ? 'ORDER BY id_auto DESC' : '';
  const records = await q(
    `SELECT * FROM ${ident(table)} ${whereSql} ${order} LIMIT ? OFFSET ?`,
    [...params, LIMIT, (page - 1) * LIMIT],
  );

  const years = (await q(`SELECT DISTINCT year FROM ${ident(table)} ORDER BY year DESC`)).map((r) => r.year);
  const tabThemes = HAS_THEME.includes(table)
    ? (await q(`SELECT DISTINCT theme FROM ${ident(table)} WHERE theme IS NOT NULL AND theme != '' ORDER BY theme ASC`)).map((r) => r.theme)
    : [];

  // Tags per record (batch)
  const ids = records.map((r) => r.id_auto).filter(Boolean);
  const tagsMap = {};
  if (ids.length && (await tableExists('global_item_tags'))) {
    // Placeholders are expanded here rather than passing an array to a single
    // `?`: that expansion is a mysql2 feature, and Postgres reads the array as
    // a single value instead.
    const rows = await q(
      `SELECT git.id_item, t.id_tag, t.tag_name_ms, t.tag_name_en
         FROM global_item_tags git JOIN tags t ON git.id_tag = t.id_tag
        WHERE git.id_item IN (${ids.map(() => '?').join(', ')}) AND git.item_type = ?`,
      [...ids, table],
    );
    rows.forEach((r) => { (tagsMap[r.id_item] ||= []).push(r); });
  }

  res.json({
    table, page, pages, total, limit: LIMIT,
    records: records.map((r) => ({ ...r, tags: tagsMap[r.id_auto] || [] })),
    years, tabThemes,
    ...(await categoryStats()),
  });
}));

// ── TAMBAH REKOD (one form can create records in several tables) ────────────
router.post('/publications', upload.any(), ah(async (req, res) => {
  const b = req.body;
  const user = req.session.user;
  const superadmin = isSuperadmin(user);

  const titleMs = str(b.title_ms);
  const titleEn = str(b.title_en);
  const year = str(b.year) || String(new Date().getFullYear());
  const status = oneOf(str(b.status), PUB_STATUSES, 'draft');
  const frequency = oneOf(str(b.frequency), FREQ_OPTIONS, 'Tahunan');
  const releasedDate = orNull(b.released_date);
  const quarter = orNull(b.quarter);
  const month = orNull(b.month);
  const seriesId = orNull(b.series_id);
  const theme = str(b.theme_select) === 'TEMA_BAHARU' ? str(b.new_theme_input) : str(b.theme_select);
  const tags = tagIdsFrom(b.document_tags);

  const has = (k) => b[k] === 'on' || b[k] === '1' || b[k] === 'true';
  const comps = {
    penerbitan: has('has_penerbitan'), infografik: has('has_infografik'), nota: has('has_nota'),
    newsletter: has('has_newsletter'), piawaian: has('has_piawaian'), kertas: has('has_kertas'),
  };

  if (!titleMs || !titleEn) throw new HttpError(400, 'Tajuk BM dan EN wajib diisi.');
  if (!Object.values(comps).some(Boolean)) throw new HttpError(400, 'Sila pilih sekurang-kurangnya satu komponen.');
  if (!superadmin && theme !== MANAGED_THEME) {
    throw new HttpError(403, `Akaun Admin hanya dibenarkan menambah rekod bertema "${MANAGED_THEME}".`);
  }
  if (!superadmin && (comps.newsletter || comps.piawaian)) {
    throw new HttpError(403, 'Komponen Newsletter / Piawaian Klasifikasi tidak menyokong tema dan tidak boleh ditambah oleh akaun Admin.');
  }

  const altTitle = (prefix) => {
    const same = has(`${prefix}_same_title`);
    return same
      ? [titleMs, titleEn]
      : [str(b[`${prefix}_title_ms`]) || titleMs, str(b[`${prefix}_title_en`]) || titleEn];
  };

  const added = [];
  await withTransaction(async (conn) => {
    const insert = async (table, data, label, thumb) => {
      const keys = Object.keys(data);
      const r = await exec(
        `INSERT INTO ${ident(table)} (${keys.map(ident).join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
        keys.map((k) => data[k]), conn,
      );
      const id = r.insertId;
      if (thumb) await thumb(id);
      await saveTags(conn, id, table, tags);
      await logActivity(user.id, 'TAMBAH', table, id, `Tambah: ${data.title_ms}`, conn);
      added.push(`${label} (#${id})`);
    };
    const base = { year, frequency, status, released_date: releasedDate };

    if (comps.penerbitan) {
      await insert('penerbitan-dosm', {
        title_ms: titleMs, title_en: titleEn, theme, ...base,
        url_ms: str(b.pub_url_ms), url_en: str(b.pub_url_en), quarter, month,
      }, 'Penerbitan DOSM', (id) => uploadThumb(req, 'pub_thumbnail', 'penerbitan-dosm', id, conn));
    }
    if (comps.infografik) {
      const [ms, en] = altTitle('info');
      await insert('infografik', {
        title_ms: ms, title_en: en, theme, ...base, url_ms: str(b.info_url_ms), url_en: str(b.info_url_en),
      }, 'Infografik', (id) => uploadThumbDual(req, 'info_thumbnail_ms', 'info_thumbnail_en', 'infografik', id, conn));
    }
    if (comps.nota) {
      const [ms, en] = altTitle('nota');
      await insert('nota-teknikal', {
        title_ms: ms, title_en: en, theme, ...base, url_ms: str(b.nota_url_ms), url_en: str(b.nota_url_en),
      }, 'Nota Teknikal', (id) => uploadThumbDual(req, 'nota_thumbnail_ms', 'nota_thumbnail_en', 'nota-teknikal', id, conn));
    }
    if (comps.newsletter) {
      const [ms, en] = altTitle('nl');
      await insert('newsletter', {
        title_ms: ms, title_en: en, ...base, url_ms: str(b.nl_url_ms), url_en: str(b.nl_url_en), series_id: seriesId,
      }, 'Newsletter', (id) => uploadThumb(req, 'nl_thumbnail', 'newsletter', id, conn));
    }
    if (comps.piawaian) {
      const [ms, en] = altTitle('piawaian');
      await insert('piawaian-klasifikasi', {
        title_ms: ms, title_en: en, ...base, url_ms: str(b.piawaian_url_ms), url_en: str(b.piawaian_url_en),
      }, 'Piawaian Klasifikasi');
    }
    if (comps.kertas) {
      const [ms, en] = altTitle('kertas');
      await insert('kertas-kajian', {
        title_ms: ms, title_en: en, theme, ...base, url_ms: str(b.kertas_url_ms), url_en: str(b.kertas_url_en),
      }, 'Kertas Kajian');
    }
  }).catch((err) => {
    if (err instanceof HttpError) throw err;
    throw new HttpError(500, `Ralat: ${err.message}`);
  });
  res.json({ success: true, message: `${added.length} komponen berjaya disimpan: ${added.join(', ')}` });
}));

/** Can this account change the given record? (admin = managed theme only) */
async function assertCanManage(user, table, id) {
  if (isSuperadmin(user)) return;
  if (!HAS_THEME.includes(table)) {
    throw new HttpError(403, `Akaun Admin hanya dibenarkan mengurus rekod bertema "${MANAGED_THEME}".`);
  }
  const cur = await one(`SELECT theme FROM ${ident(table)} WHERE id_auto = ?`, [id]);
  if (cur?.theme !== MANAGED_THEME) {
    throw new HttpError(403, `Akaun Admin hanya dibenarkan mengurus rekod bertema "${MANAGED_THEME}".`);
  }
}

// ── EDIT REKOD ──────────────────────────────────────────────────────────────
router.put('/publications/:table/:id', upload.any(), ah(async (req, res) => {
  const table = checkTable(req.params.table);
  const id = int(req.params.id);
  if (!id) throw new HttpError(400, 'Data tidak sah.');
  const user = req.session.user;
  await assertCanManage(user, table, id);

  const b = req.body;
  const titleMs = str(b.edit_title_ms);
  const titleEn = str(b.edit_title_en);
  if (!titleMs || !titleEn) throw new HttpError(400, 'Tajuk BM dan EN wajib diisi.');

  const set = {
    title_ms: titleMs,
    title_en: titleEn,
    year: str(b.edit_year) || String(new Date().getFullYear()),
    frequency: oneOf(str(b.edit_frequency), FREQ_OPTIONS, 'Tahunan'),
    url_ms: str(b.edit_url_ms),
    url_en: str(b.edit_url_en),
    status: oneOf(str(b.edit_status), PUB_STATUSES, 'draft'),
    released_date: orNull(b.edit_released_date),
  };
  if (HAS_THEME.includes(table)) {
    set.theme = isSuperadmin(user)
      ? (str(b.edit_theme_select) === 'TEMA_BAHARU' ? str(b.edit_new_theme) : str(b.edit_theme_select))
      : MANAGED_THEME; // admin cannot move a record out of the managed theme
  }
  if (HAS_QUARTER.includes(table)) set.quarter = orNull(b.edit_quarter);
  if (HAS_MONTH.includes(table)) set.month = orNull(b.edit_month);
  if (HAS_SERIES.includes(table)) set.series_id = orNull(b.edit_series_id);

  const keys = Object.keys(set);
  await exec(
    `UPDATE ${ident(table)} SET ${keys.map((k) => `${ident(k)} = ?`).join(', ')} WHERE id_auto = ?`,
    [...keys.map((k) => set[k]), id],
  );
  if (HAS_THUMB_DUAL.includes(table)) await uploadThumbDual(req, 'edit_thumbnail_ms', 'edit_thumbnail_en', table, id);
  else if (HAS_THUMB.includes(table)) await uploadThumb(req, 'edit_thumbnail', table, id);

  await saveTags(pool, id, table, tagIdsFrom(b.edit_tags));
  await logActivity(user.id, 'KEMASKINI', table, id, `Edit: ${titleMs}`);
  res.json({ success: true, message: `Rekod #${id} berjaya dikemaskini.` });
}));

// ── PADAM REKOD ─────────────────────────────────────────────────────────────
router.delete('/publications/:table/:id', ah(async (req, res) => {
  const table = checkTable(req.params.table);
  const id = int(req.params.id);
  if (!id) throw new HttpError(400, 'Data tidak sah.');
  const user = req.session.user;
  await assertCanManage(user, table, id);

  const row = await one(`SELECT title_ms FROM ${ident(table)} WHERE id_auto = ?`, [id]);
  const title = row?.title_ms ?? `#${id}`;
  await exec(`DELETE FROM ${ident(table)} WHERE id_auto = ?`, [id]);
  if (await tableExists('global_item_tags')) {
    await exec('DELETE FROM global_item_tags WHERE id_item = ? AND item_type = ?', [id, table]);
  }
  await logActivity(user.id, 'PADAM', table, id, `Padam: ${title}`);
  res.json({ success: true, message: `Rekod "${title}" berjaya dipadam.` });
}));

// ── TINDAKAN PUKAL ──────────────────────────────────────────────────────────
/**
 * Apply one change to several records at once.
 *
 * The per-record permission rule is checked for EVERY id before anything is
 * written, and the whole batch is refused if any record falls outside what the
 * account may manage. Checking only the first would let an admin publish
 * records belonging to another theme by selecting them alongside their own.
 */
const BULK_MAX = 200;

router.post('/publications/:table/bulk', ah(async (req, res) => {
  const table = checkTable(req.params.table);
  const user = req.session.user;
  const action = oneOf(str(req.body.action), ['status', 'theme'], '');
  if (!action) throw new HttpError(400, 'Tindakan tidak sah.');

  const ids = [...new Set([].concat(req.body.ids ?? []).map((x) => int(x)).filter((x) => x > 0))];
  if (!ids.length) throw new HttpError(400, 'Tiada rekod dipilih.');
  if (ids.length > BULK_MAX) throw new HttpError(400, `Maksimum ${BULK_MAX} rekod setiap kali.`);

  const themed = HAS_THEME.includes(table);
  const ph = ids.map(() => '?').join(',');
  const rows = await q(
    `SELECT id_auto, title_ms, status${themed ? ', theme' : ''} FROM ${ident(table)} WHERE id_auto IN (${ph})`,
    ids,
  );
  if (rows.length !== ids.length) throw new HttpError(400, 'Sebahagian rekod tidak ditemui.');

  if (!isSuperadmin(user)) {
    const outside = themed ? rows.filter((r) => r.theme !== MANAGED_THEME) : rows;
    if (outside.length) {
      throw new HttpError(403, `${outside.length} daripada ${rows.length} rekod di luar tema "${MANAGED_THEME}". Akaun Admin hanya dibenarkan mengurus rekod bertema tersebut.`);
    }
  }

  let column; let value; let label;
  if (action === 'status') {
    value = oneOf(str(req.body.value), PUB_STATUSES, '');
    if (!value) throw new HttpError(400, 'Status tidak sah.');
    column = 'status';
    label = `Status → ${value}`;
  } else {
    // Mirrors the edit route: an admin cannot move a record between themes.
    if (!isSuperadmin(user)) throw new HttpError(403, 'Hanya Superadmin boleh menukar tema.');
    if (!themed) throw new HttpError(400, 'Jadual ini tiada tema.');
    value = str(req.body.value);
    if (!value) throw new HttpError(400, 'Tema tidak sah.');
    column = 'theme';
    label = `Tema → ${value}`;
  }

  // Records already holding the target value are left alone, so the count
  // reported back is what actually changed and the log has no empty entries.
  const changed = rows.filter((r) => String(r[column] ?? '') !== value);

  await withTransaction(async (conn) => {
    for (const row of changed) {
      await exec(
        `UPDATE ${ident(table)} SET ${ident(column)} = ? WHERE id_auto = ?`,
        [value, row.id_auto], conn,
      );
      await logActivity(user.id, 'KEMASKINI', table, row.id_auto, `Pukal — ${label}: ${row.title_ms}`, conn);
    }
  });

  const skipped = rows.length - changed.length;
  res.json({
    success: true,
    changed: changed.length,
    skipped,
    message: changed.length
      ? `${changed.length} rekod dikemaskini (${label}).${skipped ? ` ${skipped} sudah berada pada nilai tersebut.` : ''}`
      : 'Tiada perubahan — semua rekod sudah berada pada nilai tersebut.',
  });
}));

export default router;

// Port of admin/admin_tags.php
import express from 'express';
import { q, one, exec } from '../../db.js';
import { ah, HttpError, str, int, page as pageOf, likeEscape } from '../../utils/http.js';
import { logActivity } from '../../utils/activityLog.js';

const router = express.Router();
const PER = 20;
const count = async (sql, params = []) => Number((await one(sql, params))?.c ?? 0);

router.get('/tags', ah(async (req, res) => {
  const search = str(req.query.q);
  const page = pageOf(req.query.p);
  const where = search ? 'WHERE t.tag_name_ms LIKE ? OR t.tag_name_en LIKE ?' : '';
  const params = search ? [`%${likeEscape(search)}%`, `%${likeEscape(search)}%`] : [];

  const total = await count(`SELECT COUNT(*) AS c FROM tags t ${where}`, params);
  const tags = await q(`
    SELECT t.id_tag, t.tag_name_ms, t.tag_name_en, COUNT(g.id_link) AS usage_count
      FROM tags t LEFT JOIN global_item_tags g ON g.id_tag = t.id_tag
      ${where}
     GROUP BY t.id_tag, t.tag_name_ms, t.tag_name_en
     ORDER BY usage_count DESC, t.tag_name_ms ASC
     LIMIT ? OFFSET ?`, [...params, PER, (page - 1) * PER]);

  const statTotal = await count('SELECT COUNT(*) AS c FROM tags');
  const statUsed = await count('SELECT COUNT(DISTINCT id_tag) AS c FROM global_item_tags');
  res.json({
    tags: tags.map((t) => ({ ...t, usage_count: Number(t.usage_count) })),
    total, page, pages: Math.max(1, Math.ceil(total / PER)), per: PER,
    stats: {
      total: statTotal,
      used: statUsed,
      unused: statTotal - statUsed,
      links: await count('SELECT COUNT(*) AS c FROM global_item_tags'),
    },
    typeBreakdown: await q('SELECT item_type, COUNT(*) AS c FROM global_item_tags GROUP BY item_type ORDER BY c DESC'),
  });
}));

router.post('/tags', ah(async (req, res) => {
  const ms = str(req.body?.tag_name_ms);
  const en = str(req.body?.tag_name_en);
  if (!ms || !en) throw new HttpError(400, 'Sila isi kedua-dua nama tag (BM & EN).');
  if (await one('SELECT id_tag FROM tags WHERE tag_name_ms = ? OR tag_name_en = ?', [ms, en])) {
    throw new HttpError(409, 'Tag dengan nama tersebut sudah wujud.');
  }
  const r = await exec('INSERT INTO tags (tag_name_ms, tag_name_en) VALUES (?,?)', [ms, en]);
  await logActivity(req.session.user.id, 'TAMBAH', 'tags', r.insertId, `Tambah tag: ${ms} / ${en}`);
  res.json({ success: true, message: `Tag "${ms}" berjaya ditambah.` });
}));

router.put('/tags/:id', ah(async (req, res) => {
  const id = int(req.params.id);
  const ms = str(req.body?.tag_name_ms);
  const en = str(req.body?.tag_name_en);
  if (!id || !ms || !en) throw new HttpError(400, 'Data tidak lengkap untuk kemaskini.');
  if (await one('SELECT id_tag FROM tags WHERE (tag_name_ms = ? OR tag_name_en = ?) AND id_tag != ?', [ms, en, id])) {
    throw new HttpError(409, 'Nama tag tersebut sudah digunakan oleh tag lain.');
  }
  await exec('UPDATE tags SET tag_name_ms = ?, tag_name_en = ? WHERE id_tag = ?', [ms, en, id]);
  await logActivity(req.session.user.id, 'KEMASKINI', 'tags', id, `Kemaskini tag #${id}: ${ms} / ${en}`);
  res.json({ success: true, message: 'Tag berjaya dikemaskini.' });
}));

router.delete('/tags/:id', ah(async (req, res) => {
  const id = int(req.params.id);
  if (!id) throw new HttpError(400, 'Data tidak sah.');
  const row = await one('SELECT tag_name_ms FROM tags WHERE id_tag = ?', [id]);
  // The PHP version used a non-existent column (id_tags) here, so links were never removed.
  await exec('DELETE FROM global_item_tags WHERE id_tag = ?', [id]);
  await exec('DELETE FROM tags WHERE id_tag = ?', [id]);
  await logActivity(req.session.user.id, 'PADAM', 'tags', id, `Padam tag: ${row?.tag_name_ms ?? `#${id}`}`);
  res.json({ success: true, message: 'Tag berjaya dipadam beserta semua perkaitannya.' });
}));

export default router;

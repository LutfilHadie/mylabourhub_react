// Port of admin/admin_logs.php (audit log + user management)
// plus the account settings page that admin_account.php links pointed to.
import express from 'express';
import { q, one, exec, tableExists } from '../../db.js';
import { ah, HttpError, str, int, page as pageOf, oneOf, likeEscape } from '../../utils/http.js';
import { logActivity } from '../../utils/activityLog.js';
import { hashPassword, verifyPassword } from '../../utils/passwords.js';
import { CATEGORIES, MEDIA_CATEGORIES } from '../../config.js';
import { requireSuperadmin } from '../../middleware/auth.js';

const router = express.Router();
const LOG_LIMIT = 20;
const USER_LIMIT = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/*
 * Who may manage accounts.
 *
 * The audit log and the user list are the portal's record of who did what, and
 * creating an account, deleting one or resetting a password are the strongest
 * powers the panel has. Left open to every admin they also undo every other
 * restriction: an admin who can set a role to superadmin, or reset the
 * superadmin's password and sign in as them, is a superadmin in all but name,
 * and the theme rules in publications.js stop meaning anything.
 *
 * The analysis module already treats the activity log as superadmin-only, so
 * reading it here follows the same line.
 *
 * Settings for one's own account stay open to every admin — they are below,
 * after this group, and deliberately outside it.
 */
router.use(['/logs', '/users'], requireSuperadmin);

// ── Audit log ───────────────────────────────────────────────────────────────
router.get('/logs', ah(async (req, res) => {
  if (!(await tableExists('activity_logs'))) {
    return res.json({ logs: [], total: 0, page: 1, pages: 1, actionTypes: [], tableNames: [], actionCounts: {}, allCategories: { ...CATEGORIES, ...MEDIA_CATEGORIES } });
  }
  const page = pageOf(req.query.lp);
  const where = [];
  const params = [];
  const fAction = str(req.query.f_action);
  const fTable = str(req.query.f_table);
  const fUser = str(req.query.f_user);
  const fFrom = str(req.query.f_date_from);
  const fTo = str(req.query.f_date_to);
  if (fAction) { where.push('al.action_type = ?'); params.push(fAction); }
  if (fTable) { where.push('al.table_name = ?'); params.push(fTable); }
  if (fUser) { where.push('(u.fullname LIKE ? OR u.email LIKE ?)'); params.push(`%${likeEscape(fUser)}%`, `%${likeEscape(fUser)}%`); }
  if (fFrom) { where.push('DATE(al.created_at) >= ?'); params.push(fFrom); }
  if (fTo) { where.push('DATE(al.created_at) <= ?'); params.push(fTo); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = Number((await one(`SELECT COUNT(*) AS total FROM activity_logs al LEFT JOIN users u ON al.user_id = u.id ${whereSql}`, params))?.total ?? 0);
  const logs = await q(
    `SELECT al.*, u.fullname, u.email FROM activity_logs al LEFT JOIN users u ON al.user_id = u.id
     ${whereSql} ORDER BY al.id_log DESC LIMIT ? OFFSET ?`,
    [...params, LOG_LIMIT, (page - 1) * LOG_LIMIT],
  );
  const actionCounts = {};
  (await q('SELECT action_type, COUNT(*) AS c FROM activity_logs GROUP BY action_type'))
    .forEach((r) => { actionCounts[r.action_type] = Number(r.c); });

  res.json({
    logs, total, page, pages: Math.max(1, Math.ceil(total / LOG_LIMIT)),
    actionTypes: (await q('SELECT DISTINCT action_type FROM activity_logs ORDER BY action_type')).map((r) => r.action_type),
    tableNames: (await q('SELECT DISTINCT table_name FROM activity_logs ORDER BY table_name')).map((r) => r.table_name),
    actionCounts,
    allCategories: { ...CATEGORIES, ...MEDIA_CATEGORIES },
  });
}));

// ── Users ───────────────────────────────────────────────────────────────────
router.get('/users', ah(async (req, res) => {
  const page = pageOf(req.query.up);
  const search = str(req.query.u_search);
  const where = search ? 'WHERE fullname LIKE ? OR email LIKE ? OR agency LIKE ?' : '';
  const like = `%${likeEscape(search)}%`;
  const params = search ? [like, like, like] : [];
  const total = Number((await one(`SELECT COUNT(*) AS t FROM users ${where}`, params))?.t ?? 0);
  const users = await q(
    `SELECT id, fullname, email, phone, agency, role, created_at FROM users ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, USER_LIMIT, (page - 1) * USER_LIMIT],
  );
  res.json({ users, total, page, pages: Math.max(1, Math.ceil(total / USER_LIMIT)), selfId: req.session.user.id });
}));

router.post('/users', ah(async (req, res) => {
  const b = req.body || {};
  const fullname = str(b.fullname);
  const email = str(b.email);
  const password = String(b.password ?? '');
  const role = oneOf(str(b.role), ['admin', 'superadmin'], 'admin');
  if (!fullname || !email || !password) throw new HttpError(400, 'Nama penuh, e-mel dan kata laluan wajib diisi.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Format e-mel tidak sah.');
  if (await one('SELECT id FROM users WHERE email = ?', [email])) throw new HttpError(409, 'E-mel ini sudah didaftarkan.');
  const r = await exec(
    'INSERT INTO users (fullname, email, phone, agency, password, role) VALUES (?,?,?,?,?,?)',
    [fullname, email, str(b.phone), str(b.agency), await hashPassword(password), role],
  );
  await logActivity(req.session.user.id, 'TAMBAH', 'users', r.insertId, `Tambah user: ${fullname} (${email}) [${role}]`);
  res.json({ success: true, message: `Akaun ${fullname} berjaya ditambah.` });
}));

router.delete('/users/:id', ah(async (req, res) => {
  const id = int(req.params.id);
  if (!id || id === Number(req.session.user.id)) throw new HttpError(400, 'Tidak boleh memadam akaun sendiri.');
  const row = await one('SELECT fullname, email FROM users WHERE id = ?', [id]);
  if (!row) throw new HttpError(404, 'Pengguna tidak dijumpai.');
  await exec('DELETE FROM users WHERE id = ?', [id]);
  await logActivity(req.session.user.id, 'PADAM', 'users', id, `Padam user: ${row.fullname} (${row.email})`);
  res.json({ success: true, message: `Akaun ${row.fullname} telah dipadam.` });
}));

router.post('/users/:id/reset-password', ah(async (req, res) => {
  const id = int(req.params.id);
  const pw = String(req.body?.new_password ?? '');
  if (!id || pw.length < 6) throw new HttpError(400, 'Kata laluan mestilah sekurang-kurangnya 6 aksara.');
  const target = await one('SELECT id FROM users WHERE id = ?', [id]);
  if (!target) throw new HttpError(404, 'Pengguna tidak dijumpai.');
  await exec('UPDATE users SET password = ? WHERE id = ?', [await hashPassword(pw), id]);
  await logActivity(req.session.user.id, 'KEMASKINI', 'users', id, `Reset kata laluan untuk user ID ${id}`);
  res.json({ success: true, message: 'Kata laluan berjaya ditetapkan semula.' });
}));

// ── Own account (admin_account.php was linked everywhere but missing) ───────
router.get('/account', ah(async (req, res) => {
  const u = await one('SELECT id, fullname, email, phone, agency, role, created_at FROM users WHERE id = ?', [req.session.user.id]);
  res.json({ account: u });
}));

router.put('/account', ah(async (req, res) => {
  const fullname = str(req.body?.fullname);
  if (!fullname) throw new HttpError(400, 'Nama penuh wajib diisi.');
  await exec('UPDATE users SET fullname = ?, phone = ?, agency = ? WHERE id = ?',
    [fullname, str(req.body?.phone), str(req.body?.agency), req.session.user.id]);
  req.session.user = { ...req.session.user, name: fullname };
  await logActivity(req.session.user.id, 'KEMASKINI', 'users', req.session.user.id, 'Kemaskini profil sendiri');
  res.json({ success: true, message: 'Profil berjaya dikemaskini.', user: req.session.user });
}));

router.post('/account/password', ah(async (req, res) => {
  const current = String(req.body?.current_password ?? '');
  const next = String(req.body?.new_password ?? '');
  if (next.length < 6) throw new HttpError(400, 'Kata laluan baharu mestilah sekurang-kurangnya 6 aksara.');
  const u = await one('SELECT password FROM users WHERE id = ?', [req.session.user.id]);
  if (!(await verifyPassword(current, u?.password))) throw new HttpError(400, 'Kata laluan semasa salah.');
  await exec('UPDATE users SET password = ? WHERE id = ?', [await hashPassword(next), req.session.user.id]);
  await logActivity(req.session.user.id, 'KEMASKINI', 'users', req.session.user.id, 'Tukar kata laluan sendiri');
  res.json({ success: true, message: 'Kata laluan berjaya ditukar.' });
}));

export default router;

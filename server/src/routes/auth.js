import express from 'express';
import { one, exec } from '../db.js';
import { ah, HttpError, str } from '../utils/http.js';
import { verifyPassword, hashPassword } from '../utils/passwords.js';
import { loginLimiter, registerLimiter } from '../middleware/security.js';

const router = express.Router();

// A real bcrypt comparison against a throwaway hash, so a missing account costs
// roughly the same time as a wrong password (no timing oracle).
const DUMMY_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
const dummyVerify = () => verifyPassword('not-the-password', DUMMY_HASH).catch(() => false);

const publicUser = (u) => u && ({
  id: u.id,
  name: u.fullname,
  email: u.email,
  role: u.role || 'user', // never fall back to a privileged role
});

// ── login.php ───────────────────────────────────────────────────────────────
router.post('/login', loginLimiter, ah(async (req, res) => {
  const email = str(req.body?.email);
  const password = str(req.body?.password);
  if (!email || !password) throw new HttpError(400, 'Sila masukkan emel dan kata laluan!');

  const user = await one('SELECT * FROM users WHERE email = ?', [email]);
  // One message for both cases: saying "email not found" tells an attacker
  // which addresses are registered.
  const WRONG = 'Emel atau kata laluan tidak sah.';
  if (!user) {
    await dummyVerify(); // keep the response time similar whether or not the email exists
    throw new HttpError(401, WRONG);
  }
  if (!(await verifyPassword(password, user.password))) throw new HttpError(401, WRONG);

  // Same values the PHP session held: user_id, name, role
  await new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
  req.session.user = publicUser(user);
  res.json({ user: req.session.user });
}));

// ── admin/logout.php ────────────────────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('mlh.sid');
    res.json({ success: true });
  });
});

router.get('/me', (req, res) => {
  res.json({ user: req.session?.user ?? null });
});

// ── register.php ────────────────────────────────────────────────────────────
router.post('/register', registerLimiter, ah(async (req, res) => {
  if (String(process.env.ALLOW_REGISTRATION ?? 'true') === 'false') {
    throw new HttpError(403, 'Pendaftaran awam ditutup.');
  }
  const b = req.body || {};
  const fullname = str(b.fullname);
  const email = str(b.email);
  const phone = str(b.phone);
  const agency = str(b.agency);
  const password = String(b.password ?? '');
  const confirm = String(b.confirmpassword ?? password);

  if (!fullname || !email || !phone || !agency || !password) throw new HttpError(400, 'Sila lengkapkan semua medan.');
  if (password.length < 6) throw new HttpError(400, 'Kata laluan mestilah sekurang-kurangnya 6 aksara.');
  if (password !== confirm) throw new HttpError(400, 'Pengesahan kata laluan tidak sepadan.');
  if (await one('SELECT id FROM users WHERE email = ?', [email])) throw new HttpError(409, 'Emel ini sudah didaftarkan.');

  // Write the role rather than leaving it to the column, which has no default
  // and accepts NULL: a row with no role is one a later change could read as
  // privileged, and this is the one place the public can create rows in users.
  await exec(
    'INSERT INTO users (fullname, email, phone, agency, password, role) VALUES (?,?,?,?,?,?)',
    [fullname, email, phone, agency, await hashPassword(password), 'user'],
  );
  res.json({ success: true, message: 'Pendaftaran Berjaya!' });
}));

export default router;

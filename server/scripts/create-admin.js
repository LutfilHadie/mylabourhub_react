/**
 * Create a user or reset its password from the command line.
 * Replaces reset_admin.php (which reset the admin password for anyone who
 * opened that URL in a browser).
 *
 *   npm run create-admin -- admin@dosm.gov.my "NewPassword123" superadmin "Admin DOSM"
 */
import 'dotenv/config';
import { pool, one, exec } from '../src/db.js';
import { hashPassword } from '../src/utils/passwords.js';

const [email, password, role = 'superadmin', fullname = 'Admin'] = process.argv.slice(2);

if (!email || !password) {
  console.log('Usage: npm run create-admin -- <email> <password> [admin|superadmin] [full name]');
  process.exit(1);
}
if (password.length < 6) {
  console.log('Password must be at least 6 characters.');
  process.exit(1);
}

const hash = await hashPassword(password);
const existing = await one('SELECT id FROM users WHERE email = ?', [email]);
if (existing) {
  await exec('UPDATE users SET password = ?, role = ? WHERE id = ?', [hash, role, existing.id]);
  console.log(`Updated ${email} (id ${existing.id}) — role ${role}.`);
} else {
  const r = await exec(
    'INSERT INTO users (fullname, email, phone, agency, password, role) VALUES (?,?,?,?,?,?)',
    [fullname, email, '', '', hash, role],
  );
  console.log(`Created ${email} (id ${r.insertId}) — role ${role}.`);
}
await pool.end();

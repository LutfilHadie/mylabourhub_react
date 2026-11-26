import bcrypt from 'bcryptjs';

// PHP's password_hash() produces "$2y$…" bcrypt hashes. They are byte-for-byte
// compatible with "$2a$/$2b$", so we normalise the prefix before comparing.
// Hashes created here ("$2a$…") are also accepted by PHP's password_verify(),
// so both systems can share the same users table during the switch-over.
export async function verifyPassword(plain, hash) {
  if (!hash || typeof hash !== 'string') return false;
  const normalised = hash.replace(/^\$2y\$/, '$2a$');
  try {
    return await bcrypt.compare(String(plain), normalised);
  } catch {
    return false;
  }
}

export function hashPassword(plain) {
  return bcrypt.hash(String(plain), 10);
}

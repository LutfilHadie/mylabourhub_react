// Hardening for a publicly reachable deployment.
//
// Deliberately dependency-free: a government deployment is easier to review
// when the security-relevant code is readable in one file.
import { HttpError } from '../utils/http.js';

const isProd = () => process.env.NODE_ENV === 'production';
const DEFAULT_SECRETS = ['dev-only-secret', 'change-me-to-a-long-random-string', 'mlbh-8f3k2j9x7q1m5z0p'];

/**
 * Refuse to boot in production with development credentials still in place.
 * Better a clear failure at startup than a quietly insecure public site.
 */
export function assertProductionConfig() {
  if (!isProd()) return [];
  const fatal = [];
  const warn = [];
  const secret = process.env.SESSION_SECRET || '';
  if (!secret || DEFAULT_SECRETS.includes(secret)) fatal.push('SESSION_SECRET is missing or still the example value. Generate one: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"');
  if (secret && secret.length < 32 && !DEFAULT_SECRETS.includes(secret)) fatal.push('SESSION_SECRET is too short (use 32+ characters).');
  if (String(process.env.ALLOW_REGISTRATION ?? 'true') !== 'false') fatal.push('ALLOW_REGISTRATION must be false in production: any self-registered account can reach the admin panel.');
  if (String(process.env.COOKIE_SECURE) !== 'true') warn.push('COOKIE_SECURE is not true — set it to true when the site is served over HTTPS.');
  // Check whichever engine is actually in use — the two read different settings.
  const usingPostgres = String(process.env.DB_CLIENT || '').toLowerCase() === 'postgres' || !!process.env.DATABASE_URL;
  if (usingPostgres) {
    if (!process.env.DATABASE_URL && !process.env.PG_PASSWORD) warn.push('PG_PASSWORD is empty. Set the database password (or DATABASE_URL).');
  } else if (!process.env.DB_PASSWORD && (process.env.DB_USER || 'root') === 'root') {
    warn.push('The database is being accessed as root with no password. Create a dedicated MySQL user with a password and only the privileges this app needs.');
  }

  if (fatal.length) {
    console.error('\nRefusing to start in production:\n' + fatal.map((m) => '  ✗ ' + m).join('\n') + '\n');
    throw new Error('Insecure production configuration.');
  }
  return warn;
}

/** Headers that are safe for this site (no CSP: the pages load fonts/icons from CDNs and embed Power BI). */
export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (isProd() && String(process.env.COOKIE_SECURE) === 'true') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  // Never let a browser or proxy cache an API response containing session data.
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
}

/**
 * Fixed-window limiter, per IP (and per account for login).
 * In-memory: correct for the single-process deployment this app is built for.
 * Behind several instances, move this to the database or a shared cache.
 */
function createLimiter({ windowMs, max, message, keyFn }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, windowMs).unref?.();

  return (req, _res, next) => {
    const key = keyFn(req);
    const now = Date.now();
    let e = hits.get(key);
    if (!e || e.reset <= now) { e = { count: 0, reset: now + windowMs }; hits.set(key, e); }
    e.count++;
    if (e.count > max) {
      const mins = Math.ceil((e.reset - now) / 60000);
      return next(new HttpError(429, `${message} Cuba lagi dalam ${mins} minit.`));
    }
    next();
  };
}

const ipOf = (req) => req.ip || req.socket?.remoteAddress || 'unknown';

/** Brute-force protection for the login form. */
export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.LOGIN_MAX_ATTEMPTS || 10),
  message: 'Terlalu banyak percubaan log masuk.',
  keyFn: (req) => `${ipOf(req)}|${String(req.body?.email || '').toLowerCase()}`,
});

/** Stops a script hammering registration (when it is open at all). */
export const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: Number(process.env.REGISTER_MAX_ATTEMPTS || 5),
  message: 'Terlalu banyak percubaan pendaftaran.',
  keyFn: ipOf,
});

/**
 * The feedback form is open to the public and writes a row per submission,
 * so without a limit one script can fill the table.
 */
export const feedbackLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: Number(process.env.FEEDBACK_MAX_PER_HOUR || 10),
  message: 'Terlalu banyak maklum balas dihantar.',
  keyFn: ipOf,
});

/**
 * View counters are public and unauthenticated. The limit keeps a script from
 * inflating them faster than a person could read the pages.
 */
export const hitsLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.HITS_MAX_PER_MINUTE || 60),
  message: 'Terlalu banyak permintaan.',
  keyFn: ipOf,
});

/** Keeps one account from monopolising the AI budget. */
export const aiLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: Number(process.env.AI_MAX_PER_HOUR || 60),
  message: 'Had penggunaan naratif AI sejam dicapai.',
  keyFn: (req) => String(req.session?.user?.id || ipOf(req)),
});

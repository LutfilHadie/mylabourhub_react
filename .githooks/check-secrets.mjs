/**
 * Refuses a commit that carries real staff data or a credential.
 *
 * The repository is public, and a push cannot be taken back: removing a file
 * in a later commit leaves it readable in the history. .gitignore already
 * keeps database/mylabourhub_db.sql out, but it fails silently — `git add -f`,
 * a renamed dump, or a copy saved somewhere else all go straight through.
 * This is the part that says no.
 *
 * What it is NOT: a scanner for every secret. It is aimed at the one dump
 * this project actually has, which is staff names, @dosm.gov.my addresses,
 * phone numbers and bcrypt hashes in bulk.
 *
 * Volume is what separates a leak from ordinary work. The site publishes two
 * departmental addresses, the docs use a couple more as examples, and
 * auth.js holds one fixed hash on purpose; the dump holds hundreds of rows.
 * So single occurrences pass and bulk does not, with the known-good values
 * named below so they never count toward a total.
 *
 * Run by .githooks/pre-commit. To check the working tree by hand:
 *   node .githooks/check-secrets.mjs --all
 */
import { execFileSync } from 'node:child_process';

const git = (args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// Published, documented or deliberate. These never count toward a threshold.
const ALLOW_EMAILS = new Set([
  'mylabourhub@dosm.gov.my', // public contact address, in the footer and Hubungi Kami
  'data.mbls@dosm.gov.my',   // public contact address, Hubungi Kami
  'admin@dosm.gov.my',       // the example account in README / DEPLOYMENT / AZURE
  'nama@dosm.gov.my',        // the same example, in Malay
]);
const ALLOW_HASHES = new Set([
  // auth.js compares against this when no user matches, so that a wrong email
  // and a wrong password take the same time. It is the published bcrypt of
  // "password" and protects nothing.
  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
]);

// A file may never be committed at all, whatever is in it.
const FORBIDDEN_PATH = [
  { re: /(^|\/)\.env$|(^|\/)\.env\.(?!example)/i, why: 'real environment file (only .env.example belongs in git)' },
  { re: /\.sql$/i,                                 why: 'SQL dump — the database holds staff PII' },
  { re: /\.(pem|pfx|p12)$/i,                       why: 'certificate or private key' },
  { re: /(^|\/)id_(rsa|dsa|ecdsa|ed25519)$/i,      why: 'SSH private key' },
];

const EMAIL  = /[A-Za-z0-9._%+-]+@dosm\.gov\.my/gi;
const BCRYPT = /\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}/g;
const PRIVATE_KEY = /-----BEGIN (RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/;
const PHONE = /\b(?:\+?60|0)1[0-9][-\s]?[0-9]{3,4}[-\s]?[0-9]{4}\b/g;

// One or two is someone writing code. A crowd is the dump.
const MAX_EMAILS = 3;
const MAX_HASHES = 1;

const all = process.argv.includes('--all');
let files;
if (all) {
  files = git(['ls-files']).split('\n').filter(Boolean);
} else {
  files = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR']).split('\n').filter(Boolean);
}

const problems = [];

for (const path of files) {
  for (const { re, why } of FORBIDDEN_PATH) {
    if (re.test(path)) problems.push({ path, why, detail: 'this file may not be committed' });
  }

  let body;
  try {
    body = all ? git(['show', `HEAD:${path}`]) : git(['show', `:${path}`]);
  } catch { continue; }           // deleted, or unreadable
  if (body.includes('\u0000')) continue;  // binary
  if (path === '.githooks/check-secrets.mjs') continue; // the allowlist lives here

  const emails = [...new Set((body.match(EMAIL) || []).map((e) => e.toLowerCase()))]
    .filter((e) => !ALLOW_EMAILS.has(e));
  if (emails.length > MAX_EMAILS) {
    problems.push({
      path, why: `${emails.length} distinct @dosm.gov.my addresses`,
      detail: emails.slice(0, 3).join(', ') + (emails.length > 3 ? `, +${emails.length - 3} more` : ''),
    });
  }

  const hashes = [...new Set(body.match(BCRYPT) || [])].filter((h) => !ALLOW_HASHES.has(h));
  if (hashes.length > MAX_HASHES) {
    problems.push({ path, why: `${hashes.length} password hashes`, detail: 'bcrypt hashes are credentials' });
  }

  if (PRIVATE_KEY.test(body)) problems.push({ path, why: 'a private key block', detail: 'never commit a private key' });

  // Emails and hashes together, at any count, is the shape of a user table.
  if (emails.length && hashes.length) {
    problems.push({ path, why: 'addresses and password hashes together', detail: 'this is what a users table looks like' });
  }

  const phones = [...new Set(body.match(PHONE) || [])];
  if (phones.length > 3 && emails.length) {
    problems.push({ path, why: `${phones.length} phone numbers alongside addresses`, detail: 'staff contact details' });
  }
}

if (!problems.length) {
  if (all) console.log('check-secrets: nothing found in the tracked tree.');
  process.exit(0);
}

const seen = new Set();
console.error('\n  Commit stopped: this looks like real data, and the repository is public.\n');
for (const p of problems) {
  const k = p.path + p.why;
  if (seen.has(k)) continue;
  seen.add(k);
  console.error(`    ${p.path}`);
  console.error(`      ${p.why} — ${p.detail}`);
}
console.error(`
  A push cannot be taken back: deleting the file in a later commit leaves it
  readable in the history for anyone who clones the repository.

  If this is test or made-up data, say so by widening the allowlist in
  .githooks/check-secrets.mjs, so the next person is not stopped by it too.
  Only if you are certain:  git commit --no-verify
`);
process.exit(1);

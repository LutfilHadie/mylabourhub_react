/**
 * Check every external credential the server depends on.
 *
 *   npm run doctor
 *
 * Useful after rotating a key, after changing .env, and as the first thing to
 * run when something has stopped working. Prints no secret values.
 */
import 'dotenv/config';

const ok = (s, extra = '') => console.log(`  ✓ ${s}${extra ? ' — ' + extra : ''}`);
const bad = (s, extra = '') => { console.log(`  ✗ ${s}${extra ? ' — ' + extra : ''}`); failed++; };
const skip = (s, extra = '') => console.log(`  - ${s}${extra ? ' — ' + extra : ''}`);
let failed = 0;

console.log('\nMyLabourHub — semakan konfigurasi\n');

// ── database ───────────────────────────────────────────────────────────────
console.log('Pangkalan data');
let db = null;
try {
  db = await import('../src/db.js');
  const engine = db.isPostgres ? 'PostgreSQL' : 'MySQL';
  const row = await db.one('SELECT COUNT(*) AS c FROM users');
  ok(`${engine} bersambung`, `${row.c} pengguna`);
  const tables = ['da_datasets', 'da_reports', 'penerbitan-dosm', 'activity_logs'];
  const missing = [];
  for (const t of tables) if (!(await db.tableExists(t))) missing.push(t);
  if (missing.length) bad('jadual hilang', missing.join(', ') + ' — jalankan npm run migrate');
  else ok('jadual lengkap');

  // users.role decides who reaches the admin panel, so a row that arrives
  // without one must not be able to look like staff. Two things have gone
  // wrong here before and neither shows up until someone registers: the
  // column accepting NULL, and a default quoted twice, which inserts the
  // six characters 'user' (apostrophes and all) instead of the four.
  // information_schema is asked for the public schema by name because
  // Supabase keeps its own auth.users table, whose role column is a
  // different thing entirely.
  if (db.isPostgres) {
    const col = await db.one(
      `SELECT column_default AS def, is_nullable AS nullable FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role'`);
    if (!col) bad('users.role hilang');
    else {
      const def = String(col.def || '');
      const plain = /^'user'(::character varying)?$/.test(def);
      if (col.nullable !== 'NO') {
        bad('users.role menerima NULL',
          "jalankan: ALTER TABLE public.users ALTER COLUMN role SET NOT NULL");
      } else if (!plain) {
        bad('users.role default salah', `${def || 'tiada'} — jalankan: ` +
          "ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'user'");
      } else {
        ok('users.role selamat', "NOT NULL, default 'user'");
      }
    }
  }
} catch (e) {
  bad('tidak dapat bersambung', e.message.slice(0, 110));
  if (/password authentication|Access denied/i.test(e.message)) {
    console.log('      Kata laluan salah. Kemaskini DATABASE_URL (Postgres) atau DB_PASSWORD (MySQL).');
  }
}

// ── file storage ───────────────────────────────────────────────────────────
console.log('\nStoran fail');
try {
  const storage = await import('../src/storage/index.js');
  console.log(`  backend: ${storage.describe()}`);
  const probe = `datasets/_doctor_${Date.now()}.txt`;
  await storage.put(probe, 'ok', { contentType: 'text/plain' });
  const back = await storage.get(probe);
  if (back && back.toString() === 'ok') ok('tulis & baca'); else bad('baca balik gagal');
  await storage.remove(probe);
  if (await storage.exists(probe)) bad('padam gagal'); else ok('padam');

  if (db) {
    const rows = await db.q('SELECT file_name FROM da_datasets WHERE file_name IS NOT NULL');
    let gone = 0;
    for (const r of rows) if (!(await storage.exists(`datasets/${r.file_name}`))) gone++;
    if (gone) bad(`${gone} daripada ${rows.length} fail set data hilang dari storan`);
    else ok(`${rows.length} fail set data hadir`);
  }
} catch (e) {
  bad('storan gagal', e.message.slice(0, 110));
  if (/Invalid.*key|JWT|401|403/i.test(e.message)) {
    console.log('      Kemaskini SUPABASE_SERVICE_ROLE_KEY (Project Settings -> API -> Secret keys).');
  }
}

// ── AI narrative ───────────────────────────────────────────────────────────
console.log('\nNaratif AI');
try {
  const { aiStatus, writeNarrative } = await import('../src/utils/aiNarrative.js');
  const s = aiStatus();
  if (!s.enabled) {
    skip('tidak diaktifkan', 'modul lain tidak terjejas');
  } else {
    console.log(`  provider: ${s.providerLabel} (${s.model})`);
    const r = await writeNarrative({
      title: 'Semakan', language: 'ms', style: 'ringkasan', instructions: 'Satu ayat sahaja.',
      evidence: [{ kind: 'table', label: 'x', text: 'negeri | nilai\nSelangor | 10' }],
    });
    ok('menjana teks', `${r.usage.input}/${r.usage.output} token`);
  }
} catch (e) {
  bad('AI gagal', e.message.slice(0, 110));
}

// ── production safety ──────────────────────────────────────────────────────
console.log('\nKeselamatan');
const reg = String(process.env.ALLOW_REGISTRATION ?? 'true');
if (reg === 'false') ok('pendaftaran awam ditutup');
else bad('pendaftaran awam TERBUKA', 'sesiapa boleh daftar dan masuk panel admin');
const secret = process.env.SESSION_SECRET || '';
if (secret.length >= 32 && !/change-me|dev-only/.test(secret)) ok('SESSION_SECRET kukuh');
else bad('SESSION_SECRET lemah atau contoh');

console.log(failed ? `\n${failed} masalah dijumpai.\n` : '\nSemua pemeriksaan lulus.\n');
process.exit(failed ? 1 : 0);

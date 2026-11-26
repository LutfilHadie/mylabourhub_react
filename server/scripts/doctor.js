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

/**
 * Copy server/storage/** into Supabase Storage.
 *
 *   npm run files:to-supabase            # upload what is missing
 *   npm run files:to-supabase -- --force # re-upload everything
 *   npm run files:to-supabase -- --dry   # list what would be uploaded
 *
 * Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env. The service
 * role key bypasses row-level security, so it belongs on the server only —
 * never in the React app.
 *
 * Buckets (created if missing):
 *   mylabourhub-assets  public   thumbnails and PDFs shown on the public site
 *   mylabourhub-data    private  uploaded datasets and report contents
 */
import 'dotenv/config';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { ASSETS_DIR, DATASETS_DIR, REPORTS_DIR, PUBLIC_BUCKET, PRIVATE_BUCKET } from '../src/storage/index.js';

const FORCE = process.argv.includes('--force');
const DRY = process.argv.includes('--dry');
const CONCURRENCY = Number(process.env.UPLOAD_CONCURRENCY || 6);

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('\n  Set these in server/.env first:\n' +
    '    SUPABASE_URL=https://<project-ref>.supabase.co\n' +
    '    SUPABASE_SERVICE_ROLE_KEY=<service_role key from Project Settings -> API>\n');
  process.exit(1);
}

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const TYPES = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.pdf': 'application/pdf',
  '.csv': 'text/csv', '.json': 'application/json', '.txt': 'text/plain',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.doc': 'application/msword', '.mp4': 'video/mp4',
};
const typeOf = (f) => TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream';
const mb = (b) => (b / 1024 / 1024).toFixed(1);

/** Every file under `dir`, as { abs, rel } with POSIX-style relative paths. */
async function walk(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of await fsp.readdir(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(abs, base));
    else if (entry.isFile() && !entry.name.endsWith('.building')) {
      out.push({ abs, rel: path.relative(base, abs).split(path.sep).join('/') });
    }
  }
  return out;
}

async function ensureBucket(name, isPublic) {
  const { data } = await sb.storage.getBucket(name);
  if (data) {
    console.log(`  bucket ${name} — exists (${data.public ? 'public' : 'private'})`);
    if (data.public !== isPublic) {
      console.log(`    ! expected ${isPublic ? 'public' : 'private'}; fix it in the Supabase dashboard`);
    }
    return;
  }
  if (DRY) { console.log(`  bucket ${name} — would create (${isPublic ? 'public' : 'private'})`); return; }
  const { error } = await sb.storage.createBucket(name, { public: isPublic });
  if (error) throw new Error(`could not create bucket ${name}: ${error.message}`);
  console.log(`  bucket ${name} — created (${isPublic ? 'public' : 'private'})`);
}

async function uploadGroup(label, dir, bucket) {
  const files = await walk(dir);
  const total = files.reduce((s, f) => s + fs.statSync(f.abs).size, 0);
  console.log(`\n${label}: ${files.length} files, ${mb(total)} MB`);
  if (!files.length) return { done: 0, skipped: 0, failed: 0 };

  const api = sb.storage.from(bucket);
  let done = 0; let skipped = 0; let failed = 0; let bytes = 0;
  let next = 0;

  const worker = async () => {
    for (;;) {
      const i = next++;
      if (i >= files.length) return;
      const f = files[i];
      try {
        if (DRY) { done++; continue; } // buckets may not exist yet, so don't probe
        if (!FORCE) {
          const { data } = await api.exists(f.rel);
          if (data) { skipped++; continue; }
        }
        const body = await fsp.readFile(f.abs);
        const { error } = await api.upload(f.rel, body, { contentType: typeOf(f.rel), upsert: true });
        if (error) throw new Error(error.message);
        done++; bytes += body.length;
      } catch (e) {
        failed++;
        if (failed <= 5) console.log(`    failed: ${f.rel} — ${e.message}`);
      }
      const seen = done + skipped + failed;
      if (seen % 50 === 0 || seen === files.length) {
        process.stdout.write(`\r    ${seen}/${files.length}  (${done} uploaded, ${skipped} already there, ${failed} failed, ${mb(bytes)} MB sent)   `);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  process.stdout.write('\n');
  return { done, skipped, failed };
}

async function main() {
  console.log(`\nSupabase Storage upload${DRY ? ' (dry run)' : ''}`);
  console.log(`  project: ${SUPABASE_URL}`);
  console.log('');
  await ensureBucket(PUBLIC_BUCKET, true);
  await ensureBucket(PRIVATE_BUCKET, false);

  const totals = { done: 0, skipped: 0, failed: 0 };
  for (const [label, dir, bucket] of [
    ['assets   (public)', ASSETS_DIR, PUBLIC_BUCKET],
    ['datasets (private)', DATASETS_DIR, PRIVATE_BUCKET],
    ['reports  (private)', REPORTS_DIR, PRIVATE_BUCKET],
  ]) {
    const r = await uploadGroup(label, dir, bucket);
    totals.done += r.done; totals.skipped += r.skipped; totals.failed += r.failed;
  }

  console.log(`\n${totals.done} uploaded, ${totals.skipped} already present, ${totals.failed} failed.`);
  if (totals.failed) {
    console.log('Re-run to retry the failures (already-uploaded files are skipped).\n');
    process.exitCode = 1;
  } else if (!DRY) {
    console.log('\nNow set STORAGE_BACKEND=supabase in server/.env and restart.\n');
  }
}

main().catch((e) => { console.error('\nUpload failed:', e.message, '\n'); process.exit(1); });

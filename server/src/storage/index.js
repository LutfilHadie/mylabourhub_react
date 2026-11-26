// File storage for the portal, behind one interface with two backends.
//
//   STORAGE_BACKEND=local     files on disk (default, unchanged behaviour)
//   STORAGE_BACKEND=supabase  Supabase Storage
//
// Two buckets, because the content has two different audiences:
//   public  — thumbnails and PDFs shown on the public site, served by CDN
//   private — uploaded datasets and report contents, which the app guards
//             per user and must never be world-readable
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';

export const BACKEND = String(process.env.STORAGE_BACKEND || 'local').toLowerCase();
export const isRemote = BACKEND === 'supabase';

export const PUBLIC_BUCKET = process.env.SUPABASE_BUCKET_PUBLIC || 'mylabourhub-assets';
export const PRIVATE_BUCKET = process.env.SUPABASE_BUCKET_PRIVATE || 'mylabourhub-data';

// Local roots keep working exactly as before.
const ASSETS_DIR = path.resolve(process.env.ASSETS_DIR || './storage/assets');
const DATASETS_DIR = path.resolve(process.env.DATASETS_DIR || './storage/datasets');
const REPORTS_DIR = path.resolve(process.env.REPORTS_DIR || './storage/reports');

/** A key is "<area>/<rest>"; area picks the bucket and the local folder. */
const AREAS = {
  assets: { dir: ASSETS_DIR, bucket: () => PUBLIC_BUCKET, public: true },
  datasets: { dir: DATASETS_DIR, bucket: () => PRIVATE_BUCKET, public: false },
  reports: { dir: REPORTS_DIR, bucket: () => PRIVATE_BUCKET, public: false },
};

function split(key) {
  const clean = String(key).replace(/\\/g, '/').replace(/^\/+/, '');
  const [area, ...rest] = clean.split('/');
  const cfg = AREAS[area];
  if (!cfg) throw new Error(`Unknown storage area "${area}" (expected assets/ datasets/ reports/)`);
  // No traversal outside the area.
  const relative = rest.join('/');
  if (!relative || relative.split('/').some((p) => p === '..' || p === '.')) {
    throw new Error(`Invalid storage key "${key}"`);
  }
  return { area, cfg, relative };
}

const localPath = (key) => {
  const { cfg, relative } = split(key);
  return path.join(cfg.dir, ...relative.split('/'));
};

// ── Supabase client (created only when that backend is selected) ────────────
let client = null;
async function sb() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('STORAGE_BACKEND=supabase needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env');
  }
  const { createClient } = await import('@supabase/supabase-js');
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

const bucketOf = async (key) => (await sb()).storage.from(split(key).cfg.bucket());
const objectPath = (key) => split(key).relative;

const fail = (action, key, error) => {
  throw new Error(`Storage ${action} failed for "${key}": ${error.message || error}`);
};

// ── public interface ───────────────────────────────────────────────────────

/** Write a file. `data` is a Buffer or string. */
export async function put(key, data, { contentType } = {}) {
  const body = Buffer.isBuffer(data) ? data : Buffer.from(data);
  if (!isRemote) {
    const file = localPath(key);
    await fsp.mkdir(path.dirname(file), { recursive: true });
    await fsp.writeFile(file, body);
    return;
  }
  const b = await bucketOf(key);
  const { error } = await b.upload(objectPath(key), body, {
    contentType: contentType || 'application/octet-stream',
    upsert: true,
  });
  if (error) fail('write', key, error);
}

/** Read a whole file as a Buffer, or null when it does not exist. */
export async function get(key) {
  if (!isRemote) {
    const file = localPath(key); // validates the key — a bad one must throw, not read as "missing"
    try { return await fsp.readFile(file); } catch { return null; }
  }
  const b = await bucketOf(key);
  const { data, error } = await b.download(objectPath(key));
  if (error) return null;
  return Buffer.from(await data.arrayBuffer());
}

/** A readable stream, for piping to a response without buffering it all. */
export async function getStream(key) {
  if (!isRemote) {
    const file = localPath(key);
    if (!fs.existsSync(file)) return null;
    return fs.createReadStream(file);
  }
  const buf = await get(key);
  return buf ? Readable.from(buf) : null;
}

export async function exists(key) {
  if (!isRemote) return fs.existsSync(localPath(key));
  const b = await bucketOf(key);
  const { data } = await b.exists(objectPath(key));
  return !!data;
}

export async function remove(key) {
  if (!isRemote) {
    await fsp.unlink(localPath(key)).catch(() => {});
    return;
  }
  const b = await bucketOf(key);
  await b.remove([objectPath(key)]).catch(() => {});
}

/** A directly fetchable URL for public content, or null when there isn't one. */
export function publicUrl(key) {
  if (!isRemote) return null;
  const { cfg, relative } = split(key);
  if (!cfg.public) return null;
  const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  return `${base}/storage/v1/object/public/${cfg.bucket()}/${relative.split('/').map(encodeURIComponent).join('/')}`;
}

/** Where a backend stores things — used in start-up logging and the copy script. */
export const describe = () => (isRemote
  ? `Supabase Storage (${PUBLIC_BUCKET} / ${PRIVATE_BUCKET})`
  : `local disk (${ASSETS_DIR})`);

export { ASSETS_DIR, DATASETS_DIR, REPORTS_DIR };

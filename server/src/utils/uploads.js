import path from 'node:path';
import multer from 'multer';
import { exec, ident } from '../db.js';
import * as storage from '../storage/index.js';

export const ASSETS_DIR = storage.ASSETS_DIR;
const ALLOWED = ['jpg', 'jpeg', 'png', 'webp'];

// Files are kept in memory until we know the record id (same naming as PHP: "<id>.<ext>").
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function extOf(file) {
  return path.extname(file.originalname || '').slice(1).toLowerCase();
}

async function save(file, table, filename) {
  await storage.put(`assets/thumbnails/${table}/${filename}`, file.buffer, {
    contentType: file.mimetype || `image/${extOf(file) === 'jpg' ? 'jpeg' : extOf(file)}`,
  });
}

/** Find an uploaded file by field name in req.files (multer .any()). */
export const fileOf = (req, field) => (req.files || []).find((f) => f.fieldname === field && f.size > 0);

/** upload_thumb(): single thumbnail -> `thumbnails` column. */
export async function uploadThumb(req, field, table, id, conn) {
  const file = fileOf(req, field);
  if (!file) return null;
  const ext = extOf(file);
  if (!ALLOWED.includes(ext)) return null;
  const filename = `${id}.${ext}`;
  await save(file, table, filename);
  await exec(`UPDATE ${ident(table)} SET thumbnails = ? WHERE id_auto = ?`, [filename, id], conn);
  return filename;
}

/** upload_thumb_dual(): BM + EN thumbnails -> `thumbnail_ms` / `thumbnail_en` columns. */
export async function uploadThumbDual(req, fieldMs, fieldEn, table, id, conn) {
  for (const [field, suffix, col] of [[fieldMs, 'ms', 'thumbnail_ms'], [fieldEn, 'en', 'thumbnail_en']]) {
    const file = fileOf(req, field);
    if (!file) continue;
    const ext = extOf(file);
    if (!ALLOWED.includes(ext)) continue;
    const filename = `${id}_${suffix}.${ext}`;
    await save(file, table, filename);
    await exec(`UPDATE ${ident(table)} SET ${col} = ? WHERE id_auto = ?`, [filename, id], conn);
  }
}

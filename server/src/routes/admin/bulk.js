// The shared half of a bulk edit, used by the publications, media and terms lists.
import { q, exec, withTransaction } from '../../db.js';
import { HttpError, int } from '../../utils/http.js';
import { logActivity } from '../../utils/activityLog.js';

/** More than this in one request is far likelier to be a mistake than an intention. */
export const BULK_MAX = 200;

/** The selected ids, deduplicated and checked. */
export function parseBulkIds(raw) {
  const ids = [...new Set([].concat(raw ?? []).map((x) => int(x)).filter((x) => x > 0))];
  if (!ids.length) throw new HttpError(400, 'Tiada rekod dipilih.');
  if (ids.length > BULK_MAX) throw new HttpError(400, `Maksimum ${BULK_MAX} rekod setiap kali.`);
  return ids;
}

/**
 * Read the rows a bulk edit is about to touch.
 *
 * Fetching them first is what makes an authorization rule enforceable across a
 * whole batch: the caller can inspect every row and refuse before anything is
 * written, rather than discovering halfway through that one record was off
 * limits. Each `?` is expanded explicitly, since a single placeholder given an
 * array arrives at Postgres as one value rather than a list.
 */
export async function loadBulkRows({ table, ids, columns }) {
  const rows = await q(
    `SELECT ${columns.join(', ')} FROM ${table} WHERE id_auto IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  if (rows.length !== ids.length) throw new HttpError(400, 'Sebahagian rekod tidak ditemui.');
  return rows;
}

/**
 * Set one column on the given rows, in a single transaction.
 *
 * Rows already holding the target value are left alone, so the count reported
 * back is what actually changed and the audit log gains no empty entries.
 */
export async function applyBulkColumn({ table, logName, rows, column, value, titleOf, userId, label }) {
  const changed = rows.filter((r) => String(r[column] ?? '') !== value);

  await withTransaction(async (conn) => {
    for (const row of changed) {
      await exec(`UPDATE ${table} SET ${column} = ? WHERE id_auto = ?`, [value, row.id_auto], conn);
      await logActivity(userId, 'KEMASKINI', logName, row.id_auto, `Pukal — ${label}: ${titleOf(row)}`, conn);
    }
  });

  const skipped = rows.length - changed.length;
  return {
    success: true,
    changed: changed.length,
    skipped,
    message: changed.length
      ? `${changed.length} rekod dikemaskini (${label}).${skipped ? ` ${skipped} sudah berada pada nilai tersebut.` : ''}`
      : 'Tiada perubahan — semua rekod sudah berada pada nilai tersebut.',
  };
}

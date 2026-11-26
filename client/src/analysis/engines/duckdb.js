// DuckDB-WASM: the in-browser SQL engine behind tabulation, charts, SQL and
// the SAS subset. Datasets are fetched once per page session and kept as
// tables named after their alias (e.g. `data_guna_tenaga`).
import * as duckdb from '@duckdb/duckdb-wasm';
import mvpWasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url';
import mvpWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url';
import ehWasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import ehWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';

let dbPromise = null;
const loaded = new Map(); // alias -> { id, updatedAt }

export function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const bundle = await duckdb.selectBundle({
        mvp: { mainModule: mvpWasm, mainWorker: mvpWorker },
        eh: { mainModule: ehWasm, mainWorker: ehWorker },
      });
      const worker = new Worker(bundle.mainWorker);
      const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
      await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
      return db;
    })().catch((e) => { dbPromise = null; throw e; });
  }
  return dbPromise;
}

export const qi = (name) => '"' + String(name).replace(/"/g, '""') + '"';
export const ql = (v) => (v === null || v === undefined ? 'NULL' : "'" + String(v).replace(/'/g, "''") + "'");

/** Convert Arrow values (BigInt, Date, Decimal…) into plain JSON-friendly values. */
function plain(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'bigint') return Number.isSafeInteger(Number(v)) ? Number(v) : v.toString();
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if (typeof v.valueOf === 'function' && typeof v.valueOf() !== 'object') return plain(v.valueOf());
    if (ArrayBuffer.isView(v)) return Array.from(v).join(',');
    try { return JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? Number(x) : x)); } catch { return String(v); }
  }
  return v;
}

/** Arrow DECIMAL values arrive as 128-bit little-endian words. */
function decimal(v, scale = 0) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' || typeof v === 'bigint') return Number(v) / 10 ** scale;
  if (!ArrayBuffer.isView(v)) return plain(v);
  const words = new Uint32Array(v.buffer, v.byteOffset, Math.min(4, Math.floor(v.byteLength / 4)));
  let big = 0n;
  for (let i = words.length - 1; i >= 0; i--) big = (big << 32n) | BigInt(words[i]);
  const bits = BigInt(words.length * 32);
  if (big >> (bits - 1n)) big -= 1n << bits; // two's complement
  return Number(big) / 10 ** scale;
}

function arrowType(t) {
  const s = String(t).toLowerCase();
  if (/int|float|double|decimal/.test(s)) return 'number';
  if (/date|timestamp|time/.test(s)) return 'date';
  if (/bool/.test(s)) return 'boolean';
  return 'text';
}

function fixDates(table, fields) {
  // Arrow returns DATE / TIMESTAMP as epoch milliseconds.
  const dateIdx = fields.map((f, i) => (/date|timestamp/i.test(String(f.type)) ? i : -1)).filter((i) => i >= 0);
  if (!dateIdx.length) return table;
  return table.map((row) => {
    const r = row.slice();
    for (const i of dateIdx) {
      if (typeof r[i] === 'number') {
        const d = new Date(r[i]);
        r[i] = /timestamp/i.test(String(fields[i].type)) ? d.toISOString().replace('T', ' ').slice(0, 19) : d.toISOString().slice(0, 10);
      }
    }
    return r;
  });
}

/** Run SQL and return { columns: [{name,type}], rows: [[...]] }. */
export async function runSql(sql, { limit } = {}) {
  const db = await getDb();
  const conn = await db.connect();
  try {
    const res = await conn.query(sql);
    const fields = res.schema.fields;
    const columns = fields.map((f) => ({ name: f.name, type: arrowType(f.type) }));
    const n = limit ? Math.min(limit, res.numRows) : res.numRows;
    const cols = fields.map((_f, i) => res.getChildAt(i));
    const conv = fields.map((f) => (/^decimal/i.test(String(f.type)) ? (v) => decimal(v, f.type.scale) : plain));
    const rows = new Array(n);
    for (let r = 0; r < n; r++) rows[r] = cols.map((c, i) => conv[i](c?.get(r)));
    return { columns, rows: fixDates(rows, fields), totalRows: res.numRows };
  } finally {
    await conn.close();
  }
}

/** Run several statements; returns the result of the last one. */
export async function runScript(sql) {
  return runSql(sql);
}

/** Fetch a dataset CSV from the API (once) and expose it as a table named by its alias. */
export async function ensureDataset(ds, { force = false } = {}) {
  const key = ds.alias;
  const stamp = `${ds.id}:${ds.updatedAt}`;
  if (!force && loaded.get(key) === stamp) return key;
  const res = await fetch(`/api/admin/analysis/datasets/${ds.id}/file`, { credentials: 'include' });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { msg = (await res.json()).error || msg; } catch { /* ignore */ }
    throw new Error(`Gagal memuat set data "${ds.name}": ${msg}`);
  }
  const buf = new Uint8Array(await res.arrayBuffer());
  await loadCsvBuffer(key, buf);
  loaded.set(key, stamp);
  return key;
}

export async function ensureDatasets(list) {
  for (const ds of list) await ensureDataset(ds);
}

/** Load raw CSV bytes into a table (replacing it). */
export async function loadCsvBuffer(table, buf) {
  const db = await getDb();
  const file = `${table}_${Date.now()}.csv`;
  await db.registerFileBuffer(file, buf);
  const conn = await db.connect();
  try {
    await conn.query(`CREATE OR REPLACE TABLE ${qi(table)} AS SELECT * FROM read_csv(${ql(file)}, auto_detect=true, header=true, sample_size=20000)`);
  } finally {
    await conn.close();
    await db.dropFile(file).catch(() => {});
  }
}

export async function loadFileToTable(table, file, kind) {
  const db = await getDb();
  const name = `up_${Date.now()}_${file.name.replace(/[^\w.]/g, '_')}`;
  await db.registerFileBuffer(name, new Uint8Array(await file.arrayBuffer()));
  const reader = {
    csv: `read_csv(${ql(name)}, auto_detect=true, header=true, sample_size=20000)`,
    tsv: `read_csv(${ql(name)}, auto_detect=true, header=true, delim='\t', sample_size=20000)`,
    json: `read_json_auto(${ql(name)})`,
    parquet: `read_parquet(${ql(name)})`,
  }[kind];
  const conn = await db.connect();
  try {
    await conn.query(`CREATE OR REPLACE TABLE ${qi(table)} AS SELECT * FROM ${reader}`);
  } finally {
    await conn.close();
    await db.dropFile(name).catch(() => {});
  }
}

/** Column list with simple types for a table. */
export async function describe(table) {
  const r = await runSql(`DESCRIBE ${qi(table)}`);
  return r.rows.map(([name, type]) => ({ name, type: arrowType(type), dbType: type }));
}

export async function rowCount(table) {
  const r = await runSql(`SELECT COUNT(*) AS n FROM ${qi(table)}`);
  return Number(r.rows[0][0]);
}

/** Write a table/query to CSV bytes (used for uploads and downloads). */
export async function toCsvBytes(selectSql) {
  const db = await getDb();
  const out = `out_${Date.now()}.csv`;
  const conn = await db.connect();
  try {
    await conn.query(`COPY (${selectSql}) TO ${ql(out)} (HEADER, DELIMITER ',')`);
    return await db.copyFileToBuffer(out);
  } finally {
    await conn.close();
    await db.dropFile(out).catch(() => {});
  }
}

/** Create a temp table from columns + rows produced by Python / R. */
export async function tableFromCsvText(table, text) {
  await loadCsvBuffer(table, new TextEncoder().encode(text));
  return table;
}

export function isLoaded(alias) { return loaded.has(alias); }

/** Make the next ensureDataset() re-fetch these (after code overwrote the table). */
export function forgetDatasets(aliases) { for (const a of aliases) loaded.delete(a); }

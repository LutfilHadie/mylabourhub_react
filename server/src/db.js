import fs from 'node:fs';
import mysql from 'mysql2/promise';
import { toPostgres, quoteIdent, insertTarget, applyUpsert, configureTypeParsers } from './sqlDialect.js';

// Which engine backs the app. Supabase (and any other hosted Postgres) is
// selected with DB_CLIENT=postgres, or simply by setting DATABASE_URL.
const CLIENT = String(process.env.DB_CLIENT || (process.env.DATABASE_URL ? 'postgres' : 'mysql')).toLowerCase();
export const isPostgres = CLIENT === 'postgres';

const host = process.env.DB_HOST || 'localhost';

/**
 * TLS for the database connection.
 *
 * Managed MySQL (Azure Database for MySQL, among others) refuses unencrypted
 * connections, so this turns on automatically for those hosts. Node already
 * trusts the public roots those services use, so no certificate file is needed;
 * set DB_SSL_CA to a PEM path only if your provider uses a private CA.
 */
function sslOptions() {
  const flag = String(process.env.DB_SSL ?? '').toLowerCase();
  const managed = /\.mysql\.database\.azure\.com$|\.rds\.amazonaws\.com$|\.mysql\.database\.chinacloudapi\.cn$/i.test(host);
  const on = flag === 'true' || (flag !== 'false' && managed);
  if (!on) return undefined;

  const ca = process.env.DB_SSL_CA;
  return {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED ?? 'true') !== 'false',
    ...(ca ? { ca: fs.readFileSync(ca, 'utf8') } : {}),
  };
}

// ── pool ────────────────────────────────────────────────────────────────────
let pool;
let pgPrimaryKeys = null;

if (isPostgres) {
  const pg = await import('pg');
  configureTypeParsers(pg.types);
  // Supabase pooler certificates are signed by a private CA, so verification is
  // off by default here; set DB_SSL_REJECT_UNAUTHORIZED=true with DB_SSL_CA to
  // pin it properly. The connection is encrypted either way.
  const ssl = String(process.env.DB_SSL ?? 'true') === 'false'
    ? false
    : {
      rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED ?? 'false') === 'true',
      ...(process.env.DB_SSL_CA ? { ca: fs.readFileSync(process.env.DB_SSL_CA, 'utf8') } : {}),
    };
  // Either one connection string, or the parts separately (PG_*). The separate
  // form keeps the password on a line of its own, which makes rotating it a
  // one-line edit, and leaves the MySQL DB_* settings untouched so switching
  // back with DB_CLIENT=mysql still works.
  pool = new pg.Pool(
    process.env.DATABASE_URL
      ? { connectionString: process.env.DATABASE_URL, ssl, max: Number(process.env.DB_POOL_SIZE || 10) }
      : {
        host: process.env.PG_HOST || host,
        port: Number(process.env.PG_PORT || 5432),
        user: process.env.PG_USER || process.env.DB_USER,
        password: process.env.PG_PASSWORD ?? process.env.DB_PASSWORD,
        database: process.env.PG_DATABASE || process.env.DB_NAME || 'postgres',
        ssl,
        max: Number(process.env.DB_POOL_SIZE || 10),
      },
  );
  pgPrimaryKeys = new Map();
} else {
  // Replaces db_connect.php
  pool = mysql.createPool({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'mylabourhub_db',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_POOL_SIZE || 10),
    dateStrings: true, // keep DATE/DATETIME as strings, the same as mysqli returned them
    ssl: sslOptions(),
    enableKeepAlive: true,
  });
}

export { pool };

// ── query helpers (same signatures on both engines) ─────────────────────────

/** Run a query and return rows. */
export async function q(sql, params = [], conn = pool) {
  if (isPostgres) {
    const res = await conn.query(toPostgres(sql), params);
    return res.rows;
  }
  const [rows] = await conn.query(sql, params);
  return rows;
}

/** Run a query and return the first row (or null). */
export async function one(sql, params = [], conn = pool) {
  const rows = await q(sql, params, conn);
  return rows[0] ?? null;
}

/** The primary-key columns of a table, so Postgres INSERTs can RETURNING / ON CONFLICT. */
async function primaryKeyOf(table, conn) {
  if (pgPrimaryKeys.has(table)) return pgPrimaryKeys.get(table);
  const res = await conn.query(
    `SELECT a.attname AS col
       FROM pg_index i
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
      WHERE i.indrelid = $1::regclass AND i.indisprimary
      ORDER BY a.attnum`,
    [quoteIdent(table)],
  ).catch(() => ({ rows: [] }));
  const cols = res.rows.map((r) => r.col);
  pgPrimaryKeys.set(table, cols);
  return cols;
}

/** Run a statement and return the mysql2-shaped result header (insertId, affectedRows). */
export async function exec(sql, params = [], conn = pool) {
  if (!isPostgres) {
    const [res] = await conn.query(sql, params);
    return res;
  }
  let text = toPostgres(sql);
  const table = insertTarget(sql);
  let idCol = null;
  if (table) {
    const pk = await primaryKeyOf(table, conn);
    if (/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/i.test(text)) {
      text = applyUpsert(text, table, pk, await columns(table));
    }
    if (pk.length === 1 && !/\bRETURNING\b/i.test(text)) {
      idCol = pk[0];
      text += ` RETURNING ${quoteIdent(idCol)}`;
    }
  }
  const res = await conn.query(text, params);
  return {
    insertId: idCol && res.rows[0] ? res.rows[0][idCol] : 0,
    affectedRows: res.rowCount ?? 0,
  };
}

/**
 * Run `fn` inside a transaction, on either engine.
 *
 * The two drivers differ here in a way the rest of this file hides: a mysql2
 * pool hands out connections carrying their own beginTransaction/commit/
 * rollback, while a pg pool hands out clients that take BEGIN/COMMIT/ROLLBACK
 * as ordinary statements and have no such methods at all. What `fn` receives
 * is accepted by q/one/exec as their `conn`, so callers read the same on both.
 */
export async function withTransaction(fn) {
  if (isPostgres) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (err) {
      // A rollback can itself fail if the connection is already gone; the
      // original error is the one worth reporting.
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

/** Backtick-quote an identifier that has already been checked against a whitelist. */
export const ident = isPostgres ? quoteIdent : (name) => '`' + String(name).replace(/`/g, '``') + '`';

/** The SQL function naming the current schema — spelled differently per engine. */
export const SCHEMA_FN = () => (isPostgres ? 'current_schema()' : 'DATABASE()');

/** Does a table exist? Some tables (media, logs) are created by the migration script. */
const tableCache = new Map();
export async function tableExists(name) {
  if (tableCache.has(name)) return tableCache.get(name);
  const row = await one(
    `SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = ${SCHEMA_FN()} AND table_name = ?`,
    [name],
  );
  const ok = Number(row?.c) > 0;
  tableCache.set(name, ok);
  return ok;
}

/** Column names of a table (cached). */
const colCache = new Map();
export async function columns(name) {
  if (colCache.has(name)) return colCache.get(name);
  const rows = await q(
    `SELECT column_name AS name FROM information_schema.columns WHERE table_schema = ${SCHEMA_FN()} AND table_name = ?`,
    [name],
  );
  const set = new Set(rows.map((r) => r.name ?? r.NAME ?? r.COLUMN_NAME));
  colCache.set(name, set);
  return set;
}

/** Clears the schema caches (used after the migration adds tables/columns). */
export function forgetSchema() {
  tableCache.clear();
  colCache.clear();
  pgPrimaryKeys?.clear();
}

/** Close the pool — both drivers expose a different method. */
export const closePool = () => (isPostgres ? pool.end() : pool.end());

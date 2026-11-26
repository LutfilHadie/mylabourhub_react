/**
 * Copy the MyLabourHub database from MySQL to PostgreSQL (Supabase or any other).
 *
 *   npm run db:to-postgres              # create missing tables, then copy rows
 *   npm run db:to-postgres -- --fresh   # drop and recreate every table first
 *   npm run db:to-postgres -- --schema  # schema only, no rows
 *
 * Source: the DB_* settings in .env (MySQL).
 * Target: DATABASE_URL (the Postgres/Supabase connection string).
 *
 * The schema is generated from MySQL's own information_schema rather than
 * hand-written, so it matches whatever is actually there.
 */
import 'dotenv/config';
import mysql from 'mysql2/promise';
import pg from 'pg';

const FRESH = process.argv.includes('--fresh');
const SCHEMA_ONLY = process.argv.includes('--schema');
const BATCH = 500;

// connect-pg-simple manages its own sessions table; the PHP-era `sessions`
// table has a different shape and must not be copied over it.
const SKIP = new Set(['sessions']);

if (!process.env.DATABASE_URL) {
  console.error('\n  DATABASE_URL is not set. Put your Supabase connection string in server/.env:\n' +
    '    DATABASE_URL=postgresql://postgres.<ref>:<password>@<host>:5432/postgres\n');
  process.exit(1);
}

const qi = (n) => '"' + String(n).replace(/"/g, '""') + '"';

/** MySQL column -> PostgreSQL type. */
function pgType(col) {
  const t = String(col.data_type).toLowerCase();
  const len = col.character_maximum_length;
  if (/^(tinyint|smallint|mediumint|int)$/.test(t)) return 'integer';
  if (t === 'bigint') return 'bigint';
  if (t === 'year') return 'integer';
  if (t === 'decimal' || t === 'numeric') return `numeric(${col.numeric_precision || 10},${col.numeric_scale || 0})`;
  if (t === 'float') return 'real';
  if (t === 'double') return 'double precision';
  if (t === 'date') return 'date';
  if (t === 'datetime' || t === 'timestamp') return 'timestamp';
  if (t === 'time') return 'time';
  if (t === 'varchar' || t === 'char') return len ? `varchar(${len})` : 'text';
  if (t === 'enum' || t === 'set') return 'text'; // Postgres enums would need types created per column
  if (/blob|binary/.test(t)) return 'bytea';
  return 'text'; // text, mediumtext, longtext, json, everything else
}

/** MySQL column default -> PostgreSQL default clause, or ''. */
function pgDefault(col, type) {
  const d = col.column_default;
  if (d === null || d === undefined) return '';
  const s = String(d);
  if (/^current_timestamp/i.test(s)) return ' DEFAULT now()';
  if (s === '' && /char|text/.test(type)) return " DEFAULT ''";
  if (/^-?\d+(\.\d+)?$/.test(s)) return ` DEFAULT ${s}`;
  if (/^NULL$/i.test(s)) return '';
  return ` DEFAULT '${s.replace(/'/g, "''")}'`;
}

const log = (...a) => console.log('  ', ...a);

async function main() {
  const my = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'mylabourhub_db',
    dateStrings: true,
  });
  const target = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED ?? 'false') === 'true' },
  });
  await target.connect();

  const [[{ db }]] = await my.query('SELECT DATABASE() AS db');
  const [[{ v }]] = await my.query('SELECT VERSION() AS v');
  const { rows: [{ version }] } = await target.query('SELECT version()');
  console.log(`\nSource: MySQL ${v} — ${db}`);
  console.log(`Target: ${version.split(',')[0]}\n`);

  const [tables] = await my.query(
    "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' ORDER BY table_name");
  const names = tables.map((r) => r.t ?? r.T).filter((n) => !SKIP.has(n));

  // ── schema ───────────────────────────────────────────────────────────────
  console.log('Schema:');
  for (const table of names) {
    const [cols] = await my.query(
      `SELECT column_name, data_type, character_maximum_length, numeric_precision, numeric_scale,
              is_nullable, column_default, extra, ordinal_position
         FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = ? ORDER BY ordinal_position`, [table]);
    const [keys] = await my.query(
      `SELECT column_name FROM information_schema.key_column_usage
        WHERE table_schema = DATABASE() AND table_name = ? AND constraint_name = 'PRIMARY'
        ORDER BY ordinal_position`, [table]);
    const pk = keys.map((k) => k.COLUMN_NAME ?? k.column_name);

    if (FRESH) await target.query(`DROP TABLE IF EXISTS ${qi(table)} CASCADE`);

    const defs = cols.map((c) => {
      const name = c.COLUMN_NAME ?? c.column_name;
      const col = {
        data_type: c.DATA_TYPE ?? c.data_type,
        character_maximum_length: c.CHARACTER_MAXIMUM_LENGTH ?? c.character_maximum_length,
        numeric_precision: c.NUMERIC_PRECISION ?? c.numeric_precision,
        numeric_scale: c.NUMERIC_SCALE ?? c.numeric_scale,
        column_default: c.COLUMN_DEFAULT ?? c.column_default,
      };
      const extra = String(c.EXTRA ?? c.extra ?? '');
      const nullable = String(c.IS_NULLABLE ?? c.is_nullable) === 'YES';
      const type = pgType(col);

      if (/auto_increment/i.test(extra)) {
        return `${qi(name)} ${type === 'bigint' ? 'bigint' : 'integer'} GENERATED BY DEFAULT AS IDENTITY`;
      }
      return `${qi(name)} ${type}${nullable ? '' : ' NOT NULL'}${pgDefault(col, type)}`;
    });
    if (pk.length) defs.push(`PRIMARY KEY (${pk.map(qi).join(', ')})`);

    await target.query(`CREATE TABLE IF NOT EXISTS ${qi(table)} (\n  ${defs.join(',\n  ')}\n)`);
    log(`${table} (${cols.length} columns)`);
  }

  // `updated_at` is maintained by ON UPDATE CURRENT_TIMESTAMP in MySQL; Postgres
  // needs a trigger to do the same.
  const [touch] = await my.query(
    "SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND extra LIKE '%on update%'");
  if (touch.length) {
    await target.query(`CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
      BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql`);
    for (const r of touch) {
      const t = r.t ?? r.T;
      if (SKIP.has(t)) continue;
      await target.query(`DROP TRIGGER IF EXISTS ${qi('trg_' + t + '_updated')} ON ${qi(t)}`);
      await target.query(`CREATE TRIGGER ${qi('trg_' + t + '_updated')} BEFORE UPDATE ON ${qi(t)}
         FOR EACH ROW EXECUTE FUNCTION set_updated_at()`);
    }
    log(`updated_at triggers on ${touch.length} tables`);
  }

  if (SCHEMA_ONLY) {
    console.log('\nSchema only (--schema) — no rows copied.\n');
    await my.end(); await target.end();
    return;
  }

  // ── data ─────────────────────────────────────────────────────────────────
  console.log('\nData:');
  for (const table of names) {
    const [[{ n }]] = await my.query(`SELECT COUNT(*) AS n FROM \`${table}\``);
    if (!Number(n)) { log(`${table}: empty`); continue; }

    const [[existing]] = [[(await target.query(`SELECT COUNT(*)::int AS c FROM ${qi(table)}`)).rows[0]]];
    if (existing.c > 0 && !FRESH) { log(`${table}: already has ${existing.c} rows — skipped (use --fresh to replace)`); continue; }

    const [cols] = await my.query(
      'SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? ORDER BY ordinal_position', [table]);
    const names2 = cols.map((c) => c.COLUMN_NAME ?? c.column_name);
    const collist = names2.map(qi).join(', ');

    let copied = 0;
    for (let off = 0; off < Number(n); off += BATCH) {
      const [rows] = await my.query(`SELECT * FROM \`${table}\` LIMIT ? OFFSET ?`, [BATCH, off]);
      if (!rows.length) break;
      const values = [];
      const params = [];
      let p = 1;
      for (const row of rows) {
        values.push('(' + names2.map(() => `$${p++}`).join(', ') + ')');
        for (const c of names2) {
          let v = row[c];
          if (Buffer.isBuffer(v)) v = v.toString('utf8');
          if (typeof v === 'string' && /^0000-00-00/.test(v)) v = null; // MySQL zero dates
          params.push(v === undefined ? null : v);
        }
      }
      await target.query(`INSERT INTO ${qi(table)} (${collist}) VALUES ${values.join(', ')} ON CONFLICT DO NOTHING`, params);
      copied += rows.length;
    }
    log(`${table}: ${copied} rows`);
  }

  // ── identity sequences ───────────────────────────────────────────────────
  console.log('\nSequences:');
  const [autos] = await my.query(
    "SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND extra LIKE '%auto_increment%'");
  for (const r of autos) {
    const t = r.t ?? r.T; const c = r.c ?? r.C;
    if (SKIP.has(t)) continue;
    const { rows } = await target.query(
      `SELECT pg_get_serial_sequence($1, $2) AS seq, COALESCE(MAX(${qi(c)}), 0) AS mx FROM ${qi(t)}`, [table_ref(t), c]);
    const { seq, mx } = rows[0];
    if (seq) {
      await target.query('SELECT setval($1, $2)', [seq, Math.max(1, Number(mx))]);
      log(`${t}.${c} -> next ${Number(mx) + 1}`);
    }
  }

  console.log('\nDone. Point the app at Postgres by setting DB_CLIENT=postgres in server/.env.\n');
  await my.end();
  await target.end();
}

/** pg_get_serial_sequence wants a quoted-if-needed table reference as text. */
const table_ref = (t) => (/[^a-z0-9_]/.test(t) ? `"${t}"` : t);

main().catch((err) => {
  console.error('\nMigration failed:', err.message);
  if (err.detail) console.error('  detail:', err.detail);
  process.exit(1);
});

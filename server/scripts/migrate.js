/**
 * Brings the database from db/mylabourhub_db.sql up to the schema that the
 * PHP admin pages actually used (and that this API uses).
 *
 * The SQL dump in the PHP project is older than the code: the code reads and
 * writes columns such as `frequency`, `quarter`, `month`, `status`,
 * `released_date`, `thumbnail_ms`, and tables such as `activity_logs`,
 * `visitor_logs`, `tags`, `global_item_tags`, `liputan_media`,
 * `kenyataan_media` that the dump does not contain.
 *
 * Safe to run more than once: every step checks information_schema first.
 * Works on MySQL 5.7/8 and MariaDB (XAMPP).
 *
 *   npm run migrate
 */
import 'dotenv/config';
import { pool, q } from '../src/db.js';

const log = (...a) => console.log('  ›', ...a);

async function tableExists(t) {
  const [r] = await q('SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?', [t]);
  return Number(r.c) > 0;
}
async function colInfo(t, c) {
  const rows = await q(
    `SELECT data_type AS type, character_maximum_length AS len, column_key AS ckey
       FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?`,
    [t, c],
  );
  return rows[0] || null;
}
async function hasPrimaryKey(t) {
  const [r] = await q(
    `SELECT COUNT(*) AS c FROM information_schema.table_constraints
      WHERE table_schema = DATABASE() AND table_name = ? AND constraint_type = 'PRIMARY KEY'`, [t]);
  return Number(r.c) > 0;
}
const T = (t) => '`' + t + '`';

async function addColumn(table, col, def, backfillSql) {
  if (!(await tableExists(table))) return;
  if (await colInfo(table, col)) return;
  await q(`ALTER TABLE ${T(table)} ADD COLUMN ${T(col)} ${def}`);
  log(`${table}: added column ${col}`);
  if (backfillSql) {
    await q(backfillSql);
    log(`${table}: backfilled ${col}`);
  }
}

async function widen(table, col, toType = 'TEXT') {
  const info = await colInfo(table, col);
  if (!info) return;
  if (info.type === 'varchar' && Number(info.len) < 255) {
    await q(`ALTER TABLE ${T(table)} MODIFY ${T(col)} ${toType} NULL`);
    log(`${table}: widened ${col} (${info.type}(${info.len}) → ${toType})`);
  }
}

/** Foreign keys in other tables that point at `table` (e.g. piawaian_klasifikasi_tags → piawaian-klasifikasi.id). */
async function referencingFks(table) {
  return q(
    `SELECT kcu.constraint_name AS name, kcu.table_name AS child, kcu.column_name AS col,
            kcu.referenced_column_name AS refcol, rc.update_rule AS upd, rc.delete_rule AS del
       FROM information_schema.key_column_usage kcu
       JOIN information_schema.referential_constraints rc
         ON rc.constraint_schema = kcu.constraint_schema
        AND rc.constraint_name = kcu.constraint_name
        AND rc.table_name = kcu.table_name
      WHERE kcu.table_schema = DATABASE() AND kcu.referenced_table_name = ?`,
    [table],
  );
}

async function ensureIdAuto(table) {
  if (!(await tableExists(table)) || (await colInfo(table, 'id_auto'))) return;
  const idCol = await colInfo(table, 'id');

  // The primary key can't be dropped while another table's foreign key depends on it,
  // so drop those links first and put them back (pointing at the new unique `id`) afterwards.
  const fks = await referencingFks(table);
  for (const fk of fks) {
    await q(`ALTER TABLE ${T(fk.child)} DROP FOREIGN KEY ${T(fk.name)}`);
    log(`${fk.child}: temporarily removed foreign key ${fk.name}`);
  }

  const parts = [];
  if (await hasPrimaryKey(table)) parts.push('DROP PRIMARY KEY');
  if (idCol) parts.push(`MODIFY ${T('id')} VARCHAR(100) NULL`);
  parts.push('ADD COLUMN `id_auto` INT NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST');
  await q(`ALTER TABLE ${T(table)} ${parts.join(', ')}`);
  if (idCol) {
    await q(`ALTER TABLE ${T(table)} ADD UNIQUE KEY ${T('uq_' + table.replace(/-/g, '_') + '_id')} (${T('id')})`).catch(() => {});
  }
  log(`${table}: added AUTO_INCREMENT id_auto primary key`);

  for (const fk of fks) {
    try {
      await q(
        `ALTER TABLE ${T(fk.child)} ADD CONSTRAINT ${T(fk.name)} FOREIGN KEY (${T(fk.col)})
           REFERENCES ${T(table)} (${T(fk.refcol)}) ON DELETE ${fk.del} ON UPDATE ${fk.upd}`,
      );
      log(`${fk.child}: restored foreign key ${fk.name}`);
    } catch (e) {
      log(`${fk.child}: could not restore foreign key ${fk.name} (${e.message}) — not needed by the new site, skipped`);
    }
  }
}

const CREATE = {
  activity_logs: `CREATE TABLE activity_logs (
      id_log INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL DEFAULT 0,
      action_type VARCHAR(20) NOT NULL,
      table_name VARCHAR(64) NOT NULL,
      record_id INT NOT NULL DEFAULT 0,
      details TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_created (created_at), KEY idx_action (action_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  visitor_logs: `CREATE TABLE visitor_logs (
      visit_date DATE NOT NULL PRIMARY KEY,
      visit_count INT NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  tags: `CREATE TABLE tags (
      id_tag INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      tag_name_ms VARCHAR(255) NOT NULL,
      tag_name_en VARCHAR(255) NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  global_item_tags: `CREATE TABLE global_item_tags (
      id_link INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      id_item INT NOT NULL,
      item_type VARCHAR(50) NOT NULL,
      id_tag INT NOT NULL,
      KEY idx_item (id_item, item_type), KEY idx_tag (id_tag)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  liputan_media: `CREATE TABLE liputan_media (
      id_auto INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      tajuk VARCHAR(500) NOT NULL,
      tema VARCHAR(150) NOT NULL DEFAULT '',
      tahun INT NULL,
      tarikh_liputan DATE NULL,
      sumber VARCHAR(255) NOT NULL DEFAULT '',
      link TEXT NULL,
      kekerapan INT NOT NULL DEFAULT 1,
      jenis_media VARCHAR(20) NOT NULL DEFAULT 'portal',
      bahasa VARCHAR(20) NOT NULL DEFAULT 'melayu',
      sentimen VARCHAR(20) NOT NULL DEFAULT 'neutral',
      status VARCHAR(20) NOT NULL DEFAULT 'draf',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  kenyataan_media: `CREATE TABLE kenyataan_media (
      id_auto INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      tajuk VARCHAR(500) NOT NULL,
      tema VARCHAR(150) NOT NULL DEFAULT '',
      tahun INT NULL,
      tarikh_keluar DATE NULL,
      sumber VARCHAR(255) NOT NULL DEFAULT '',
      link TEXT NULL,
      file_pdf TEXT NULL,
      ringkasan TEXT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'draf',
      hits INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  // ── Modul Analisis Data ───────────────────────────────────────────────────
  // Datasets are stored as CSV files in storage/datasets; these tables hold the
  // metadata, saved queries, saved charts and reports.
  da_datasets: `CREATE TABLE da_datasets (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT NULL,
      table_alias VARCHAR(64) NOT NULL,
      source VARCHAR(20) NOT NULL DEFAULT 'upload',
      original_name VARCHAR(255) NULL,
      file_name VARCHAR(255) NULL,
      size_bytes BIGINT NOT NULL DEFAULT 0,
      row_count INT NOT NULL DEFAULT 0,
      columns_json LONGTEXT NULL,
      owner_id INT NOT NULL DEFAULT 0,
      visibility VARCHAR(10) NOT NULL DEFAULT 'private',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_owner (owner_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  da_queries: `CREATE TABLE da_queries (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      language VARCHAR(10) NOT NULL DEFAULT 'sql',
      code LONGTEXT NOT NULL,
      dataset_ids TEXT NULL,
      owner_id INT NOT NULL DEFAULT 0,
      visibility VARCHAR(10) NOT NULL DEFAULT 'private',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_owner (owner_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  da_charts: `CREATE TABLE da_charts (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      dataset_id INT NOT NULL,
      config LONGTEXT NOT NULL,
      owner_id INT NOT NULL DEFAULT 0,
      visibility VARCHAR(10) NOT NULL DEFAULT 'private',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_owner (owner_id), KEY idx_dataset (dataset_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  da_reports: `CREATE TABLE da_reports (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      summary TEXT NULL,
      content LONGTEXT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'draf',
      owner_id INT NOT NULL DEFAULT 0,
      visibility VARCHAR(10) NOT NULL DEFAULT 'private',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_owner (owner_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
};

async function main() {
  const [{ db }] = await q('SELECT DATABASE() AS db');
  console.log(`Migrating database "${db}"…`);

  // 1. Tables the code uses but the dump does not create
  for (const [name, sql] of Object.entries(CREATE)) {
    if (!(await tableExists(name))) {
      await q(sql);
      log(`created table ${name}`);
    }
  }

  // 2. Publication tables: id_auto, frequency, status, released_date, quarter/month, thumbnails
  for (const t of ['newsletter', 'piawaian-klasifikasi', 'kertas-kajian']) await ensureIdAuto(t);

  const pubTables = ['penerbitan-dosm', 'infografik', 'newsletter', 'nota-teknikal', 'piawaian-klasifikasi', 'kertas-kajian'];
  for (const t of pubTables) {
    if (!(await tableExists(t))) continue;
    const hasType = await colInfo(t, 'type');
    await addColumn(t, 'frequency', 'VARCHAR(50) NULL',
      hasType ? `UPDATE ${T(t)} SET frequency = NULLIF(TRIM(${T('type')}), '') WHERE frequency IS NULL` : null);
    await addColumn(t, 'status', "VARCHAR(20) NOT NULL DEFAULT 'publish'");
    await addColumn(t, 'released_date', 'DATE NULL');
    await addColumn(t, 'hits', 'INT NOT NULL DEFAULT 0');
    await addColumn(t, 'theme', 'VARCHAR(100) NULL');
    await addColumn(t, 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
    for (const c of ['title_ms', 'title_en', 'url_ms', 'url_en']) await widen(t, c);
    await widen(t, 'thumbnails', 'VARCHAR(255)');
    await widen(t, 'theme', 'VARCHAR(100)');
  }

  // penerbitan-dosm: quarter / month (old columns: Quarterly / MonthIndex)
  await addColumn('penerbitan-dosm', 'quarter', 'VARCHAR(10) NULL',
    'UPDATE `penerbitan-dosm` SET quarter = NULLIF(TRIM(`Quarterly`), \'\') WHERE quarter IS NULL');
  await addColumn('penerbitan-dosm', 'month', 'VARCHAR(10) NULL',
    'UPDATE `penerbitan-dosm` SET month = NULLIF(TRIM(`MonthIndex`), \'\') WHERE month IS NULL');

  // newsletter: series_id
  await addColumn('newsletter', 'series_id', 'VARCHAR(100) NULL');

  // infografik & nota-teknikal: separate BM/EN thumbnails
  for (const t of ['infografik', 'nota-teknikal']) {
    await addColumn(t, 'thumbnail_ms', 'VARCHAR(255) NULL',
      `UPDATE ${T(t)} SET thumbnail_ms = thumbnails WHERE thumbnail_ms IS NULL AND thumbnails IS NOT NULL AND thumbnails != ''`);
    await addColumn(t, 'thumbnail_en', 'VARCHAR(255) NULL');
  }

  // 3. terma_teknikal: tinyint status (1/0/2) → 'aktif'/'draf'/'tidak_aktif' + dates
  const st = await colInfo('terma_teknikal', 'status');
  if (st && st.type !== 'varchar') {
    await q("ALTER TABLE terma_teknikal MODIFY status VARCHAR(20) NOT NULL DEFAULT 'draf'");
    await q("UPDATE terma_teknikal SET status = CASE status WHEN '1' THEN 'aktif' WHEN '2' THEN 'tidak_aktif' WHEN '0' THEN 'draf' ELSE status END");
    log("terma_teknikal: status converted to 'aktif' / 'draf' / 'tidak_aktif'");
  }
  await addColumn('terma_teknikal', 'released_date', 'DATE NULL');
  await addColumn('terma_teknikal', 'publish_at', 'DATETIME NULL');
  await addColumn('terma_teknikal', 'created_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');

  // 4. Counter row used by the footer
  await q('INSERT IGNORE INTO visitor_counter (id, counts) VALUES (1, 0)');

  console.log('Done.');
}

main()
  .catch((err) => {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

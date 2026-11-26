// Reading uploaded files in the browser, uploading the cleaned CSV, and
// profiling a dataset.
import { api } from '../../api/client.js';
import { describe, loadFileToTable, qi, rowCount, runSql, tableFromCsvText, toCsvBytes } from '../engines/duckdb.js';

export const ACCEPT = '.csv,.tsv,.txt,.xlsx,.xlsm,.json,.parquet';

export function fileKind(name) {
  const ext = String(name).split('.').pop().toLowerCase();
  if (['csv', 'txt'].includes(ext)) return 'csv';
  if (ext === 'tsv') return 'tsv';
  if (['xlsx', 'xlsm'].includes(ext)) return 'xlsx';
  if (ext === 'json') return 'json';
  if (ext === 'parquet') return 'parquet';
  return null;
}

/** List sheet names of an Excel file. */
export async function excelSheets(file) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  return { wb, sheets: wb.worksheets.map((w) => w.name) };
}

function excelCell(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('result' in v) return excelCell(v.result); // formula
    if ('text' in v) return String(v.text); // hyperlink
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join('');
    if ('error' in v) return '';
  }
  return v;
}
const csvEsc = (v) => {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Read any supported file into a DuckDB staging table. Returns preview info. */
export async function stageFile(file, { sheet, headerRow = 1 } = {}) {
  const kind = fileKind(file.name);
  if (!kind) throw new Error('Format fail tidak disokong. Gunakan CSV, Excel (.xlsx), JSON atau Parquet.');
  const table = '_staging';
  if (kind === 'xlsx') {
    const { wb } = await excelSheets(file);
    const ws = sheet ? wb.getWorksheet(sheet) : wb.worksheets[0];
    if (!ws) throw new Error('Helaian Excel tidak dijumpai.');
    const lines = [];
    let width = 0;
    ws.eachRow({ includeEmpty: false }, (row, n) => {
      if (n < headerRow) return;
      const vals = row.values.slice(1).map(excelCell);
      width = Math.max(width, vals.length);
      lines.push(vals);
    });
    if (!lines.length) throw new Error('Helaian Excel kosong.');
    const header = Array.from({ length: width }, (_v, i) => String(lines[0][i] ?? '').trim() || `lajur_${i + 1}`);
    const seen = {};
    const uniq = header.map((h) => { seen[h] = (seen[h] || 0) + 1; return seen[h] > 1 ? `${h}_${seen[h]}` : h; });
    const csv = [uniq.map(csvEsc).join(','), ...lines.slice(1).map((r) => Array.from({ length: width }, (_v, i) => csvEsc(r[i] ?? '')).join(','))].join('\n');
    await tableFromCsvText(table, csv);
  } else {
    await loadFileToTable(table, file, kind);
  }
  const columns = await describe(table);
  const rows = await rowCount(table);
  const preview = await runSql(`SELECT * FROM ${qi(table)} LIMIT 20`);
  return { table, kind, columns, rows, preview };
}

/** Upload a DuckDB table (or SELECT) as a new dataset. */
export async function uploadTable(selectSql, meta) {
  // A plain table, not TEMP: every runSql() uses its own DuckDB connection, and a
  // TEMP table only exists on the connection that created it.
  const staged = `_upload_${Date.now()}`;
  await runSql(`CREATE OR REPLACE TABLE ${qi(staged)} AS ${selectSql}`);
  let columns; let rows; let bytes;
  try {
    columns = (await describe(staged)).map(({ name, type }) => ({ name, type }));
    rows = await rowCount(staged);
    bytes = await toCsvBytes(`SELECT * FROM ${qi(staged)}`);
  } finally {
    await runSql(`DROP TABLE IF EXISTS ${qi(staged)}`).catch(() => {});
  }
  const fd = new FormData();
  fd.append('name', meta.name);
  fd.append('description', meta.description || '');
  fd.append('visibility', meta.visibility || 'private');
  fd.append('source', meta.source || 'upload');
  if (meta.alias) fd.append('alias', meta.alias);
  if (meta.originalName) fd.append('originalName', meta.originalName);
  fd.append('columns', JSON.stringify(columns));
  fd.append('rowCount', String(rows));
  fd.append('file', new Blob([bytes], { type: 'text/csv' }), `${(meta.alias || meta.name).replace(/[^\w-]+/g, '_')}.csv`);
  return api.postForm('/admin/analysis/datasets', fd);
}

/** Column-level profile using DuckDB's SUMMARIZE. */
export async function profileTable(table) {
  const r = await runSql(`SUMMARIZE ${qi(table)}`);
  const idx = Object.fromEntries(r.columns.map((c, i) => [c.name, i]));
  const n = await rowCount(table);
  const toNum = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
  return {
    rows: n,
    columns: r.rows.map((row) => {
      const dbType = String(row[idx.column_type]);
      const isNum = /INT|DOUBLE|FLOAT|DECIMAL|REAL|NUMERIC/i.test(dbType);
      return {
        name: row[idx.column_name],
        dbType,
        type: isNum ? 'number' : /DATE|TIME/i.test(dbType) ? 'date' : 'text',
        min: isNum ? toNum(row[idx.min]) : row[idx.min],
        max: isNum ? toNum(row[idx.max]) : row[idx.max],
        unique: toNum(row[idx.approx_unique]),
        mean: isNum ? toNum(row[idx.avg]) : null,
        std: isNum ? toNum(row[idx.std]) : null,
        q25: isNum ? toNum(row[idx.q25]) : null,
        median: isNum ? toNum(row[idx.q50]) : null,
        q75: isNum ? toNum(row[idx.q75]) : null,
        nullPct: toNum(row[idx.null_percentage]) ?? 0,
      };
    }),
  };
}

export const fmtBytes = (b) => {
  const n = Number(b) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
};

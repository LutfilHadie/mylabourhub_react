// Cross-tabulation (pivot table) built with GROUPING SETS so totals of
// averages / medians are computed correctly, not just summed.
import { qi, runSql } from '../engines/duckdb.js';
import { AGGS, whereSql, measureLabel } from './charts.js';

export const TOTAL = 'Jumlah';
const MAX_COLS = 60;

export async function buildPivot(cfg, table) {
  const R = (cfg.rows || []).filter(Boolean);
  const C = cfg.cols ? [cfg.cols] : [];
  const values = cfg.values?.length ? cfg.values : [{ column: '*', agg: 'count' }];
  if (!R.length && !C.length) return null;

  const dimSql = [...R, ...C].map((d) => `CAST(${qi(d)} AS VARCHAR) AS ${qi(d)}`);
  const mSql = values.map((m, i) => `${AGGS[m.agg || 'sum'].sql(m.column === '*' || !m.column ? '*' : qi(m.column))} AS v${i}`);
  const sets = [];
  const rs = R.map(qi).join(', ');
  const cs = C.map(qi).join(', ');
  if (R.length && C.length) sets.push(`(${rs}, ${cs})`, `(${rs})`, `(${cs})`, '()');
  else if (R.length) sets.push(`(${rs})`, '()');
  else sets.push(`(${cs})`, '()');
  const grpR = R.length ? `GROUPING(${rs})` : '1';
  const grpC = C.length ? `GROUPING(${cs})` : '1';

  // Dimensions are cast to text inside `src`; measure columns get a "__m_" copy
  // so a column can be both a dimension and a measure (e.g. COUNT DISTINCT).
  const mSelect = mSql.map((s) => s.replace(/"((?:[^"]|"")+)"/, (_x, col) => qi('__m_' + col.replace(/""/g, '"'))));
  const sql = `SELECT ${[...R.map(qi), ...C.map(qi)].join(', ')}, ${grpR} AS g_r, ${grpC} AS g_c, ${mSelect.join(', ')}
    FROM (SELECT ${dimSql.join(', ')}${measureCols(values)} FROM ${qi(table)} ${whereSql(cfg.filters)}) src
    GROUP BY GROUPING SETS (${sets.join(', ')})`;
  const res = await runSql(sql);
  return { ...shape(res.rows, R, C, values, cfg), sql };
}

function measureCols(values) {
  const cols = [...new Set(values.filter((m) => m.column && m.column !== '*').map((m) => m.column))];
  return cols.map((c) => `, ${qi(c)} AS ${qi('__m_' + c)}`).join('');
}

function shape(rows, R, C, values, cfg) {
  const nR = R.length; const nC = C.length;
  const key = (r) => r.slice(0, nR).map((v) => v ?? '(kosong)').join('\u0001');
  const cell = new Map(); // rowKey|colVal -> [v...]
  const rowKeys = []; const rowSeen = new Set();
  const colVals = []; const colSeen = new Set();
  for (const r of rows) {
    const gR = Number(r[nR + nC]); const gC = Number(r[nR + nC + 1]);
    const vals = r.slice(nR + nC + 2);
    const rk = gR ? TOTAL_KEY : key(r);
    const ck = nC ? (gC ? TOTAL_KEY : (r[nR] ?? '(kosong)')) : TOTAL_KEY;
    if (!gR && !rowSeen.has(rk)) { rowSeen.add(rk); rowKeys.push(rk); }
    if (nC && !gC && !colSeen.has(ck)) { colSeen.add(ck); colVals.push(ck); }
    cell.set(`${rk}\u0002${ck}`, vals);
  }
  const sortDir = cfg.sort || 'label';
  colVals.sort(naturalCmp);
  if (sortDir === 'label') rowKeys.sort(naturalCmp);
  else {
    const tot = (rk) => Number(cell.get(`${rk}\u0002${TOTAL_KEY}`)?.[0]) || 0;
    rowKeys.sort((a, b) => (sortDir === 'value_desc' ? tot(b) - tot(a) : tot(a) - tot(b)));
  }
  const cols = colVals.slice(0, MAX_COLS);
  const mNames = values.map(measureLabel);
  const showTotals = cfg.totals !== false;
  const pct = cfg.percent || 'none';
  const colHeads = [];
  for (const c of [...cols, ...(nC && showTotals ? [TOTAL_KEY] : []), ...(!nC ? [TOTAL_KEY] : [])]) {
    values.forEach((_m, i) => colHeads.push({ col: c, i, name: `${nC ? (c === TOTAL_KEY ? TOTAL : c) : ''}${nC && values.length > 1 ? ' · ' : ''}${!nC || values.length > 1 ? mNames[i] : ''}` }));
  }
  const grand = cell.get(`${TOTAL_KEY}\u0002${TOTAL_KEY}`) || [];
  const val = (rk, c, i) => {
    const v = cell.get(`${rk}\u0002${c}`)?.[i];
    if (v === undefined || v === null) return null;
    if (pct === 'none') return round(v);
    const denom = pct === 'row' ? cell.get(`${rk}\u0002${TOTAL_KEY}`)?.[i]
      : pct === 'col' ? cell.get(`${TOTAL_KEY}\u0002${c}`)?.[i] : grand[i];
    return denom ? round((100 * v) / denom) : null;
  };
  const outRows = rowKeys.map((rk) => [...(nR ? rk.split('\u0001') : []), ...colHeads.map((h) => val(rk, h.col, h.i))]);
  if (showTotals && nR) outRows.push([TOTAL, ...Array(Math.max(0, nR - 1)).fill(''), ...colHeads.map((h) => val(TOTAL_KEY, h.col, h.i))]);
  return {
    columns: [...R.map((r) => ({ name: r, type: 'text' })), ...colHeads.map((h) => ({ name: h.name || TOTAL, type: 'number' }))],
    rows: outRows,
    truncatedCols: colVals.length > MAX_COLS ? colVals.length - MAX_COLS : 0,
    hasTotalRow: showTotals && nR > 0,
    percent: pct,
  };
}
const TOTAL_KEY = '\u0003TOTAL';
const round = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
const coll = new Intl.Collator('ms', { numeric: true, sensitivity: 'base' });
const naturalCmp = (a, b) => coll.compare(String(a), String(b));

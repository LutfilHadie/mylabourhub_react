// Chart builder: config → SQL → ECharts option. The option is plain JSON (no
// functions) so it can be stored as a snapshot inside a report.
import { qi, ql, runSql } from '../engines/duckdb.js';

export const PALETTE = ['#185FA5', '#0F6E56', '#BA7517', '#993556', '#534AB7', '#A32D2D', '#3B6D11', '#5F5E5A', '#0b7285', '#d9480f'];

export const CHART_TYPES = {
  bar: { label: 'Bar', icon: 'ti-chart-bar', needs: 'xy' },
  hbar: { label: 'Bar Mendatar', icon: 'ti-chart-bar-off', needs: 'xy' },
  stacked: { label: 'Bar Bertindan', icon: 'ti-stack-2', needs: 'xy' },
  line: { label: 'Garisan', icon: 'ti-chart-line', needs: 'xy' },
  area: { label: 'Kawasan', icon: 'ti-chart-area-line', needs: 'xy' },
  pie: { label: 'Pai', icon: 'ti-chart-pie', needs: 'xy1' },
  donut: { label: 'Donut', icon: 'ti-chart-donut', needs: 'xy1' },
  scatter: { label: 'Serakan', icon: 'ti-chart-dots', needs: 'xyRaw' },
  heatmap: { label: 'Peta Haba', icon: 'ti-grid-dots', needs: 'xyz' },
  treemap: { label: 'Treemap', icon: 'ti-layout-board-split', needs: 'xy1' },
  funnel: { label: 'Corong', icon: 'ti-filter', needs: 'xy1' },
  boxplot: { label: 'Plot Kotak', icon: 'ti-box-align-top', needs: 'box' },
  histogram: { label: 'Histogram', icon: 'ti-chart-histogram', needs: 'hist' },
  radar: { label: 'Radar', icon: 'ti-chart-radar', needs: 'xy' },
  gauge: { label: 'Tolok (KPI)', icon: 'ti-gauge', needs: 'kpi' },
  table: { label: 'Jadual', icon: 'ti-table', needs: 'xy' },
};

export const AGGS = {
  sum: { label: 'Jumlah (SUM)', sql: (c) => `SUM(TRY_CAST(${c} AS DOUBLE))` },
  avg: { label: 'Purata (AVG)', sql: (c) => `AVG(TRY_CAST(${c} AS DOUBLE))` },
  count: { label: 'Bilangan (COUNT)', sql: (c) => (c === '*' ? 'COUNT(*)' : `COUNT(${c})`) },
  countd: { label: 'Bilangan Unik', sql: (c) => `COUNT(DISTINCT ${c})` },
  min: { label: 'Minimum', sql: (c) => `MIN(TRY_CAST(${c} AS DOUBLE))` },
  max: { label: 'Maksimum', sql: (c) => `MAX(TRY_CAST(${c} AS DOUBLE))` },
  median: { label: 'Median', sql: (c) => `MEDIAN(TRY_CAST(${c} AS DOUBLE))` },
  stddev: { label: 'Sisihan Piawai', sql: (c) => `STDDEV_SAMP(TRY_CAST(${c} AS DOUBLE))` },
};

export const FILTER_OPS = {
  eq: '=', ne: '≠', gt: '>', ge: '≥', lt: '<', le: '≤', in: 'dalam senarai', contains: 'mengandungi', null: 'kosong', notnull: 'tidak kosong',
};

export function whereSql(filters = []) {
  const parts = filters.filter((f) => f.column && f.op).map((f) => {
    const c = qi(f.column);
    const v = f.value ?? '';
    const isNum = v !== '' && !Number.isNaN(Number(v));
    const lit = isNum ? Number(v) : ql(v);
    switch (f.op) {
      case 'eq': return isNum ? `TRY_CAST(${c} AS DOUBLE) = ${lit}` : `CAST(${c} AS VARCHAR) = ${lit}`;
      case 'ne': return isNum ? `TRY_CAST(${c} AS DOUBLE) <> ${lit}` : `CAST(${c} AS VARCHAR) <> ${lit}`;
      case 'gt': return `TRY_CAST(${c} AS DOUBLE) > ${Number(v) || 0}`;
      case 'ge': return `TRY_CAST(${c} AS DOUBLE) >= ${Number(v) || 0}`;
      case 'lt': return `TRY_CAST(${c} AS DOUBLE) < ${Number(v) || 0}`;
      case 'le': return `TRY_CAST(${c} AS DOUBLE) <= ${Number(v) || 0}`;
      case 'in': return `CAST(${c} AS VARCHAR) IN (${String(v).split(',').map((x) => ql(x.trim())).join(', ') || "''"})`;
      case 'contains': return `CAST(${c} AS VARCHAR) ILIKE ${ql('%' + v + '%')}`;
      case 'null': return `${c} IS NULL`;
      case 'notnull': return `${c} IS NOT NULL`;
      default: return null;
    }
  }).filter(Boolean);
  return parts.length ? `WHERE ${parts.join(' AND ')}` : '';
}

const measureSql = (m) => AGGS[m.agg || 'sum'].sql(m.column === '*' || !m.column ? '*' : qi(m.column));
export const measureLabel = (m) => m.label || (m.column === '*' || !m.column ? 'Bilangan rekod' : `${AGGS[m.agg || 'sum'].label.split(' ')[0]} ${m.column}`);

/** Build the SQL for a chart config. */
export function chartSql(cfg, table) {
  const t = qi(table);
  const where = whereSql(cfg.filters);
  const type = cfg.type || 'bar';
  const need = CHART_TYPES[type]?.needs;
  const limit = Math.min(Number(cfg.limit) || 50, 5000);

  if (need === 'xyRaw') {
    if (!cfg.x || !cfg.y) return null;
    const color = cfg.series ? `, CAST(${qi(cfg.series)} AS VARCHAR) AS s` : '';
    return `SELECT TRY_CAST(${qi(cfg.x)} AS DOUBLE) AS x, TRY_CAST(${qi(cfg.y)} AS DOUBLE) AS y${color} FROM ${t} ${where} LIMIT ${Math.max(limit, 2000)}`;
  }
  if (need === 'hist') {
    if (!cfg.y) return null;
    const bins = Math.min(Math.max(Number(cfg.bins) || 20, 2), 100);
    const v = `TRY_CAST(${qi(cfg.y)} AS DOUBLE)`;
    return `WITH s AS (SELECT MIN(${v}) lo, MAX(${v}) hi FROM ${t} ${where}),
      b AS (SELECT LEAST(${bins - 1}, FLOOR((${v} - s.lo) / NULLIF((s.hi - s.lo) / ${bins}, 0)))::INT AS bin, s.lo, s.hi
            FROM ${t}, s ${where ? where + ` AND ${v} IS NOT NULL` : `WHERE ${v} IS NOT NULL`})
      SELECT ROUND(lo + bin * (hi - lo) / ${bins}, 2) AS x, COUNT(*) AS y FROM b GROUP BY bin, lo, hi ORDER BY bin`;
  }
  if (need === 'box') {
    if (!cfg.y) return null;
    const v = `TRY_CAST(${qi(cfg.y)} AS DOUBLE)`;
    const g = cfg.x ? `CAST(${qi(cfg.x)} AS VARCHAR)` : "'Semua'";
    return `SELECT ${g} AS x, MIN(${v}) mn, QUANTILE_CONT(${v}, 0.25) q1, MEDIAN(${v}) md, QUANTILE_CONT(${v}, 0.75) q3, MAX(${v}) mx
      FROM ${t} ${where} GROUP BY 1 ORDER BY 1 LIMIT ${limit}`;
  }
  if (need === 'kpi') {
    const m = cfg.measures?.[0] || { column: '*', agg: 'count' };
    return `SELECT ${measureSql(m)} AS y FROM ${t} ${where}`;
  }
  const measures = (cfg.measures?.length ? cfg.measures : [{ column: '*', agg: 'count' }]).slice(0, need === 'xy1' ? 1 : 8);
  if (!cfg.x) return null;
  const x = cfg.dateGrain && cfg.dateGrain !== 'none'
    ? `CAST(date_trunc('${cfg.dateGrain}', TRY_CAST(${qi(cfg.x)} AS TIMESTAMP)) AS DATE)`
    : `${qi(cfg.x)}`;
  if (need === 'xyz' || (cfg.series && need === 'xy')) {
    const s = need === 'xyz' ? cfg.series || cfg.y2 : cfg.series;
    if (!s) return null;
    return `SELECT ${x} AS x, CAST(${qi(s)} AS VARCHAR) AS s, ${measureSql(measures[0])} AS y FROM ${t} ${where} GROUP BY 1, 2 ORDER BY 1, 2 LIMIT 20000`;
  }
  const order = cfg.sort === 'value_desc' ? 'y0 DESC' : cfg.sort === 'value_asc' ? 'y0 ASC' : '1';
  return `SELECT ${x} AS x, ${measures.map((m, i) => `${measureSql(m)} AS y${i}`).join(', ')} FROM ${t} ${where}
    GROUP BY 1 ORDER BY ${order} NULLS LAST LIMIT ${limit}`;
}

const fmtLabel = (v) => (v === null || v === undefined ? '(kosong)' : String(v));
const round = (v, d = 2) => (typeof v === 'number' ? Math.round(v * 10 ** d) / 10 ** d : v);

/** Run the chart query and turn it into an ECharts option + a data table. */
export async function buildChart(cfg, table) {
  const sql = chartSql(cfg, table);
  if (!sql) return { option: null, data: null, sql: null };
  const data = await runSql(sql);
  return { option: toOption(cfg, data), data, sql };
}

export function toOption(cfg, data) {
  const type = cfg.type || 'bar';
  const need = CHART_TYPES[type]?.needs;
  const rows = data.rows;
  const title = cfg.title ? { text: cfg.title, subtext: cfg.subtitle || '', left: 'center', textStyle: { fontSize: 15, fontWeight: 700, color: '#1a2332' }, subtextStyle: { color: '#64748b' } } : undefined;
  const base = {
    color: cfg.palette?.length ? cfg.palette : PALETTE,
    title,
    tooltip: { trigger: ['pie', 'donut', 'treemap', 'funnel', 'scatter', 'heatmap'].includes(type) ? 'item' : 'axis', confine: true },
    textStyle: { fontFamily: "'Segoe UI', system-ui, sans-serif" },
    animationDuration: 400,
  };
  const legend = (names) => (cfg.showLegend === false || names.length < 2 ? undefined : { type: 'scroll', bottom: 0, data: names });
  const grid = { left: 60, right: 30, top: title ? 70 : 30, bottom: cfg.showLegend === false ? 50 : 70, containLabel: true };
  const labelOn = cfg.showLabels ? { show: true, position: type === 'hbar' ? 'right' : 'top', fontSize: 11 } : undefined;
  const axisX = { name: cfg.xLabel || '', nameLocation: 'middle', nameGap: 32, axisLabel: { rotate: rows.length > 12 ? 35 : 0, hideOverlap: true } };
  const axisY = { name: cfg.yLabel || '', nameLocation: 'middle', nameGap: 55, splitLine: { lineStyle: { color: '#eef2f6' } } };

  if (need === 'kpi') {
    const v = round(Number(rows[0]?.[0]) || 0);
    const max = Number(cfg.gaugeMax) || Math.max(100, Math.ceil(v * 1.25));
    return { ...base, tooltip: undefined, series: [{ type: 'gauge', min: 0, max, progress: { show: true, width: 16 }, axisLine: { lineStyle: { width: 16 } },
      detail: { valueAnimation: true, fontSize: 30, fontWeight: 800, offsetCenter: [0, '60%'] }, title: { offsetCenter: [0, '85%'] },
      data: [{ value: v, name: measureLabel(cfg.measures?.[0] || { column: '*', agg: 'count' }) }] }] };
  }
  if (need === 'xyRaw') {
    const groups = new Map();
    for (const r of rows) { const k = r[2] ?? 'Data'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push([r[0], r[1]]); }
    return { ...base, grid, legend: legend([...groups.keys()].map(String)), xAxis: { ...axisX, type: 'value', name: cfg.xLabel || cfg.x, scale: true }, yAxis: { ...axisY, type: 'value', name: cfg.yLabel || cfg.y, scale: true },
      series: [...groups.entries()].map(([k, pts]) => ({ name: String(k), type: 'scatter', symbolSize: 7, data: pts })) };
  }
  if (need === 'hist') {
    return { ...base, grid, xAxis: { ...axisX, type: 'category', name: cfg.xLabel || cfg.y, data: rows.map((r) => r[0]) }, yAxis: { ...axisY, type: 'value', name: cfg.yLabel || 'Kekerapan' },
      series: [{ type: 'bar', barCategoryGap: '2%', data: rows.map((r) => r[1]), label: labelOn }] };
  }
  if (need === 'box') {
    return { ...base, tooltip: { trigger: 'item' }, grid, xAxis: { ...axisX, type: 'category', data: rows.map((r) => fmtLabel(r[0])) }, yAxis: { ...axisY, type: 'value', name: cfg.yLabel || cfg.y, scale: true },
      series: [{ type: 'boxplot', name: cfg.y, data: rows.map((r) => r.slice(1).map((v) => round(v))) }] };
  }
  if (need === 'xyz' || (cfg.series && need === 'xy')) {
    const xs = [...new Set(rows.map((r) => fmtLabel(r[0])))];
    const ss = [...new Set(rows.map((r) => fmtLabel(r[1])))].slice(0, type === 'heatmap' ? 200 : 20);
    if (type === 'heatmap') {
      const vals = rows.map((r) => [xs.indexOf(fmtLabel(r[0])), ss.indexOf(fmtLabel(r[1])), round(r[2])]).filter((v) => v[1] >= 0);
      const nums = vals.map((v) => v[2]).filter((v) => typeof v === 'number');
      return { ...base, tooltip: { position: 'top' }, grid: { ...grid, bottom: 90 }, xAxis: { type: 'category', data: xs, splitArea: { show: true }, axisLabel: { rotate: xs.length > 10 ? 35 : 0 } },
        yAxis: { type: 'category', data: ss, splitArea: { show: true } },
        visualMap: { min: Math.min(...nums, 0), max: Math.max(...nums, 1), calculable: true, orient: 'horizontal', left: 'center', bottom: 0, inRange: { color: ['#E6F1FB', '#185FA5', '#0b2540'] } },
        series: [{ type: 'heatmap', data: vals, label: { show: !!cfg.showLabels, fontSize: 10 } }] };
    }
    const map = new Map(rows.map((r) => [`${fmtLabel(r[0])}\u0000${fmtLabel(r[1])}`, r[2]]));
    const series = ss.map((s) => ({
      name: s, type: type === 'area' ? 'line' : type === 'stacked' || type === 'hbar' ? 'bar' : type === 'line' ? 'line' : 'bar',
      stack: type === 'stacked' || type === 'area' ? 'total' : undefined, areaStyle: type === 'area' ? {} : undefined, smooth: cfg.smooth || undefined,
      label: labelOn, data: xs.map((x) => round(map.get(`${x}\u0000${s}`) ?? null)),
    }));
    const cat = { ...axisX, type: 'category', data: xs };
    const val = { ...axisY, type: 'value' };
    return { ...base, grid, legend: legend(ss), xAxis: type === 'hbar' ? val : cat, yAxis: type === 'hbar' ? { ...cat, axisLabel: {} } : val, series };
  }

  const measures = cfg.measures?.length ? cfg.measures : [{ column: '*', agg: 'count' }];
  const names = measures.map(measureLabel);
  const labels = rows.map((r) => fmtLabel(r[0]));
  if (need === 'xy1') {
    const pairs = rows.map((r) => ({ name: fmtLabel(r[0]), value: round(r[1]) }));
    if (type === 'treemap') return { ...base, series: [{ type: 'treemap', top: title ? 60 : 10, roam: false, breadcrumb: { show: false }, label: { show: true, formatter: '{b}\n{c}' }, data: pairs }] };
    if (type === 'funnel') return { ...base, legend: legend(labels), series: [{ type: 'funnel', top: title ? 70 : 20, bottom: 50, sort: 'descending', label: { show: true, position: 'inside' }, data: pairs }] };
    return { ...base, legend: legend(labels), series: [{ type: 'pie', name: names[0], radius: type === 'donut' ? ['42%', '70%'] : '70%', center: ['50%', title ? '55%' : '48%'],
      label: { show: true, formatter: cfg.showLabels ? '{b}: {d}%' : '{b}' }, data: pairs }] };
  }
  if (type === 'radar') {
    const max = Math.max(...rows.flatMap((r) => r.slice(1).map(Number).filter(Number.isFinite)), 1);
    return { ...base, tooltip: { trigger: 'item' }, legend: legend(names), radar: { indicator: labels.map((l) => ({ name: l, max: Math.ceil(max * 1.1) })), center: ['50%', '55%'] },
      series: [{ type: 'radar', data: measures.map((_m, i) => ({ name: names[i], value: rows.map((r) => round(r[i + 1])), areaStyle: { opacity: 0.15 } })) }] };
  }
  const series = measures.map((m, i) => ({
    name: names[i], type: type === 'line' || type === 'area' ? 'line' : 'bar', stack: type === 'stacked' ? 'total' : undefined,
    areaStyle: type === 'area' ? {} : undefined, smooth: cfg.smooth || undefined, label: labelOn,
    data: rows.map((r) => round(r[i + 1])),
  }));
  const cat = { ...axisX, type: 'category', data: labels };
  const val = { ...axisY, type: 'value' };
  return { ...base, grid, legend: legend(names), xAxis: type === 'hbar' ? val : cat, yAxis: type === 'hbar' ? { ...cat, inverse: true, axisLabel: {} } : val, series };
}

/** A short plain-text description of chart data (used as AI evidence and auto findings). */
export function chartDataText(cfg, data, max = 60) {
  if (!data) return '';
  const ms = cfg.measures?.length ? cfg.measures : [{ column: '*', agg: 'count' }];
  const rename = { x: cfg.x || 'x', s: cfg.series || 'siri', y: cfg.y || measureLabel(ms[0]), mn: 'min', q1: 'Q1', md: 'median', q3: 'Q3', mx: 'maks' };
  ms.forEach((m, i) => { rename[`y${i}`] = measureLabel(m); });
  if (CHART_TYPES[cfg.type]?.needs === 'hist') Object.assign(rename, { x: `${cfg.y} (selang)`, y: 'kekerapan' });
  const cols = data.columns.map((c) => rename[c.name] || c.name);
  const head = cols.join(' | ');
  const body = data.rows.slice(0, max).map((r) => r.map((v) => (typeof v === 'number' ? round(v, 3) : v ?? '')).join(' | ')).join('\n');
  return `${cfg.title || ''}\n${head}\n${body}${data.rows.length > max ? `\n… (${data.rows.length - max} baris lagi)` : ''}`.trim();
}

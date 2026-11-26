// Automatic, rule-based findings ("Penemuan Automatik") from a result table.
// Plain statistics only — no AI. Used directly in reports and as evidence for
// the AI narrative.

const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const fmt = (v) => (typeof v === 'number' && Number.isFinite(v) ? nf.format(v) : String(v ?? '—'));
/** Year-like columns (tahun, year, thn…) are shown without thousands separators. */
export const isYearCol = (name) => /(^|_|\b)(tahun|year|yr|thn)(_|\b|$)/i.test(String(name || ''));
export const fmtCol = (v, name) => (isYearCol(name) && Number.isInteger(v) ? String(v) : fmt(v));
const pct = (v) => `${v >= 0 ? '' : '−'}${nf.format(Math.abs(v))}%`;

const looksTemporal = (labels) => labels.length >= 3 && labels.every((l) => /^(\d{4}|\d{4}[-/ ]?(q[1-4]|s[1-4]|\d{1,2})|\d{4}-\d{2}-\d{2}|(q|s)[1-4][ -]?\d{4})$/i.test(String(l).trim()));

/**
 * @param {{columns:{name,type}[], rows:any[][]}} data — first column = labels, numeric columns = measures
 * @param {{ skipTotalRow?: boolean, additive?: boolean }} opts — `additive`: values can be summed
 *   (SUM / COUNT), so shares of the total make sense. Leave false for averages, rates, medians.
 * @returns {string[]}
 */
export function autoFindings(data, { skipTotalRow = false, additive = false } = {}) {
  if (!data?.rows?.length || data.columns.length < 2) return [];
  let rows = data.rows;
  if (skipTotalRow) rows = rows.filter((r) => r[0] !== 'Jumlah');
  const labelIdx = 0;
  const numericIdx = data.columns.map((_c, i) => i).filter((i) => i !== labelIdx && rows.some((r) => typeof r[i] === 'number'));
  const out = [];
  const labels = rows.map((r) => String(r[labelIdx] ?? '(kosong)'));
  const temporal = looksTemporal(labels);

  for (const i of numericIdx.slice(0, 3)) {
    const name = data.columns[i].name;
    const pts = rows.map((r, k) => ({ label: labels[k], v: r[i] })).filter((p) => typeof p.v === 'number' && Number.isFinite(p.v));
    if (pts.length < 2) continue;
    const total = pts.reduce((s, p) => s + p.v, 0);
    const mean = total / pts.length;
    if (temporal) {
      const first = pts[0]; const last = pts[pts.length - 1];
      const ch = first.v ? ((last.v - first.v) / Math.abs(first.v)) * 100 : null;
      out.push(`${name}: ${last.v >= first.v ? 'meningkat' : 'menurun'} daripada ${fmt(first.v)} (${first.label}) kepada ${fmt(last.v)} (${last.label})${ch !== null ? `, perubahan ${pct(ch)}` : ''}.`);
      const prev = pts[pts.length - 2];
      if (prev && prev.v) out.push(`${name}: perubahan tempoh terkini (${prev.label} → ${last.label}) ialah ${pct(((last.v - prev.v) / Math.abs(prev.v)) * 100)}.`);
      const years = pts.length - 1;
      if (first.v > 0 && last.v > 0 && years >= 2 && /^\d{4}$/.test(first.label) && /^\d{4}$/.test(last.label)) {
        const span = Number(last.label) - Number(first.label);
        if (span > 0) out.push(`${name}: kadar pertumbuhan tahunan kompaun (CAGR) ${first.label}–${last.label} ialah ${pct((Math.pow(last.v / first.v, 1 / span) - 1) * 100)}.`);
      }
      let maxStep = null;
      for (let k = 1; k < pts.length; k++) {
        const d = pts[k].v - pts[k - 1].v;
        if (!maxStep || Math.abs(d) > Math.abs(maxStep.d)) maxStep = { d, from: pts[k - 1].label, to: pts[k].label };
      }
      if (maxStep) out.push(`${name}: perubahan terbesar berlaku antara ${maxStep.from} dan ${maxStep.to} (${maxStep.d >= 0 ? '+' : '−'}${fmt(Math.abs(maxStep.d))}).`);
    } else {
      const sorted = [...pts].sort((a, b) => b.v - a.v);
      const top = sorted[0]; const bot = sorted[sorted.length - 1];
      const share = additive && pts.every((p) => p.v >= 0) && total;
      out.push(`${name}: nilai tertinggi ialah ${top.label} (${fmt(top.v)})${share ? `, iaitu ${pct((top.v / total) * 100)} daripada jumlah` : ''}; terendah ialah ${bot.label} (${fmt(bot.v)}).`);
      if (sorted.length >= 4 && share) {
        const top3 = sorted.slice(0, 3).reduce((s, p) => s + p.v, 0);
        out.push(`${name}: tiga kategori teratas (${sorted.slice(0, 3).map((p) => p.label).join(', ')}) menyumbang ${pct((top3 / total) * 100)} daripada jumlah.`);
      }
      if (bot.v) out.push(`${name}: nilai tertinggi adalah ${fmt(top.v / bot.v)} kali ganda nilai terendah.`);
    }
    const sd = Math.sqrt(pts.reduce((s, p) => s + (p.v - mean) ** 2, 0) / Math.max(1, pts.length - 1));
    out.push(`${name}: purata ${fmt(mean)} merentas ${pts.length} ${temporal ? 'tempoh' : 'kategori'}${mean ? ` (pekali variasi ${pct((sd / Math.abs(mean)) * 100)})` : ''}${additive ? `; jumlah keseluruhan ${fmt(total)}` : ''}.`);
  }
  return out;
}

/** Profile of a whole dataset: row count, missing values, numeric summaries. */
export function profileFindings(profile) {
  if (!profile) return [];
  const out = [`Set data mengandungi ${fmt(profile.rows)} baris dan ${profile.columns.length} lajur.`];
  const missing = profile.columns.filter((c) => c.nullPct > 0).sort((a, b) => b.nullPct - a.nullPct);
  if (missing.length) out.push(`Lajur dengan nilai hilang tertinggi: ${missing.slice(0, 3).map((c) => `${c.name} (${fmt(c.nullPct)}%)`).join(', ')}.`);
  else out.push('Tiada nilai hilang dikesan dalam mana-mana lajur.');
  for (const c of profile.columns.filter((x) => x.type === 'number').slice(0, 4)) {
    if (isYearCol(c.name)) { out.push(`${c.name}: julat ${fmtCol(c.min, c.name)}–${fmtCol(c.max, c.name)}.`); continue; }
    out.push(`${c.name}: min ${fmt(c.min)}, median ${fmt(c.median)}, purata ${fmt(c.mean)}, maks ${fmt(c.max)}.`);
  }
  return out;
}

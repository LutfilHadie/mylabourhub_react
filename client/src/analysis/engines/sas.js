// A translator for a commonly used subset of SAS. Each step is turned into
// DuckDB SQL and run in the browser. Supported:
//
//   DATA out; SET in1 [in2 …] [(KEEP= DROP= WHERE=() RENAME=())];
//        WHERE / subsetting IF / IF-THEN-ELSE assignment / var = expr;
//        KEEP / DROP / RENAME / LENGTH / FORMAT / LABEL / RETAIN (last four ignored)
//   PROC SORT  DATA= OUT= [NODUPKEY]; BY [DESCENDING] v …;
//   PROC PRINT DATA= [(OBS=n)]; VAR …;
//   PROC MEANS / PROC SUMMARY DATA= [N MEAN STD MIN MAX SUM MEDIAN …]; CLASS …; VAR …; OUTPUT OUT=;
//   PROC FREQ  DATA=; TABLES a  a*b;
//   PROC UNIVARIATE DATA=; VAR …;
//   PROC CORR  DATA=; VAR …;
//   PROC CONTENTS DATA=;
//   PROC SQL; … QUIT;     (passed to DuckDB SQL)
//   TITLE "…";  OPTIONS / LIBNAME are ignored.
import { runSql, describe, qi } from './duckdb.js';

export class SasError extends Error {}

// ── tokenising ─────────────────────────────────────────────────────────────
function stripComments(code) {
  let out = '';
  let i = 0;
  let atStmtStart = true;
  while (i < code.length) {
    const c = code[i];
    if (c === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      i = end < 0 ? code.length : end + 2;
      continue;
    }
    if (c === "'" || c === '"') {
      const end = findQuoteEnd(code, i);
      out += code.slice(i, end + 1);
      i = end + 1;
      atStmtStart = false;
      continue;
    }
    if (c === '*' && atStmtStart) { // "* comment ;" statement
      const end = code.indexOf(';', i);
      i = end < 0 ? code.length : end + 1;
      continue;
    }
    out += c;
    if (c === ';') atStmtStart = true;
    else if (!/\s/.test(c)) atStmtStart = false;
    i++;
  }
  return out;
}
function findQuoteEnd(s, i) {
  const q = s[i];
  let j = i + 1;
  while (j < s.length) {
    if (s[j] === q) {
      if (s[j + 1] === q) { j += 2; continue; }
      return j;
    }
    j++;
  }
  throw new SasError('Petikan (quote) tidak ditutup.');
}
function splitStatements(code) {
  const stmts = [];
  let cur = '';
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === "'" || c === '"') {
      const end = findQuoteEnd(code, i);
      cur += code.slice(i, end + 1);
      i = end;
    } else if (c === ';') {
      if (cur.trim()) stmts.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

// ── expressions ────────────────────────────────────────────────────────────
const FUNC_MAP = {
  upcase: 'upper', lowcase: 'lower', propcase: 'initcap_sas', strip: 'trim', trim: 'rtrim', left: 'ltrim',
  substr: 'substr', substrn: 'substr', length: 'length', lengthn: 'length', index: 'instr', find: 'instr',
  int: 'trunc', round: 'round', ceil: 'ceil', floor: 'floor', abs: 'abs', sqrt: 'sqrt', exp: 'exp',
  log: 'ln', log10: 'log10', log2: 'log2', year: 'year', month: 'month', day: 'day', qtr: 'quarter',
  weekday: 'dayofweek', today: 'current_date', date: 'current_date', mdy: 'make_date_mdy',
  catx: 'concat_ws', cats: 'concat', cat: 'concat', coalesce: 'coalesce', coalescec: 'coalesce',
  scan: 'split_part_sas', compress: 'compress_sas', tranwrd: 'replace', min: 'least', max: 'greatest',
  sum: 'sum_row', mean: 'mean_row', n: 'n_row', nmiss: 'nmiss_row', missing: 'missing_fn',
  put: 'put_fn', input: 'input_fn', mod: 'mod',
};

/** Split "a, f(b,c), 'x,y'" at top-level commas. */
function splitArgs(s) {
  const out = [];
  let depth = 0; let cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'" || c === '"') { const e = findQuoteEnd(s, i); cur += s.slice(i, e + 1); i = e; continue; }
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim() || out.length) out.push(cur);
  return out.map((a) => a.trim());
}

/** Translate a SAS expression into DuckDB SQL. */
export function expr(src) {
  let s = String(src).trim();
  // string literals: "abc" → 'abc', date literals '01JAN2024'd → DATE
  s = s.replace(/(["'])((?:(?!\1).|\1\1)*)\1(d|dt)?(?![\w])/gi, (_m, q, body, suf) => {
    const text = body.replace(new RegExp(q + q, 'g'), q).replace(/'/g, "''");
    if (suf && /^d$/i.test(suf)) return `strptime('${text}', '%d%b%Y')::DATE`;
    return `'${text}'`;
  });
  // function calls (innermost first)
  const fnRe = /\b([a-z_]\w*)\s*\(([^()]*)\)/gi;
  let guard = 0;
  const holder = [];
  while (fnRe.test(s) && guard++ < 200) {
    s = s.replace(fnRe, (m, name, args) => {
      const lower = name.toLowerCase();
      if (!(lower in FUNC_MAP) && !['in', 'not', 'and', 'or'].includes(lower)) {
        holder.push(`${name}(${args})`); // unknown: pass through as DuckDB function
        return `\u0001${holder.length - 1}\u0001`;
      }
      if (['in', 'not', 'and', 'or'].includes(lower)) {
        holder.push(`${name} (${args})`);
        return `\u0001${holder.length - 1}\u0001`;
      }
      const a = splitArgs(args);
      const f = FUNC_MAP[lower];
      let out;
      switch (f) {
        case 'sum_row': out = `(${a.map((x) => `coalesce(${x}, 0)`).join(' + ')})`; break;
        case 'mean_row': out = `(list_avg([${a.join(', ')}]))`; break;
        case 'n_row': out = `(${a.map((x) => `(CASE WHEN ${x} IS NULL THEN 0 ELSE 1 END)`).join(' + ')})`; break;
        case 'nmiss_row': out = `(${a.map((x) => `(CASE WHEN ${x} IS NULL THEN 1 ELSE 0 END)`).join(' + ')})`; break;
        case 'missing_fn': out = `(${a[0]} IS NULL)`; break;
        case 'put_fn': out = `CAST(${a[0]} AS VARCHAR)`; break;
        case 'input_fn': out = `TRY_CAST(${a[0]} AS DOUBLE)`; break;
        case 'compress_sas': out = a.length > 1 ? `regexp_replace(${a[0]}, '[' || ${a[1]} || ']', '', 'g')` : `replace(${a[0]}, ' ', '')`; break;
        case 'split_part_sas': out = `split_part(${a[0]}, ${a[2] ?? "' '"}, ${a[1]})`; break;
        case 'initcap_sas': out = `(upper(substr(${a[0]}, 1, 1)) || lower(substr(${a[0]}, 2)))`; break;
        case 'make_date_mdy': out = `make_date(${a[2]}, ${a[0]}, ${a[1]})`; break;
        case 'current_date': out = 'current_date'; break;
        case 'concat_ws': out = `concat_ws(${a.join(', ')})`; break;
        case 'least': case 'greatest': out = `${f}(${a.join(', ')})`; break;
        default: out = `${f}(${a.join(', ')})`;
      }
      holder.push(out);
      return `\u0001${holder.length - 1}\u0001`;
    });
  }
  // operators
  s = s
    .replace(/(\w+|\u0001\d+\u0001)\s*(?:=|\beq\b)\s*\.(?!\d)/gi, '$1 IS NULL')
    .replace(/(\w+|\u0001\d+\u0001)\s*(?:\^=|~=|\bne\b)\s*\.(?!\d)/gi, '$1 IS NOT NULL')
    .replace(/\^=|~=/g, '<>')
    .replace(/\bne\b/gi, '<>').replace(/\beq\b/gi, '=').replace(/\bgt\b/gi, '>').replace(/\blt\b/gi, '<')
    .replace(/\bge\b/gi, '>=').replace(/\ble\b/gi, '<=')
    .replace(/(^|[^<>!=])=(?!=)/g, '$1=')
    .replace(/(?<![\w.])\.(?![\w\d])/g, 'NULL')
    .replace(/\*\*/g, '^');
  // restore
  for (let k = 0; k < 400 && /\u0001\d+\u0001/.test(s); k++) s = s.replace(/\u0001(\d+)\u0001/g, (_m, i) => holder[Number(i)]);
  return s;
}

// ── helpers ────────────────────────────────────────────────────────────────
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
function dsName(n) {
  let s = String(n || '').trim();
  if (!s) return s;
  if (/^work\./i.test(s)) s = s.slice(5);
  if (/\./.test(s)) throw new SasError(`Libref "${s.split('.')[0]}" tidak disokong — hanya WORK dan set data portal.`);
  return s.toLowerCase();
}
/** Parse "data=x(obs=10 where=(a>1)) out=y nodupkey" style options. */
function parseOpts(s) {
  const opts = {};
  const flags = new Set();
  let rest = String(s || '');
  const re = /(\w+)\s*=\s*([\w.]+)\s*(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?|(\w+)/g;
  let m;
  while ((m = re.exec(rest))) {
    if (m[1]) opts[m[1].toLowerCase()] = { value: m[2], ds: m[3] ? m[3].slice(1, -1) : '' };
    else flags.add(m[4].toLowerCase());
  }
  return { opts, flags };
}
function dsOptions(s) {
  const out = {};
  const re = /(keep|drop|where|rename|obs|firstobs)\s*=\s*(\((?:[^()]|\([^()]*\))*\)|[^\s)]+(?:\s+(?![\w]+\s*=)[^\s)]+)*)/gi;
  let m;
  while ((m = re.exec(s || ''))) {
    let v = m[2].trim();
    if (v.startsWith('(') && v.endsWith(')')) v = v.slice(1, -1);
    out[m[1].toLowerCase()] = v;
  }
  return out;
}
function applyDsOptions(fromSql, o) {
  let sql = `SELECT * FROM ${fromSql}`;
  if (o.where) sql = `SELECT * FROM (${sql}) WHERE ${expr(o.where)}`;
  if (o.rename) sql = renameSql(sql, o.rename);
  if (o.keep) sql = `SELECT ${words(o.keep).map(qi).join(', ')} FROM (${sql})`;
  if (o.drop) sql = `SELECT * EXCLUDE (${words(o.drop).map(qi).join(', ')}) FROM (${sql})`;
  if (o.obs) sql = `${sql} LIMIT ${parseInt(o.obs, 10) || 0}`;
  return `(${sql})`;
}
function renameSql(sql, spec) {
  const pairs = [...String(spec).matchAll(/(\w+)\s*=\s*(\w+)/g)].map((m) => [m[1], m[2]]);
  if (!pairs.length) return sql;
  return `SELECT * RENAME (${pairs.map(([a, b]) => `${qi(a)} AS ${qi(b)}`).join(', ')}) FROM (${sql})`;
}
async function tableExists(name) {
  try { await describe(name); return true; } catch { return false; }
}
function source(name, optsStr) {
  const n = dsName(name);
  const o = dsOptions(optsStr);
  return Object.keys(o).length ? applyDsOptions(qi(n), o) : qi(n);
}

const STAT_SQL = {
  n: (v) => `COUNT(${v})`, nmiss: (v) => `COUNT(*) - COUNT(${v})`, mean: (v) => `AVG(${v})`,
  std: (v) => `STDDEV_SAMP(${v})`, stddev: (v) => `STDDEV_SAMP(${v})`, var: (v) => `VAR_SAMP(${v})`,
  min: (v) => `MIN(${v})`, max: (v) => `MAX(${v})`, sum: (v) => `SUM(${v})`, median: (v) => `MEDIAN(${v})`,
  p25: (v) => `QUANTILE_CONT(${v}, 0.25)`, q1: (v) => `QUANTILE_CONT(${v}, 0.25)`,
  p75: (v) => `QUANTILE_CONT(${v}, 0.75)`, q3: (v) => `QUANTILE_CONT(${v}, 0.75)`,
  range: (v) => `MAX(${v}) - MIN(${v})`, cv: (v) => `100 * STDDEV_SAMP(${v}) / NULLIF(AVG(${v}), 0)`,
  stderr: (v) => `STDDEV_SAMP(${v}) / SQRT(COUNT(${v}))`, skewness: (v) => `SKEWNESS(${v})`, kurtosis: (v) => `KURTOSIS(${v})`,
};
const STAT_LABEL = {
  n: 'N', nmiss: 'N Miss', mean: 'Mean', std: 'Std Dev', stddev: 'Std Dev', var: 'Variance', min: 'Minimum', max: 'Maximum',
  sum: 'Sum', median: 'Median', p25: 'P25', q1: 'Q1', p75: 'P75', q3: 'Q3', range: 'Range', cv: 'Coeff Var',
  stderr: 'Std Error', skewness: 'Skewness', kurtosis: 'Kurtosis',
};
const num = (v) => `TRY_CAST(${qi(v)} AS DOUBLE)`;

// ── main ───────────────────────────────────────────────────────────────────
/**
 * Run SAS code. Returns { outputs: [{type:'table'|'text', …}], created: [table names] }.
 * `onLog` receives log lines as they happen.
 */
export async function runSas(code, { lastDataset } = {}) {
  const stmts = splitStatements(stripComments(code));
  const outputs = [];
  const created = [];
  const log = [];
  let title = '';
  let last = lastDataset ? dsName(lastDataset) : null;
  let i = 0;

  const show = async (sql, t) => {
    const r = await runSql(sql, { limit: 5000 });
    outputs.push({ type: 'table', title: t || title || 'Output', ...r });
  };
  const create = async (name, sql) => {
    await runSql(`CREATE OR REPLACE TABLE ${qi(name)} AS ${sql}`);
    const n = (await runSql(`SELECT COUNT(*) FROM ${qi(name)}`)).rows[0][0];
    const cols = (await describe(name)).length;
    log.push(`NOTE: Set data WORK.${name.toUpperCase()} mempunyai ${n} pemerhatian dan ${cols} pemboleh ubah.`);
    created.push(name);
    last = name;
  };
  const block = (start) => {
    // statements up to RUN; or QUIT;
    const body = [];
    let j = start;
    while (j < stmts.length && !/^(run|quit)$/i.test(stmts[j]) && !/^(data|proc)\b/i.test(stmts[j])) body.push(stmts[j++]);
    if (j < stmts.length && /^(run|quit)$/i.test(stmts[j])) j++;
    return { body, next: j };
  };
  const dataOpt = (o) => {
    const d = o.opts.data;
    if (!d && !last) throw new SasError('Tiada set data dinyatakan (DATA=).');
    return d ? { name: dsName(d.value), src: source(d.value, d.ds) } : { name: last, src: qi(last) };
  };

  while (i < stmts.length) {
    const st = stmts[i];
    const kw = (st.match(/^\w+/) || [''])[0].toLowerCase();

    if (kw === 'title' || kw === 'title1') {
      const m = st.match(/title1?\s+(['"])(.*)\1/i);
      title = m ? m[2] : '';
      i++; continue;
    }
    if (['options', 'libname', 'ods', 'footnote', 'run', 'quit', 'filename', 'goptions'].includes(kw)) { i++; continue; }
    if (st.startsWith('%') || kw === 'macro') throw new SasError('Makro SAS (%let, %macro) belum disokong dalam subset SAS ini.');

    // ── DATA step ──
    if (kw === 'data') {
      const outName = dsName(words(st.slice(4))[0]?.replace(/\(.*$/, ''));
      if (!outName || outName === '_null_') throw new SasError('DATA _NULL_ tidak disokong.');
      const { body, next } = block(i + 1);
      i = next;
      let sql = null;
      let cols = [];
      const tail = { keep: null, drop: null, rename: null };
      const notes = [];
      for (const b of body) {
        const bkw = (b.match(/^\w+/) || [''])[0].toLowerCase();
        const rest = b.slice(bkw.length).trim();
        if (bkw === 'set') {
          const parts = [...rest.matchAll(/([\w.]+)\s*(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?/g)];
          const srcs = parts.map((p) => source(p[1], p[2] ? p[2].slice(1, -1) : ''));
          for (const p of parts) {
            if (!(await tableExists(dsName(p[1])))) throw new SasError(`Set data "${p[1]}" tidak wujud. Lampirkan set data atau cipta dahulu.`);
          }
          sql = srcs.length > 1 ? srcs.map((s) => `SELECT * FROM ${s}`).join(' UNION ALL BY NAME ') : `SELECT * FROM ${srcs[0]}`;
          cols = (await runSql(`DESCRIBE ${sql}`)).rows.map((r) => String(r[0]).toLowerCase());
        } else if (!sql) {
          throw new SasError('Langkah DATA mesti bermula dengan pernyataan SET (INPUT/DATALINES belum disokong).');
        } else if (bkw === 'where') {
          sql = `SELECT * FROM (${sql}) WHERE ${expr(rest)}`;
        } else if (bkw === 'if' && !/\bthen\b/i.test(rest)) {
          sql = `SELECT * FROM (${sql}) WHERE ${expr(rest)}`;
        } else if (bkw === 'if') {
          const m = rest.match(/^(.*?)\bthen\b\s*(\w+)\s*=\s*(.*)$/is);
          if (!m) throw new SasError(`IF-THEN hanya menyokong satu tugasan: "${b}"`);
          const [, cond, v, e] = m;
          // optional ELSE in the next statement
          let elseExpr = null;
          const nxt = body[body.indexOf(b) + 1];
          if (nxt && /^else\s+(\w+)\s*=/i.test(nxt)) {
            const em = nxt.match(/^else\s+(\w+)\s*=\s*(.*)$/is);
            if (em[1].toLowerCase() === v.toLowerCase()) { elseExpr = expr(em[2]); body[body.indexOf(nxt)] = '__skip__'; }
          }
          const vv = v.toLowerCase();
          const fallback = elseExpr ?? (cols.includes(vv) ? qi(vv) : 'NULL');
          const caseSql = `CASE WHEN ${expr(cond)} THEN ${expr(e)} ELSE ${fallback} END`;
          sql = cols.includes(vv)
            ? `SELECT * REPLACE (${caseSql} AS ${qi(vv)}) FROM (${sql})`
            : `SELECT *, ${caseSql} AS ${qi(vv)} FROM (${sql})`;
          if (!cols.includes(vv)) cols.push(vv);
        } else if (b === '__skip__') {
          // consumed ELSE
        } else if (bkw === 'else') {
          throw new SasError('ELSE mesti mengikuti IF-THEN untuk pemboleh ubah yang sama.');
        } else if (/^\w+\s*=/.test(b) && !['keep', 'drop', 'rename', 'length', 'format', 'label', 'retain'].includes(bkw)) {
          const m = b.match(/^(\w+)\s*=\s*(.*)$/s);
          const vv = m[1].toLowerCase();
          sql = cols.includes(vv)
            ? `SELECT * REPLACE (${expr(m[2])} AS ${qi(vv)}) FROM (${sql})`
            : `SELECT *, ${expr(m[2])} AS ${qi(vv)} FROM (${sql})`;
          if (!cols.includes(vv)) cols.push(vv);
        } else if (bkw === 'keep') tail.keep = rest;
        else if (bkw === 'drop') tail.drop = rest;
        else if (bkw === 'rename') tail.rename = rest;
        else if (['length', 'format', 'label', 'retain', 'informat', 'attrib', 'output'].includes(bkw)) notes.push(bkw.toUpperCase());
        else throw new SasError(`Pernyataan DATA step tidak disokong: "${b.slice(0, 60)}"`);
      }
      if (!sql) throw new SasError('Langkah DATA tanpa pernyataan SET.');
      if (tail.rename) sql = renameSql(sql, tail.rename);
      if (tail.keep) sql = `SELECT ${words(tail.keep).map(qi).join(', ')} FROM (${sql})`;
      if (tail.drop) sql = `SELECT * EXCLUDE (${words(tail.drop).map(qi).join(', ')}) FROM (${sql})`;
      await create(outName, sql);
      if (notes.length) log.push(`NOTE: Pernyataan ${[...new Set(notes)].join(', ')} diabaikan dalam pelaksanaan pelayar.`);
      continue;
    }

    // ── PROC steps ──
    if (kw === 'proc') {
      const m = st.match(/^proc\s+(\w+)\s*(.*)$/is);
      const proc = m[1].toLowerCase();
      const o = parseOpts(m[2]);

      if (proc === 'sql') {
        i++;
        while (i < stmts.length && !/^quit$/i.test(stmts[i])) {
          const s = stmts[i++].replace(/\bcalculated\s+/gi, '');
          if (/^\s*(select|with)\b/i.test(s)) await show(s);
          else {
            const cm = s.match(/^\s*create\s+table\s+([\w.]+)\s+as\s+(.*)$/is);
            if (cm) await create(dsName(cm[1]), cm[2]);
            else { await runSql(s); log.push('NOTE: Pernyataan PROC SQL dilaksanakan.'); }
          }
        }
        i++;
        continue;
      }

      const { body, next } = block(i + 1);
      i = next;
      const sub = (k) => body.filter((b) => new RegExp(`^${k}\\b`, 'i').test(b)).map((b) => b.replace(new RegExp(`^${k}\\s*`, 'i'), '').trim());
      const d = dataOpt(o);
      if (!(await tableExists(d.name))) throw new SasError(`Set data "${d.name}" tidak wujud.`);
      const allCols = await describe(d.name);
      const numericCols = allCols.filter((c) => c.type === 'number').map((c) => c.name);

      if (proc === 'print') {
        const vars = sub('var').flatMap(words);
        const obs = dsOptions(o.opts.data?.ds).obs;
        await show(`SELECT ${vars.length ? vars.map(qi).join(', ') : '*'} FROM ${d.src}${obs ? '' : ' LIMIT 5000'}`, title || `PROC PRINT: ${d.name}`);
      } else if (proc === 'sort') {
        const by = sub('by').flatMap((b) => {
          const w = words(b); const out = [];
          for (let k = 0; k < w.length; k++) {
            if (/^descending$/i.test(w[k])) { out.push({ v: w[++k], desc: true }); } else out.push({ v: w[k], desc: false });
          }
          return out;
        });
        if (!by.length) throw new SasError('PROC SORT memerlukan pernyataan BY.');
        const outName = o.opts.out ? dsName(o.opts.out.value) : d.name;
        const order = by.map((b) => `${qi(b.v)}${b.desc ? ' DESC' : ''}`).join(', ');
        const sql = o.flags.has('nodupkey')
          ? `SELECT DISTINCT ON (${by.map((b) => qi(b.v)).join(', ')}) * FROM ${d.src} ORDER BY ${order}`
          : `SELECT * FROM ${d.src} ORDER BY ${order}`;
        await create(outName, sql);
      } else if (proc === 'means' || proc === 'summary') {
        const vars = sub('var').flatMap(words);
        const cls = [...sub('class').flatMap(words), ...sub('by').flatMap(words)];
        const statKeys = [...o.flags].filter((f) => STAT_SQL[f]);
        const stats = statKeys.length ? statKeys : ['n', 'mean', 'std', 'min', 'max'];
        const vlist = vars.length ? vars : numericCols.filter((c) => !cls.includes(c));
        if (!vlist.length) throw new SasError('Tiada pemboleh ubah berangka untuk PROC MEANS.');
        const parts = vlist.map((v) => `SELECT ${cls.map(qi).join(', ')}${cls.length ? ', ' : ''}'${v}' AS "Variable", ${stats.map((s) => `${STAT_SQL[s](num(v))} AS ${qi(STAT_LABEL[s])}`).join(', ')}
            FROM ${d.src}${cls.length ? ` GROUP BY ${cls.map(qi).join(', ')}` : ''}`);
        const sql = `${parts.join(' UNION ALL ')} ORDER BY ${cls.length ? cls.map(qi).join(', ') + ', ' : ''}"Variable"`;
        const outStmt = sub('output')[0];
        if (outStmt) {
          const om = outStmt.match(/out\s*=\s*([\w.]+)/i);
          if (om) await create(dsName(om[1]), sql);
        }
        if (proc === 'means' || o.flags.has('print')) await show(sql, title || `PROC MEANS: ${d.name}`);
      } else if (proc === 'freq') {
        const tables = sub('tables').concat(sub('table')).map((t) => t.split('/')[0].trim());
        const specs = tables.length ? tables.flatMap(words) : allCols.filter((c) => c.type !== 'number').slice(0, 3).map((c) => c.name);
        for (const spec of specs) {
          const vars = spec.split('*').map((s) => s.trim()).filter(Boolean);
          if (vars.length === 1) {
            const v = qi(vars[0]);
            await show(`SELECT ${v}, COUNT(*) AS "Frequency",
                ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS "Percent",
                SUM(COUNT(*)) OVER (ORDER BY ${v} ROWS UNBOUNDED PRECEDING) AS "Cumulative Frequency",
                ROUND(100.0 * SUM(COUNT(*)) OVER (ORDER BY ${v} ROWS UNBOUNDED PRECEDING) / SUM(COUNT(*)) OVER (), 2) AS "Cumulative Percent"
              FROM ${d.src} GROUP BY ${v} ORDER BY ${v}`, title || `PROC FREQ: ${vars[0]}`);
          } else {
            const [a, b] = vars.map(qi);
            await show(`SELECT ${a}, ${b}, COUNT(*) AS "Frequency",
                ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS "Percent",
                ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (PARTITION BY ${a}), 2) AS "Row Pct",
                ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (PARTITION BY ${b}), 2) AS "Col Pct"
              FROM ${d.src} GROUP BY ${a}, ${b} ORDER BY ${a}, ${b}`, title || `PROC FREQ: ${vars.join(' * ')}`);
          }
        }
      } else if (proc === 'univariate') {
        const vars = sub('var').flatMap(words);
        const vlist = vars.length ? vars : numericCols;
        const st2 = ['n', 'nmiss', 'mean', 'std', 'var', 'min', 'p25', 'median', 'p75', 'max', 'range', 'skewness', 'kurtosis'];
        const parts = vlist.map((v) => `SELECT '${v}' AS "Variable", ${st2.map((s) => `${STAT_SQL[s](num(v))} AS ${qi(STAT_LABEL[s])}`).join(', ')} FROM ${d.src}`);
        await show(parts.join(' UNION ALL '), title || `PROC UNIVARIATE: ${d.name}`);
      } else if (proc === 'corr') {
        const vars = sub('var').flatMap(words);
        const vlist = vars.length ? vars : numericCols;
        if (vlist.length < 2) throw new SasError('PROC CORR memerlukan sekurang-kurangnya dua pemboleh ubah berangka.');
        const parts = vlist.map((a) => `SELECT '${a}' AS "Variable", ${vlist.map((b) => `ROUND(CORR(${num(a)}, ${num(b)}), 4) AS ${qi(b)}`).join(', ')} FROM ${d.src}`);
        await show(parts.join(' UNION ALL '), title || 'PROC CORR: Pekali Korelasi Pearson');
      } else if (proc === 'contents') {
        const n = (await runSql(`SELECT COUNT(*) FROM ${qi(d.name)}`)).rows[0][0];
        outputs.push({
          type: 'table', title: `PROC CONTENTS: ${d.name} (${n} pemerhatian)`,
          columns: [{ name: '#', type: 'number' }, { name: 'Variable', type: 'text' }, { name: 'Type', type: 'text' }],
          rows: allCols.map((c, k) => [k + 1, c.name, c.type === 'number' ? 'Num' : 'Char']),
        });
      } else {
        throw new SasError(`PROC ${proc.toUpperCase()} belum disokong. Disokong: SORT, PRINT, MEANS, SUMMARY, FREQ, UNIVARIATE, CORR, CONTENTS, SQL.`);
      }
      continue;
    }

    throw new SasError(`Pernyataan tidak dikenali di luar langkah DATA/PROC: "${st.slice(0, 60)}"`);
  }

  if (log.length) outputs.unshift({ type: 'text', stream: 'log', text: log.join('\n') });
  return { outputs, created };
}

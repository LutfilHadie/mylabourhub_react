// One entry point for the four query languages. Every engine returns the same
// shape so the console can show it:
//   { outputs: [ {type:'table', title, columns, rows, totalRows}
//              | {type:'text', stream:'stdout'|'stderr'|'log', text}
//              | {type:'image', src, title} ],
//     error?: string, ms }
import { ensureDatasets, runSql, tableFromCsvText, describe, qi, forgetDatasets } from './duckdb.js';
import { runSas } from './sas.js';

export const PYODIDE_URL = import.meta.env.VITE_PYODIDE_URL || 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
export const WEBR_URL = import.meta.env.VITE_WEBR_URL || 'https://webr.r-wasm.org/v0.6.1/';

export const LANGUAGES = {
  sql: { label: 'SQL', icon: 'ti-database', engine: 'DuckDB (dalam pelayar)' },
  python: { label: 'Python', icon: 'ti-brand-python', engine: 'Pyodide · pandas, numpy, matplotlib' },
  r: { label: 'R', icon: 'ti-chart-dots-3', engine: 'WebR · base R & stats' },
  sas: { label: 'SAS', icon: 'ti-file-analytics', engine: 'Subset SAS → DuckDB' },
};

/** Split SQL text into statements (respects quotes and comments). */
export function splitSql(sql) {
  const out = []; let cur = ''; let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === '-' && sql[i + 1] === '-') { const e = sql.indexOf('\n', i); i = e < 0 ? sql.length : e; continue; }
    if (c === '/' && sql[i + 1] === '*') { const e = sql.indexOf('*/', i + 2); i = e < 0 ? sql.length : e + 2; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === c && sql[j + 1] !== c)) j += sql[j] === c ? 2 : 1;
      cur += sql.slice(i, j + 1); i = j + 1; continue;
    }
    if (c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; i++; continue; }
    cur += c; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

async function runSqlCode(code, datasets) {
  const outputs = [];
  const stmts = splitSql(code);
  if (!stmts.length) throw new Error('Tiada pernyataan SQL untuk dilaksanakan.');
  for (const [k, s] of stmts.entries()) {
    const r = await runSql(s, { limit: 5000 });
    const isQuery = /^\s*(select|with|from|describe|summarize|show|pivot|unpivot|values|table)\b/i.test(s);
    if (isQuery) outputs.push({ type: 'table', title: stmts.length > 1 ? `Hasil ${k + 1}` : 'Hasil', ...r });
    else outputs.push({ type: 'text', stream: 'log', text: `OK: ${s.split(/\s+/).slice(0, 4).join(' ')}…` });
  }
  touchedAliases(code, datasets);
  return { outputs };
}

/** If code rewrote a dataset table, reload the original next time. */
function touchedAliases(code, datasets) {
  const hit = datasets.filter((d) => new RegExp(`\\b(create\\s+(or\\s+replace\\s+)?table|insert\\s+into|update|delete\\s+from|alter\\s+table|drop\\s+table|data)\\s+(work\\.)?"?${d.alias}\\b`, 'i').test(code)
    || new RegExp(`\\bout\\s*=\\s*(work\\.)?${d.alias}\\b`, 'i').test(code));
  if (hit.length) forgetDatasets(hit.map((d) => d.alias));
}

// ── Python (Web Worker) ────────────────────────────────────────────────────
let pyWorker = null;
let pySeq = 0;
const pyPending = new Map();
function getPyWorker() {
  if (!pyWorker) {
    pyWorker = new Worker(new URL('./python.worker.js', import.meta.url), { type: 'module' });
    pyWorker.onmessage = (ev) => {
      const p = pyPending.get(ev.data.id);
      if (!p) return;
      if (ev.data.status) { p.onStatus?.(ev.data.status); return; }
      if (ev.data.done) { pyPending.delete(ev.data.id); p.resolve(ev.data); }
    };
    pyWorker.onerror = (ev) => {
      for (const p of pyPending.values()) p.reject(new Error(ev.message || 'Enjin Python gagal dimulakan.'));
      pyPending.clear();
    };
  }
  return pyWorker;
}
function callPy(msg, onStatus) {
  const id = ++pySeq;
  return new Promise((resolve, reject) => {
    pyPending.set(id, { resolve, reject, onStatus });
    getPyWorker().postMessage({ ...msg, id, indexURL: PYODIDE_URL });
  });
}

async function csvToTable(title, csv, total) {
  const tmp = `_py_out_${Math.random().toString(36).slice(2, 8)}`;
  await tableFromCsvText(tmp, csv);
  const r = await runSql(`SELECT * FROM ${qi(tmp)}`, { limit: 5000 });
  await runSql(`DROP TABLE IF EXISTS ${qi(tmp)}`);
  return { type: 'table', title, ...r, totalRows: total ?? r.totalRows };
}

async function runPython(code, datasets, onStatus) {
  const res = await callPy({ type: 'run', code, datasets: datasets.map(dsMsg) }, onStatus);
  const outputs = [];
  for (const l of mergeLogs(res.logs || [])) outputs.push({ type: 'text', ...l });
  for (const t of res.tables || []) outputs.push(t.csv.trim() ? await csvToTable(t.title, t.csv, t.rows) : { type: 'text', stream: 'log', text: `${t.title}: (kosong)` });
  for (const [k, src] of (res.images || []).entries()) outputs.push({ type: 'image', src, title: `Rajah ${k + 1}` });
  return { outputs, error: res.error };
}
const dsMsg = (d) => ({ id: d.id, alias: d.alias, name: d.name, updatedAt: d.updatedAt });
function mergeLogs(logs) {
  const out = [];
  for (const l of logs) {
    const prev = out[out.length - 1];
    if (prev && prev.stream === l.stream) prev.text += '\n' + l.text;
    else out.push({ ...l });
  }
  return out;
}

// ── R (WebR has its own worker) ────────────────────────────────────────────
let webRPromise = null;
const rLoaded = new Map();
async function getWebR(onStatus) {
  if (!webRPromise) {
    onStatus?.('loading');
    webRPromise = (async () => {
      const { WebR } = await import('webr');
      const webR = new WebR({ baseUrl: WEBR_URL });
      await webR.init();
      await webR.evalRVoid(`
        datasets <- list()
        .mlh_tables <- list()
        show <- function(x, title = NULL) {
          x <- as.data.frame(x)
          f <- tempfile(fileext = ".csv")
          utils::write.csv(utils::head(x, 5000), f, row.names = FALSE, na = "")
          .mlh_tables[[length(.mlh_tables) + 1]] <<- list(
            title = if (is.null(title)) paste("Jadual", length(.mlh_tables) + 1) else as.character(title),
            file = f, rows = nrow(x))
          invisible(x)
        }`);
      return webR;
    })().catch((e) => { webRPromise = null; throw e; });
  }
  return webRPromise;
}

async function runR(code, datasets, onStatus) {
  const webR = await getWebR(onStatus);
  for (const d of datasets) {
    const stamp = `${d.id}:${d.updatedAt}`;
    if (rLoaded.get(d.alias) === stamp) continue;
    const res = await fetch(`/api/admin/analysis/datasets/${d.id}/file`, { credentials: 'include' });
    if (!res.ok) throw new Error(`Gagal memuat set data "${d.name}" (HTTP ${res.status})`);
    await webR.FS.writeFile(`/home/web_user/${d.alias}.csv`, new Uint8Array(await res.arrayBuffer()));
    await webR.evalRVoid(`${d.alias} <- utils::read.csv("/home/web_user/${d.alias}.csv", stringsAsFactors = FALSE, check.names = FALSE)
      datasets[["${d.alias}"]] <- ${d.alias}`);
    rLoaded.set(d.alias, stamp);
  }
  onStatus?.('running');
  await webR.evalRVoid('if (exists("result", envir = globalenv(), inherits = FALSE)) rm("result", envir = globalenv()); .mlh_tables <- list()');
  const shelter = await new webR.Shelter();
  const outputs = [];
  let error;
  try {
    const cap = await shelter.captureR(code, {
      withAutoprint: true, captureStreams: true, captureConditions: false,
      captureGraphics: { width: 760, height: 480 },
    });
    const logs = mergeLogs(cap.output.filter((o) => o.type === 'stdout' || o.type === 'stderr').map((o) => ({ stream: o.type, text: String(o.data) })));
    // An R error is printed to stderr as "Error…" and stops evaluation; report it as the run's error.
    const last = logs[logs.length - 1];
    const errAt = last?.stream === 'stderr' ? last.text.search(/^Error\b/m) : -1;
    if (errAt >= 0) {
      error = last.text.slice(errAt);
      if (errAt > 0) last.text = last.text.slice(0, errAt).trimEnd(); else logs.pop();
    }
    for (const l of logs) outputs.push({ type: 'text', ...l });
    for (const [k, img] of cap.images.entries()) {
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      outputs.push({ type: 'image', src: canvas.toDataURL('image/png'), title: `Rajah ${k + 1}` });
    }
  } catch (e) {
    error = String(e?.message || e);
  } finally {
    await shelter.purge();
  }
  // result data.frame + show() tables
  await webR.evalRVoid('if (exists("result", envir = globalenv(), inherits = FALSE) && (is.data.frame(result) || is.matrix(result))) show(result, "result")').catch(() => {});
  const n = await webR.evalRNumber('length(.mlh_tables)');
  for (let k = 1; k <= n; k++) {
    const title = await webR.evalRString(`.mlh_tables[[${k}]]$title`);
    const file = await webR.evalRString(`.mlh_tables[[${k}]]$file`);
    const rows = await webR.evalRNumber(`as.numeric(.mlh_tables[[${k}]]$rows)`);
    const text = new TextDecoder().decode(await webR.FS.readFile(file));
    if (text.trim()) outputs.push(await csvToTable(title, text, rows));
  }
  await webR.evalRVoid('.mlh_tables <- list()');
  return { outputs, error };
}

// ── public API ─────────────────────────────────────────────────────────────
export async function runCode(language, code, datasets, { onStatus } = {}) {
  const t0 = performance.now();
  try {
    let res;
    if (language === 'sql' || language === 'sas') {
      onStatus?.('loading');
      await ensureDatasets(datasets);
      onStatus?.('running');
      res = language === 'sql' ? await runSqlCode(code, datasets) : await runSas(code, { lastDataset: datasets[datasets.length - 1]?.alias });
      if (language === 'sas') touchedAliases(code, datasets);
    } else if (language === 'python') {
      res = await runPython(code, datasets, onStatus);
    } else if (language === 'r') {
      res = await runR(code, datasets, onStatus);
    } else throw new Error('Bahasa tidak disokong.');
    return { ...res, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    return { outputs: [], error: String(e?.message || e), ms: Math.round(performance.now() - t0) };
  }
}

/** Kill the Python worker / forget R state (the "Mula semula enjin" button). */
export function restartEngine(language) {
  if (language === 'python' && pyWorker) {
    pyWorker.terminate(); pyWorker = null;
    for (const p of pyPending.values()) p.reject(new Error('Enjin Python dimulakan semula.'));
    pyPending.clear();
  }
  if (language === 'r' && webRPromise) {
    webRPromise.then((w) => w.close()).catch(() => {});
    webRPromise = null; rLoaded.clear();
  }
}

export async function tableColumns(name) { return describe(name); }

export const STARTERS = {
  sql: (a) => `-- Set data dilampirkan boleh dirujuk mengikut nama jadual.
SELECT *
FROM ${a || 'nama_set_data'}
LIMIT 100;`,
  python: (a) => `# Set data tersedia sebagai DataFrame pandas: ${a || 'nama_set_data'}  (atau datasets["${a || 'nama_set_data'}"])
df = ${a || 'nama_set_data'}
print(df.shape)
show(df.describe(include="all"), "Statistik deskriptif")

# Carta matplotlib dipaparkan secara automatik
# df.plot(kind="bar", x=df.columns[0], y=df.columns[1])

result = df.head(20)   # DataFrame bernama 'result' dipaparkan sebagai jadual`,
  r: (a) => `# Set data tersedia sebagai data.frame: ${a || 'nama_set_data'}  (atau datasets[["${a || 'nama_set_data'}"]])
df <- ${a || 'nama_set_data'}
str(df)
summary(df)

# Plot asas R dipaparkan secara automatik
# hist(df[[2]])

result <- head(df, 20)   # data.frame bernama 'result' dipaparkan sebagai jadual`,
  sas: (a) => `/* Subset SAS: DATA step, PROC SORT/PRINT/MEANS/FREQ/UNIVARIATE/CORR/CONTENTS/SQL */
title "Ringkasan ${a || 'set data'}";
proc contents data=${a || 'nama_set_data'};
run;

proc means data=${a || 'nama_set_data'} n mean std min max;
run;`,
};

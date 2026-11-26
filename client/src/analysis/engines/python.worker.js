// Pyodide (CPython compiled to WebAssembly) running in a Web Worker, so long
// Python jobs don't freeze the page. Variables persist between runs, like a
// notebook, until the engine is restarted.
let py = null;
let initPromise = null;
const loadedData = new Map(); // alias -> stamp

const HELPERS = `
import io, base64, json, warnings
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
pd.set_option("display.width", 160)
pd.set_option("display.max_columns", 50)
warnings.filterwarnings("ignore", category=DeprecationWarning)
datasets = {}
_mlh_tables = []

def show(obj, title=None):
    """Show a DataFrame / Series as a result table (and make it available to save or add to a report)."""
    if isinstance(obj, pd.Series):
        obj = obj.to_frame()
    if not isinstance(obj, pd.DataFrame):
        obj = pd.DataFrame(obj)
    df = obj if isinstance(obj.index, pd.RangeIndex) else obj.reset_index()
    df.columns = [" / ".join(map(str, c)) if isinstance(c, tuple) else str(c) for c in df.columns]
    _mlh_tables.append((title or f"Jadual {len(_mlh_tables) + 1}", len(df), df.head(5000).to_csv(index=False)))
    return None

def _mlh_collect():
    out = {"tables": [{"title": t, "rows": n, "csv": c} for t, n, c in _mlh_tables], "images": []}
    for num in plt.get_fignums():
        fig = plt.figure(num)
        buf = io.BytesIO()
        fig.savefig(buf, format="png", dpi=110, bbox_inches="tight")
        out["images"].append("data:image/png;base64," + base64.b64encode(buf.getvalue()).decode())
    plt.close("all")
    _mlh_tables.clear()
    return json.dumps(out)

def _mlh_is_frame(x):
    return isinstance(x, (pd.DataFrame, pd.Series))
`;

async function init(indexURL) {
  if (!initPromise) {
    initPromise = (async () => {
      const mod = await import(/* @vite-ignore */ `${indexURL}pyodide.mjs`);
      py = await mod.loadPyodide({ indexURL });
      await py.loadPackage(['numpy', 'pandas', 'matplotlib']);
      await py.runPythonAsync(HELPERS);
      return true;
    })().catch((e) => { initPromise = null; throw e; });
  }
  return initPromise;
}

async function loadDatasets(list) {
  for (const ds of list) {
    const stamp = `${ds.id}:${ds.updatedAt}`;
    if (loadedData.get(ds.alias) === stamp) continue;
    const res = await fetch(`/api/admin/analysis/datasets/${ds.id}/file`, { credentials: 'include' });
    if (!res.ok) throw new Error(`Gagal memuat set data "${ds.name}" (HTTP ${res.status})`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    py.FS.mkdirTree('/data');
    py.FS.writeFile(`/data/${ds.alias}.csv`, bytes);
    await py.runPythonAsync(`datasets[${JSON.stringify(ds.alias)}] = pd.read_csv(${JSON.stringify(`/data/${ds.alias}.csv`)}, low_memory=False)
globals()[${JSON.stringify(ds.alias)}] = datasets[${JSON.stringify(ds.alias)}]`);
    loadedData.set(ds.alias, stamp);
  }
}

function cleanError(e) {
  const msg = String(e?.message || e);
  // Drop Pyodide's internal frames, keep the user's part of the traceback.
  const lines = msg.split('\n');
  const start = lines.findIndex((l) => l.includes('File "<exec>"'));
  return (start > 0 ? ['Traceback (most recent call last):', ...lines.slice(start)] : lines).join('\n').trim();
}

self.onmessage = async (ev) => {
  const { id, type, code, datasets, indexURL } = ev.data;
  const out = [];
  try {
    self.postMessage({ id, status: 'loading' });
    await init(indexURL);
    await loadDatasets(datasets || []);
    self.postMessage({ id, status: 'running' });
    if (type === 'init') { self.postMessage({ id, done: true, outputs: [] }); return; }

    py.setStdout({ batched: (s) => out.push({ stream: 'stdout', text: s }) });
    py.setStderr({ batched: (s) => out.push({ stream: 'stderr', text: s }) });
    await py.loadPackagesFromImports(code, { messageCallback: () => {}, errorCallback: () => {} });
    py.runPython('globals().pop("result", None)');
    let ret = await py.runPythonAsync(code);
    const g = py.globals;
    if (ret && typeof ret === 'object' && ret.type && g.get('_mlh_is_frame')(ret)) {
      g.get('show')(ret, 'Output');
    } else if (ret !== undefined && ret !== null) {
      out.push({ stream: 'stdout', text: String(ret?.toString?.() ?? ret) });
    }
    ret?.destroy?.();
    if (g.has('result') && g.get('_mlh_is_frame')(g.get('result'))) g.get('show')(g.get('result'), 'result');
    const collected = JSON.parse(py.runPython('_mlh_collect()'));
    self.postMessage({ id, done: true, logs: out, ...collected });
  } catch (e) {
    let collected = { tables: [], images: [] };
    try { collected = JSON.parse(py.runPython('_mlh_collect()')); } catch { /* ignore */ }
    self.postMessage({ id, done: true, logs: out, ...collected, error: cleanError(e) });
  }
};

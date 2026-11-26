import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../../api/client.js';
import { Alert, Modal } from '../../../components/admin/ui.jsx';
import { AddToReportModal, DataTable, SaveDatasetModal, useDatasets, when } from '../../../analysis/components/common.jsx';
import { LANGUAGES, STARTERS, restartEngine, runCode } from '../../../analysis/engines/run.js';
import { qi, runSql, tableFromCsvText } from '../../../analysis/engines/duckdb.js';
import { uploadTable } from '../../../analysis/lib/datasets.js';
import { downloadCsv, downloadDataUrl, downloadXlsx } from '../../../analysis/lib/exporters.js';
import { autoFindings } from '../../../analysis/lib/findings.js';
import Shell from './Shell.jsx';

const HELP = {
  sql: <>Dialek <b>DuckDB SQL</b>. Set data dilampirkan = jadual (cth <code>SELECT * FROM nama_jadual</code>). Sokong <code>PIVOT</code>, <code>SUMMARIZE</code>, fungsi tetingkap, <code>QUANTILE_CONT</code>, <code>CORR</code>, <code>REGR_SLOPE</code>.</>,
  python: <>Pakej: pandas, numpy, matplotlib (scipy, statsmodels, scikit-learn dimuat secara automatik bila di-<code>import</code>). Set data = DataFrame. Guna <code>show(df, "tajuk")</code> atau namakan DataFrame <code>result</code> untuk paparan jadual.</>,
  r: <>Base R & pakej <code>stats</code>. Set data = <code>data.frame</code>. Plot asas dipaparkan secara automatik. Guna <code>show(df, "tajuk")</code> atau <code>result &lt;- df</code>. Pakej tambahan: <code>webr::install("dplyr")</code>.</>,
  sas: <>Subset SAS: <code>DATA</code> step (SET, WHERE, IF, KEEP/DROP/RENAME, tugasan), <code>PROC SORT / PRINT / MEANS / SUMMARY / FREQ / UNIVARIATE / CORR / CONTENTS / SQL</code>. Set data WORK kekal sepanjang sesi halaman.</>,
};

export default function AnalysisConsole() {
  const [params, setParams] = useSearchParams();
  const { list } = useDatasets();
  const [lang, setLang] = useState('sql');
  const [code, setCode] = useState('');
  const [attached, setAttached] = useState([]);
  const [running, setRunning] = useState('');
  const [result, setResult] = useState(null);
  const [msg, setMsg] = useState(null);
  const [saved, setSaved] = useState(null);
  const [current, setCurrent] = useState(null);
  const [modal, setModal] = useState(null);
  const ta = useRef(null);
  const gutter = useRef(null);
  const starterRef = useRef('');

  const loadSaved = useCallback(() => api.get('/admin/analysis/queries').then((d) => setSaved(d.items)).catch(() => setSaved([])), []);
  useEffect(() => { loadSaved(); }, [loadSaved]);

  // ?dataset=ID attaches a dataset, ?query=ID opens a saved query
  useEffect(() => {
    const did = Number(params.get('dataset'));
    if (did && list && !attached.includes(did)) setAttached((a) => [...a, did]);
  }, [params, list]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const qid = Number(params.get('query'));
    if (!qid) return;
    api.get(`/admin/analysis/queries/${qid}`).then(({ item }) => {
      setCurrent(item); setLang(item.language); setCode(item.code); setAttached(item.datasetIds || []); setResult(null);
    }).catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [params]);

  const attachedDs = useMemo(() => (list || []).filter((d) => attached.includes(d.id)), [list, attached]);

  // starter code when the editor is empty or still shows the previous starter
  useEffect(() => {
    if (current) return;
    const s = STARTERS[lang](attachedDs[0]?.alias);
    if (!code.trim() || code === starterRef.current) { setCode(s); starterRef.current = s; }
  }, [lang, attachedDs]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async () => {
    if (running) return;
    setRunning('loading'); setMsg(null);
    const r = await runCode(lang, code, attachedDs, { onStatus: setRunning });
    setResult(r); setRunning('');
  };

  const onKey = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget; const s = el.selectionStart; const en = el.selectionEnd;
      const next = code.slice(0, s) + '    ' + code.slice(en);
      setCode(next);
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 4; });
    }
  };
  const lines = code.split('\n').length;

  const saveQuery = async (name, visibility, asNew) => {
    const body = { name, language: lang, code, datasetIds: attached, visibility };
    try {
      if (current?.canEdit && !asNew) {
        const r = await api.put(`/admin/analysis/queries/${current.id}`, body);
        setCurrent({ ...current, ...body });
        setMsg({ type: 'ok', text: r.message });
      } else {
        const r = await api.post('/admin/analysis/queries', body);
        setMsg({ type: 'ok', text: r.message });
        setParams({ query: r.id }, { replace: true });
      }
      setModal(null); loadSaved();
    } catch (e) { setMsg({ type: 'err', text: e.message }); setModal(null); }
  };

  const saveTableAsDataset = async (out, meta) => {
    const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const tmp = `_res_${Date.now()}`;
    await tableFromCsvText(tmp, [out.columns.map((c) => esc(c.name)).join(','), ...out.rows.map((r) => r.map(esc).join(','))].join('\n'));
    let r;
    try {
      r = await uploadTable(`SELECT * FROM ${qi(tmp)}`, { ...meta, source: 'query' });
    } finally {
      await runSql(`DROP TABLE IF EXISTS ${qi(tmp)}`).catch(() => {});
    }
    setMsg({ type: 'ok', text: <>Set data "{meta.name}" disimpan{out.totalRows > out.rows.length ? ` (${out.rows.length} baris pertama)` : ''}. <Link to={`/admin/analisis/set-data/${r.id}`}>Lihat</Link></> });
  };

  const statusText = running === 'loading'
    ? (lang === 'python' ? 'Memuatkan Python (kali pertama boleh ambil masa 10–30 saat)…' : lang === 'r' ? 'Memuatkan R (kali pertama boleh ambil masa 10–40 saat)…' : 'Memuatkan set data…')
    : running === 'running' ? 'Sedang dijalankan…' : '';

  return (
    <Shell tab="console" title="Konsol Kueri" heading="Konsol Kueri" sub="Tulis kueri SQL, Python, R atau SAS ke atas set data. Kod dijalankan di dalam pelayar anda — tiada kod dihantar ke pelayan.">
      <Alert msg={msg} />
      <div className="console">
        <aside className="builder-side">
          <div className="side-sec">
            <h3><i className="ti ti-database"></i> Set Data Dilampirkan</h3>
            {(list || []).length === 0 && <span className="note">Tiada set data. <Link to="/admin/analisis">Muat naik dahulu</Link>.</span>}
            <div className="field-list" style={{ maxHeight: 280 }}>
              {(list || []).map((d) => (
                <label key={d.id} className="ds-check">
                  <input type="checkbox" checked={attached.includes(d.id)} onChange={(e) => setAttached((a) => (e.target.checked ? [...a, d.id] : a.filter((x) => x !== d.id)))} />
                  <span style={{ minWidth: 0 }}>{d.name}<code>{d.alias}</code></span>
                </label>
              ))}
            </div>
          </div>
          <div className="side-sec">
            <h3><i className="ti ti-bookmarks"></i> Kueri Disimpan</h3>
            {saved?.length === 0 && <span className="note">Belum ada kueri disimpan.</span>}
            <div className="field-list" style={{ maxHeight: 320 }}>
              {(saved || []).map((q) => (
                <button key={q.id} className={'saved-item' + (current?.id === q.id ? ' active' : '')} onClick={() => setParams({ query: q.id })} title={`${q.ownerName || ''} · ${when(q.updatedAt)}`}>
                  <span className="lang-chip">{LANGUAGES[q.language]?.label}</span><span className="nm">{q.name}</span>
                </button>
              ))}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => { setCurrent(null); setParams({}); setResult(null); const s = STARTERS[lang](attachedDs[0]?.alias); setCode(s); starterRef.current = s; }}><i className="ti ti-file-plus"></i> Kueri baharu</button>
          </div>
        </aside>

        <div className="builder-main">
          <div className="panel" style={{ overflow: 'hidden' }}>
            <div className="editor-bar">
              <div className="lang-tabs">
                {Object.entries(LANGUAGES).map(([k, l]) => (
                  <button key={k} className={'lang-tab' + (lang === k ? ' active' : '')} onClick={() => { setLang(k); setResult(null); }}><i className={'ti ' + l.icon}></i> {l.label}</button>
                ))}
              </div>
              {current && <span className="badge b-blue" title={current.name}><i className="ti ti-bookmark" style={{ fontSize: 11, marginRight: 3 }}></i>{current.name}</span>}
              <span className="spacer" />
              {statusText && <span className="engine-status"><i className="ti ti-loader-2 spin"></i> {statusText}</span>}
              {(lang === 'python' || lang === 'r') && <button className="btn btn-ghost btn-sm" title="Mula semula enjin (buang semua pemboleh ubah)" onClick={() => { restartEngine(lang); setRunning(''); setMsg({ type: 'ok', text: `Enjin ${LANGUAGES[lang].label} dimulakan semula.` }); }}><i className="ti ti-refresh"></i></button>}
              <button className="btn btn-ghost btn-sm" onClick={() => setModal('save')}><i className="ti ti-device-floppy"></i> Simpan</button>
              <button className="btn btn-primary btn-sm" onClick={run} disabled={!!running}><i className={'ti ' + (running ? 'ti-loader-2 spin' : 'ti-player-play')}></i> Jalankan</button>
            </div>
            <div className="editor">
              <div className="gutter" ref={gutter}>{Array.from({ length: lines }, (_v, i) => i + 1).join('\n')}</div>
              <textarea ref={ta} value={code} spellCheck={false} onChange={(e) => setCode(e.target.value)} onKeyDown={onKey}
                onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }} rows={Math.min(30, Math.max(14, lines + 1))} />
            </div>
            <div className="editor-foot">
              <span><i className={'ti ' + LANGUAGES[lang].icon}></i> {LANGUAGES[lang].engine}</span>
              <span style={{ flex: 1 }} />
              <span>Ctrl + Enter untuk jalankan</span>
            </div>
          </div>

          <div className="tip"><i className="ti ti-info-circle"></i><span>{HELP[lang]}</span></div>

          {result && (
            <div className="panel" style={{ overflow: 'hidden' }}>
              <div className="ph">
                <h2><i className={'ti ' + (result.error ? 'ti-alert-triangle' : 'ti-circle-check')} style={result.error ? { color: 'var(--red)' } : { color: 'var(--green)' }}></i> Output</h2>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span className="pager-info">{(result.ms / 1000).toFixed(2)} s</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => setModal({ kind: 'report', blocks: [{ type: 'code', language: lang, code }] })}><i className="ti ti-code-plus"></i> Kod ke Laporan</button>
                </div>
              </div>
              {result.error && <div className="out-error">{result.error}</div>}
              {result.outputs.length === 0 && !result.error && <div className="empty" style={{ padding: 24 }}><p>Tiada output. Guna <code>print()</code>, <code>show()</code> atau pemboleh ubah <code>result</code>.</p></div>}
              {result.outputs.map((o, i) => <Output key={i} o={o} onReport={(blocks) => setModal({ kind: 'report', blocks })} onSave={() => setModal({ kind: 'saveds', out: o })} />)}
            </div>
          )}
        </div>
      </div>

      <Modal open={modal === 'save'} onClose={() => setModal(null)}>
        <h3><i className="ti ti-device-floppy"></i> Simpan Kueri</h3>
        <form className="form-stack" key={String(modal)} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); saveQuery(f.get('name'), f.get('visibility'), e.nativeEvent.submitter?.value === 'new'); }}>
          <div className="form-group"><label>Nama kueri *</label><input name="name" defaultValue={current?.name || ''} required autoFocus placeholder="cth: Kadar pengangguran mengikut negeri" /></div>
          <div className="form-group"><label>Akses</label>
            <select name="visibility" defaultValue={current?.visibility || 'private'}><option value="private">Peribadi</option><option value="shared">Dikongsi (semua admin)</option></select>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Batal</button>
            {current?.canEdit && <button className="btn btn-ghost" value="new"><i className="ti ti-copy"></i> Simpan sebagai baharu</button>}
            {current?.canEdit && <button type="button" className="btn btn-danger" onClick={async () => { const r = await api.del(`/admin/analysis/queries/${current.id}`); setCurrent(null); setParams({}); setModal(null); setMsg({ type: 'ok', text: r.message }); loadSaved(); }}><i className="ti ti-trash"></i></button>}
            <button className="btn btn-primary" value="update"><i className="ti ti-check"></i> {current?.canEdit ? 'Kemaskini' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>
      <AddToReportModal open={modal?.kind === 'report'} onClose={() => setModal(null)} blocks={modal?.blocks || []}
        onDone={(r) => setMsg({ type: 'ok', text: <>Ditambah ke laporan "{r.title}". <Link to={`/admin/analisis/laporan/${r.id}`}>Buka laporan</Link></> })} />
      <SaveDatasetModal open={modal?.kind === 'saveds'} onClose={() => setModal(null)} defaultName={modal?.out?.title && modal.out.title !== 'Hasil' ? modal.out.title : ''}
        onSave={(meta) => saveTableAsDataset(modal.out, meta)} />
    </Shell>
  );
}

function Output({ o, onReport, onSave }) {
  if (o.type === 'text') return <div className={'out-text ' + (o.stream || '')}>{o.text}</div>;
  if (o.type === 'image') {
    return (
      <div className="out-block">
        <div className="out-head"><h4><i className="ti ti-photo"></i> {o.title}</h4>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => downloadDataUrl(o.src, o.title)}><i className="ti ti-download"></i> PNG</button>
            <button className="btn btn-ghost btn-sm" onClick={() => onReport([{ type: 'image', src: o.src, title: o.title }])}><i className="ti ti-file-plus"></i> Ke Laporan</button>
          </div>
        </div>
        <div className="out-img"><img src={o.src} alt={o.title} /></div>
      </div>
    );
  }
  const findings = autoFindings(o);
  return (
    <div className="out-block">
      <div className="out-head">
        <h4><i className="ti ti-table"></i> {o.title} <span className="pager-info" style={{ fontWeight: 500 }}>{o.totalRows ?? o.rows.length} baris × {o.columns.length} lajur</span></h4>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => downloadCsv(o, o.title)}><i className="ti ti-file-type-csv"></i> CSV</button>
          <button className="btn btn-ghost btn-sm" onClick={() => downloadXlsx(o, o.title)}><i className="ti ti-file-spreadsheet"></i> Excel</button>
          <button className="btn btn-ghost btn-sm" onClick={onSave}><i className="ti ti-database-plus"></i> Simpan set data</button>
          <button className="btn btn-ghost btn-sm" onClick={() => onReport([{ type: 'table', title: o.title, columns: o.columns, rows: o.rows.slice(0, 1000) }, ...(findings.length ? [{ type: 'findings', title: 'Penemuan', items: findings }] : [])])}><i className="ti ti-file-plus"></i> Ke Laporan</button>
        </div>
      </div>
      <DataTable data={o} maxHeight={420} />
    </div>
  );
}

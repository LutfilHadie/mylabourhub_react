import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { Modal } from '../../components/admin/ui.jsx';
import { fmt, fmtCol } from '../lib/findings.js';

export const TABS = [
  { to: '/admin/analisis', icon: 'ti-database', label: 'Set Data', key: 'datasets' },
  { to: '/admin/analisis/jadual', icon: 'ti-table', label: 'Tabulasi', key: 'tabulate' },
  { to: '/admin/analisis/visualisasi', icon: 'ti-chart-histogram', label: 'Visualisasi', key: 'charts' },
  { to: '/admin/analisis/kueri', icon: 'ti-terminal-2', label: 'Konsol Kueri', key: 'console' },
  { to: '/admin/analisis/laporan', icon: 'ti-report-analytics', label: 'Laporan', key: 'reports' },
];

export function ModuleTabs({ active }) {
  return (
    <nav className="da-tabs no-print">
      {TABS.map((t) => (
        <Link key={t.key} to={t.to} className={'da-tab' + (active === t.key ? ' active' : '')}><i className={'ti ' + t.icon}></i> {t.label}</Link>
      ))}
    </nav>
  );
}

export const typeIcon = (t) => ({ number: 'ti-123 t-num', text: 'ti-abc t-text', date: 'ti-calendar t-date', boolean: 'ti-toggle-left t-boolean' }[t] || 'ti-abc t-text');

/** Dataset list from the API (+ reload). */
export function useDatasets() {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const reload = useCallback(() => api.get('/admin/analysis/datasets').then((d) => { setList(d.datasets); setError(null); return d; }).catch((e) => setError(e.message)), []);
  useEffect(() => { reload(); }, [reload]);
  return { list, error, reload };
}

/** Results table with client-side paging. */
export function DataTable({ data, pageSize = 100, flush = false, maxHeight, rowNumbers = true, highlightTotal = false }) {
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [data]);
  if (!data) return null;
  const pages = Math.max(1, Math.ceil(data.rows.length / pageSize));
  const rows = data.rows.slice(page * pageSize, (page + 1) * pageSize);
  return (
    <>
      <div className={'dt-wrap' + (flush ? ' flush' : '')} style={maxHeight ? { maxHeight } : undefined}>
        <table className="dt">
          <thead>
            <tr>
              {rowNumbers && <th className="rownum">#</th>}
              {data.columns.map((c, i) => <th key={i}>{c.name}{c.type && <span className="ty">{c.type === 'number' ? '123' : c.type === 'date' ? 'tarikh' : c.type === 'boolean' ? 'bool' : 'abc'}</span>}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, k) => (
              <tr key={k} className={highlightTotal && r[0] === 'Jumlah' ? 'total' : ''}>
                {rowNumbers && <td className="rownum">{page * pageSize + k + 1}</td>}
                {r.map((v, i) => (
                  <td key={i} className={v === null || v === undefined || v === '' ? 'null' : typeof v === 'number' ? 'num' : ''} title={typeof v === 'string' && v.length > 40 ? v : undefined}>
                    {v === null || v === undefined || v === '' ? 'null' : typeof v === 'number' ? fmtCol(v, data.columns[i]?.name) : typeof v === 'boolean' ? String(v) : v}
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={data.columns.length + 1} style={{ textAlign: 'center', color: 'var(--muted)', padding: '24px' }}>Tiada baris.</td></tr>}
          </tbody>
        </table>
      </div>
      {(pages > 1 || (data.totalRows && data.totalRows > data.rows.length)) && (
        <div className="dt-foot">
          <span>
            Baris {fmt(page * pageSize + 1)}–{fmt(Math.min((page + 1) * pageSize, data.rows.length))} daripada {fmt(data.rows.length)}
            {data.totalRows > data.rows.length && <> (dipaparkan {fmt(data.rows.length)} daripada {fmt(data.totalRows)} baris hasil)</>}
          </span>
          {pages > 1 && (
            <span style={{ display: 'flex', gap: '6px' }}>
              <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}><i className="ti ti-chevron-left"></i></button>
              <span style={{ alignSelf: 'center' }}>{page + 1} / {pages}</span>
              <button className="btn btn-ghost btn-sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}><i className="ti ti-chevron-right"></i></button>
            </span>
          )}
        </div>
      )}
    </>
  );
}

/** ECharts wrapper. `ref.current.toPng()` returns a PNG data URL. */
export const EChart = forwardRef(function EChart({ option, height = 480, className = 'chart-box' }, ref) {
  const el = useRef(null);
  const inst = useRef(null);
  const [lib, setLib] = useState(null);
  useEffect(() => { let alive = true; import('echarts').then((m) => alive && setLib(m)); return () => { alive = false; }; }, []);
  useEffect(() => {
    if (!lib || !el.current) return undefined;
    inst.current = lib.init(el.current, null, { renderer: 'canvas' });
    const ro = new ResizeObserver(() => inst.current?.resize());
    ro.observe(el.current);
    return () => { ro.disconnect(); inst.current?.dispose(); inst.current = null; };
  }, [lib]);
  useEffect(() => { if (inst.current && option) inst.current.setOption(option, true); }, [option, lib]);
  useImperativeHandle(ref, () => ({ toPng: () => inst.current?.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#fff' }) }), []);
  return <div ref={el} className={className} style={{ height }} />;
});

/** Modal: pick a report (or create one) and append blocks to it. */
export function AddToReportModal({ open, onClose, blocks, onDone }) {
  const [reports, setReports] = useState(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setErr(''); setTitle('');
    api.get('/admin/analysis/reports').then((d) => setReports(d.items.filter((r) => r.canEdit))).catch((e) => setErr(e.message));
  }, [open]);
  const add = async (report) => {
    setBusy(true); setErr('');
    try {
      let id = report?.id;
      if (!id) {
        if (!title.trim()) throw new Error('Sila masukkan tajuk laporan baharu.');
        id = (await api.post('/admin/analysis/reports', { title: title.trim(), blocks: [] })).id;
      }
      const full = (await api.get(`/admin/analysis/reports/${id}`)).item;
      const stamped = blocks.map((b) => ({ ...b, id: b.id || newId() }));
      await api.put(`/admin/analysis/reports/${id}`, { blocks: [...(full.blocks || []), ...stamped] });
      onDone?.({ id, title: report?.title || title.trim() });
      onClose();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} className="modal">
      <h3><i className="ti ti-file-plus"></i> Tambah ke Laporan</h3>
      {err && <div className="alert alert-err" style={{ marginBottom: 12 }}><i className="ti ti-alert-circle"></i> {err}</div>}
      <div className="form-stack">
        <div className="pick-list">
          {reports === null && <div className="loading-box"><i className="ti ti-loader-2 spin"></i> Memuatkan…</div>}
          {reports?.map((r) => (
            <button key={r.id} className="pick" disabled={busy} onClick={() => add(r)}>
              <i className="ti ti-report-analytics"></i>
              <span><b>{r.title}</b><span className="sub">{r.blockCount} blok · {r.status === 'siap' ? 'Siap' : 'Draf'}</span></span>
            </button>
          ))}
          {reports?.length === 0 && <p className="note">Belum ada laporan. Cipta laporan baharu di bawah.</p>}
        </div>
        <div className="form-group">
          <label>Atau cipta laporan baharu</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="fld" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="cth: Analisis Guna Tenaga Suku 3 2026" />
            <button className="btn btn-primary" disabled={busy} onClick={() => add(null)}><i className="ti ti-plus"></i> Cipta</button>
          </div>
        </div>
      </div>
      <div className="modal-footer"><button className="btn btn-ghost" onClick={onClose}>Batal</button></div>
    </Modal>
  );
}

export const newId = () => Math.random().toString(36).slice(2, 10);

/** Modal: save a DuckDB SELECT as a new dataset. */
export function SaveDatasetModal({ open, onClose, onSave, defaultName = '' }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (open) setErr(''); }, [open]);
  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr('');
    try { await onSave({ name: f.get('name'), description: f.get('description'), visibility: f.get('visibility') }); onClose(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose}>
      <h3><i className="ti ti-database-plus"></i> Simpan sebagai Set Data</h3>
      {err && <div className="alert alert-err" style={{ marginBottom: 12 }}><i className="ti ti-alert-circle"></i> {err}</div>}
      <form className="form-stack" onSubmit={submit} key={String(open)}>
        <div className="form-group"><label>Nama set data *</label><input name="name" defaultValue={defaultName} required autoFocus /></div>
        <div className="form-group"><label>Keterangan</label><textarea name="description" rows={2} /></div>
        <div className="form-group"><label>Akses</label>
          <select name="visibility" defaultValue="private"><option value="private">Peribadi (saya sahaja)</option><option value="shared">Dikongsi (semua admin)</option></select>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? <i className="ti ti-loader-2 spin"></i> : <i className="ti ti-check"></i>} Simpan</button>
        </div>
      </form>
    </Modal>
  );
}

export function Findings({ items }) {
  if (!items?.length) return null;
  return <ul className="findings">{items.map((t, i) => <li key={i}><i className="ti ti-point-filled"></i><span>{t}</span></li>)}</ul>;
}

export function VisBadge({ v }) {
  return v === 'shared'
    ? <span className="badge b-green"><i className="ti ti-users" style={{ fontSize: 11, marginRight: 3 }}></i>Dikongsi</span>
    : <span className="badge b-gray"><i className="ti ti-lock" style={{ fontSize: 11, marginRight: 3 }}></i>Peribadi</span>;
}

export const when = (v) => (v ? String(v).slice(0, 16).replace('T', ' ') : '');

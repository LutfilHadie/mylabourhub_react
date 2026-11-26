import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../../api/client.js';
import { Alert, Modal, fmtNum } from '../../../components/admin/ui.jsx';
import { DataTable, VisBadge, typeIcon, useDatasets, when } from '../../../analysis/components/common.jsx';
import { ACCEPT, excelSheets, fileKind, fmtBytes, stageFile, uploadTable } from '../../../analysis/lib/datasets.js';
import { qi } from '../../../analysis/engines/duckdb.js';
import Shell from './Shell.jsx';

const SOURCE = { upload: ['ti-upload', 'Muat naik'], portal: ['ti-building-bank', 'Jadual portal'], query: ['ti-terminal-2', 'Hasil kueri'] };

export default function AnalysisDatasets() {
  const { list, error, reload } = useDatasets();
  const [summary, setSummary] = useState(null);
  const [msg, setMsg] = useState(null);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const loadSummary = useCallback(() => api.get('/admin/analysis/summary').then(setSummary).catch(() => {}), []);
  useEffect(() => { loadSummary(); }, [loadSummary]);
  const refresh = () => { reload(); loadSummary(); };
  const done = (text) => { setMsg({ type: 'ok', text }); setModal(null); refresh(); };

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (list || []).filter((d) => !s || [d.name, d.alias, d.description, d.ownerName].some((x) => String(x || '').toLowerCase().includes(s)));
  }, [list, search]);

  const c = summary?.counts || {};
  return (
    <Shell
      tab="datasets"
      title="Set Data"
      heading="Modul Analisis Data"
      sub="Muat naik set data, buat tabulasi silang, bina visualisasi, jalankan kueri SQL / Python / R / SAS dan jana laporan penemuan."
      actions={<>
        <button className="btn btn-ghost" onClick={() => setModal({ kind: 'portal' })}><i className="ti ti-building-bank"></i> Import Jadual Portal</button>
        <button className="btn btn-primary" onClick={() => setModal({ kind: 'upload' })}><i className="ti ti-upload"></i> Muat Naik Set Data</button>
      </>}
    >
      <Alert msg={msg || (error ? { type: 'err', text: error } : null)} />

      <div className="metric-grid">
        {[
          ['#E6F1FB', '#185FA5', 'ti-database', c.datasets, 'Set Data'],
          ['var(--purple-bg)', 'var(--purple)', 'ti-terminal-2', c.queries, 'Kueri Disimpan'],
          ['var(--green-bg)', 'var(--green)', 'ti-chart-histogram', c.charts, 'Carta Disimpan'],
          ['var(--amber-bg)', 'var(--amber)', 'ti-report-analytics', c.reports, 'Laporan'],
        ].map(([bg, color, icon, n, label]) => (
          <div className="metric-card" key={label}>
            <div className="metric-top"><div className="metric-ic" style={{ background: bg, color }}><i className={'ti ' + icon}></i></div></div>
            <div><div className="metric-num" style={{ color }}>{fmtNum(n)}</div><div className="metric-lbl">{label}</div></div>
          </div>
        ))}
      </div>

      <div className="quick-grid">
        {[
          ['/admin/analisis/jadual', 'ti-table', '#E6F1FB', '#185FA5', 'Tabulasi Silang', 'Jadual pangsi dengan jumlah, peratus baris/lajur dan penemuan automatik.'],
          ['/admin/analisis/visualisasi', 'ti-chart-histogram', 'var(--green-bg)', 'var(--green)', 'Visualisasi', '16 jenis carta: bar, garisan, pai, serakan, peta haba, treemap, plot kotak…'],
          ['/admin/analisis/kueri', 'ti-terminal-2', 'var(--purple-bg)', 'var(--purple)', 'Konsol Kueri', 'SQL, Python (pandas), R dan subset SAS — dijalankan dalam pelayar anda.'],
          ['/admin/analisis/laporan', 'ti-report-analytics', 'var(--amber-bg)', 'var(--amber)', 'Laporan', 'Susun penemuan, carta dan jadual. Naratif AI. Eksport PDF & Word.'],
        ].map(([to, icon, bg, color, t, s]) => (
          <Link key={to} to={to} className="quick">
            <div className="metric-ic" style={{ background: bg, color }}><i className={'ti ' + icon}></i></div>
            <div><b>{t}</b><span>{s}</span></div>
          </Link>
        ))}
      </div>

      <div className="panel">
        <div className="ph">
          <h2><i className="ti ti-database"></i> Set Data <span className="badge b-blue">{fmtNum(list?.length)}</span></h2>
          <div className="search-wrap"><i className="ti ti-search"></i><input placeholder="Cari set data…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        </div>
        {list === null ? <div className="loading-box"><i className="ti ti-loader-2 spin"></i> Memuatkan…</div>
          : shown.length === 0 ? (
            <div className="empty">
              <i className="ti ti-database-off"></i>
              <p>{search ? 'Tiada set data sepadan dengan carian.' : 'Belum ada set data. Muat naik fail CSV / Excel atau import jadual portal untuk bermula.'}</p>
              {!search && <button className="btn btn-primary" onClick={() => setModal({ kind: 'upload' })}><i className="ti ti-upload"></i> Muat Naik Set Data</button>}
            </div>
          ) : (
            <div className="ds-grid">
              {shown.map((d) => (
                <div className="ds-card" key={d.id}>
                  <div className="ds-card-top">
                    <div className="ds-ic"><i className={'ti ' + (SOURCE[d.source]?.[0] || 'ti-database')}></i></div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <Link to={`/admin/analisis/set-data/${d.id}`} className="ds-name">{d.name}</Link>
                      <div className="ds-alias">{d.alias}</div>
                    </div>
                    <VisBadge v={d.visibility} />
                  </div>
                  {d.description && <div className="ds-desc">{d.description}</div>}
                  <div className="ds-meta">
                    <span><i className="ti ti-rows"></i>{fmtNum(d.rowCount)} baris</span>
                    <span><i className="ti ti-columns"></i>{d.columns.length} lajur</span>
                    <span><i className="ti ti-file"></i>{fmtBytes(d.sizeBytes)}</span>
                    <span><i className="ti ti-user"></i>{d.ownerName || '—'}</span>
                    <span><i className="ti ti-clock"></i>{when(d.updatedAt)}</span>
                  </div>
                  <div className="ds-actions">
                    <Link to={`/admin/analisis/set-data/${d.id}`} className="btn btn-ghost btn-sm"><i className="ti ti-eye"></i> Profil</Link>
                    <Link to={`/admin/analisis/jadual?dataset=${d.id}`} className="btn btn-ghost btn-sm"><i className="ti ti-table"></i> Tabulasi</Link>
                    <Link to={`/admin/analisis/visualisasi?dataset=${d.id}`} className="btn btn-ghost btn-sm"><i className="ti ti-chart-bar"></i> Carta</Link>
                    <Link to={`/admin/analisis/kueri?dataset=${d.id}`} className="btn btn-ghost btn-sm"><i className="ti ti-terminal-2"></i> Kueri</Link>
                    {d.canEdit && <button className="btn btn-danger btn-sm" title="Padam" onClick={() => setModal({ kind: 'del', d })}><i className="ti ti-trash"></i></button>}
                  </div>
                </div>
              ))}
            </div>
          )}
      </div>

      <div className="tip"><i className="ti ti-shield-lock"></i><span>
        Semua kueri (SQL, Python, R, SAS) dijalankan di dalam pelayar anda. Set data hanya dimuat turun daripada pelayan MyLabourHub dan tidak dihantar ke mana-mana pihak luar.
        {summary?.ai?.enabled ? ' Naratif AI dalam Laporan hanya menghantar ringkasan penemuan yang anda pilih.' : ''}
      </span></div>

      <UploadModal open={modal?.kind === 'upload'} onClose={() => setModal(null)} maxMb={summary?.maxUploadMb || 200}
        onDone={(r) => { done(r.message); navigate(`/admin/analisis/set-data/${r.id}`); }} />
      <PortalModal open={modal?.kind === 'portal'} onClose={() => setModal(null)} onDone={(r) => done(r.message)} />
      <Modal open={modal?.kind === 'del'} onClose={() => setModal(null)} className="modal confirm-modal">
        <h3><i className="ti ti-trash"></i> Padam Set Data?</h3>
        <p>Set data "<strong>{modal?.d?.name}</strong>" dan semua carta yang menggunakannya akan dipadam. Kueri dan laporan yang disimpan tidak terjejas. Tindakan ini tidak boleh dibatalkan.</p>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={() => setModal(null)}>Batal</button>
          <button className="btn btn-danger" onClick={async () => { try { done((await api.del(`/admin/analysis/datasets/${modal.d.id}`)).message); } catch (e) { setMsg({ type: 'err', text: e.message }); setModal(null); } }}><i className="ti ti-trash"></i> Ya, Padam</button>
        </div>
      </Modal>
    </Shell>
  );
}

function UploadModal({ open, onClose, onDone, maxMb }) {
  const [file, setFile] = useState(null);
  const [sheets, setSheets] = useState([]);
  const [sheet, setSheet] = useState('');
  const [headerRow, setHeaderRow] = useState(1);
  const [staged, setStaged] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);
  const input = useRef(null);
  const form = useRef(null);

  useEffect(() => { if (open) { setFile(null); setStaged(null); setErr(''); setSheets([]); setSheet(''); setHeaderRow(1); } }, [open]);

  const stage = async (f, opts = {}) => {
    setErr(''); setBusy('Membaca fail…');
    try {
      if (!fileKind(f.name)) throw new Error('Format tidak disokong. Gunakan CSV, TSV, Excel (.xlsx), JSON atau Parquet.');
      if (f.size > maxMb * 1024 * 1024) throw new Error(`Fail melebihi had ${maxMb} MB.`);
      if (fileKind(f.name) === 'xlsx' && !opts.sheet) {
        const s = (await excelSheets(f)).sheets;
        setSheets(s); setSheet(s[0] || '');
        opts = { ...opts, sheet: s[0] };
      }
      setStaged(await stageFile(f, opts));
    } catch (e) { setErr(e.message); setStaged(null); } finally { setBusy(''); }
  };
  const pick = (f) => { if (!f) return; setFile(f); setSheets([]); stage(f); };

  const submit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form.current);
    setBusy('Memuat naik…'); setErr('');
    try {
      const r = await uploadTable(`SELECT * FROM ${qi(staged.table)}`, {
        name: fd.get('name'), alias: fd.get('alias'), description: fd.get('description'), visibility: fd.get('visibility'), originalName: file.name,
      });
      onDone(r);
    } catch (x) { setErr(x.message); } finally { setBusy(''); }
  };

  const baseName = file ? file.name.replace(/\.[^.]+$/, '') : '';
  return (
    <Modal open={open} onClose={onClose} className="modal modal-xl" closeOnBackdrop={false}>
      <h3><i className="ti ti-upload"></i> Muat Naik Set Data</h3>
      {err && <div className="alert alert-err" style={{ marginBottom: 12 }}><i className="ti ti-alert-circle"></i> {err}</div>}
      <div className="modal-body-scroll form-stack">
        {!staged && (
          <label className={'drop-file' + (over ? ' over' : '')}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}>
            <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => pick(e.target.files?.[0])} />
            <i className={'ti ' + (busy ? 'ti-loader-2 spin' : 'ti-file-upload')}></i>
            <p><strong>{busy || 'Seret fail ke sini atau klik untuk memilih'}</strong></p>
            <p>CSV, TSV, Excel (.xlsx), JSON, Parquet · had {maxMb} MB</p>
          </label>
        )}
        {staged && (
          <>
            <div className="tip"><i className="ti ti-circle-check" style={{ color: 'var(--green)' }}></i><span>
              <b>{file.name}</b> dibaca: {fmtNum(staged.rows)} baris, {staged.columns.length} lajur. Semak pratonton di bawah sebelum menyimpan.
              {' '}<a href="#" onClick={(e) => { e.preventDefault(); setStaged(null); setFile(null); }}>Pilih fail lain</a>
            </span></div>
            {sheets.length > 0 && (
              <div className="form-row">
                <div className="form-group"><label>Helaian Excel</label>
                  <select value={sheet} onChange={(e) => { setSheet(e.target.value); stage(file, { sheet: e.target.value, headerRow }); }}>{sheets.map((s) => <option key={s}>{s}</option>)}</select>
                </div>
                <div className="form-group"><label>Baris pengepala</label>
                  <input type="number" min={1} max={50} value={headerRow} onChange={(e) => { const v = Math.max(1, Number(e.target.value) || 1); setHeaderRow(v); stage(file, { sheet, headerRow: v }); }} />
                </div>
              </div>
            )}
            <div className="panel" style={{ overflow: 'hidden' }}>
              <div className="ph"><h2><i className="ti ti-columns"></i> Lajur dikesan</h2></div>
              <div className="pb" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {staged.columns.map((c) => <span key={c.name} className="chip"><i className={'ti ' + typeIcon(c.type)}></i> {c.name} <span style={{ fontWeight: 400, fontSize: 11 }}>{c.dbType}</span></span>)}
              </div>
              <DataTable data={staged.preview} maxHeight={260} />
            </div>
            <form ref={form} className="form-stack" onSubmit={submit} key={file.name + sheet}>
              <div className="form-row">
                <div className="form-group"><label>Nama set data *</label><input name="name" defaultValue={sheets.length > 1 ? `${baseName} — ${sheet}` : baseName} required /></div>
                <div className="form-group"><label>Nama jadual (untuk SQL / Python / R / SAS)</label><input name="alias" placeholder="dijana automatik daripada nama" /></div>
              </div>
              <div className="form-group"><label>Keterangan / sumber data</label><textarea name="description" rows={2} placeholder="cth: Survei Tenaga Buruh 2025, Jadual 3.1" /></div>
              <div className="form-group"><label>Akses</label>
                <select name="visibility" defaultValue="private"><option value="private">Peribadi — hanya saya (dan Superadmin)</option><option value="shared">Dikongsi — semua admin boleh lihat</option></select>
              </div>
            </form>
          </>
        )}
      </div>
      <div className="modal-footer">
        <button className="btn btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn btn-primary" disabled={!staged || !!busy} onClick={() => form.current?.requestSubmit()}>
          {busy ? <><i className="ti ti-loader-2 spin"></i> {busy}</> : <><i className="ti ti-check"></i> Simpan Set Data</>}
        </button>
      </div>
    </Modal>
  );
}

function PortalModal({ open, onClose, onDone }) {
  const [tables, setTables] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setErr('');
    api.get('/admin/analysis/portal-tables').then((d) => setTables(d.tables)).catch((e) => setErr(e.message));
  }, [open]);
  const run = async (t) => {
    setBusy(t.table); setErr('');
    try { onDone(await api.post('/admin/analysis/datasets/portal', { table: t.table, name: t.label })); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const groups = [...new Set((tables || []).map((t) => t.group))];
  return (
    <Modal open={open} onClose={onClose} className="modal modal-lg">
      <h3><i className="ti ti-building-bank"></i> Import Jadual Portal MyLabourHub</h3>
      <p className="note" style={{ marginBottom: 12 }}>Salinan baca-sahaja jadual pangkalan data portal disimpan sebagai set data baharu. Jadual pengguna dan sesi tidak boleh diimport.</p>
      {err && <div className="alert alert-err" style={{ marginBottom: 12 }}><i className="ti ti-alert-circle"></i> {err}</div>}
      <div className="modal-body-scroll form-stack">
        {tables === null && <div className="loading-box"><i className="ti ti-loader-2 spin"></i> Memuatkan…</div>}
        {groups.map((g) => (
          <div key={g}>
            <div className="zone-label" style={{ marginBottom: 6 }}>{g}</div>
            <div className="pick-list" style={{ maxHeight: 'none' }}>
              {tables.filter((t) => t.group === g).map((t) => (
                <button key={t.table} className="pick" disabled={!!busy} onClick={() => run(t)}>
                  <i className={'ti ' + (busy === t.table ? 'ti-loader-2 spin' : 'ti-table-import')}></i>
                  <span style={{ flex: 1 }}><b>{t.label}</b><span className="sub">{t.table} · {fmtNum(t.rows)} baris</span></span>
                  <i className="ti ti-chevron-right" style={{ color: 'var(--muted)' }}></i>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="modal-footer"><button className="btn btn-ghost" onClick={onClose}>Tutup</button></div>
    </Modal>
  );
}

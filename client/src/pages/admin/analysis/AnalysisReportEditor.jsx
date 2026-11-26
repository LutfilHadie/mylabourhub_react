import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../../api/client.js';
import { useAuth } from '../../../auth/AuthContext.jsx';
import { Alert, Modal } from '../../../components/admin/ui.jsx';
import { DataTable, EChart, newId, useDatasets, when } from '../../../analysis/components/common.jsx';
import { ensureDataset } from '../../../analysis/engines/duckdb.js';
import { CHART_TYPES, buildChart, chartDataText } from '../../../analysis/lib/charts.js';
import { reportToDocx } from '../../../analysis/lib/exporters.js';
import { fmt } from '../../../analysis/lib/findings.js';
import Shell from './Shell.jsx';

const TAG = {
  heading: ['ti-heading', 'Tajuk'], text: ['ti-align-left', 'Teks'], findings: ['ti-bulb', 'Penemuan'], chart: ['ti-chart-bar', 'Carta'],
  table: ['ti-table', 'Jadual'], image: ['ti-photo', 'Rajah'], code: ['ti-code', 'Kod'], ai: ['ti-sparkles', 'Naratif AI'],
};

/** Plain-text evidence from the report blocks, sent to the AI narrative endpoint. */
function evidence(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'findings' && b.items?.length) out.push({ kind: 'findings', label: b.title || 'Penemuan', text: b.items.map((i) => `- ${i}`).join('\n') });
    else if (b.type === 'table' && b.columns) {
      const rows = b.rows.slice(0, 60).map((r) => r.map((v) => (typeof v === 'number' ? fmt(v) : v ?? '')).join(' | ')).join('\n');
      out.push({ kind: 'table', label: b.title || 'Jadual', text: `${b.columns.map((c) => c.name).join(' | ')}\n${rows}${b.rows.length > 60 ? `\n… (${b.rows.length - 60} baris lagi)` : ''}` });
    } else if (b.type === 'chart') out.push({ kind: 'chart', label: b.title || 'Carta', text: b.dataText || optionText(b.option) });
    else if (b.type === 'text' && b.text?.trim()) out.push({ kind: 'note', label: 'Catatan penganalisis', text: b.text });
    else if (b.type === 'heading' && b.text) out.push({ kind: 'heading', label: 'Bahagian', text: b.text });
  }
  return out;
}
function optionText(o) {
  if (!o?.series) return '';
  const cats = o.xAxis?.data || o.yAxis?.data || [];
  return o.series.map((s) => `${s.name || 'Siri'}: ${(s.data || []).slice(0, 60).map((d, i) => (typeof d === 'object' && d ? `${d.name}=${d.value}` : `${cats[i] ?? i}=${d}`)).join(', ')}`).join('\n');
}

function AutoText({ value, onChange, className = 'rt', placeholder, readOnly }) {
  const ref = useRef(null);
  useLayoutEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }, [value]);
  return <textarea ref={ref} className={className} value={value} placeholder={placeholder} readOnly={readOnly} rows={1} onChange={(e) => onChange(e.target.value)} />;
}

export default function AnalysisReportEditor() {
  const { id } = useParams();
  const { user } = useAuth();
  const { list: datasets } = useDatasets();
  const [report, setReport] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [ai, setAi] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiOpts, setAiOpts] = useState({ language: 'ms', style: 'penemuan', instructions: '' });
  const [modal, setModal] = useState(null);
  const [exporting, setExporting] = useState('');
  const [savedAt, setSavedAt] = useState(null);

  useEffect(() => {
    api.get(`/admin/analysis/reports/${id}`).then(({ item }) => { setReport(item); setBlocks(item.blocks || []); setDirty(false); })
      .catch((e) => setMsg({ type: 'err', text: e.message }));
    api.get('/admin/analysis/ai/status').then(setAi).catch(() => setAi({ enabled: false }));
  }, [id]);

  const canEdit = !!report?.canEdit;
  const patch = (p) => { setReport((r) => ({ ...r, ...p })); setDirty(true); };
  const setBlock = (bid, p) => { setBlocks((bs) => bs.map((b) => (b.id === bid ? { ...b, ...p } : b))); setDirty(true); };
  const move = (i, d) => { setBlocks((bs) => { const n = [...bs]; const j = i + d; if (j < 0 || j >= n.length) return bs; [n[i], n[j]] = [n[j], n[i]]; return n; }); setDirty(true); };
  const remove = (bid) => { setBlocks((bs) => bs.filter((b) => b.id !== bid)); setDirty(true); };
  const dup = (i) => { setBlocks((bs) => [...bs.slice(0, i + 1), { ...bs[i], id: newId() }, ...bs.slice(i + 1)]); setDirty(true); };
  const insert = (b) => { setBlocks((bs) => [...bs, { id: newId(), ...b }]); setDirty(true); };

  const save = useCallback(async (quiet = false) => {
    if (!canEdit || !report) return;
    setSaving(true);
    try {
      await api.put(`/admin/analysis/reports/${id}`, { title: report.title, summary: report.summary || '', status: report.status, visibility: report.visibility, blocks });
      setDirty(false); setSavedAt(new Date());
      if (!quiet) setMsg({ type: 'ok', text: 'Laporan disimpan.' });
    } catch (e) { setMsg({ type: 'err', text: `Gagal menyimpan: ${e.message}` }); } finally { setSaving(false); }
  }, [canEdit, id, report, blocks]);

  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } };
    const onUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('keydown', onKey); window.addEventListener('beforeunload', onUnload);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onUnload); };
  }, [save, dirty]);
  // Autosave a few seconds after the last edit (the app's router can't block in-app navigation).
  const saveRef = useRef(save);
  saveRef.current = save;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => {
    if (!dirty || !canEdit) return undefined;
    const t = setTimeout(() => saveRef.current(true), 4000);
    return () => clearTimeout(t);
  }, [dirty, canEdit, blocks, report]);
  useEffect(() => () => { if (dirtyRef.current) saveRef.current(true); }, []);

  const ev = useMemo(() => evidence(blocks), [blocks]);
  const generate = async () => {
    setAiBusy(true); setMsg(null);
    try {
      const r = await api.post('/admin/analysis/ai/narrative', { reportId: Number(id), title: report.title, ...aiOpts, evidence: ev });
      insert({ type: 'ai', text: r.text, meta: { model: r.model, at: new Date().toISOString(), language: aiOpts.language, style: aiOpts.style } });
      setMsg({ type: 'ok', text: `Naratif dijana dan ditambah di hujung laporan.${r.truncated ? ' (Output dipendekkan.)' : ''} Semak dan sunting sebelum diterbitkan.` });
    } catch (e) { setMsg({ type: 'err', text: e.message }); } finally { setAiBusy(false); }
  };

  const exportDocx = async () => {
    setExporting('docx');
    try { await reportToDocx({ ...report, blocks }, { author: report.ownerName || user?.name }); } catch (e) { setMsg({ type: 'err', text: `Eksport Word gagal: ${e.message}` }); } finally { setExporting(''); }
  };

  if (!report) return <Shell tab="reports" title="Laporan"><Alert msg={msg} />{!msg && <div className="panel"><div className="loading-box"><i className="ti ti-loader-2 spin"></i> Memuatkan laporan…</div></div>}</Shell>;

  let fig = 0; let tab = 0;
  return (
    <Shell tab="reports" title={report.title} heading="Penyunting Laporan" sub={canEdit ? 'Klik mana-mana teks untuk menyunting. Ctrl + S untuk simpan.' : 'Anda boleh melihat laporan ini tetapi tidak boleh menyuntingnya.'}
      actions={<>
        {canEdit && (saving ? <span className="badge b-gray"><i className="ti ti-loader-2 spin" style={{ marginRight: 4 }}></i>Menyimpan…</span>
          : dirty ? <span className="badge b-amber">Belum disimpan</span>
            : savedAt ? <span className="badge b-green">Disimpan {savedAt.toTimeString().slice(0, 5)}</span> : null)}
        {canEdit && <button className="btn btn-primary" onClick={() => save()} disabled={saving || !dirty}><i className={'ti ' + (saving ? 'ti-loader-2 spin' : 'ti-device-floppy')}></i> Simpan</button>}
      </>}>
      <Alert msg={msg} />
      <div className="no-print"><Link to="/admin/analisis/laporan" className="btn btn-ghost btn-sm"><i className="ti ti-arrow-left"></i> Semua laporan</Link></div>
      <div className="rep-layout">
        <div className="rep-paper">
          <div className="rep-kicker"><img src="/images/jata-negara.png" alt="" style={{ height: 22 }} onError={(e) => { e.currentTarget.style.display = 'none'; }} /> Jabatan Perangkaan Malaysia · MyLabourHub</div>
          <input className="rep-title" value={report.title} readOnly={!canEdit} onChange={(e) => patch({ title: e.target.value })} />
          <AutoText className="rep-summary" value={report.summary || ''} readOnly={!canEdit} placeholder={canEdit ? 'Ringkasan laporan (pilihan)…' : ''} onChange={(v) => patch({ summary: v })} />
          <div className="rep-meta">{report.ownerName || user?.name} · Dikemaskini {when(report.updatedAt)}</div>

          {blocks.length === 0 && <div className="empty"><i className="ti ti-layout-list"></i><p>Laporan kosong. Tambah blok di bawah, atau hantar jadual dan carta dari halaman Tabulasi, Visualisasi dan Konsol Kueri.</p></div>}

          {blocks.map((b, i) => {
            if (b.type === 'chart' || b.type === 'image') fig++;
            if (b.type === 'table') tab++;
            return (
              <div key={b.id} className={'blk' + (b.type === 'ai' ? ' ai' : '')}>
                {canEdit && (
                  <div className="blk-tools">
                    <button title="Naik" onClick={() => move(i, -1)}><i className="ti ti-arrow-up"></i></button>
                    <button title="Turun" onClick={() => move(i, 1)}><i className="ti ti-arrow-down"></i></button>
                    {b.type === 'heading' && <button title="Tukar aras" onClick={() => setBlock(b.id, { level: b.level === 3 ? 2 : 3 })}><i className="ti ti-heading"></i></button>}
                    <button title="Salin" onClick={() => dup(i)}><i className="ti ti-copy"></i></button>
                    <button title="Padam" className="del" onClick={() => remove(b.id)}><i className="ti ti-trash"></i></button>
                  </div>
                )}
                {!['heading', 'text'].includes(b.type) && <div className="blk-tag"><i className={'ti ' + TAG[b.type]?.[0]}></i>{TAG[b.type]?.[1]}</div>}
                <Block b={b} canEdit={canEdit} set={(p) => setBlock(b.id, p)} fig={fig} tab={tab} />
              </div>
            );
          })}

          {canEdit && (
            <div className="insert-bar">
              <button className="btn btn-ghost btn-sm" onClick={() => insert({ type: 'heading', level: 2, text: 'Tajuk Bahagian' })}><i className="ti ti-heading"></i> Tajuk</button>
              <button className="btn btn-ghost btn-sm" onClick={() => insert({ type: 'text', text: '' })}><i className="ti ti-align-left"></i> Teks</button>
              <button className="btn btn-ghost btn-sm" onClick={() => insert({ type: 'findings', title: 'Penemuan', items: [''] })}><i className="ti ti-bulb"></i> Penemuan</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setModal('chart')}><i className="ti ti-chart-bar"></i> Carta disimpan</button>
            </div>
          )}
        </div>

        <aside className="rep-side no-print">
          <div className="side-card">
            <h3><i className="ti ti-file-export"></i> Eksport</h3>
            <button className="btn btn-ghost" onClick={() => window.print()}><i className="ti ti-printer"></i> Cetak / Simpan PDF</button>
            <button className="btn btn-ghost" onClick={exportDocx} disabled={!!exporting}><i className={'ti ' + (exporting ? 'ti-loader-2 spin' : 'ti-file-word')}></i> Muat turun Word (.docx)</button>
            <span className="note">Untuk PDF, pilih "Save as PDF" dalam tetingkap cetakan.</span>
          </div>

          <div className="side-card ai-card">
            <h3><i className="ti ti-sparkles"></i> Naratif AI</h3>
            {ai?.enabled ? (
              <>
                <span className="note">{ai.providerLabel || 'AI'} menulis draf naratif berdasarkan <b>{ev.length}</b> bukti dalam laporan ini (penemuan, jadual, carta, catatan). Set data penuh tidak dihantar.</span>
                <div className="form-row" style={{ gap: 8 }}>
                  <select className="fld fld-sm" value={aiOpts.style} onChange={(e) => setAiOpts({ ...aiOpts, style: e.target.value })} disabled={!canEdit}>
                    <option value="ringkasan">Ringkasan eksekutif</option><option value="penemuan">Penemuan utama</option><option value="kesimpulan">Kesimpulan</option>
                  </select>
                  <select className="fld fld-sm" value={aiOpts.language} onChange={(e) => setAiOpts({ ...aiOpts, language: e.target.value })} disabled={!canEdit}>
                    <option value="ms">Bahasa Melayu</option><option value="en">English</option>
                  </select>
                </div>
                <textarea className="fld fld-sm" rows={2} placeholder="Arahan tambahan (pilihan), cth: fokus pada belia 15–24 tahun" value={aiOpts.instructions} onChange={(e) => setAiOpts({ ...aiOpts, instructions: e.target.value })} disabled={!canEdit} />
                <button className="btn btn-ai" onClick={generate} disabled={!canEdit || aiBusy || ev.length === 0}>
                  <i className={'ti ' + (aiBusy ? 'ti-loader-2 spin' : 'ti-sparkles')}></i> {aiBusy ? 'Menjana… (sehingga 1 minit)' : 'Jana Naratif'}
                </button>
                {ev.length === 0 && <span className="note warn">Tambah jadual, carta atau penemuan dahulu.</span>}
                <span className="note">Naratif AI ialah draf — semak setiap angka sebelum laporan diterbitkan.</span>
              </>
            ) : (
              <span className="note warn">Naratif AI belum diaktifkan pada pelayan. Pentadbir sistem perlu menetapkan <code>AI_PROVIDER</code> dan kunci API berkaitan dalam <code>server/.env</code>, kemudian jalankan <code>npm run ai-check</code> untuk mengesahkannya.</span>
            )}
          </div>

          <div className="side-card">
            <h3><i className="ti ti-settings"></i> Tetapan</h3>
            <div className="form-group"><label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Status</label>
              <select className="fld fld-sm" value={report.status} disabled={!canEdit} onChange={(e) => patch({ status: e.target.value })}><option value="draf">Draf</option><option value="siap">Siap</option></select>
            </div>
            <div className="form-group"><label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Akses</label>
              <select className="fld fld-sm" value={report.visibility} disabled={!canEdit} onChange={(e) => patch({ visibility: e.target.value })}><option value="private">Peribadi</option><option value="shared">Dikongsi (semua admin)</option></select>
            </div>
            <span className="note">{blocks.length} blok · Pemilik: {report.ownerName || '—'}</span>
          </div>
        </aside>
      </div>

      <ChartPicker open={modal === 'chart'} onClose={() => setModal(null)} datasets={datasets}
        onPick={(b) => { insert(b); setModal(null); }} onError={(t) => setMsg({ type: 'err', text: t })} />
    </Shell>
  );
}

function Block({ b, canEdit, set, fig, tab }) {
  switch (b.type) {
    case 'heading':
      return <input className={'rh-input' + (b.level === 3 ? ' h3' : '')} value={b.text || ''} readOnly={!canEdit} onChange={(e) => set({ text: e.target.value })} placeholder="Tajuk bahagian" />;
    case 'text':
      return <AutoText value={b.text || ''} readOnly={!canEdit} onChange={(v) => set({ text: v })} placeholder={canEdit ? 'Tulis teks di sini… (baris bermula "- " menjadi senarai dalam Word)' : ''} />;
    case 'ai':
      return (
        <>
          <AutoText value={b.text || ''} readOnly={!canEdit} onChange={(v) => set({ text: v })} />
          <div className="ai-meta"><i className="ti ti-sparkles"></i> Dijana oleh AI ({b.meta?.model || 'AI'}) · {when(b.meta?.at)} · semak sebelum terbit</div>
        </>
      );
    case 'findings':
      return (
        <>
          <input className="rh-input h3" style={{ fontSize: 13.5 }} value={b.title || ''} readOnly={!canEdit} onChange={(e) => set({ title: e.target.value })} placeholder="Tajuk penemuan" />
          <ul className="findings" style={{ marginTop: 6 }}>
            {(b.items || []).map((it, k) => (
              <li key={k}><i className="ti ti-point-filled"></i>
                <AutoText value={it} readOnly={!canEdit} onChange={(v) => set({ items: b.items.map((x, j) => (j === k ? v : x)) })} placeholder="Penemuan…" />
                {canEdit && <button className="btn btn-ghost btn-sm btn-icon no-print" style={{ border: 'none' }} onClick={() => set({ items: b.items.filter((_x, j) => j !== k) })}><i className="ti ti-x"></i></button>}
              </li>
            ))}
          </ul>
          {canEdit && <button className="btn btn-ghost btn-sm no-print" style={{ marginTop: 6 }} onClick={() => set({ items: [...(b.items || []), ''] })}><i className="ti ti-plus"></i> Item</button>}
        </>
      );
    case 'chart':
      return (
        <>
          <div className="fig-title">Rajah {fig}: <input className="rh-input h3" style={{ display: 'inline', width: 'auto', minWidth: '60%', fontSize: 12.5 }} value={b.title || ''} readOnly={!canEdit} onChange={(e) => set({ title: e.target.value })} /></div>
          <EChart option={b.option} height={380} className="chart-box sm" />
          <input className="cap-input" value={b.caption || ''} readOnly={!canEdit} placeholder={canEdit ? 'Kapsyen / sumber…' : ''} onChange={(e) => set({ caption: e.target.value })} />
        </>
      );
    case 'image':
      return (
        <>
          <div className="fig-title">Rajah {fig}: <input className="rh-input h3" style={{ display: 'inline', width: 'auto', minWidth: '60%', fontSize: 12.5 }} value={b.title || ''} readOnly={!canEdit} onChange={(e) => set({ title: e.target.value })} /></div>
          <img className="rep-img" src={b.src} alt={b.title || ''} />
        </>
      );
    case 'table':
      return (
        <>
          <div className="fig-title">Jadual {tab}: <input className="rh-input h3" style={{ display: 'inline', width: 'auto', minWidth: '60%', fontSize: 12.5 }} value={b.title || ''} readOnly={!canEdit} onChange={(e) => set({ title: e.target.value })} /></div>
          <DataTable data={b} rowNumbers={false} pageSize={200} highlightTotal />
          <input className="cap-input" value={b.caption || ''} readOnly={!canEdit} placeholder={canEdit ? 'Kapsyen / sumber…' : ''} onChange={(e) => set({ caption: e.target.value })} />
        </>
      );
    case 'code':
      return <pre className="code">{b.code}</pre>;
    default:
      return null;
  }
}

function ChartPicker({ open, onClose, datasets, onPick, onError }) {
  const [charts, setCharts] = useState(null);
  const [busy, setBusy] = useState(0);
  useEffect(() => { if (open) api.get('/admin/analysis/charts').then((d) => setCharts(d.items)).catch((e) => onError(e.message)); }, [open, onError]);
  const pick = async (c) => {
    setBusy(c.id);
    try {
      const ds = datasets?.find((d) => d.id === c.datasetId);
      if (!ds) throw new Error('Set data bagi carta ini tidak lagi wujud atau tidak boleh diakses.');
      await ensureDataset(ds);
      const r = await buildChart(c.config, ds.alias);
      if (!r.option) throw new Error('Konfigurasi carta tidak lengkap.');
      onPick(c.config.type === 'table'
        ? { type: 'table', title: c.name, caption: `Sumber: ${ds.name}`, columns: r.data.columns, rows: r.data.rows.slice(0, 1000) }
        : { type: 'chart', title: c.config.title || c.name, caption: `Sumber: ${ds.name}`, option: r.option, dataText: chartDataText(c.config, r.data) });
    } catch (e) { onError(e.message); onClose(); } finally { setBusy(0); }
  };
  return (
    <Modal open={open} onClose={onClose} className="modal modal-lg">
      <h3><i className="ti ti-chart-bar"></i> Masukkan Carta Disimpan</h3>
      <div className="pick-list" style={{ maxHeight: '60vh' }}>
        {charts === null && <div className="loading-box"><i className="ti ti-loader-2 spin"></i> Memuatkan…</div>}
        {charts?.length === 0 && <p className="note">Belum ada carta disimpan. Bina carta di halaman <Link to="/admin/analisis/visualisasi">Visualisasi</Link>.</p>}
        {charts?.map((c) => (
          <button key={c.id} className="pick" disabled={!!busy} onClick={() => pick(c)}>
            <i className={'ti ' + (busy === c.id ? 'ti-loader-2 spin' : CHART_TYPES[c.config?.type]?.icon || 'ti-chart-bar')}></i>
            <span><b>{c.name}</b><span className="sub">{datasets?.find((d) => d.id === c.datasetId)?.name || `Set data #${c.datasetId}`} · {c.ownerName}</span></span>
          </button>
        ))}
      </div>
      <div className="modal-footer"><button className="btn btn-ghost" onClick={onClose}>Tutup</button></div>
    </Modal>
  );
}

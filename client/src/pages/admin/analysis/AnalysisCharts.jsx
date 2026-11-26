import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../../api/client.js';
import { Alert, Modal } from '../../../components/admin/ui.jsx';
import { AddToReportModal, DataTable, EChart, Findings, VisBadge, useDatasets, when } from '../../../analysis/components/common.jsx';
import { DatasetSelect, DimPill, DropZone, FieldList, FilterEditor, MeasurePill, defaultAgg } from '../../../analysis/components/builder.jsx';
import { describe, ensureDataset } from '../../../analysis/engines/duckdb.js';
import { CHART_TYPES, buildChart, chartDataText } from '../../../analysis/lib/charts.js';
import { autoFindings } from '../../../analysis/lib/findings.js';
import { downloadCsv, downloadDataUrl } from '../../../analysis/lib/exporters.js';
import Shell from './Shell.jsx';

const BLANK = { type: 'bar', x: '', y: '', series: '', measures: [], filters: [], dateGrain: 'none', sort: 'label', limit: 50, title: '', subtitle: '', xLabel: '', yLabel: '', showLabels: false, showLegend: true, smooth: false, bins: 20, gaugeMax: '' };

export default function AnalysisCharts() {
  const [params, setParams] = useSearchParams();
  const { list } = useDatasets();
  const datasetId = Number(params.get('dataset')) || null;
  const chartId = Number(params.get('chart')) || null;
  const ds = useMemo(() => list?.find((d) => d.id === datasetId) || null, [list, datasetId]);
  const [columns, setColumns] = useState([]);
  const [cfg, setCfg] = useState(BLANK);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const [saved, setSaved] = useState(null);
  const [current, setCurrent] = useState(null); // saved chart being edited
  const [modal, setModal] = useState(null);
  const [view, setView] = useState('chart');
  const pending = useRef(null);
  const chartRef = useRef(null);
  const colsRef = useRef([]);
  colsRef.current = columns;

  const loadSaved = useCallback(() => api.get('/admin/analysis/charts').then((d) => setSaved(d.items)).catch(() => setSaved([])), []);
  useEffect(() => { loadSaved(); }, [loadSaved]);

  // open a saved chart (?chart=)
  useEffect(() => {
    if (!chartId) { setCurrent(null); return; }
    api.get(`/admin/analysis/charts/${chartId}`).then(({ item }) => {
      setCurrent(item);
      pending.current = { ...BLANK, ...item.config };
      if (item.datasetId !== datasetId) setParams({ dataset: item.datasetId, chart: item.id }, { replace: true });
      else if (colsRef.current.length) { setCfg(pending.current); pending.current = null; }
    }).catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [chartId]); // eslint-disable-line react-hooks/exhaustive-deps

  // prefill from Tabulasi (?x=&y=&agg=&series=)
  useEffect(() => {
    if (chartId || !params.get('x')) return;
    const y = params.get('y');
    pending.current = { ...BLANK, x: params.get('x'), series: params.get('series') || '', measures: y ? [{ column: y, agg: params.get('agg') || 'sum' }] : [] };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setColumns([]); setRes(null);
    if (!ds) return;
    setBusy('Memuatkan set data…');
    ensureDataset(ds).then(() => describe(ds.alias)).then((cols) => {
      setColumns(cols);
      setCfg(pending.current || BLANK);
      pending.current = null;
    }).catch((e) => setMsg({ type: 'err', text: e.message })).finally(() => setBusy(''));
  }, [ds]);

  useEffect(() => {
    if (!ds || !columns.length) return undefined;
    let alive = true;
    const t = setTimeout(() => {
      setBusy('Mengira…');
      buildChart(cfg, ds.alias).then((r) => { if (alive) { setRes(r.option ? r : null); setMsg((m) => (m?.type === 'err' ? null : m)); } })
        .catch((e) => alive && setMsg({ type: 'err', text: e.message })).finally(() => alive && setBusy(''));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [cfg, ds, columns]);

  const set = (patch) => setCfg((c) => ({ ...c, ...patch }));
  const need = CHART_TYPES[cfg.type]?.needs;
  const isNum = (f) => columns.find((c) => c.name === f)?.type === 'number';
  const isDate = (f) => columns.find((c) => c.name === f)?.type === 'date';
  const addMeasure = (f) => set({ measures: need === 'xy1' || need === 'xyz' || need === 'kpi' ? [{ column: f, agg: defaultAgg(columns, f) }] : [...cfg.measures, { column: f, agg: defaultAgg(columns, f) }] });
  const autoAdd = (f) => {
    if (need === 'xyRaw') { if (!cfg.x) set({ x: f }); else if (!cfg.y) set({ y: f }); else set({ series: f }); return; }
    if (need === 'hist' || need === 'box') { if (f !== '*' && isNum(f)) set({ y: f }); else if (need === 'box' && f !== '*') set({ x: f }); return; }
    if (f === '*' || isNum(f)) addMeasure(f);
    else if (!cfg.x) set({ x: f });
    else if (need !== 'xy1' && need !== 'kpi') set({ series: f });
  };

  const findings = useMemo(() => {
    if (!res?.data || !['xy', 'xy1'].includes(need) || cfg.series) return [];
    const ms = cfg.measures.length ? cfg.measures : [{ column: '*', agg: 'count' }];
    return autoFindings(
      { columns: [{ name: cfg.x }, ...res.data.columns.slice(1).map((c, i) => ({ ...c, name: ms[i] ? (ms[i].column === '*' ? 'Bilangan rekod' : ms[i].column) : c.name }))], rows: res.data.rows },
      { additive: ms.every((m) => ['sum', 'count'].includes(m.agg)) },
    );
  }, [res, need, cfg.series, cfg.x, cfg.measures]);

  const chartName = cfg.title || current?.name || `${CHART_TYPES[cfg.type].label}: ${[cfg.x, cfg.y, cfg.measures.map((m) => m.column).join(', ')].filter(Boolean).join(' / ')}`;

  const save = async (name, visibility, asNew) => {
    const body = { name, datasetId: ds.id, config: cfg, visibility };
    try {
      if (current && !asNew && current.canEdit) {
        const r = await api.put(`/admin/analysis/charts/${current.id}`, body);
        setMsg({ type: 'ok', text: r.message });
        setCurrent({ ...current, name, visibility, config: cfg });
      } else {
        const r = await api.post('/admin/analysis/charts', body);
        setMsg({ type: 'ok', text: r.message });
        setParams({ dataset: ds.id, chart: r.id }, { replace: true });
      }
      setModal(null); loadSaved();
    } catch (e) { setMsg({ type: 'err', text: e.message }); setModal(null); }
  };

  return (
    <Shell tab="charts" title="Visualisasi" heading="Pembina Visualisasi"
      sub="Pilih jenis carta dan seret lajur ke petak. Carta boleh disimpan, dimuat turun sebagai PNG atau ditambah ke laporan."
      actions={ds && <button className="btn btn-ghost" onClick={() => { setParams({ dataset: ds.id }); setCurrent(null); setCfg(BLANK); }}><i className="ti ti-plus"></i> Carta Baharu</button>}>
      <Alert msg={msg} />
      <div className="builder">
        <aside className="builder-side">
          <div className="side-sec">
            <h3><i className="ti ti-database"></i> Set Data</h3>
            <DatasetSelect list={list} value={datasetId} onChange={(id) => { setCurrent(null); setParams(id ? { dataset: id } : {}); }} />
          </div>
          {columns.length > 0 && (
            <>
              <div className="side-sec">
                <h3><i className="ti ti-chart-infographic"></i> Jenis Carta</h3>
                <div className="type-grid">
                  {Object.entries(CHART_TYPES).map(([k, t]) => (
                    <button key={k} type="button" className={'type-btn' + (cfg.type === k ? ' active' : '')} onClick={() => set({ type: k })}><i className={'ti ' + t.icon}></i>{t.label}</button>
                  ))}
                </div>
              </div>
              <div className="side-sec">
                <h3><i className="ti ti-columns"></i> Lajur</h3>
                <FieldList columns={columns} onAdd={autoAdd} />
              </div>
            </>
          )}
        </aside>

        <div className="builder-main">
          {!ds ? (
            <>
              <div className="panel"><div className="empty"><i className="ti ti-chart-histogram"></i><p>Pilih set data untuk membina carta, atau buka carta yang disimpan di bawah.</p></div></div>
              <SavedCharts saved={saved} onOpen={(c) => setParams({ dataset: c.datasetId, chart: c.id })} onDeleted={(t) => { setMsg({ type: 'ok', text: t }); loadSaved(); }} />
            </>
          ) : (
            <>
              <div className="panel">
                <div className="pb" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                  {['xy', 'xy1', 'xyz', 'xyRaw', 'box'].includes(need) && (
                    <DropZone label={need === 'xyRaw' ? 'Paksi X (nombor)' : need === 'box' ? 'Kumpulan (pilihan)' : need === 'xy1' ? 'Kategori' : 'Paksi X / Kategori'} empty={!cfg.x} onDrop={(f) => f !== '*' && set({ x: f })}>
                      {cfg.x && <DimPill name={cfg.x} onRemove={() => set({ x: '' })} />}
                    </DropZone>
                  )}
                  {['xyRaw', 'box', 'hist'].includes(need) && (
                    <DropZone label={need === 'xyRaw' ? 'Paksi Y (nombor)' : 'Nilai (nombor)'} empty={!cfg.y} onDrop={(f) => f !== '*' && set({ y: f })}>
                      {cfg.y && <DimPill name={cfg.y} onRemove={() => set({ y: '' })} />}
                    </DropZone>
                  )}
                  {['xy', 'xy1', 'xyz', 'kpi'].includes(need) && (
                    <DropZone label={need === 'xy' ? 'Ukuran' : 'Ukuran (satu)'} hint={!cfg.measures.length ? '(kosong = bilangan)' : ''} empty={!cfg.measures.length} onDrop={addMeasure}>
                      {cfg.measures.map((m, i) => <MeasurePill key={i} m={m} onChange={(nm) => set({ measures: cfg.measures.map((x, k) => (k === i ? nm : x)) })} onRemove={() => set({ measures: cfg.measures.filter((_x, k) => k !== i) })} />)}
                    </DropZone>
                  )}
                  {['xy', 'xyz', 'xyRaw'].includes(need) && (
                    <DropZone label={need === 'xyz' ? 'Paksi Y (kategori)' : need === 'xyRaw' ? 'Warna mengikut' : 'Siri / Warna'} hint={need === 'xyz' ? '' : '(pilihan)'} empty={!cfg.series} onDrop={(f) => f !== '*' && set({ series: f })}>
                      {cfg.series && <DimPill name={cfg.series} onRemove={() => set({ series: '' })} />}
                    </DropZone>
                  )}
                </div>
                <details style={{ borderTop: '1px solid var(--border)' }}>
                  <summary style={{ padding: '10px 18px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: 'var(--muted)' }}><i className="ti ti-adjustments"></i> Format & penapis ({cfg.filters.length})</summary>
                  <div className="pb" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, paddingTop: 0 }}>
                    <div className="form-stack">
                      <div className="form-group"><label>Tajuk carta</label><input className="fld" value={cfg.title} onChange={(e) => set({ title: e.target.value })} /></div>
                      <div className="form-group"><label>Subtajuk</label><input className="fld" value={cfg.subtitle} onChange={(e) => set({ subtitle: e.target.value })} /></div>
                      <div className="form-row">
                        <div className="form-group"><label>Label paksi X</label><input className="fld" value={cfg.xLabel} onChange={(e) => set({ xLabel: e.target.value })} /></div>
                        <div className="form-group"><label>Label paksi Y</label><input className="fld" value={cfg.yLabel} onChange={(e) => set({ yLabel: e.target.value })} /></div>
                      </div>
                    </div>
                    <div className="form-stack">
                      {isDate(cfg.x) && (
                        <div className="form-group"><label>Kumpul tarikh mengikut</label>
                          <select className="fld" value={cfg.dateGrain} onChange={(e) => set({ dateGrain: e.target.value })}>
                            <option value="none">Tiada</option><option value="day">Hari</option><option value="week">Minggu</option><option value="month">Bulan</option><option value="quarter">Suku tahun</option><option value="year">Tahun</option>
                          </select>
                        </div>
                      )}
                      {['xy', 'xy1', 'box'].includes(need) && (
                        <div className="form-row">
                          <div className="form-group"><label>Susun</label>
                            <select className="fld" value={cfg.sort} onChange={(e) => set({ sort: e.target.value })}><option value="label">Label</option><option value="value_desc">Nilai ↓</option><option value="value_asc">Nilai ↑</option></select>
                          </div>
                          <div className="form-group"><label>Had kategori</label><input className="fld" type="number" min={1} max={5000} value={cfg.limit} onChange={(e) => set({ limit: Number(e.target.value) || 50 })} /></div>
                        </div>
                      )}
                      {need === 'hist' && <div className="form-group"><label>Bilangan selang</label><input className="fld" type="number" min={2} max={100} value={cfg.bins} onChange={(e) => set({ bins: Number(e.target.value) || 20 })} /></div>}
                      {need === 'kpi' && <div className="form-group"><label>Nilai maksimum tolok</label><input className="fld" type="number" value={cfg.gaugeMax} onChange={(e) => set({ gaugeMax: e.target.value })} placeholder="automatik" /></div>}
                      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                        <label className="check"><input type="checkbox" checked={cfg.showLabels} onChange={(e) => set({ showLabels: e.target.checked })} /> Label data</label>
                        <label className="check"><input type="checkbox" checked={cfg.showLegend} onChange={(e) => set({ showLegend: e.target.checked })} /> Petunjuk</label>
                        {['line', 'area'].includes(cfg.type) && <label className="check"><input type="checkbox" checked={cfg.smooth} onChange={(e) => set({ smooth: e.target.checked })} /> Licin</label>}
                      </div>
                    </div>
                    <div className="form-stack"><div className="zone-label">Penapis</div><FilterEditor columns={columns} filters={cfg.filters} onChange={(filters) => set({ filters })} /></div>
                  </div>
                </details>
              </div>

              <div className="panel">
                <div className="ph">
                  <h2><i className="ti ti-chart-bar"></i> {current ? current.name : 'Pratonton'} {busy && <i className="ti ti-loader-2 spin" style={{ color: 'var(--muted)' }}></i>}
                    {current && !current.canEdit && <span className="badge b-gray">baca sahaja</span>}</h2>
                  {res && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <div className="tab-grp" style={{ display: 'flex', background: 'var(--bg)', borderRadius: 7, padding: 3, gap: 2 }}>
                        {[['chart', 'Carta'], ['data', 'Data'], ['sql', 'SQL']].map(([k, l]) => (
                          <button key={k} className={'lang-tab' + (view === k ? ' active' : '')} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setView(k)}>{l}</button>
                        ))}
                      </div>
                      <button className="btn btn-ghost btn-sm" onClick={() => downloadDataUrl(chartRef.current?.toPng(), chartName)} disabled={cfg.type === 'table' || view !== 'chart'}><i className="ti ti-photo-down"></i> PNG</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => downloadCsv(res.data, chartName)}><i className="ti ti-file-type-csv"></i> Data</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setModal('save')}><i className="ti ti-device-floppy"></i> Simpan</button>
                      <button className="btn btn-primary btn-sm" onClick={() => setModal('report')}><i className="ti ti-file-plus"></i> Ke Laporan</button>
                    </div>
                  )}
                </div>
                {!res ? (
                  <div className="empty"><i className="ti ti-arrows-move"></i><p>{busy || `Lengkapkan petak untuk carta ${CHART_TYPES[cfg.type].label.toLowerCase()}.`}</p></div>
                ) : view === 'data' || cfg.type === 'table' ? <DataTable data={res.data} />
                  : view === 'sql' ? <div className="sql-peek" style={{ borderRadius: '0 0 14px 14px' }}>{res.sql.replace(/\n\s+/g, '\n  ')}</div>
                    : <EChart ref={chartRef} option={res.option} />}
              </div>

              {findings.length > 0 && (
                <div className="panel">
                  <div className="ph"><h2><i className="ti ti-bulb"></i> Penemuan Automatik</h2></div>
                  <div className="pb"><Findings items={findings} /></div>
                </div>
              )}

              <SavedCharts saved={saved?.filter((c) => c.datasetId === ds.id)} activeId={current?.id} title={`Carta disimpan untuk ${ds.name}`}
                onOpen={(c) => setParams({ dataset: c.datasetId, chart: c.id })} onDeleted={(t) => { setMsg({ type: 'ok', text: t }); loadSaved(); if (current) { setParams({ dataset: ds.id }); setCurrent(null); } }} />
            </>
          )}
        </div>
      </div>

      <Modal open={modal === 'save'} onClose={() => setModal(null)}>
        <h3><i className="ti ti-device-floppy"></i> Simpan Carta</h3>
        <form className="form-stack" key={String(modal)} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save(f.get('name'), f.get('visibility'), e.nativeEvent.submitter?.value === 'new'); }}>
          <div className="form-group"><label>Nama carta *</label><input name="name" defaultValue={current?.name || chartName} required autoFocus /></div>
          <div className="form-group"><label>Akses</label>
            <select name="visibility" defaultValue={current?.visibility || 'private'}><option value="private">Peribadi</option><option value="shared">Dikongsi (semua admin)</option></select>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Batal</button>
            {current?.canEdit && <button className="btn btn-ghost" value="new"><i className="ti ti-copy"></i> Simpan sebagai baharu</button>}
            <button className="btn btn-primary" value="update"><i className="ti ti-check"></i> {current?.canEdit ? 'Kemaskini' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>
      <AddToReportModal open={modal === 'report'} onClose={() => setModal(null)}
        blocks={res ? [
          cfg.type === 'table'
            ? { type: 'table', title: chartName, caption: `Sumber: ${ds?.name}`, columns: res.data.columns, rows: res.data.rows.slice(0, 1000) }
            : { type: 'chart', title: chartName, caption: `Sumber: ${ds?.name}`, option: res.option, dataText: chartDataText(cfg, res.data) },
          ...(findings.length ? [{ type: 'findings', title: 'Penemuan', items: findings }] : []),
        ] : []}
        onDone={(r) => setMsg({ type: 'ok', text: <>Ditambah ke laporan "{r.title}". <Link to={`/admin/analisis/laporan/${r.id}`}>Buka laporan</Link></> })} />
    </Shell>
  );
}

function SavedCharts({ saved, onOpen, onDeleted, activeId, title = 'Carta Disimpan' }) {
  const [del, setDel] = useState(null);
  if (!saved) return null;
  return (
    <div className="panel">
      <div className="ph"><h2><i className="ti ti-bookmarks"></i> {title} <span className="badge b-blue">{saved.length}</span></h2></div>
      {saved.length === 0 ? <div className="empty" style={{ padding: 28 }}><p>Belum ada carta disimpan.</p></div> : (
        <div className="gallery">
          {saved.map((c) => (
            <div className="g-card" key={c.id} style={activeId === c.id ? { borderColor: 'var(--accent)' } : undefined}>
              <div className="g-body">
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <div className="ds-ic" style={{ width: 32, height: 32, fontSize: 16 }}><i className={'ti ' + (CHART_TYPES[c.config?.type]?.icon || 'ti-chart-bar')}></i></div>
                  <div style={{ flex: 1, minWidth: 0 }}><div className="g-title">{c.name}</div><div className="g-sub">{CHART_TYPES[c.config?.type]?.label} · {c.ownerName || '—'} · {when(c.updatedAt)}</div></div>
                </div>
                <div><VisBadge v={c.visibility} /></div>
              </div>
              <div className="g-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => onOpen(c)}><i className="ti ti-external-link"></i> Buka</button>
                {c.canEdit && <button className="btn btn-danger btn-sm" onClick={() => setDel(c)}><i className="ti ti-trash"></i></button>}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!del} onClose={() => setDel(null)} className="modal confirm-modal">
        <h3><i className="ti ti-trash"></i> Padam Carta?</h3>
        <p>Carta "<strong>{del?.name}</strong>" akan dipadam. Salinan carta yang sudah dimasukkan ke dalam laporan tidak terjejas.</p>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={() => setDel(null)}>Batal</button>
          <button className="btn btn-danger" onClick={async () => { const r = await api.del(`/admin/analysis/charts/${del.id}`); setDel(null); onDeleted(r.message); }}><i className="ti ti-trash"></i> Padam</button>
        </div>
      </Modal>
    </div>
  );
}

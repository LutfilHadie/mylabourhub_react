import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/admin/ui.jsx';
import { AddToReportModal, DataTable, Findings, SaveDatasetModal, useDatasets } from '../../../analysis/components/common.jsx';
import { DatasetSelect, DimPill, DropZone, FieldList, FilterEditor, MeasurePill, defaultAgg } from '../../../analysis/components/builder.jsx';
import { describe, ensureDataset, qi, runSql, tableFromCsvText } from '../../../analysis/engines/duckdb.js';
import { buildPivot } from '../../../analysis/lib/pivot.js';
import { measureLabel } from '../../../analysis/lib/charts.js';
import { autoFindings } from '../../../analysis/lib/findings.js';
import { downloadCsv, downloadXlsx } from '../../../analysis/lib/exporters.js';
import { uploadTable } from '../../../analysis/lib/datasets.js';
import Shell from './Shell.jsx';

const EMPTY = { rows: [], cols: '', values: [], filters: [], totals: true, percent: 'none', sort: 'label' };

export default function AnalysisTabulate() {
  const [params, setParams] = useSearchParams();
  const { list } = useDatasets();
  const datasetId = Number(params.get('dataset')) || null;
  const ds = useMemo(() => list?.find((d) => d.id === datasetId) || null, [list, datasetId]);
  const [columns, setColumns] = useState([]);
  const [cfg, setCfg] = useState(EMPTY);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const [modal, setModal] = useState(null);
  const [showSql, setShowSql] = useState(false);

  useEffect(() => {
    setColumns([]); setResult(null); setCfg(EMPTY);
    if (!ds) return;
    setBusy('Memuatkan set data…');
    ensureDataset(ds).then(() => describe(ds.alias)).then(setColumns).catch((e) => setMsg({ type: 'err', text: e.message })).finally(() => setBusy(''));
  }, [ds]);

  useEffect(() => {
    if (!ds || !columns.length || (!cfg.rows.length && !cfg.cols)) { setResult(null); return undefined; }
    let alive = true;
    const t = setTimeout(() => {
      setBusy('Mengira…');
      buildPivot(cfg, ds.alias).then((r) => { if (alive) { setResult(r); setMsg(null); } })
        .catch((e) => alive && setMsg({ type: 'err', text: e.message })).finally(() => alive && setBusy(''));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [cfg, ds, columns]);

  const set = (patch) => setCfg((c) => ({ ...c, ...patch }));
  const addRow = (f) => f !== '*' && !cfg.rows.includes(f) && f !== cfg.cols && set({ rows: [...cfg.rows, f] });
  const addValue = (f) => set({ values: [...cfg.values, { column: f, agg: defaultAgg(columns, f) }] });
  const autoAdd = (f) => {
    const col = columns.find((c) => c.name === f);
    if (f === '*' || col?.type === 'number') addValue(f); else addRow(f);
  };

  const findings = useMemo(() => {
    if (!result || cfg.rows.length !== 1) return []; // one row dimension gives readable findings
    const additive = cfg.percent === 'none' && (cfg.values.length ? cfg.values : [{ agg: 'count' }]).every((m) => ['sum', 'count'].includes(m.agg));
    if (!cfg.cols) return autoFindings(result, { skipTotalRow: true, additive });
    const totalIdx = result.columns.map((c, i) => (i >= 1 && c.name.startsWith('Jumlah') ? i : -1)).filter((i) => i >= 0);
    if (!totalIdx.length) return [];
    const vals = cfg.values.length ? cfg.values : [{ column: '*', agg: 'count' }];
    const names = totalIdx.map((_i, k) => `${measureLabel(vals[k] || vals[0])} (semua ${cfg.cols})`);
    return autoFindings({ columns: [result.columns[0], ...names.map((name) => ({ name, type: 'number' }))], rows: result.rows.map((r) => [r[0], ...totalIdx.map((i) => r[i])]) }, { skipTotalRow: true, additive });
  }, [result, cfg.cols, cfg.rows.length, cfg.values, cfg.percent]);

  const title = useMemo(() => {
    if (!ds) return '';
    const v = cfg.values.length ? cfg.values.map((m) => (m.column === '*' ? 'Bilangan' : m.column)).join(', ') : 'Bilangan';
    return `${v} mengikut ${[...cfg.rows, cfg.cols].filter(Boolean).join(' × ')}${cfg.percent !== 'none' ? ` (% ${({ row: 'baris', col: 'lajur', total: 'jumlah' })[cfg.percent]})` : ''}`;
  }, [cfg, ds]);

  const saveAsDataset = async (meta) => {
    const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = [result.columns.map((c) => esc(c.name)).join(','), ...result.rows.map((r) => r.map(esc).join(','))].join('\n');
    const tmp = `_pivot_${Date.now()}`;
    await tableFromCsvText(tmp, csv);
    let r;
    try {
      r = await uploadTable(`SELECT * FROM ${qi(tmp)}`, { ...meta, source: 'query' });
    } finally {
      await runSql(`DROP TABLE IF EXISTS ${qi(tmp)}`).catch(() => {});
    }
    setMsg({ type: 'ok', text: <>Set data "{meta.name}" disimpan. <Link to={`/admin/analisis/set-data/${r.id}`}>Lihat</Link></> });
  };

  return (
    <Shell tab="tabulate" title="Tabulasi" heading="Tabulasi Silang" sub="Bina jadual pangsi: pilih dimensi baris & lajur, nilai dan agregat. Jumlah dikira dengan tepat untuk purata dan median.">
      <Alert msg={msg} />
      <div className="builder">
        <aside className="builder-side">
          <div className="side-sec">
            <h3><i className="ti ti-database"></i> Set Data</h3>
            <DatasetSelect list={list} value={datasetId} onChange={(id) => setParams(id ? { dataset: id } : {})} />
          </div>
          {columns.length > 0 && (
            <div className="side-sec">
              <h3><i className="ti ti-columns"></i> Lajur</h3>
              <FieldList columns={columns} onAdd={autoAdd} />
              <span className="form-hint">Seret ke petak di kanan, atau klik: lajur teks → Baris, lajur nombor → Nilai.</span>
            </div>
          )}
        </aside>

        <div className="builder-main">
          {!ds ? (
            <div className="panel"><div className="empty"><i className="ti ti-table"></i><p>Pilih set data untuk mula membina jadual.</p>
              {list?.length === 0 && <Link to="/admin/analisis" className="btn btn-primary"><i className="ti ti-upload"></i> Muat naik set data</Link>}</div></div>
          ) : (
            <>
              <div className="panel">
                <div className="pb" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                  <DropZone label="Baris" empty={!cfg.rows.length} onDrop={addRow}>
                    {cfg.rows.map((r) => <DimPill key={r} name={r} onRemove={() => set({ rows: cfg.rows.filter((x) => x !== r) })} />)}
                  </DropZone>
                  <DropZone label="Lajur" hint="(satu dimensi)" empty={!cfg.cols} onDrop={(f) => f !== '*' && !cfg.rows.includes(f) && set({ cols: f })}>
                    {cfg.cols && <DimPill name={cfg.cols} onRemove={() => set({ cols: '' })} />}
                  </DropZone>
                  <DropZone label="Nilai" hint="(kosong = bilangan rekod)" empty={!cfg.values.length} onDrop={addValue}>
                    {cfg.values.map((m, i) => <MeasurePill key={i} m={m} onChange={(nm) => set({ values: cfg.values.map((x, k) => (k === i ? nm : x)) })} onRemove={() => set({ values: cfg.values.filter((_x, k) => k !== i) })} />)}
                  </DropZone>
                </div>
                <div className="pb" style={{ borderTop: '1px solid var(--border)', display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                  <label className="check"><input type="checkbox" checked={cfg.totals} onChange={(e) => set({ totals: e.target.checked })} /> Tunjuk jumlah</label>
                  <label className="check">Paparan
                    <select className="fld fld-sm" style={{ width: 'auto' }} value={cfg.percent} onChange={(e) => set({ percent: e.target.value })}>
                      <option value="none">Nilai</option><option value="row">% baris</option><option value="col">% lajur</option><option value="total">% jumlah besar</option>
                    </select>
                  </label>
                  <label className="check">Susun
                    <select className="fld fld-sm" style={{ width: 'auto' }} value={cfg.sort} onChange={(e) => set({ sort: e.target.value })}>
                      <option value="label">Label (A–Z)</option><option value="value_desc">Nilai menurun</option><option value="value_asc">Nilai menaik</option>
                    </select>
                  </label>
                  <span style={{ flex: 1 }} />
                  <button className="btn btn-ghost btn-sm" onClick={() => setCfg(EMPTY)}><i className="ti ti-eraser"></i> Set semula</button>
                </div>
                <details style={{ borderTop: '1px solid var(--border)' }}>
                  <summary style={{ padding: '10px 18px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: 'var(--muted)' }}><i className="ti ti-filter"></i> Penapis ({cfg.filters.length})</summary>
                  <div className="pb" style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 0 }}>
                    <FilterEditor columns={columns} filters={cfg.filters} onChange={(filters) => set({ filters })} />
                  </div>
                </details>
              </div>

              <div className="panel">
                <div className="ph">
                  <h2><i className="ti ti-table"></i> {result ? title : 'Hasil'} {busy && <i className="ti ti-loader-2 spin" style={{ color: 'var(--muted)' }}></i>}</h2>
                  {result && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => setShowSql(!showSql)}><i className="ti ti-code"></i> SQL</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => downloadCsv(result, title)}><i className="ti ti-file-type-csv"></i> CSV</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => downloadXlsx(result, title)}><i className="ti ti-file-spreadsheet"></i> Excel</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setModal('save')}><i className="ti ti-database-plus"></i> Simpan set data</button>
                      <Link className="btn btn-ghost btn-sm" to={`/admin/analisis/visualisasi?dataset=${ds.id}&x=${encodeURIComponent(cfg.rows[0] || cfg.cols)}${cfg.values[0] ? `&y=${encodeURIComponent(cfg.values[0].column)}&agg=${cfg.values[0].agg}` : ''}${cfg.cols && cfg.rows[0] ? `&series=${encodeURIComponent(cfg.cols)}` : ''}`}><i className="ti ti-chart-bar"></i> Carta</Link>
                      <button className="btn btn-primary btn-sm" onClick={() => setModal('report')}><i className="ti ti-file-plus"></i> Ke Laporan</button>
                    </div>
                  )}
                </div>
                {showSql && result?.sql && <div className="sql-peek" style={{ borderRadius: 0 }}>{result.sql.replace(/\n\s+/g, '\n  ')}</div>}
                {result ? (
                  <>
                    {result.truncatedCols > 0 && <div className="note warn" style={{ margin: '10px 16px' }}>Terlalu banyak nilai lajur — {result.truncatedCols} lajur tidak dipaparkan. Gunakan penapis atau tukar dimensi lajur.</div>}
                    <DataTable data={result} highlightTotal={result.hasTotalRow} />
                  </>
                ) : (
                  <div className="empty"><i className="ti ti-arrows-move"></i><p>{busy || 'Seret sekurang-kurangnya satu lajur ke Baris atau Lajur.'}</p></div>
                )}
              </div>

              {findings.length > 0 && (
                <div className="panel">
                  <div className="ph"><h2><i className="ti ti-bulb"></i> Penemuan Automatik</h2></div>
                  <div className="pb"><Findings items={findings} /></div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <AddToReportModal open={modal === 'report'} onClose={() => setModal(null)}
        blocks={result ? [
          { type: 'table', title, caption: `Sumber: ${ds?.name}`, columns: result.columns, rows: result.rows.slice(0, 1000) },
          ...(findings.length ? [{ type: 'findings', title: 'Penemuan', items: findings }] : []),
        ] : []}
        onDone={(r) => setMsg({ type: 'ok', text: <>Ditambah ke laporan "{r.title}". <Link to={`/admin/analisis/laporan/${r.id}`}>Buka laporan</Link></> })} />
      <SaveDatasetModal open={modal === 'save'} onClose={() => setModal(null)} onSave={saveAsDataset} defaultName={title} />
    </Shell>
  );
}

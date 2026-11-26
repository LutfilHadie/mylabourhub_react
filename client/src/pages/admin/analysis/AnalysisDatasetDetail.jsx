import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../../api/client.js';
import { Alert, Modal, fmtNum } from '../../../components/admin/ui.jsx';
import { AddToReportModal, DataTable, Findings, VisBadge, typeIcon, when } from '../../../analysis/components/common.jsx';
import { ensureDataset, qi, runSql } from '../../../analysis/engines/duckdb.js';
import { fmtBytes, profileTable } from '../../../analysis/lib/datasets.js';
import { fmt, fmtCol, profileFindings } from '../../../analysis/lib/findings.js';
import { downloadCsv, downloadXlsx } from '../../../analysis/lib/exporters.js';
import Shell from './Shell.jsx';

export default function AnalysisDatasetDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ds, setDs] = useState(null);
  const [profile, setProfile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState('Memuatkan set data…');
  const [modal, setModal] = useState(null);

  const load = useCallback(async () => {
    setLoading('Memuatkan set data…');
    try {
      const d = (await api.get(`/admin/analysis/datasets/${id}`)).dataset;
      setDs(d);
      setLoading('Memuat turun & memproses data dalam pelayar…');
      await ensureDataset(d);
      const p = await profileTable(d.alias);
      setProfile(p);
      setPreview(await runSql(`SELECT * FROM ${qi(d.alias)} LIMIT 500`));
      // keep the server metadata in sync with what DuckDB detected
      if (d.canEdit && (d.rowCount !== p.rows || d.columns.length !== p.columns.length)) {
        api.put(`/admin/analysis/datasets/${d.id}`, { rowCount: p.rows, columns: p.columns.map(({ name, type }) => ({ name, type })) }).catch(() => {});
      }
    } catch (e) { setMsg({ type: 'err', text: e.message }); } finally { setLoading(''); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const exportAll = async (kind) => {
    const all = await runSql(`SELECT * FROM ${qi(ds.alias)}`);
    if (kind === 'csv') downloadCsv(all, ds.name); else await downloadXlsx(all, ds.name);
  };
  const profileData = profile && {
    columns: ['Lajur', 'Jenis', 'Unik (anggaran)', '% Hilang', 'Min', 'Q1', 'Median', 'Purata', 'Q3', 'Maks', 'Sisihan Piawai'].map((name, i) => ({ name, type: i > 1 ? 'number' : 'text' })),
    rows: profile.columns.map((c) => [c.name, c.dbType, c.unique, c.nullPct, c.type === 'number' ? c.min : null, c.q25, c.median, c.mean, c.q75, c.type === 'number' ? c.max : null, c.std]),
  };
  const findings = profileFindings(profile);

  return (
    <Shell tab="datasets" title={ds?.name || 'Set Data'} heading={ds?.name || 'Set Data'} sub={ds?.description || 'Profil dan pratonton set data.'}
      actions={ds && <>
        <Link to={`/admin/analisis/jadual?dataset=${ds.id}`} className="btn btn-ghost"><i className="ti ti-table"></i> Tabulasi</Link>
        <Link to={`/admin/analisis/visualisasi?dataset=${ds.id}`} className="btn btn-ghost"><i className="ti ti-chart-bar"></i> Carta</Link>
        <Link to={`/admin/analisis/kueri?dataset=${ds.id}`} className="btn btn-primary"><i className="ti ti-terminal-2"></i> Kueri</Link>
      </>}>
      <Alert msg={msg} />
      <div><Link to="/admin/analisis" className="btn btn-ghost btn-sm"><i className="ti ti-arrow-left"></i> Semua set data</Link></div>
      {ds && (
        <div className="panel">
          <div className="ph">
            <h2><i className="ti ti-info-circle"></i> Maklumat Set Data</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button className="btn btn-ghost btn-sm" disabled={!profile} onClick={() => exportAll('csv')}><i className="ti ti-file-type-csv"></i> CSV</button>
              <button className="btn btn-ghost btn-sm" disabled={!profile} onClick={() => exportAll('xlsx')}><i className="ti ti-file-spreadsheet"></i> Excel</button>
              <button className="btn btn-ghost btn-sm" disabled={!profile} onClick={() => setModal('report')}><i className="ti ti-file-plus"></i> Profil ke Laporan</button>
              {ds.canEdit && <button className="btn btn-ghost btn-sm" onClick={() => setModal('edit')}><i className="ti ti-pencil"></i> Edit</button>}
            </div>
          </div>
          <div className="kpi-strip">
            {[
              ['Nama jadual', <code key="a" style={{ fontSize: 14 }}>{ds.alias}</code>],
              ['Baris', fmtNum(profile?.rows ?? ds.rowCount)],
              ['Lajur', profile?.columns.length ?? ds.columns.length],
              ['Saiz', fmtBytes(ds.sizeBytes)],
              ['Pemilik', ds.ownerName || '—'],
              ['Dikemaskini', when(ds.updatedAt)],
              ['Akses', <VisBadge key="v" v={ds.visibility} />],
            ].map(([k, v]) => <div className="kpi" key={k}><div className="k-lbl">{k}</div><div className="k-val" style={{ fontSize: 15 }}>{v}</div></div>)}
          </div>
        </div>
      )}

      {loading && <div className="panel"><div className="loading-box"><i className="ti ti-loader-2 spin"></i> {loading}</div></div>}

      {profile && (
        <div className="two-col">
          <div className="panel">
            <div className="ph"><h2><i className="ti ti-bulb"></i> Penemuan Automatik</h2></div>
            <div className="pb"><Findings items={findings} /></div>
          </div>
          <div className="panel">
            <div className="ph"><h2><i className="ti ti-columns"></i> Lajur</h2></div>
            <div className="pb" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {profile.columns.map((c) => (
                <span key={c.name} className="chip" title={`${c.dbType} · ${fmt(c.nullPct)}% hilang`}><i className={'ti ' + typeIcon(c.type)}></i> {c.name}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {profileData && (
        <div className="panel">
          <div className="ph"><h2><i className="ti ti-report-search"></i> Profil Lajur</h2></div>
          <div className="dt-wrap">
            <table className="dt">
              <thead><tr>{profileData.columns.map((c) => <th key={c.name}>{c.name}</th>)}</tr></thead>
              <tbody>
                {profile.columns.map((c) => (
                  <tr key={c.name}>
                    <td><i className={'ti ' + typeIcon(c.type)}></i> <b>{c.name}</b></td>
                    <td><span className="cell-mono">{c.dbType}</span></td>
                    <td className="num">{fmt(c.unique)}</td>
                    <td><span className="prof-bar"><span style={{ width: `${Math.min(100, c.nullPct)}%` }}></span></span>{fmt(c.nullPct)}%</td>
                    {[c.min, c.q25, c.median, c.mean, c.q75, c.max, c.std].map((v, i) => (
                      <td key={i} className={typeof v === 'number' ? 'num' : v == null ? 'null' : ''}>{v == null ? '—' : typeof v === 'number' ? fmtCol(v, c.name) : String(v).slice(0, 24)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {preview && (
        <div className="panel">
          <div className="ph"><h2><i className="ti ti-table"></i> Pratonton Data</h2><span className="pager-info">500 baris pertama</span></div>
          <DataTable data={preview} />
        </div>
      )}

      <AddToReportModal open={modal === 'report'} onClose={() => setModal(null)}
        blocks={profileData ? [
          { type: 'heading', level: 2, text: `Profil Set Data: ${ds.name}` },
          { type: 'findings', title: 'Penemuan automatik', items: findings },
          { type: 'table', title: `Profil lajur — ${ds.name}`, ...profileData },
        ] : []}
        onDone={(r) => setMsg({ type: 'ok', text: <>Ditambah ke laporan "{r.title}". <Link to={`/admin/analisis/laporan/${r.id}`}>Buka laporan</Link></> })} />

      <Modal open={modal === 'edit'} onClose={() => setModal(null)}>
        <h3><i className="ti ti-pencil"></i> Edit Set Data</h3>
        {ds && (
          <form className="form-stack" key={ds.updatedAt} onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            try { const r = await api.put(`/admin/analysis/datasets/${ds.id}`, f); setMsg({ type: 'ok', text: r.message }); setModal(null); load(); } catch (x) { setMsg({ type: 'err', text: x.message }); setModal(null); }
          }}>
            <div className="form-group"><label>Nama *</label><input name="name" defaultValue={ds.name} required /></div>
            <div className="form-group"><label>Nama jadual</label><input name="alias" defaultValue={ds.alias} /><span className="form-hint">Kueri & kod yang disimpan menggunakan nama lama perlu dikemaskini jika anda menukarnya.</span></div>
            <div className="form-group"><label>Keterangan</label><textarea name="description" rows={3} defaultValue={ds.description || ''} /></div>
            <div className="form-group"><label>Akses</label>
              <select name="visibility" defaultValue={ds.visibility}><option value="private">Peribadi</option><option value="shared">Dikongsi (semua admin)</option></select>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Batal</button>
              <button className="btn btn-primary"><i className="ti ti-check"></i> Simpan</button>
            </div>
          </form>
        )}
      </Modal>
      {!ds && !loading && <div className="empty"><i className="ti ti-database-off"></i><p>Set data tidak dijumpai.</p><button className="btn btn-ghost" onClick={() => navigate('/admin/analisis')}>Kembali</button></div>}
    </Shell>
  );
}

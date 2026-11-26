import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../../api/client.js';
import { Alert, Modal, fmtNum } from '../../../components/admin/ui.jsx';
import { VisBadge, when } from '../../../analysis/components/common.jsx';
import Shell from './Shell.jsx';

export default function AnalysisReports() {
  const [items, setItems] = useState(null);
  const [msg, setMsg] = useState(null);
  const [modal, setModal] = useState(null);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const load = useCallback(() => api.get('/admin/analysis/reports').then((d) => setItems(d.items)).catch((e) => setMsg({ type: 'err', text: e.message })), []);
  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const blocks = [
        { id: 'b1', type: 'heading', level: 2, text: 'Pengenalan' },
        { id: 'b2', type: 'text', text: '' },
        { id: 'b3', type: 'heading', level: 2, text: 'Penemuan Utama' },
        { id: 'b4', type: 'heading', level: 2, text: 'Kesimpulan' },
        { id: 'b5', type: 'text', text: '' },
      ];
      const r = await api.post('/admin/analysis/reports', { title: f.title, summary: f.summary, visibility: f.visibility, blocks: f.template === 'blank' ? [] : blocks });
      navigate(`/admin/analisis/laporan/${r.id}`);
    } catch (x) { setModal(null); setMsg({ type: 'err', text: x.message }); }
  };
  const shown = (items || []).filter((r) => !q || r.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <Shell tab="reports" title="Laporan" heading="Laporan Analisis" sub="Susun penemuan, jadual dan carta menjadi laporan. Tambah naratif AI dan eksport ke PDF atau Word."
      actions={<button className="btn btn-primary" onClick={() => setModal('new')}><i className="ti ti-plus"></i> Laporan Baharu</button>}>
      <Alert msg={msg} />
      <div className="panel">
        <div className="ph">
          <h2><i className="ti ti-report-analytics"></i> Senarai Laporan <span className="badge b-blue">{fmtNum(items?.length)}</span></h2>
          <div className="search-wrap"><i className="ti ti-search"></i><input placeholder="Cari laporan…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        {items === null ? <div className="loading-box"><i className="ti ti-loader-2 spin"></i> Memuatkan…</div>
          : shown.length === 0 ? (
            <div className="empty"><i className="ti ti-report-off"></i><p>{q ? 'Tiada laporan sepadan.' : 'Belum ada laporan. Cipta laporan, kemudian tambah jadual dan carta dari halaman Tabulasi, Visualisasi atau Konsol Kueri.'}</p>
              {!q && <button className="btn btn-primary" onClick={() => setModal('new')}><i className="ti ti-plus"></i> Laporan Baharu</button>}</div>
          ) : (
            <div className="gallery">
              {shown.map((r) => (
                <div className="g-card" key={r.id}>
                  <div className="g-body">
                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <div className="ds-ic" style={{ background: 'var(--amber-bg)', color: 'var(--amber)' }}><i className="ti ti-file-analytics"></i></div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Link to={`/admin/analisis/laporan/${r.id}`} className="ds-name">{r.title}</Link>
                        <div className="g-sub">{r.ownerName || '—'} · {when(r.updatedAt)}</div>
                      </div>
                    </div>
                    {r.summary && <div className="ds-desc">{r.summary}</div>}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className={'badge ' + (r.status === 'siap' ? 'b-green' : 'b-amber')}>{r.status === 'siap' ? 'Siap' : 'Draf'}</span>
                      <span className="badge b-gray">{r.blockCount} blok</span>
                      <VisBadge v={r.visibility} />
                    </div>
                  </div>
                  <div className="g-actions">
                    <Link to={`/admin/analisis/laporan/${r.id}`} className="btn btn-ghost btn-sm"><i className={'ti ' + (r.canEdit ? 'ti-pencil' : 'ti-eye')}></i> {r.canEdit ? 'Sunting' : 'Lihat'}</Link>
                    {r.canEdit && <button className="btn btn-danger btn-sm" onClick={() => setModal({ del: r })}><i className="ti ti-trash"></i></button>}
                  </div>
                </div>
              ))}
            </div>
          )}
      </div>

      <Modal open={modal === 'new'} onClose={() => setModal(null)}>
        <h3><i className="ti ti-file-plus"></i> Laporan Baharu</h3>
        <form className="form-stack" onSubmit={create} key={String(modal)}>
          <div className="form-group"><label>Tajuk *</label><input name="title" required autoFocus placeholder="cth: Analisis Pasaran Buruh Suku Ketiga 2026" /></div>
          <div className="form-group"><label>Ringkasan (pilihan)</label><textarea name="summary" rows={2} /></div>
          <div className="form-row">
            <div className="form-group"><label>Templat</label>
              <select name="template" defaultValue="standard"><option value="standard">Standard (Pengenalan, Penemuan, Kesimpulan)</option><option value="blank">Kosong</option></select>
            </div>
            <div className="form-group"><label>Akses</label>
              <select name="visibility" defaultValue="private"><option value="private">Peribadi</option><option value="shared">Dikongsi (semua admin)</option></select>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Batal</button>
            <button className="btn btn-primary"><i className="ti ti-check"></i> Cipta</button>
          </div>
        </form>
      </Modal>
      <Modal open={!!modal?.del} onClose={() => setModal(null)} className="modal confirm-modal">
        <h3><i className="ti ti-trash"></i> Padam Laporan?</h3>
        <p>Laporan "<strong>{modal?.del?.title}</strong>" akan dipadam. Tindakan ini tidak boleh dibatalkan.</p>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={() => setModal(null)}>Batal</button>
          <button className="btn btn-danger" onClick={async () => { try { const r = await api.del(`/admin/analysis/reports/${modal.del.id}`); setMsg({ type: 'ok', text: r.message }); } catch (e) { setMsg({ type: 'err', text: e.message }); } setModal(null); load(); }}><i className="ti ti-trash"></i> Padam</button>
        </div>
      </Modal>
    </Shell>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, formToObject } from '../../api/client.js';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import AdminLayout from '../../components/admin/AdminLayout.jsx';
import { Alert, Modal, Pager, dmy, fmtNum } from '../../components/admin/ui.jsx';
import { useDebouncedFilter, FilterChips, chipsFrom } from '../../components/admin/filters.jsx';
import { useRowSelection, SelectAllTick, RowTick, BulkBar, downloadCsv } from '../../components/admin/bulk.jsx';
import css from './AdminTerms.css?inline';

// Converted from admin/admin_terma.php

const TERM_CSV_COLS = [
  ['id_auto', 'ID'], ['term_ms', 'Istilah (BM)'], ['term_en', 'Istilah (EN)'],
  ['definition_ms', 'Definisi (BM)'], ['definition_en', 'Definisi (EN)'],
  ['category', 'Kategori'], ['status', 'Status'], ['publish_at', 'Tarikh Terbit'],
];

const STATUS = {
  aktif: { cls: 'b-green', icon: 'ti-circle-check', label: 'Aktif', next: 'tidak_aktif', nextLabel: 'Nyahaktif' },
  tidak_aktif: { cls: 'b-red', icon: 'ti-eye-off', label: 'Tidak Aktif', next: 'aktif', nextLabel: 'Aktifkan' },
  draf: { cls: 'b-amber', icon: 'ti-pencil', label: 'Draf', next: 'aktif', nextLabel: 'Terbitkan' },
};

function TermForm({ row, categories, onSubmit, onClose, error }) {
  const edit = !!row;
  const d10 = (v) => (v ? String(v).slice(0, 10) : '');
  return (
    <>
      <h3><i className={'ti ' + (edit ? 'ti-pencil' : 'ti-bulb')}></i> {edit ? 'Kemaskini Terma Teknikal' : 'Tambah Terma Teknikal'}</h3>
      {error && <div className="alert alert-err"><i className="ti ti-alert-circle"></i> {error}</div>}
      <form onSubmit={onSubmit}>
        <div className="form-grid-2">
          <div className="form-section-label">Maklumat Istilah</div>
          <div className="form-group">
            <label>Istilah (Bahasa Malaysia)<span>*</span></label>
            <input type="text" name="term_ms" defaultValue={row?.term_ms || ''} placeholder="cth: Kadar Pengangguran" required autoComplete="off" autoFocus />
          </div>
          <div className="form-group">
            <label>Istilah (English)<span>*</span></label>
            <input type="text" name="term_en" defaultValue={row?.term_en || ''} placeholder="e.g. Unemployment Rate" required autoComplete="off" />
          </div>
          <div className="form-group span-2">
            <label>Definisi (Bahasa Malaysia)<span>*</span></label>
            <textarea name="definition_ms" defaultValue={row?.definition_ms || ''} placeholder="Tulis definisi dalam Bahasa Malaysia…" required />
          </div>
          <div className="form-group span-2">
            <label>Definisi (English)<span>*</span></label>
            <textarea name="definition_en" defaultValue={row?.definition_en || ''} placeholder="Write the definition in English…" required />
          </div>
          <hr className="form-divider" />
          <div className="form-section-label">Pengelasan &amp; Penerbitan</div>
          <div className="form-group">
            <label>Kategori</label>
            <input type="text" name="category" defaultValue={row?.category || ''} placeholder="cth: Pasaran Buruh" list="cat-suggestions" autoComplete="off" />
            <datalist id="cat-suggestions">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="form-group">
            <label>Status</label>
            <select name="status" defaultValue={row?.status || 'draf'}>
              <option value="draf">Draf</option>
              <option value="aktif">{edit ? 'Aktif' : 'Aktif (Terbitkan Sekarang)'}</option>
              <option value="tidak_aktif">Tidak Aktif</option>
            </select>
          </div>
          <div className="form-group">
            <label>Tarikh Terbitkan (publish_at)</label>
            <input type="date" name="publish_at" defaultValue={d10(row?.publish_at)} />
          </div>
          <div className="form-group">
            <label>Tarikh Rilis Rujukan (released_date)</label>
            <input type="date" name="released_date" defaultValue={d10(row?.released_date)} />
          </div>
          {edit && (
            <>
              <div className="form-group">
                <label>Dicipta Pada</label>
                <input type="text" value={row.created_at || '—'} readOnly style={{ background: '#f8f8f8', color: 'var(--muted)' }} />
              </div>
              <div className="form-group">
                <label>ID Rekod</label>
                <input type="text" value={'#' + row.id_auto} readOnly style={{ background: '#f8f8f8', color: 'var(--muted)' }} />
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary"><i className="ti ti-check"></i> {edit ? 'Kemaskini' : 'Simpan Terma'}</button>
        </div>
      </form>
    </>
  );
}

export default function AdminTerms() {
  usePageStyles(css, 'AdminTerms');
  useDocumentTitle('Terma Teknikal — MyLabourHub Admin');
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [modal, setModal] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [reload, setReload] = useState(0);
  const f = { q: params.get('q') || '', cat: params.get('cat') || '', status: params.get('status') || '' };
  const page = Number(params.get('p') || 1);

  useEffect(() => {
    let alive = true;
    api.get('/admin/terms', { ...f, p: page }).then((d) => alive && setData(d)).catch((err) => alive && setMsg({ type: 'err', text: err.message }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.q, f.cat, f.status, page, reload]);

  const closeModal = useCallback(() => setModal(null), []);
  const done = (res) => { setMsg({ type: 'ok', text: res.message }); setModal(null); setReload((r) => r + 1); };

  const submit = async (e) => {
    e.preventDefault();
    const body = formToObject(e.currentTarget);
    try {
      done(modal?.row ? await api.put(`/admin/terms/${modal.row.id_auto}`, body) : await api.post('/admin/terms', body));
    } catch (err) {
      // keep the modal open with the typed values, like the PHP version did on validation errors
      setModal((m) => (m ? { ...m, error: err.message } : m));
    }
  };
  const toggle = async (row, to) => {
    try { done(await api.patch(`/admin/terms/${row.id_auto}/status`, { to_status: to })); } catch (err) { setMsg({ type: 'err', text: err.message }); }
  };
  const remove = async () => {
    try { done(await api.del(`/admin/terms/${modal.row.id_auto}`)); } catch (err) { setMsg({ type: 'err', text: err.message }); setModal(null); }
  };
  /** Change a filter: always back to page 1, and no history entry per keystroke. */
  const applyFilter = useCallback((patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    next.delete('p');
    setParams(next, { replace: true });
  }, [params, setParams]);

  const [draftQ, setDraftQ] = useDebouncedFilter(f.q, (v) => applyFilter({ q: v }));

  const STATUS_LABEL = { aktif: 'Aktif', draf: 'Draf', tidak_aktif: 'Tidak Aktif' };
  const chips = chipsFrom([
    { key: 'q', value: f.q, label: `Cari: "${f.q}"` },
    { key: 'cat', value: f.cat },
    { key: 'status', value: f.status, label: STATUS_LABEL[f.status] || f.status },
  ]);
  const anyFilter = chips.length > 0;

  // ── Bulk selection ────────────────────────────────────────────────────────
  const { selected, toggle: toggleRow, setMany, clear: clearSelection } =
    useRowSelection(`${page}|${f.q}|${f.cat}|${f.status}`);
  const [bulkBusy, setBulkBusy] = useState(false);

  const runBulkStatus = async (value) => {
    setBulkBusy(true);
    try {
      const res = await api.post('/admin/terms/bulk', { ids: [...selected], value });
      setMsg({ type: res.changed ? 'ok' : 'err', text: res.message });
      clearSelection();
      setReload((r) => r + 1);
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBulkBusy(false);
    }
  };
  const s = data?.stats || {};
  const offset = data ? (data.page - 1) * data.per : 0;
  const pageIds = (data?.list || []).map((r) => r.id_auto);
  const chosen = (data?.list || []).filter((r) => selected.has(r.id_auto));

  const metric = (to, active, bg, color, icon, num, label) => (
    <Link to={to} className={'metric-card' + (active ? ' mc-active' : '')}>
      <div className="metric-top"><div className="metric-ic" style={{ background: bg, color }}><i className={'ti ' + icon}></i></div></div>
      <div><div className="metric-num" style={{ color }}>{fmtNum(num)}</div><div className="metric-lbl">{label}</div></div>
    </Link>
  );

  return (
    <AdminLayout
      title="Terma Teknikal"
      active="terma"
      actions={<button className="btn btn-primary" onClick={() => setModal({ kind: 'form', row: null })}><i className="ti ti-plus"></i> Tambah Terma</button>}
    >
      <div className="page-header">
        <div>
          <h1>Terma &amp; Definisi Teknikal</h1>
          <p>Urus kesemua istilah dan definisi yang dipaparkan di laman web.</p>
        </div>
      </div>

      <Alert msg={msg} />

      <div className="metric-grid">
        {metric('/admin/terma', !f.status, 'var(--blue-bg)', 'var(--blue)', 'ti-bulb', s.total, 'Jumlah Terma')}
        {metric('/admin/terma?status=aktif', f.status === 'aktif', 'var(--green-bg)', 'var(--green)', 'ti-circle-check', s.aktif, 'Aktif (Diterbitkan)')}
        {metric('/admin/terma?status=draf', f.status === 'draf', 'var(--amber-bg)', 'var(--amber)', 'ti-pencil', s.draf, 'Draf')}
        {metric('/admin/terma?status=tidak_aktif', f.status === 'tidak_aktif', 'var(--red-bg)', 'var(--red)', 'ti-eye-off', s.tidak_aktif, 'Tidak Aktif')}
      </div>

      <div className="panel">
        <div className="ph">
          <h2>
            <i className="ti ti-list"></i> Senarai Terma
            {anyFilter && <span className="badge b-amber" style={{ fontSize: '11px', marginLeft: '2px' }}>Ditapis</span>}
          </h2>
          <form className="filter-bar" onSubmit={(e) => e.preventDefault()}>
            <div className="search-wrap">
              <i className="ti ti-search"></i>
              <input
                type="search" placeholder="Cari istilah atau definisi…" autoComplete="off"
                value={draftQ} onChange={(e) => setDraftQ(e.target.value)}
              />
            </div>
            {(data?.categories || []).length > 0 && (
              <select className="filter-select" value={f.cat} onChange={(e) => applyFilter({ cat: e.target.value })}>
                <option value="">Semua Kategori</option>
                {data.categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            <select className="filter-select" value={f.status} onChange={(e) => applyFilter({ status: e.target.value })}>
              <option value="">Semua Status</option>
              <option value="aktif">Aktif</option><option value="draf">Draf</option><option value="tidak_aktif">Tidak Aktif</option>
            </select>
          </form>
          <FilterChips
            chips={chips}
            onRemove={(c) => applyFilter({ [c.key]: '' })}
            onClear={() => setParams({})}
          />
        </div>

        {data && data.list.length === 0 ? (
          <div className="empty">
            <i className="ti ti-book-off"></i>
            <p>{anyFilter ? 'Tiada terma ditemui untuk carian / tapisan tersebut.' : 'Tiada terma lagi. Tambah terma pertama anda!'}</p>
          </div>
        ) : (
          <>
            <BulkBar count={chosen.length} onClear={clearSelection}>
              <button type="button" className="btn btn-primary btn-sm" disabled={bulkBusy} onClick={() => runBulkStatus('aktif')}>
                <i className="ti ti-circle-check"></i> Aktifkan
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy} onClick={() => runBulkStatus('draf')}>
                <i className="ti ti-pencil"></i> Jadikan Draf
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy} onClick={() => runBulkStatus('tidak_aktif')}>
                <i className="ti ti-eye-off"></i> Tidak Aktif
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy} onClick={() => downloadCsv(chosen, TERM_CSV_COLS, 'terma-teknikal')}>
                <i className="ti ti-file-spreadsheet"></i> Eksport CSV
              </button>
            </BulkBar>
            <div style={{ overflowX: 'auto' }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th style={{ width: '32px' }}><SelectAllTick ids={pageIds} selected={selected} setMany={setMany} /></th><th style={{ width: '44px' }}>#</th><th>Istilah</th><th>Definisi</th><th>Kategori</th><th>Status</th><th>Tarikh Terbit</th><th className="th-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.list || []).map((t, i) => {
                    const st = STATUS[t.status] || STATUS.draf;
                    const pub = t.publish_at || t.released_date;
                    const open = !!expanded[t.id_auto];
                    return (
                      <tr key={t.id_auto} className={selected.has(t.id_auto) ? 'row-selected' : undefined}>
                        <td><RowTick id={t.id_auto} selected={selected} toggle={toggleRow} label={`Pilih ${t.term_ms}`} /></td>
                        <td style={{ color: 'var(--muted)', fontSize: '12px' }}>{offset + i + 1}</td>
                        <td style={{ minWidth: '150px' }}>
                          <div className="term-ms">{t.term_ms}</div>
                          <div className="term-en">{t.term_en}</div>
                        </td>
                        <td style={{ minWidth: '260px', maxWidth: '360px' }}>
                          <div className={'def-ms' + (open ? '' : ' def-clamp')} style={open ? { WebkitLineClamp: 'unset' } : undefined}>{t.definition_ms}</div>
                          {(t.definition_ms || '').length > 100 && (
                            <button className="expand-toggle" onClick={() => setExpanded((x) => ({ ...x, [t.id_auto]: !open }))}>
                              <i className={'ti ' + (open ? 'ti-chevron-up' : 'ti-chevron-down')} style={{ fontSize: '11px' }}></i> {open ? 'Tutup' : 'Baca selanjutnya'}
                            </button>
                          )}
                        </td>
                        <td>
                          {t.category
                            ? <span className="cat-chip"><i className="ti ti-folder" style={{ fontSize: '11px' }}></i> {t.category}</span>
                            : <span style={{ color: 'var(--muted)', fontSize: '12px' }}>—</span>}
                        </td>
                        <td>
                          <button type="button" className="status-btn" title={'Klik untuk ' + st.nextLabel} onClick={() => toggle(t, st.next)}>
                            <span className={'badge ' + st.cls}><i className={'ti ' + st.icon}></i> {st.label}</span>
                          </button>
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>{pub ? dmy(pub) : '—'}</td>
                        <td className="td-right">
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                            <button className="btn btn-ghost btn-sm" title="Lihat / Kemaskini" onClick={() => setModal({ kind: 'form', row: t })}><i className="ti ti-pencil"></i> Edit</button>
                            <button className="btn btn-danger btn-sm" title="Padam" onClick={() => setModal({ kind: 'del', row: t })}><i className="ti ti-trash"></i></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {data && data.total > 0 && (
              <div style={{ padding: '14px 18px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                <span className="pager-info">Menunjukkan {fmtNum(offset + 1)}–{fmtNum(Math.min(offset + data.per, data.total))} daripada {fmtNum(data.total)} terma</span>
                <Pager page={data.page} pages={data.pages} onPage={(p) => { const n = new URLSearchParams(params); n.set('p', p); setParams(n); }} />
              </div>
            )}
          </>
        )}
      </div>

      <Modal open={modal?.kind === 'form'} onClose={closeModal} id={modal?.row ? 'modal-edit' : 'modal-add'}>
        {modal?.kind === 'form' && <TermForm row={modal.row} categories={data?.categories || []} onSubmit={submit} onClose={closeModal} error={modal.error} />}
      </Modal>
      <Modal open={modal?.kind === 'del'} onClose={closeModal} className="modal confirm-modal" id="modal-delete">
        <h3><i className="ti ti-trash"></i> Padam Terma?</h3>
        <p id="del-msg">Anda akan memadam terma "<strong>{modal?.row?.term_ms}</strong>". Tindakan ini tidak boleh dibatalkan.</p>
        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={closeModal}>Batal</button>
          <button type="button" className="btn btn-danger" onClick={remove}><i className="ti ti-trash"></i> Ya, Padam</button>
        </div>
      </Modal>
    </AdminLayout>
  );
}

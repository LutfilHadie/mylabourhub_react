import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, formToObject } from '../../api/client.js';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import AdminLayout from '../../components/admin/AdminLayout.jsx';
import { Alert, Modal, Pager, dmy, fmtNum } from '../../components/admin/ui.jsx';
import { useDebouncedFilter, FilterChips, chipsFrom } from '../../components/admin/filters.jsx';
import { useRowSelection, SelectAllTick, RowTick, BulkBar, downloadCsv } from '../../components/admin/bulk.jsx';
import css from './AdminMedia.css?inline';

// Converted from admin/admin_media.php (Kenyataan Media + Liputan Media)

const YEARS = (() => { const out = []; for (let y = new Date().getFullYear(); y >= 2000; y--) out.push(y); return out; })();
const THIS_YEAR = new Date().getFullYear();
const STATUS = {
  aktif: { cls: 'b-green', label: 'Aktif', icon: 'ti-circle-check', next: 'tidak_aktif' },
  tidak_aktif: { cls: 'b-red', label: 'Tidak Aktif', icon: 'ti-eye-off', next: 'aktif' },
  draf: { cls: 'b-amber', label: 'Draf', icon: 'ti-pencil', next: 'aktif' },
};
const MEDIA_CSV_COLS = [
  ['id_auto', 'ID'], ['tajuk', 'Tajuk'], ['sumber', 'Sumber'], ['tema', 'Tema'],
  ['tahun', 'Tahun'], ['status', 'Status'], ['tarikh_keluar', 'Tarikh Keluar'], ['link', 'Pautan'],
];

const JENIS = { akhbar: 'Akhbar', portal: 'Portal', tv: 'TV', radio: 'Radio', majalah: 'Majalah', lain: 'Lain' };
const JENIS_FULL = { ...JENIS, lain: 'Lain-lain' };
const JENIS_ICON = { akhbar: 'newspaper', portal: 'world-www', tv: 'device-tv', radio: 'broadcast', majalah: 'book', lain: 'dots' };
const SENTIMEN = { positif: ['sen-positif', 'ti-mood-happy'], negatif: ['sen-negatif', 'ti-mood-sad'], neutral: ['sen-neutral', 'ti-mood-neutral'] };
const ucfirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

function StatusToggle({ row, onToggle }) {
  const s = STATUS[row.status] || STATUS.draf;
  return (
    <button type="button" className="stoggle" title="Klik untuk tukar status" onClick={() => onToggle(row, s.next)}>
      <span className={'badge ' + s.cls}><i className={'ti ' + s.icon}></i> {s.label}</span>
    </button>
  );
}

function KenyataanForm({ row, temaOpts, onSubmit, onClose }) {
  const editing = !!row;
  return (
    <>
      <h3><i className="ti ti-speakerphone"></i> <span id="mk-title">{editing ? 'Kemaskini Kenyataan Media' : 'Tambah Kenyataan Media'}</span></h3>
      <form onSubmit={onSubmit}>
        <div className="fg2">
          <div className="fsec">Maklumat Kenyataan</div>
          <div className="fg sp2"><label>Tajuk <span>*</span></label><input type="text" name="tajuk" defaultValue={row?.tajuk || ''} placeholder="Tajuk kenyataan media…" required autoFocus /></div>
          <div className="fg">
            <label>Tema</label>
            <input type="text" name="tema" defaultValue={row?.tema || ''} placeholder="cth: Pasaran Buruh" list="mk-tema-dl" autoComplete="off" />
            <datalist id="mk-tema-dl">{temaOpts.map((t) => <option key={t} value={t} />)}</datalist>
          </div>
          <div className="fg"><label>Sumber</label><input type="text" name="sumber" defaultValue={row?.sumber || ''} placeholder="cth: DOSM Malaysia" /></div>
          <div className="fg"><label>Tahun</label><select name="tahun" defaultValue={row?.tahun || THIS_YEAR}>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select></div>
          <div className="fg"><label>Tarikh Keluar</label><input type="date" name="tarikh_keluar" defaultValue={row?.tarikh_keluar ? String(row.tarikh_keluar).slice(0, 10) : ''} /></div>
          <hr className="fdivider" /><div className="fsec">Pautan &amp; Penerbitan</div>
          <div className="fg sp2"><label>URL Pautan</label><input type="url" name="link" defaultValue={row?.link || ''} placeholder="https://…" /></div>
          <div className="fg sp2"><label>Pautan / Laluan PDF</label><input type="text" name="file_pdf" defaultValue={row?.file_pdf || ''} placeholder="https://… atau /uploads/fail.pdf" /></div>
          <div className="fg sp2"><label>Ringkasan / Sinopsis</label><textarea name="ringkasan" defaultValue={row?.ringkasan || ''} placeholder="Ringkasan kandungan…" /></div>
          <div className="fg">
            <label>Status</label>
            <select name="status" defaultValue={row?.status || 'draf'}>
              <option value="draf">Draf</option><option value="aktif">Aktif (Terbitkan)</option><option value="tidak_aktif">Tidak Aktif</option>
            </select>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary"><i className="ti ti-check"></i> <span>{editing ? 'Kemaskini' : 'Simpan Kenyataan'}</span></button>
        </div>
      </form>
    </>
  );
}

function LiputanForm({ row, temaOpts, onSubmit, onClose }) {
  const editing = !!row;
  return (
    <>
      <h3><i className="ti ti-news"></i> <span id="ml-title">{editing ? 'Kemaskini Liputan Media' : 'Tambah Liputan Media'}</span></h3>
      <form onSubmit={onSubmit}>
        <div className="fg2">
          <div className="fsec">Maklumat Artikel</div>
          <div className="fg sp2"><label>Tajuk Artikel <span>*</span></label><input type="text" name="tajuk" defaultValue={row?.tajuk || ''} placeholder="Tajuk artikel liputan…" required autoFocus /></div>
          <div className="fg"><label>Sumber / Nama Media <span>*</span></label><input type="text" name="sumber" defaultValue={row?.sumber || ''} placeholder="cth: Berita Harian" required /></div>
          <div className="fg">
            <label>Tema</label>
            <input type="text" name="tema" defaultValue={row?.tema || ''} placeholder="cth: Guna Tenaga" list="ml-tema-dl" autoComplete="off" />
            <datalist id="ml-tema-dl">{temaOpts.map((t) => <option key={t} value={t} />)}</datalist>
          </div>
          <div className="fg">
            <label>Jenis Media</label>
            <select name="jenis_media" defaultValue={row?.jenis_media || 'portal'}>
              <option value="akhbar">Akhbar</option><option value="portal">Portal Berita</option><option value="tv">TV</option>
              <option value="radio">Radio</option><option value="majalah">Majalah</option><option value="lain">Lain-lain</option>
            </select>
          </div>
          <div className="fg">
            <label>Bahasa</label>
            <select name="bahasa" defaultValue={row?.bahasa || 'melayu'}>
              <option value="melayu">Bahasa Melayu</option><option value="inggeris">Inggeris</option><option value="cina">Cina</option><option value="lain">Lain-lain</option>
            </select>
          </div>
          <hr className="fdivider" /><div className="fsec">Analisis &amp; Penerbitan</div>
          <div className="fg">
            <label>Sentimen Liputan</label>
            <select name="sentimen" defaultValue={row?.sentimen || 'neutral'}>
              <option value="positif">Positif</option><option value="neutral">Neutral</option><option value="negatif">Negatif</option>
            </select>
          </div>
          <div className="fg"><label>Kekerapan Sebutan</label><input type="number" name="kekerapan" defaultValue={row?.kekerapan || 1} min="1" /></div>
          <div className="fg"><label>Tahun</label><select name="tahun" defaultValue={row?.tahun || THIS_YEAR}>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select></div>
          <div className="fg"><label>Tarikh Liputan</label><input type="date" name="tarikh_liputan" defaultValue={row?.tarikh_liputan ? String(row.tarikh_liputan).slice(0, 10) : ''} /></div>
          <div className="fg sp2"><label>URL Artikel Asal</label><input type="url" name="link" defaultValue={row?.link || ''} placeholder="https://…" /></div>
          <div className="fg">
            <label>Status</label>
            <select name="status" defaultValue={row?.status || 'draf'}>
              <option value="draf">Draf</option><option value="aktif">Aktif</option><option value="tidak_aktif">Tidak Aktif</option>
            </select>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary"><i className="ti ti-check"></i> <span>{editing ? 'Kemaskini' : 'Simpan Liputan'}</span></button>
        </div>
      </form>
    </>
  );
}

export default function AdminMedia() {
  usePageStyles(css, 'AdminMedia');
  useDocumentTitle('Media & Kenyataan — MyLabourHub Admin');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'liputan' ? 'liputan' : 'kenyataan';
  const k = tab === 'kenyataan';
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [modal, setModal] = useState(null); // {kind:'form', row} | {kind:'del', row}
  const [reload, setReload] = useState(0);

  // filter keys from the PHP version: kq/ktema/… and lq/ltema/…
  const pre = k ? 'k' : 'l';
  const q = { q: params.get(pre + 'q') || '', tema: params.get(pre + 'tema') || '', status: params.get(pre + 'status') || '', tahun: params.get(pre + 'tahun') || '', jenis: k ? '' : (params.get('ljenis') || '') };
  const page = Number(params.get(pre + 'p') || 1);

  useEffect(() => {
    let alive = true;
    api.get(`/admin/media/${tab}`, { ...q, p: page })
      .then((d) => { if (alive) setData(d); })
      .catch((err) => { if (alive) { setData(null); setMsg({ type: 'err', text: err.message }); } });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, page, q.q, q.tema, q.status, q.tahun, q.jenis, reload]);

  const after = (refresh) => (res) => { setMsg({ type: 'ok', text: res.message }); setModal(null); setReload((r) => r + 1); refresh(); };
  const fail = (err) => setMsg({ type: 'err', text: err.message });
  const closeModal = useCallback(() => setModal(null), []);

  const switchTab = (t) => setParams({ tab: t });

  /** Change a filter: always back to page 1, and no history entry per keystroke. */
  const applyFilter = useCallback((patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, v]) => (v ? next.set(key, v) : next.delete(key)));
    next.delete(pre + 'p');
    setParams(next, { replace: true });
  }, [params, setParams, pre]);

  // The two tabs keep separate filter keys, so the draft resets on a switch.
  const [draftQ, setDraftQ] = useDebouncedFilter(
    q.q, (v) => applyFilter({ [pre + 'q']: v }), { resetKey: tab },
  );

  const STATUS_LABEL = { aktif: 'Aktif', draf: 'Draf', tidak_aktif: 'Tidak Aktif' };
  const chips = chipsFrom([
    { key: pre + 'q', value: q.q, label: `Cari: "${q.q}"` },
    { key: pre + 'tema', value: q.tema },
    { key: pre + 'tahun', value: q.tahun, label: `Tahun ${q.tahun}` },
    { key: 'ljenis', value: q.jenis, label: JENIS[q.jenis] || q.jenis },
    { key: pre + 'status', value: q.status, label: STATUS_LABEL[q.status] || q.status },
  ]);
  const anyFilter = chips.length > 0;

  // ── Bulk selection ────────────────────────────────────────────────────────
  const { selected, toggle, setMany, clear: clearSelection } =
    useRowSelection(`${tab}|${page}|${q.q}|${q.tema}|${q.tahun}|${q.jenis}|${q.status}`);
  const [bulkBusy, setBulkBusy] = useState(false);
  const pageIds = (data?.list || []).map((r) => r.id_auto);
  const chosen = (data?.list || []).filter((r) => selected.has(r.id_auto));

  const runBulkStatus = async (value, label, refreshList) => {
    setBulkBusy(true);
    try {
      const res = await api.post(`/admin/media/${encodeURIComponent(tab)}/bulk`, { ids: [...selected], value });
      setMsg({ type: res.changed ? 'ok' : 'err', text: res.message });
      clearSelection();
      setReload((r) => r + 1);
      refreshList?.();
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <AdminLayout
      title={<>Media &amp; Kenyataan</>}
      active="media"
      openNav="media"
      actions={<button className="btn btn-primary" onClick={() => setModal({ kind: 'form', row: null })}><i className="ti ti-plus"></i> <span id="btn-add-label">{k ? 'Tambah Kenyataan' : 'Tambah Liputan'}</span></button>}
    >
      {({ refresh }) => {
        const submitForm = async (e) => {
          e.preventDefault();
          const body = formToObject(e.currentTarget);
          try {
            const res = modal?.row
              ? await api.put(`/admin/media/${tab}/${modal.row.id_auto}`, body)
              : await api.post(`/admin/media/${tab}`, body);
            after(refresh)(res);
          } catch (err) { fail(err); setModal(null); }
        };
        const toggle = async (row, to) => {
          try { after(refresh)(await api.patch(`/admin/media/${tab}/${row.id_auto}/status`, { to_status: to })); } catch (err) { fail(err); }
        };
        const remove = async () => {
          try { after(refresh)(await api.del(`/admin/media/${tab}/${modal.row.id_auto}`)); } catch (err) { fail(err); setModal(null); }
        };
        const s = data?.stats || {};
        const offset = data ? (data.page - 1) * data.per : 0;

        return (
          <>
            <div className="page-header">
              <div>
                <h1>Media &amp; Kenyataan</h1>
                <p>Urus kenyataan media rasmi dan liputan media luar berkaitan MyLabourHub.</p>
              </div>
            </div>

            <Alert msg={msg} />

            <div className="tab-switcher">
              <button className={'tab-sw-btn' + (k ? ' active' : '')} id="tsw-kenyataan" onClick={() => switchTab('kenyataan')}>
                <i className="ti ti-speakerphone"></i> Kenyataan Media <span className="t-badge">{fmtNum(data?.tabTotals?.kenyataan)}</span>
              </button>
              <button className={'tab-sw-btn' + (!k ? ' active' : '')} id="tsw-liputan" onClick={() => switchTab('liputan')}>
                <i className="ti ti-news"></i> Liputan Media <span className="t-badge">{fmtNum(data?.tabTotals?.liputan)}</span>
              </button>
            </div>

            <div className="tab-content active" id={`tab-${tab}`}>
              <div className="metric-grid">
                {k ? (
                  <>
                    <div className="metric-card"><div className="metric-top"><div className="metric-ic" style={{ background: 'var(--blue-bg)', color: 'var(--blue)' }}><i className="ti ti-speakerphone"></i></div></div><div><div className="metric-num" style={{ color: 'var(--blue)' }}>{fmtNum(s.total)}</div><div className="metric-lbl">Jumlah Kenyataan</div></div></div>
                    <div className="metric-card"><div className="metric-top"><div className="metric-ic" style={{ background: 'var(--green-bg)', color: 'var(--green)' }}><i className="ti ti-circle-check"></i></div></div><div><div className="metric-num" style={{ color: 'var(--green)' }}>{fmtNum(s.aktif)}</div><div className="metric-lbl">Aktif / Diterbitkan</div></div></div>
                    <div className="metric-card"><div className="metric-top"><div className="metric-ic" style={{ background: 'var(--amber-bg)', color: 'var(--amber)' }}><i className="ti ti-pencil"></i></div></div><div><div className="metric-num" style={{ color: 'var(--amber)' }}>{fmtNum(s.draf)}</div><div className="metric-lbl">Draf</div></div></div>
                    <div className="metric-card"><div className="metric-top"><div className="metric-ic" style={{ background: 'var(--purple-bg)', color: 'var(--purple)' }}><i className="ti ti-eye"></i></div></div><div><div className="metric-num" style={{ color: 'var(--purple)' }}>{fmtNum(s.hits)}</div><div className="metric-lbl">Jumlah Paparan</div></div></div>
                  </>
                ) : (
                  <>
                    <div className="metric-card"><div className="metric-top"><div className="metric-ic" style={{ background: '#E0F7F4', color: '#0A6B5E' }}><i className="ti ti-news"></i></div></div><div><div className="metric-num" style={{ color: '#0A6B5E' }}>{fmtNum(s.total)}</div><div className="metric-lbl">Jumlah Liputan</div></div></div>
                    <div className="metric-card"><div className="metric-top"><div className="metric-ic" style={{ background: 'var(--green-bg)', color: 'var(--green)' }}><i className="ti ti-circle-check"></i></div></div><div><div className="metric-num" style={{ color: 'var(--green)' }}>{fmtNum(s.aktif)}</div><div className="metric-lbl">Aktif / Disahkan</div></div></div>
                    <div className="metric-card"><div className="metric-top"><div className="metric-ic" style={{ background: 'var(--amber-bg)', color: 'var(--amber)' }}><i className="ti ti-pencil"></i></div></div><div><div className="metric-num" style={{ color: 'var(--amber)' }}>{fmtNum(s.draf)}</div><div className="metric-lbl">Draf</div></div></div>
                    <div className="metric-card"><div className="metric-top"><div className="metric-ic" style={{ background: 'var(--purple-bg)', color: 'var(--purple)' }}><i className="ti ti-repeat"></i></div></div><div><div className="metric-num" style={{ color: 'var(--purple)' }}>{fmtNum(s.kekerapan)}</div><div className="metric-lbl">Jumlah Kekerapan</div></div></div>
                  </>
                )}
              </div>

              {!k && (data?.jenisBreakdown || []).length > 0 && (
                <div className="panel">
                  <div className="ph"><h2><i className="ti ti-category"></i> Pecahan Mengikut Jenis Media</h2></div>
                  <div style={{ padding: '14px 18px' }}>
                    <div className="chip-row">
                      {data.jenisBreakdown.map((jb) => (
                        <div key={jb.jenis_media} className={'chip ' + (JENIS[jb.jenis_media] ? `jm-${jb.jenis_media}` : 'jm-lain')}>
                          <i className={'ti ti-' + (JENIS_ICON[jb.jenis_media] || 'dots')}></i> {JENIS_FULL[jb.jenis_media] || jb.jenis_media} <strong>{fmtNum(jb.c)}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="panel">
                <div className="ph">
                  <h2><i className="ti ti-list"></i> {k ? 'Senarai Kenyataan Media' : 'Senarai Liputan Media'}</h2>
                  <form className="filter-bar" onSubmit={(e) => e.preventDefault()}>
                    <div className="search-wrap"><i className="ti ti-search"></i>
                      <input
                        type="search" placeholder="Cari tajuk / sumber…" autoComplete="off"
                        value={draftQ} onChange={(e) => setDraftQ(e.target.value)}
                      />
                    </div>
                    {(data?.temaOpts || []).length > 0 && (
                      <select className="fsel" value={q.tema} onChange={(e) => applyFilter({ [pre + 'tema']: e.target.value })}>
                        <option value="">Semua Tema</option>
                        {data.temaOpts.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    )}
                    {(data?.tahunOpts || []).length > 0 && (
                      <select className="fsel" value={q.tahun} onChange={(e) => applyFilter({ [pre + 'tahun']: e.target.value })}>
                        <option value="">Semua Tahun</option>
                        {data.tahunOpts.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    )}
                    {!k && (
                      <select className="fsel" value={q.jenis} onChange={(e) => applyFilter({ ljenis: e.target.value })}>
                        <option value="">Semua Jenis</option>
                        {Object.entries(JENIS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    )}
                    <select className="fsel" value={q.status} onChange={(e) => applyFilter({ [pre + 'status']: e.target.value })}>
                      <option value="">Semua Status</option>
                      <option value="aktif">Aktif</option><option value="draf">Draf</option><option value="tidak_aktif">Tidak Aktif</option>
                    </select>
                  </form>
                  <FilterChips
                    chips={chips}
                    onRemove={(c) => applyFilter({ [c.key]: '' })}
                    onClear={() => setParams({ tab })}
                  />
                </div>

                {data && data.list.length === 0 ? (
                  <div className="empty">
                    <i className={'ti ' + (k ? 'ti-speakerphone' : 'ti-news')}></i>
                    <p>{anyFilter ? 'Tiada rekod ditemui.' : (k ? 'Belum ada kenyataan media. Tambah rekod pertama!' : 'Belum ada liputan media. Tambah rekod pertama!')}</p>
                  </div>
                ) : (
                  <>
                  <BulkBar count={chosen.length} onClear={clearSelection}>
                    <button type="button" className="btn btn-primary btn-sm" disabled={bulkBusy}
                      onClick={() => runBulkStatus('aktif', 'Aktifkan', refresh)}>
                      <i className="ti ti-circle-check"></i> Aktifkan
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy}
                      onClick={() => runBulkStatus('draf', 'Jadikan draf', refresh)}>
                      <i className="ti ti-pencil"></i> Jadikan Draf
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy}
                      onClick={() => runBulkStatus('tidak_aktif', 'Nyahaktifkan', refresh)}>
                      <i className="ti ti-eye-off"></i> Tidak Aktif
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={bulkBusy}
                      onClick={() => downloadCsv(chosen, MEDIA_CSV_COLS, tab === 'kenyataan' ? 'kenyataan-media' : 'liputan-media')}>
                      <i className="ti ti-file-spreadsheet"></i> Eksport CSV
                    </button>
                  </BulkBar>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="tbl">
                      <thead>
                        {k ? (
                          <tr><th style={{ width: '32px' }}><SelectAllTick ids={pageIds} selected={selected} setMany={setMany} /></th><th>#</th><th>Tajuk &amp; Sumber</th><th>Tema</th><th>Tahun</th><th>Tarikh Keluar</th><th>Status</th><th>Paparan</th><th className="tr">Tindakan</th></tr>
                        ) : (
                          <tr><th style={{ width: '32px' }}><SelectAllTick ids={pageIds} selected={selected} setMany={setMany} /></th><th>#</th><th>Tajuk &amp; Sumber</th><th>Tema</th><th>Jenis</th><th>Sentimen</th><th>Tahun</th><th style={{ textAlign: 'center' }}>Kekerapan</th><th>Status</th><th className="tr">Tindakan</th></tr>
                        )}
                      </thead>
                      <tbody>
                        {(data?.list || []).map((row, i) => (
                          <tr key={row.id_auto} className={selected.has(row.id_auto) ? 'row-selected' : undefined}>
                            <td><RowTick id={row.id_auto} selected={selected} toggle={toggle} label={`Pilih ${row.tajuk}`} /></td>
                            <td className="vmd" style={{ color: 'var(--muted)', fontSize: '12px' }}>{offset + i + 1}</td>
                            <td style={{ minWidth: '220px', maxWidth: '320px' }}>
                              <div className="cell-tajuk">{row.tajuk}</div>
                              <div className="cell-sumber">
                                <i className={'ti ' + (k ? 'ti-building-newspaper' : 'ti-building')} style={{ fontSize: '11px' }}></i>{' '}
                                {row.link ? <a href={row.link} target="_blank" rel="noreferrer">{row.sumber || row.link}</a> : (row.sumber || '—')}
                                {k && row.file_pdf && <>&nbsp;<a href={row.file_pdf} target="_blank" rel="noreferrer" className="badge b-red" style={{ fontSize: '10px' }}><i className="ti ti-file-type-pdf"></i> PDF</a></>}
                              </div>
                              {k && row.ringkasan && (
                                <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{row.ringkasan}</div>
                              )}
                              {!k && (
                                <div style={{ marginTop: '4px' }}>
                                  <span className="badge b-gray" style={{ fontSize: '10px' }}><i className="ti ti-language" style={{ fontSize: '10px' }}></i> {ucfirst(row.bahasa)}</span>
                                  {row.tarikh_liputan && <span style={{ fontSize: '11px', color: 'var(--muted)', marginLeft: '4px' }}>{dmy(row.tarikh_liputan)}</span>}
                                </div>
                              )}
                            </td>
                            <td className="vmd">{row.tema ? <span className="badge b-blue">{row.tema}</span> : <span style={{ color: 'var(--muted)', fontSize: '12px' }}>—</span>}</td>
                            {k ? (
                              <>
                                <td className="vmd" style={{ fontSize: '13px', fontWeight: 600 }}>{row.tahun}</td>
                                <td className="vmd" style={{ fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>{row.tarikh_keluar ? dmy(row.tarikh_keluar) : '—'}</td>
                                <td className="vmd"><StatusToggle row={row} onToggle={toggle} /></td>
                                <td className="vmd" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--purple)' }}>{fmtNum(row.hits)}</td>
                              </>
                            ) : (
                              <>
                                <td className="vmd"><span className={'badge ' + (JENIS[row.jenis_media] ? `jm-${row.jenis_media}` : 'jm-lain')}>{JENIS[row.jenis_media] || ucfirst(row.jenis_media)}</span></td>
                                <td className="vmd"><span className={'badge ' + (SENTIMEN[row.sentimen] || SENTIMEN.neutral)[0]}><i className={'ti ' + (SENTIMEN[row.sentimen] || SENTIMEN.neutral)[1]}></i> {ucfirst(row.sentimen)}</span></td>
                                <td className="vmd" style={{ fontSize: '13px', fontWeight: 600 }}>{row.tahun}</td>
                                <td className="vmd" style={{ textAlign: 'center', fontSize: '14px', fontWeight: 800, color: 'var(--purple)' }}>{fmtNum(row.kekerapan)}</td>
                                <td className="vmd"><StatusToggle row={row} onToggle={toggle} /></td>
                              </>
                            )}
                            <td className="vmd tr">
                              <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                                <button className="btn btn-ghost btn-sm" onClick={() => setModal({ kind: 'form', row })}><i className="ti ti-pencil"></i> Edit</button>
                                <button className="btn btn-danger btn-sm" onClick={() => setModal({ kind: 'del', row })}><i className="ti ti-trash"></i></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}

                {data && data.total > 0 && (
                  <div style={{ padding: '14px 18px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <span className="pager-info">Menunjukkan {fmtNum(offset + 1)}–{fmtNum(Math.min(offset + data.per, data.total))} daripada {fmtNum(data.total)} rekod</span>
                    <Pager page={data.page} pages={data.pages} onPage={(p) => { const n = new URLSearchParams(params); n.set(pre + 'p', p); setParams(n); }} />
                  </div>
                )}
              </div>
            </div>

            <Modal open={modal?.kind === 'form'} onClose={closeModal} id={k ? 'modal-k' : 'modal-l'}>
              {modal?.kind === 'form' && (k
                ? <KenyataanForm row={modal.row} temaOpts={data?.temaOpts || []} onSubmit={submitForm} onClose={closeModal} />
                : <LiputanForm row={modal.row} temaOpts={data?.temaOpts || []} onSubmit={submitForm} onClose={closeModal} />)}
            </Modal>

            <Modal open={modal?.kind === 'del'} onClose={closeModal} className="modal confirm-modal" id="modal-del">
              <h3><i className="ti ti-trash"></i> Padam Rekod?</h3>
              <p id="del-msg">
                Anda akan memadam {k ? 'kenyataan media' : 'liputan media'} "<strong>{modal?.row?.tajuk}</strong>". Tindakan ini tidak boleh dibatalkan.
              </p>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={closeModal}>Batal</button>
                <button type="button" className="btn btn-danger" onClick={remove}><i className="ti ti-trash"></i> Ya, Padam</button>
              </div>
            </Modal>
          </>
        );
      }}
    </AdminLayout>
  );
}

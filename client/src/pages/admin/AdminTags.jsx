import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, formToObject } from '../../api/client.js';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import AdminLayout from '../../components/admin/AdminLayout.jsx';
import { Alert, Modal, Pager, fmtNum } from '../../components/admin/ui.jsx';
import css from './AdminTags.css?inline';

// Converted from admin/admin_tags.php

export default function AdminTags() {
  usePageStyles(css, 'AdminTags');
  useDocumentTitle('Urus Tags — MyLabourHub Admin');
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [modal, setModal] = useState(null);
  const [reload, setReload] = useState(0);
  const search = params.get('q') || '';
  const page = Number(params.get('p') || 1);

  useEffect(() => {
    let alive = true;
    api.get('/admin/tags', { q: search, p: page }).then((d) => alive && setData(d)).catch((err) => alive && setMsg({ type: 'err', text: err.message }));
    return () => { alive = false; };
  }, [search, page, reload]);

  const closeModal = useCallback(() => setModal(null), []);
  const done = (res) => { setMsg({ type: 'ok', text: res.message }); setModal(null); setReload((r) => r + 1); };

  const submit = async (e) => {
    e.preventDefault();
    const body = formToObject(e.currentTarget);
    try {
      done(modal?.tag ? await api.put(`/admin/tags/${modal.tag.id_tag}`, body) : await api.post('/admin/tags', body));
    } catch (err) {
      setModal((m) => (m ? { ...m, error: err.message } : m));
    }
  };
  const remove = async () => {
    try { done(await api.del(`/admin/tags/${modal.tag.id_tag}`)); } catch (err) { setMsg({ type: 'err', text: err.message }); setModal(null); }
  };

  const s = data?.stats || {};
  const tags = data?.tags || [];
  const maxUse = Math.max(1, ...tags.map((t) => t.usage_count));
  const offset = data ? (data.page - 1) * data.per : 0;

  return (
    <AdminLayout
      title="Urus Tags"
      active="tags"
      actions={<button className="btn btn-primary" onClick={() => setModal({ kind: 'form', tag: null })}><i className="ti ti-plus"></i> Tag Baharu</button>}
    >
      <div className="page-header">
        <div>
          <h1>Urus Tags</h1>
          <p>Tambah, kemaskini dan padam tags yang digunakan merentas semua penerbitan.</p>
        </div>
      </div>

      <Alert msg={msg} />

      <div className="metric-grid">
        {[
          ['#E6F1FB', '#185FA5', 'ti-tags', s.total, 'Jumlah Tag'],
          ['var(--green-bg)', 'var(--green)', 'ti-link', s.links, 'Jumlah Perkaitannya'],
          ['var(--amber-bg)', 'var(--amber)', 'ti-tag', s.used, 'Tag Sedang Digunakan'],
          ['var(--red-bg)', 'var(--red)', 'ti-tag-off', s.unused, 'Tag Tidak Digunakan'],
        ].map(([bg, color, icon, num, label]) => (
          <div className="metric-card" key={label}>
            <div className="metric-top"><div className="metric-ic" style={{ background: bg, color }}><i className={'ti ' + icon}></i></div></div>
            <div><div className="metric-num" style={{ color }}>{fmtNum(num)}</div><div className="metric-lbl">{label}</div></div>
          </div>
        ))}
      </div>

      {(data?.typeBreakdown || []).length > 0 && (
        <div className="panel">
          <div className="ph"><h2><i className="ti ti-category"></i> Penggunaan Mengikut Jenis Item</h2></div>
          <div className="pb">
            <div className="chip-list">
              {data.typeBreakdown.map((tb) => (
                <div className="chip" key={tb.item_type}>
                  <i className="ti ti-file-text" style={{ fontSize: '13px' }}></i> {tb.item_type} <strong>{fmtNum(tb.c)}</strong> kaitan
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="ph">
          <h2>
            <i className="ti ti-list"></i> Senarai Tags
            {search && <span className="badge b-amber" style={{ fontSize: '11px', marginLeft: '4px' }}>Carian: {search}</span>}
          </h2>
          <form
            className="search-bar"
            style={{ gap: '8px' }}
            key={search}
            onSubmit={(e) => { e.preventDefault(); const q = formToObject(e.currentTarget).q; setParams(q ? { q } : {}); }}
          >
            <div className="search-wrap">
              <i className="ti ti-search"></i>
              <input type="text" name="q" placeholder="Cari tag…" defaultValue={search} autoComplete="off" />
            </div>
            <button type="submit" className="btn btn-ghost btn-sm">Cari</button>
            {search && <Link to="/admin/tags" className="btn btn-ghost btn-sm"><i className="ti ti-x"></i> Kosongkan</Link>}
          </form>
        </div>

        {data && tags.length === 0 ? (
          <div className="empty">
            <i className="ti ti-tags-off"></i>
            <p>{search ? 'Tiada tag ditemui untuk carian tersebut.' : 'Tiada tag lagi. Tambah tag pertama anda!'}</p>
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table className="tbl">
                <thead>
                  <tr><th style={{ width: '50px' }}>#</th><th>Nama Tag (BM)</th><th>Nama Tag (EN)</th><th>Penggunaan</th><th>Status</th><th className="th-right">Tindakan</th></tr>
                </thead>
                <tbody>
                  {tags.map((tag, i) => {
                    const use = tag.usage_count;
                    return (
                      <tr key={tag.id_tag}>
                        <td style={{ color: 'var(--muted)', fontSize: '12px' }}>{offset + i + 1}</td>
                        <td><span className="tag-pill tag-pill-ms"><i className="ti ti-tag" style={{ fontSize: '11px' }}></i> {tag.tag_name_ms}</span></td>
                        <td><span className="tag-pill"><i className="ti ti-tag" style={{ fontSize: '11px' }}></i> {tag.tag_name_en}</span></td>
                        <td>
                          <div className="ubar-wrap">
                            <div className="ubar"><div className="ubar-fill" style={{ width: `${Math.round((use / maxUse) * 100)}%` }}></div></div>
                            <span className="unum">{fmtNum(use)}</span>
                          </div>
                        </td>
                        <td>
                          {use > 0
                            ? <span className="badge b-green"><i className="ti ti-circle-check" style={{ fontSize: '11px' }}></i> Aktif</span>
                            : <span className="badge b-gray"><i className="ti ti-circle-dashed" style={{ fontSize: '11px' }}></i> Tiada kaitan</span>}
                        </td>
                        <td className="td-right">
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => setModal({ kind: 'form', tag })}><i className="ti ti-pencil"></i> Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => setModal({ kind: 'del', tag })}><i className="ti ti-trash"></i></button>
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
                <span className="pager-info">
                  Menunjukkan {fmtNum(offset + 1)}–{fmtNum(Math.min(offset + data.per, data.total))} daripada {fmtNum(data.total)} tag {search ? '(carian)' : ''}
                </span>
                <Pager page={data.page} pages={data.pages} onPage={(p) => { const n = new URLSearchParams(params); n.set('p', p); setParams(n); }} />
              </div>
            )}
          </>
        )}
      </div>

      <Modal open={modal?.kind === 'form'} onClose={closeModal} id={modal?.tag ? 'modal-edit' : 'modal-add'}>
        {modal?.kind === 'form' && (
          <>
            <h3><i className={'ti ' + (modal.tag ? 'ti-pencil' : 'ti-tag-plus')}></i> {modal.tag ? 'Kemaskini Tag' : 'Tambah Tag Baharu'}</h3>
            {modal.error && <div className="alert alert-err"><i className="ti ti-alert-circle"></i> {modal.error}</div>}
            <form onSubmit={submit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Nama Tag (Bahasa Malaysia) *</label>
                  <input type="text" name="tag_name_ms" defaultValue={modal.tag?.tag_name_ms || ''} placeholder="cth: tenaga buruh" required autoComplete="off" autoFocus />
                </div>
                <div className="form-group">
                  <label>Nama Tag (English) *</label>
                  <input type="text" name="tag_name_en" defaultValue={modal.tag?.tag_name_en || ''} placeholder="e.g. labour force" required autoComplete="off" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={closeModal}>Batal</button>
                <button type="submit" className="btn btn-primary"><i className="ti ti-check"></i> {modal.tag ? 'Kemaskini' : 'Simpan Tag'}</button>
              </div>
            </form>
          </>
        )}
      </Modal>

      <Modal open={modal?.kind === 'del'} onClose={closeModal} className="modal confirm-modal" id="modal-delete">
        <h3><i className="ti ti-trash"></i> Padam Tag?</h3>
        <p id="delete-msg">
          Anda akan memadam tag "<strong>{modal?.tag?.tag_name_ms}</strong>".
          {modal?.tag?.usage_count > 0
            ? <> Tag ini mempunyai <strong>{modal.tag.usage_count}</strong> kaitan dengan penerbitan dan semua kaitan tersebut akan dipadam juga.</>
            : ' Tag ini tiada kaitan dengan mana-mana penerbitan.'}
          {' '}Tindakan ini tidak boleh dibatalkan.
        </p>
        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={closeModal}>Batal</button>
          <button type="button" className="btn btn-danger" onClick={remove}><i className="ti ti-trash"></i> Ya, Padam</button>
        </div>
      </Modal>
    </AdminLayout>
  );
}

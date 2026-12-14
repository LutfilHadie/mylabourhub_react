import { Fragment, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, formToObject } from '../../api/client.js';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import AdminLayout from '../../components/admin/AdminLayout.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';
import { Modal, Pagination, dmy, fmtNum, hms } from '../../components/admin/ui.jsx';
import { useDebouncedFilter, FilterChips, chipsFrom } from '../../components/admin/filters.jsx';
import css from './AdminLogs.css?inline';

// Converted from admin/admin_logs.php (audit log + user management)

export default function AdminLogs() {
  usePageStyles(css, 'AdminLogs');
  useDocumentTitle('Log Audit & Pengurusan Pengguna — MyLabourHub Admin');
  const { user } = useAuth();
  const isSuper = user?.role === 'superadmin';
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'users' ? 'users' : 'logs';
  const [logs, setLogs] = useState(null);
  const [users, setUsers] = useState(null);
  const [msg, setMsg] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addError, setAddError] = useState('');
  const [resetFor, setResetFor] = useState(null);
  const [reload, setReload] = useState(0);

  const lf = ['f_action', 'f_table', 'f_user', 'f_date_from', 'f_date_to'].reduce((o, k) => ({ ...o, [k]: params.get(k) || '' }), {});
  const lp = Number(params.get('lp') || 1);
  const uSearch = params.get('u_search') || '';
  const up = Number(params.get('up') || 1);

  useEffect(() => {
    if (!isSuper) return;
    api.get('/admin/logs', { ...lf, lp }).then(setLogs).catch((e) => setMsg({ type: 'err', text: e.message }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lf.f_action, lf.f_table, lf.f_user, lf.f_date_from, lf.f_date_to, lp, reload, isSuper]);
  useEffect(() => {
    if (!isSuper) return;
    api.get('/admin/users', { u_search: uSearch, up }).then(setUsers).catch((e) => setMsg({ type: 'err', text: e.message }));
  }, [uSearch, up, reload, isSuper]);

  const setQ = (patch) => {
    const n = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    setParams(n);
  };
  /** Change a log filter: always back to page 1, and no history entry per keystroke. */
  const applyLogFilter = useCallback((patch) => {
    const n = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    n.delete('lp');
    setParams(n, { replace: true });
  }, [params, setParams]);

  const [draftUser, setDraftUser] = useDebouncedFilter(lf.f_user, (v) => applyLogFilter({ f_user: v }));
  const [draftUSearch, setDraftUSearch] = useDebouncedFilter(uSearch, (v) => {
    setParams(v ? { tab: 'users', u_search: v } : { tab: 'users' }, { replace: true });
  });

  const done = (res) => { setMsg({ type: 'ok', text: res.message }); setReload((r) => r + 1); };
  const closeAdd = useCallback(() => { setAddOpen(false); setAddError(''); }, []);

  const addUser = async (e) => {
    e.preventDefault();
    try { done(await api.post('/admin/users', formToObject(e.currentTarget))); closeAdd(); } catch (err) { setAddError(err.message); }
  };
  const delUser = async (u) => {
    if (!window.confirm(`Padam akaun ${u.fullname}? Tindakan ini tidak boleh dibatalkan.`)) return;
    try { done(await api.del(`/admin/users/${u.id}`)); } catch (err) { setMsg({ type: 'err', text: err.message }); }
  };
  const resetPw = async (e, u) => {
    e.preventDefault();
    try { done(await api.post(`/admin/users/${u.id}/reset-password`, formToObject(e.currentTarget))); setResetFor(null); } catch (err) { setMsg({ type: 'err', text: err.message }); }
  };

  const allCats = logs?.allCategories || {};

  const logChips = chipsFrom([
    { key: 'f_action', value: lf.f_action },
    { key: 'f_table', value: lf.f_table, label: allCats[lf.f_table]?.label ?? lf.f_table },
    { key: 'f_user', value: lf.f_user, label: `Pentadbir: "${lf.f_user}"` },
    { key: 'f_date_from', value: lf.f_date_from, label: `Dari ${lf.f_date_from}` },
    { key: 'f_date_to', value: lf.f_date_to, label: `Hingga ${lf.f_date_to}` },
  ]);
  const ac = logs?.actionCounts || {};
  const totalAll = Object.values(ac).reduce((a, b) => a + b, 0);
  const chips = [
    { label: 'Jumlah Log', num: totalAll, ic: 'ti-list-details', bg: '#e6edf5', color: '#0b2540' },
    { label: 'Tambah', num: ac.TAMBAH ?? 0, ic: 'ti-plus', bg: '#E1F5EE', color: '#0F6E56' },
    { label: 'Kemaskini', num: ac.KEMASKINI ?? 0, ic: 'ti-edit', bg: '#E6F1FB', color: '#185FA5' },
    { label: 'Padam', num: ac.PADAM ?? 0, ic: 'ti-trash', bg: '#FCEBEB', color: '#A32D2D' },
  ];

  // The audit log and the account controls are superadmin-only on the server.
  // Say so plainly instead of rendering controls whose every request is refused.
  if (!isSuper) {
    return (
      <AdminLayout title={<>Log Audit &amp; Pengurusan Pengguna</>} active="logs">
        <div className="empty">
          <i className="ti ti-lock"></i>
          <p>Halaman ini hanya untuk akaun Superadmin.</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title={<>Log Audit &amp; Pengurusan Pengguna</>}
      active="logs"
      actions={<button className="btn btn-primary" onClick={() => setAddOpen(true)}><i className="ti ti-user-plus"></i> Tambah Admin</button>}
    >
      <div className="page-header">
        <div>
          <h1>Log Audit &amp; Pengurusan Pengguna</h1>
          <p>Pantau semua aktiviti sistem dan urus akaun pentadbir.</p>
        </div>
      </div>

      {msg?.type === 'ok' && <div className="alert alert-success"><i className="ti ti-circle-check"></i> {msg.text}</div>}
      {msg?.type === 'err' && <div className="alert alert-error"><i className="ti ti-alert-circle"></i> {msg.text}</div>}

      <div className="page-tabs">
        <button className={'page-tab' + (tab === 'logs' ? ' active' : '')} onClick={() => setQ({ tab: 'logs' })}>
          <i className="ti ti-shield-check" style={{ fontSize: '14px', verticalAlign: '-2px' }}></i> Log Jejak Audit
        </button>
        <button className={'page-tab' + (tab === 'users' ? ' active' : '')} onClick={() => setQ({ tab: 'users' })}>
          <i className="ti ti-users" style={{ fontSize: '14px', verticalAlign: '-2px' }}></i> Pengurusan Pengguna
        </button>
      </div>

      {/* ── LOGS ── */}
      <div className={'tab-panel' + (tab === 'logs' ? ' active' : '')} id="tab-logs">
        <div className="stat-strip">
          {chips.map((c) => (
            <div className="stat-chip" key={c.label}>
              <div className="stat-chip-ic" style={{ background: c.bg, color: c.color }}><i className={'ti ' + c.ic}></i></div>
              <div>
                <div className="stat-chip-num" style={{ color: c.color }}>{fmtNum(c.num)}</div>
                <div className="stat-chip-lbl">{c.label}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="panel">
          <div className="ph"><h2><i className="ti ti-filter"></i> Tapis Log</h2></div>
          <div className="pb">
            <form onSubmit={(e) => e.preventDefault()}>
              <div className="filter-bar">
                <div className="filter-group">
                  <label>Tindakan</label>
                  <select className="filter-input" style={{ minWidth: '130px' }} value={lf.f_action} onChange={(e) => applyLogFilter({ f_action: e.target.value })}>
                    <option value="">Semua</option>
                    {(logs?.actionTypes || []).map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div className="filter-group">
                  <label>Modul</label>
                  <select className="filter-input" style={{ minWidth: '160px' }} value={lf.f_table} onChange={(e) => applyLogFilter({ f_table: e.target.value })}>
                    <option value="">Semua</option>
                    {(logs?.tableNames || []).map((t) => <option key={t} value={t}>{allCats[t]?.label ?? t}</option>)}
                  </select>
                </div>
                <div className="filter-group">
                  <label>Pentadbir</label>
                  <input type="search" className="filter-input" placeholder="Nama / e-mel..." value={draftUser} onChange={(e) => setDraftUser(e.target.value)} style={{ minWidth: '170px' }} />
                </div>
                <div className="filter-group">
                  <label>Dari Tarikh</label>
                  <input type="date" className="filter-input" value={lf.f_date_from} onChange={(e) => applyLogFilter({ f_date_from: e.target.value })} />
                </div>
                <div className="filter-group">
                  <label>Hingga Tarikh</label>
                  <input type="date" className="filter-input" value={lf.f_date_to} onChange={(e) => applyLogFilter({ f_date_to: e.target.value })} />
                </div>
              </div>
              <FilterChips
                chips={logChips}
                onRemove={(c) => applyLogFilter({ [c.key]: '' })}
                onClear={() => setParams({ tab: 'logs' })}
              />
            </form>
          </div>
        </div>

        <div className="panel">
          <div className="ph">
            <h2><i className="ti ti-shield-check"></i> Rekod Log Audit</h2>
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{fmtNum(logs?.total)} rekod ditemui</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            {logs && logs.logs.length === 0 ? (
              <div className="empty"><i className="ti ti-clipboard-off"></i><p>Tiada log sepadan dengan tapisan yang dipilih.</p></div>
            ) : (
              <table className="tbl">
                <thead>
                  <tr><th>ID</th><th>Tarikh &amp; Masa</th><th>Pentadbir</th><th>Tindakan</th><th>Modul</th><th>ID Rekod</th><th>Butiran</th></tr>
                </thead>
                <tbody>
                  {(logs?.logs || []).map((log) => {
                    const bc = log.action_type === 'KEMASKINI' ? 'log-kemaskini' : log.action_type === 'PADAM' ? 'log-padam' : 'log-tambah';
                    return (
                      <tr key={log.id_log}>
                        <td style={{ fontSize: '11px', color: 'var(--muted)' }}>#{log.id_log}</td>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '12px', color: 'var(--muted)' }}>{dmy(log.created_at)}<br /><strong style={{ color: 'var(--text)' }}>{hms(log.created_at)}</strong></td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: '13px' }}>{log.fullname ?? `Admin #${log.user_id}`}</div>
                          {log.email && <div style={{ fontSize: '11px', color: 'var(--muted)' }}>{log.email}</div>}
                        </td>
                        <td><span className={'badge ' + bc}>{log.action_type}</span></td>
                        <td><span className="cell-mono">{allCats[log.table_name]?.label ?? log.table_name}</span></td>
                        <td style={{ fontSize: '12px', color: 'var(--muted)', textAlign: 'center' }}>{log.record_id}</td>
                        <td><span className="cell-truncate" style={{ maxWidth: '260px' }} title={log.details}>{log.details}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          {logs && logs.pages > 1 && (
            <div className="pb" style={{ borderTop: '1px solid var(--border)' }}>
              <Pagination page={logs.page} pages={logs.pages} onPage={(p) => setQ({ lp: String(p), tab: 'logs' })} info={<>Halaman {logs.page} / {logs.pages} &nbsp;·&nbsp; {fmtNum(logs.total)} rekod</>} />
            </div>
          )}
        </div>
      </div>

      {/* ── USERS ── */}
      <div className={'tab-panel' + (tab === 'users' ? ' active' : '')} id="tab-users">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <form
            style={{ display: 'flex', gap: '8px', alignItems: 'center' }}
            onSubmit={(e) => e.preventDefault()}
          >
            <input
              type="search" className="filter-input" placeholder="Cari nama, e-mel, agensi..."
              value={draftUSearch} onChange={(e) => setDraftUSearch(e.target.value)}
              style={{ minWidth: '240px' }}
            />
            {uSearch && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setParams({ tab: 'users' })}>
                <i className="ti ti-x"></i> Padam
              </button>
            )}
          </form>
          <button className="btn btn-primary" onClick={() => setAddOpen(true)}><i className="ti ti-user-plus"></i> Tambah Admin</button>
        </div>

        <div className="panel">
          <div className="ph">
            <h2><i className="ti ti-users"></i> Senarai Pentadbir Sistem</h2>
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{fmtNum(users?.total)} akaun</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            {users && users.users.length === 0 ? (
              <div className="empty"><i className="ti ti-users-off"></i><p>Tiada pengguna dijumpai.</p></div>
            ) : (
              <table className="tbl" id="users-table">
                <thead>
                  <tr><th>ID</th><th>Nama Penuh</th><th>E-mel</th><th>No. Tel</th><th>Agensi</th><th>Peranan</th><th>Tarikh Daftar</th><th style={{ textAlign: 'center' }}>Tindakan</th></tr>
                </thead>
                <tbody>
                  {(users?.users || []).map((u) => {
                    const isSelf = Number(u.id) === Number(users.selfId);
                    const sup = u.role === 'superadmin';
                    return (
                      <Fragment key={u.id}>
                        <tr id={`user-row-${u.id}`}>
                          <td style={{ color: 'var(--muted)', fontSize: '11px' }}>#{u.id}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, color: 'white', flexShrink: 0 }}>
                                {String(u.fullname || '').slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{u.fullname}</div>
                                {isSelf && <div style={{ fontSize: '10px', color: 'var(--accent)' }}>• Akaun Anda</div>}
                              </div>
                            </div>
                          </td>
                          <td style={{ fontSize: '12px' }}>{u.email}</td>
                          <td style={{ fontSize: '12px', color: 'var(--muted)' }}>{u.phone || '—'}</td>
                          <td style={{ fontSize: '12px' }}>{u.agency || '—'}</td>
                          <td><span className={'badge ' + (sup ? 'b-navy' : 'b-blue')}><i className={'ti ' + (sup ? 'ti-crown' : 'ti-user')} style={{ fontSize: '11px' }}></i> {u.role ? u.role.charAt(0).toUpperCase() + u.role.slice(1) : ''}</span></td>
                          <td style={{ fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>{dmy(u.created_at)}</td>
                          <td>
                            <div className="row-actions" style={{ justifyContent: 'center' }}>
                              <a href="#" className="action-icon primary" title="Reset Kata Laluan" onClick={(e) => { e.preventDefault(); setResetFor(resetFor === u.id ? null : u.id); }}><i className="ti ti-key"></i></a>
                              {!isSelf ? (
                                <button type="button" className="action-icon danger" title="Padam Akaun" onClick={() => delUser(u)}><i className="ti ti-trash"></i></button>
                              ) : (
                                <span className="action-icon" style={{ opacity: 0.3, cursor: 'not-allowed' }} title="Tidak boleh padam akaun sendiri"><i className="ti ti-trash"></i></span>
                              )}
                            </div>
                          </td>
                        </tr>
                        <tr className={'pw-reset-row' + (resetFor === u.id ? ' open' : '')} id={`pw-row-${u.id}`}>
                          <td colSpan="8">
                            {resetFor === u.id && (
                              <form style={{ display: 'inline' }} onSubmit={(e) => resetPw(e, u)}>
                                <div className="pw-reset-inner">
                                  <i className="ti ti-key" style={{ color: 'var(--accent)', fontSize: '15px' }}></i>
                                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent)' }}>Reset kata laluan untuk <em>{u.fullname}</em>:</span>
                                  <input type="password" name="new_password" className="form-input" placeholder="Kata laluan baharu (min 6 aksara)" required minLength={6} style={{ maxWidth: '260px', padding: '6px 10px' }} />
                                  <button type="submit" className="btn btn-primary btn-sm"><i className="ti ti-check"></i> Tetapkan</button>
                                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setResetFor(null)}>Batal</button>
                                </div>
                              </form>
                            )}
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          {users && users.pages > 1 && (
            <div className="pb" style={{ borderTop: '1px solid var(--border)' }}>
              <Pagination all page={users.page} pages={users.pages} onPage={(p) => setQ({ up: String(p), tab: 'users' })} info={`Halaman ${users.page} / ${users.pages}`} />
            </div>
          )}
        </div>
      </div>

      <Modal open={addOpen} onClose={closeAdd} id="modal-tambah">
        <div className="modal-head">
          <h3><i className="ti ti-user-plus"></i> Tambah Akaun Admin Baharu</h3>
          <button className="modal-close" type="button" onClick={closeAdd}><i className="ti ti-x"></i></button>
        </div>
        <form onSubmit={addUser}>
          <div className="modal-body">
            {addError && <div className="alert alert-error"><i className="ti ti-alert-circle"></i> {addError}</div>}
            <div className="form-group">
              <label>Nama Penuh <span>*</span></label>
              <input type="text" name="fullname" className="form-input" placeholder="cth: Ahmad bin Ali" required />
            </div>
            <div className="form-row">
              <div className="form-group"><label>E-mel <span>*</span></label><input type="email" name="email" className="form-input" placeholder="admin@dosm.gov.my" required /></div>
              <div className="form-group"><label>No. Telefon</label><input type="text" name="phone" className="form-input" placeholder="011-1234567" /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Agensi / Bahagian</label><input type="text" name="agency" className="form-input" placeholder="DOSM" /></div>
              <div className="form-group">
                <label>Peranan <span>*</span></label>
                <select name="role" className="form-input"><option value="admin">Admin</option><option value="superadmin">Superadmin</option></select>
              </div>
            </div>
            <div className="form-group">
              <label>Kata Laluan <span>*</span></label>
              <input type="password" name="password" className="form-input" placeholder="Sekurang-kurangnya 8 aksara" required minLength={6} />
            </div>
          </div>
          <div className="modal-foot">
            <button type="button" className="btn btn-ghost" onClick={closeAdd}>Batal</button>
            <button type="submit" className="btn btn-primary"><i className="ti ti-check"></i> Simpan Akaun</button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}

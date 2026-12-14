import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import CommandPalette from './CommandPalette.jsx';
import ViewMenu from './ViewMenu.jsx';

/**
 * Sidebar + topbar shared by every admin/*.php page.
 * Also loads /api/admin/summary (role, counts for the sidebar badges).
 */
const SummaryContext = createContext(null);
export const useAdmin = () => useContext(SummaryContext);

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

function readNavState(id, forced) {
  if (forced) return true;
  try { return localStorage.getItem('nav-' + id) === '1'; } catch { return false; }
}

/** Groups that start folded: the ones most accounts open rarely. */
const FOLDED_BY_DEFAULT = { sokongan: true, akaun: true };

function readFolded(id) {
  try {
    const v = localStorage.getItem('navgrp-' + id);
    if (v === '0') return false;
    if (v === '1') return true;
  } catch { /* ignore */ }
  return !!FOLDED_BY_DEFAULT[id];
}

function readRail() {
  try { return localStorage.getItem('nav-rail') === '1'; } catch { return false; }
}

/**
 * One section of the sidebar. The label is the control: clicking it folds the
 * section away and the choice is remembered, so a panel that keeps gaining
 * sections stays the height of the screen.
 */
function NavGroup({ id, label, folded, onToggle, children }) {
  return (
    <div className={'nav-group' + (folded ? ' folded' : '')}>
      <button
        type="button"
        className="nav-label nav-label-btn"
        onClick={() => onToggle(id)}
        aria-expanded={!folded}
        aria-controls={`navgrp-${id}`}
        title={label}
      >
        <span className="nav-label-text">{label}</span>
        <i className="ti ti-chevron-down nav-fold-chevron" aria-hidden="true"></i>
      </button>
      <div className="nav-group-body" id={`navgrp-${id}`} hidden={folded}>{children}</div>
    </div>
  );
}

export default function AdminLayout({ title, actions, children, active, openNav, showRolePill = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [summary, setSummary] = useState(null);
  const [open, setOpen] = useState(() => ({
    penerbitan: readNavState('penerbitan', openNav === 'penerbitan'),
    media: readNavState('media', openNav === 'media'),
  }));

  const [folded, setFolded] = useState(() =>
    Object.fromEntries(["utama", "kandungan", "analisis", "sokongan", "pantas", "akaun"].map((g) => [g, readFolded(g)])));
  const toggleGroup = (id) => {
    setFolded((f) => {
      const next = { ...f, [id]: !f[id] };
      try { localStorage.setItem('navgrp-' + id, next[id] ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  };

  // Only the admin panel is themed. The class is what the dark palette in
  // global.css hangs off; index.html sets it before the first paint from the
  // path, and this keeps it right when you move between the panel and the
  // public pages without a reload.
  useEffect(() => {
    document.documentElement.classList.add('admin-area');
    return () => document.documentElement.classList.remove('admin-area');
  }, []);

  // The whole sidebar can also narrow to a rail of icons, for when the table
  // on screen is wider than the window.
  const [rail, setRail] = useState(readRail);
  useEffect(() => {
    document.documentElement.classList.toggle('nav-rail', rail);
    try { localStorage.setItem('nav-rail', rail ? '1' : '0'); } catch { /* ignore */ }
    return () => document.documentElement.classList.remove('nav-rail');
  }, [rail]);

  const refresh = useCallback(() => api.get('/admin/summary').then(setSummary).catch(() => {}), []);
  useEffect(() => { refresh(); }, [refresh]);

  const toggleNav = (id) => {
    setOpen((o) => {
      const next = { ...o, [id]: !o[id] };
      try { localStorage.setItem('nav-' + id, next[id] ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  };

  const doLogout = async (e) => {
    e.preventDefault();
    await logout();
    navigate('/');
  };

  const isSuper = summary?.isSuperadmin ?? user?.role === 'superadmin';
  const managedTheme = summary?.managedTheme || 'Penawaran Buruh';
  const managedUrl = `/admin/penerbitan?tab=penerbitan-dosm&f_tema=${encodeURIComponent(managedTheme)}`;
  const name = summary?.user?.name || user?.name || 'Admin';
  const initials = name.slice(0, 2).toUpperCase();
  const params = new URLSearchParams(location.search);
  const currentTab = params.get('tab');

  // Ctrl+K / ⌘K from anywhere in the panel. Registered on the layout rather
  // than each page, so the shortcut works wherever you are. "/" opens it too,
  // but only when you are not already typing somewhere.
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(input|textarea|select)$/i.test(e.target?.tagName || '')
        || e.target?.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === '[' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setRail((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const ctx = { summary, refresh, isSuper, managedTheme, managedUrl, openPalette: () => setPaletteOpen(true) };

  return (
    <SummaryContext.Provider value={ctx}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="logo-mark">ML</div>
          <div className="brand-text">MyLabourHub <span>Panel Pentadbir</span></div>
          <button
            type="button"
            className="nav-rail-btn"
            onClick={() => setRail((v) => !v)}
            aria-pressed={rail}
            title={rail ? 'Luaskan menu ([)' : 'Kecilkan menu ([)'}
            aria-label={rail ? 'Luaskan menu' : 'Kecilkan menu'}
          >
            <i className={'ti ' + (rail ? 'ti-chevron-right' : 'ti-chevron-left')} aria-hidden="true"></i>
          </button>
        </div>
        <nav>
          <NavGroup id="utama" label="Utama" folded={!rail && folded.utama} onToggle={toggleGroup}>
            <div className="nav-item">
              <Link to="/admin" className={'nav-link' + (active === 'dashboard' ? ' active' : '')}><i className="ti ti-layout-dashboard"></i> Dashboard</Link>
            </div>
            {isSuper && (
              <div className="nav-item">
                <Link to="/admin/log" className={'nav-link' + (active === 'logs' ? ' active' : '')}><i className="ti ti-list-details"></i> Log Audit</Link>
              </div>
            )}
          </NavGroup>

          <NavGroup id="kandungan" label="Kandungan" folded={!rail && folded.kandungan} onToggle={toggleGroup}>
            <div className="nav-item">
              <div className={'nav-link nav-dropdown-toggle' + (open.penerbitan ? ' open' : '')} id="toggle-penerbitan" onClick={() => toggleNav('penerbitan')}>
                <i className="ti ti-books"></i> Penerbitan
                <span className="nav-badge">{fmt(summary?.totalPub)}</span>
                <i className="ti ti-chevron-down chevron"></i>
              </div>
              <div className={'nav-sub' + (open.penerbitan ? ' open' : '')} id="sub-penerbitan">
                {Object.entries(summary?.categories || {}).map(([table, info]) => (
                  <div className="nav-item" key={table}>
                    <Link
                      to={`/admin/penerbitan?tab=${encodeURIComponent(table)}`}
                      className={'nav-link' + (active === 'penerbitan' && (currentTab || 'penerbitan-dosm') === table ? ' active' : '')}
                    >
                      <i className={'ti ' + info.icon}></i> {info.label}
                      <span className="nav-badge">{fmt(summary?.stats?.[table])}</span>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
            <div className="nav-item">
              <div className={'nav-link nav-dropdown-toggle' + (open.media ? ' open' : '')} id="toggle-media" onClick={() => toggleNav('media')}>
                <i className="ti ti-speakerphone"></i> Media &amp; Kenyataan
                <span className="nav-badge">{fmt(summary?.totalMedia)}</span>
                <i className="ti ti-chevron-down chevron"></i>
              </div>
              <div className={'nav-sub' + (open.media ? ' open' : '')} id="sub-media">
                {Object.entries(summary?.mediaCategories || {}).map(([table, info]) => {
                  const tab = table === 'liputan_media' ? 'liputan' : 'kenyataan';
                  return (
                    <div className="nav-item" key={table}>
                      <Link to={`/admin/media?tab=${tab}`} className={'nav-link' + (active === 'media' && (currentTab || 'kenyataan') === tab ? ' active' : '')}>
                        <i className={'ti ' + info.icon}></i> {info.label}
                        <span className="nav-badge">{fmt(summary?.stats?.[table])}</span>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </NavGroup>

          <NavGroup id="analisis" label="Analisis Data" folded={!rail && folded.analisis} onToggle={toggleGroup}>
            {[
              ['datasets', '/admin/analisis', 'ti-database', 'Set Data'],
              ['tabulate', '/admin/analisis/jadual', 'ti-table', 'Tabulasi'],
              ['charts', '/admin/analisis/visualisasi', 'ti-chart-histogram', 'Visualisasi'],
              ['console', '/admin/analisis/kueri', 'ti-terminal-2', 'Konsol Kueri'],
              ['reports', '/admin/analisis/laporan', 'ti-report-analytics', 'Laporan'],
            ].map(([key, to, icon, label]) => (
              <div className="nav-item" key={key}>
                <Link to={to} className={'nav-link' + (active === `analisis-${key}` ? ' active' : '')}><i className={'ti ' + icon}></i> {label}</Link>
              </div>
            ))}
          </NavGroup>

          <NavGroup id="sokongan" label="Sokongan" folded={!rail && folded.sokongan} onToggle={toggleGroup}>
            <div className="nav-item"><Link to="/admin/tags" className={'nav-link' + (active === 'tags' ? ' active' : '')}><i className="ti ti-tags"></i> Urus Tags</Link></div>
            <div className="nav-item"><Link to="/admin/terma" className={'nav-link' + (active === 'terma' ? ' active' : '')}><i className="ti ti-bulb"></i> Terma Teknikal</Link></div>
          </NavGroup>

          <NavGroup id="pantas" label="Tindakan Pantas" folded={!rail && folded.pantas} onToggle={toggleGroup}>
            <div className="nav-item">
              {isSuper ? (
                <Link to="/admin/penerbitan?tambah=1" className="nav-link" style={{ color: '#34d399' }}><i className="ti ti-plus"></i> Tambah Rekod</Link>
              ) : (
                <Link to={managedUrl + '&tambah=1'} className="nav-link" style={{ color: '#34d399' }}><i className="ti ti-briefcase"></i> Tambah Penawaran Buruh</Link>
              )}
            </div>
          </NavGroup>

          <NavGroup id="akaun" label="Akaun" folded={!rail && folded.akaun} onToggle={toggleGroup}>
            <div className="nav-item"><Link to="/admin/akaun" className={'nav-link' + (active === 'akaun' ? ' active' : '')}><i className="ti ti-user-circle"></i> Tetapan Akaun</Link></div>
          </NavGroup>
        </nav>
        <div className="sidebar-footer">
          <div className="nav-item">
            <a href="/log-masuk" onClick={doLogout} className="nav-link" style={{ color: 'rgba(248,113,113,0.75)' }}><i className="ti ti-logout"></i> Log Keluar</a>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <div className="topbar-title">{title}</div>
        <div className="topbar-right">
          <button
            type="button"
            className="cmdk-trigger"
            onClick={() => setPaletteOpen(true)}
            title="Carian pantas (Ctrl+K)"
          >
            <i className="ti ti-search"></i>
            <span>Cari…</span>
            <kbd className="cmdk-kbd">Ctrl K</kbd>
          </button>
          {typeof actions === 'function' ? actions(ctx) : actions}
          <ViewMenu />
          <Link to="/admin/akaun" className="icon-btn" title="Tetapan Akaun"><i className="ti ti-settings"></i></Link>
          <Link to="/admin/akaun" className="avatar-chip">
            <div className="avatar">{initials}</div>
            <span className="avatar-name">{name}</span>
            {showRolePill && (
              <span className={'role-pill ' + (isSuper ? 'role-super' : 'role-admin')}>{isSuper ? 'Superadmin' : 'Admin'}</span>
            )}
          </Link>
        </div>
      </header>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        isSuper={isSuper}
        managedUrl={managedUrl}
        categories={summary?.categories}
        mediaCategories={summary?.mediaCategories}
      />

      <main className="main">
        <div className="page">{typeof children === 'function' ? children(ctx) : children}</div>
      </main>
    </SummaryContext.Provider>
  );
}

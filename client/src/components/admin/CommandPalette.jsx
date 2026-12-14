// Ctrl+K — jump to any page, action or record without walking the sidebar.
//
// Pages and actions are known up front and matched in the browser; records
// come from /admin/search, which looks across publications, media and terms
// at once. Both lists are shown together, pages first, because when you know
// what you want the fastest list is the one you do not have to wait for.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';

const ANALYSIS = [
  ['/admin/analisis', 'ti-database', 'Set Data'],
  ['/admin/analisis/jadual', 'ti-table', 'Tabulasi'],
  ['/admin/analisis/visualisasi', 'ti-chart-histogram', 'Visualisasi'],
  ['/admin/analisis/kueri', 'ti-terminal-2', 'Konsol Kueri'],
  ['/admin/analisis/laporan', 'ti-report-analytics', 'Laporan'],
];

/**
 * Every page and action the palette can reach, for this account.
 *
 * The two category maps come from the dashboard summary rather than a copy of
 * the server's config, so a category added there shows up here without anyone
 * remembering to. Before the summary arrives the palette still lists
 * everything else, which is why this never waits on it.
 */
function buildStatic({ isSuper, managedUrl, categories, mediaCategories }) {
  const nav = [
    { icon: 'ti-layout-dashboard', label: 'Dashboard', url: '/admin' },
    ...Object.entries(categories || {}).map(([table, c]) => ({
      icon: c.icon, label: c.label, group: 'Penerbitan',
      url: `/admin/penerbitan?tab=${encodeURIComponent(table)}`,
    })),
    ...Object.entries(mediaCategories || {}).map(([table, c]) => ({
      icon: c.icon, label: c.label, group: 'Media',
      url: `/admin/media?tab=${table === 'liputan_media' ? 'liputan' : 'kenyataan'}`,
    })),
    { icon: 'ti-bulb', label: 'Terma Teknikal', url: '/admin/terma' },
    { icon: 'ti-tags', label: 'Urus Tags', url: '/admin/tags' },
    ...ANALYSIS.map(([url, icon, label]) => ({ icon, label, group: 'Analisis Data', url })),
    { icon: 'ti-user-circle', label: 'Tetapan Akaun', url: '/admin/akaun' },
    ...(isSuper ? [{ icon: 'ti-list-details', label: 'Log Audit', url: '/admin/log' }] : []),
  ].map((i) => ({ ...i, kind: 'nav' }));

  const actions = [
    {
      icon: 'ti-plus',
      label: isSuper ? 'Tambah Rekod Penerbitan' : 'Tambah Rekod Penawaran Buruh',
      url: isSuper ? '/admin/penerbitan?tambah=1' : `${managedUrl}&tambah=1`,
    },
    { icon: 'ti-bulb', label: 'Tambah Terma Teknikal', url: '/admin/terma?tambah=1' },
    { icon: 'ti-tags', label: 'Tambah Tag', url: '/admin/tags?tambah=1' },
  ].map((i) => ({ ...i, kind: 'action' }));

  return [...nav, ...actions];
}

/** Subsequence match, so "pdosm" finds "Penerbitan DOSM". */
function matches(haystack, needle) {
  const h = haystack.toLowerCase();
  const n = needle.toLowerCase().trim();
  if (!n) return true;
  if (h.includes(n)) return true;
  let i = 0;
  for (const ch of n) {
    if (ch === ' ') continue;
    i = h.indexOf(ch, i);
    if (i === -1) return false;
    i += 1;
  }
  return true;
}

export default function CommandPalette({ open, onClose, isSuper, managedUrl, categories, mediaCategories }) {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const statics = useMemo(
    () => buildStatic({ isSuper, managedUrl, categories, mediaCategories }),
    [isSuper, managedUrl, categories, mediaCategories],
  );

  const shown = useMemo(() => {
    const local = statics.filter((i) => matches(`${i.group || ''} ${i.label}`, term));
    return [...local, ...records.map((r) => ({ ...r, kind: 'record' }))];
  }, [statics, records, term]);

  // Reset whenever the palette is opened.
  useEffect(() => {
    if (!open) return;
    setTerm('');
    setRecords([]);
    setCursor(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  // Look for records, but only once typing pauses and only past two
  // characters — below that the server returns nothing anyway.
  useEffect(() => {
    if (!open) return undefined;
    const t = term.trim();
    if (t.length < 2) { setRecords([]); setLoading(false); return undefined; }
    setLoading(true);
    let cancelled = false;
    const id = window.setTimeout(() => {
      api.get('/admin/search', { q: t })
        .then((d) => { if (!cancelled) setRecords(d.results || []); })
        .catch(() => { if (!cancelled) setRecords([]); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(id); };
  }, [term, open]);

  useEffect(() => { setCursor(0); }, [term]);

  const choose = useCallback((item) => {
    if (!item) return;
    onClose();
    navigate(item.url);
  }, [navigate, onClose]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) {
      e.preventDefault(); setCursor((c) => Math.min(c + 1, shown.length - 1));
    } else if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) {
      e.preventDefault(); setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault(); choose(shown[cursor]);
    } else if (e.key === 'Escape') {
      e.preventDefault(); onClose();
    } else if (e.key === 'Home') {
      e.preventDefault(); setCursor(0);
    } else if (e.key === 'End') {
      e.preventDefault(); setCursor(Math.max(0, shown.length - 1));
    }
  };

  // Keep the highlighted row in view when the arrows walk past the edge.
  useEffect(() => {
    listRef.current?.querySelector('[data-active="1"]')?.scrollIntoView({ block: 'nearest' });
  }, [cursor, shown.length]);

  if (!open) return null;

  const LABEL = { nav: 'Halaman', action: 'Tindakan', record: 'Rekod' };
  let lastKind = null;

  return (
    <div className="cmdk-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Carian pantas">
        <div className="cmdk-input-row">
          <i className="ti ti-search"></i>
          <input
            ref={inputRef}
            className="cmdk-input"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Cari halaman, tindakan atau rekod…"
            aria-label="Cari halaman, tindakan atau rekod"
            autoComplete="off"
          />
          {loading && <i className="ti ti-loader-2 cmdk-spin"></i>}
          <kbd className="cmdk-kbd">Esc</kbd>
        </div>

        <div className="cmdk-list" ref={listRef} role="listbox">
          {shown.length === 0 && (
            <div className="cmdk-empty">
              {loading ? 'Mencari…' : `Tiada padanan untuk "${term}".`}
            </div>
          )}
          {shown.map((item, i) => {
            const head = item.kind !== lastKind ? (lastKind = item.kind) : null;
            return (
              <div key={`${item.kind}-${item.url}-${i}`}>
                {head && <div className="cmdk-group">{LABEL[item.kind]}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={i === cursor}
                  data-active={i === cursor ? '1' : '0'}
                  className={'cmdk-item' + (i === cursor ? ' active' : '')}
                  onMouseMove={() => setCursor(i)}
                  onClick={() => choose(item)}
                >
                  <i className={'ti ' + (item.icon || 'ti-arrow-right')}></i>
                  <span className="cmdk-label">{item.label}</span>
                  {item.type && <span className="cmdk-type">{item.type}</span>}
                  {item.group && <span className="cmdk-type">{item.group}</span>}
                  {item.sub && <span className="cmdk-sub">{item.sub}</span>}
                </button>
              </div>
            );
          })}
        </div>

        <div className="cmdk-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> gerak</span>
          <span><kbd>↵</kbd> buka</span>
          <span><kbd>Esc</kbd> tutup</span>
        </div>
      </div>
    </div>
  );
}

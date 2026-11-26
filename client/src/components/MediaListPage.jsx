import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';
import SiteHeader from './SiteHeader.jsx';
import SiteFooter from './SiteFooter.jsx';
import BackToTop from './BackToTop.jsx';

/**
 * Shared logic of liputan_media.php and kenyataan_media.php:
 * sidebar (theme → frequency), page size, year filter, paging and the list.
 *
 * config = {
 *   kind: 'liputan' | 'kenyataan',
 *   loadData: () => Promise<array>,
 *   menu: [{ id, bm, en, items: [{ bm, en }] }],
 *   titleBm / titleEn, sourceSearch (bool), ellipsisPaging (bool),
 *   extraMenu (ReactNode rendered under the groups)
 * }
 */
const KEKERAPAN_EN = {
  Tahunan: 'Annual',
  'Suku Tahunan': 'Quarterly',
  Bulanan: 'Monthly',
  'Bulanan & Suku Tahunan': 'Monthly & Quarterly',
};
const TEMA_EN = {
  'Penawaran Buruh': 'Labour Supply',
  'Permintaan Buruh': 'Labour Demand',
  'Produktiviti Buruh': 'Labour Productivity',
  Siswazah: 'Graduates',
  'Kos Buruh': 'Labour Cost',
  'Lain-Lain': 'Others',
};
const titleCase = (s) => String(s).toLowerCase().split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

function pageList(total, current, ellipsis) {
  if (total <= 1) return [];
  if (!ellipsis) return Array.from({ length: total }, (_, i) => i + 1);
  // liputan_media.php: at most 5 buttons with "..."
  let start; let end;
  if (total <= 5) { start = 1; end = total; }
  else if (current <= 3) { start = 1; end = 4; }
  else if (current + 2 >= total) { start = total - 3; end = total; }
  else { start = current - 1; end = current + 1; }
  const out = [];
  if (start > 1) { out.push(1); if (start > 2) out.push('…'); }
  for (let i = start; i <= end; i++) out.push(i);
  if (end < total) { if (end < total - 1) out.push('…'); out.push(total); }
  return out;
}

export default function MediaListPage({ config }) {
  const { t, isEn } = useLang();
  const [data, setData] = useState([]);
  const [group, setGroup] = useState(config.menu[0].id);
  const [openGroup, setOpenGroup] = useState(config.menu[0].id);
  const [kekerapan, setKekerapan] = useState(config.menu[0].items[0].bm);
  const [tahun, setTahun] = useState('Semua');
  const [sumber, setSumber] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 768);
  const titleRef = useRef(null);

  useEffect(() => {
    let alive = true;
    config.loadData().then((rows) => { if (alive) setData(rows.filter(Boolean)); });
    return () => { alive = false; };
  }, [config]);

  const tema = config.menu.find((g) => g.id === group)?.temaKey ?? '';

  const years = useMemo(() => {
    const set = new Set(data.map((d) => String(d.tahun ?? '')).filter((y) => /^\d{4}$/.test(y)));
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [data]);

  const filtered = useMemo(() => data.filter((item) => {
    const itemTema = (item.tema || item['tema '] || '').trim();
    const matchTema = itemTema.toLowerCase() === tema.toLowerCase();
    const matchKek = String(item.kekerapan || '').toLowerCase() === kekerapan.toLowerCase();
    const matchTahun = tahun === 'Semua' || String(item.tahun) === tahun;
    const src = (item.sumber || 'Jabatan Perangkaan Malaysia').toLowerCase();
    const matchSumber = !config.sourceSearch || src.includes(sumber.toLowerCase().trim());
    return matchTema && matchKek && matchTahun && matchSumber;
  }), [data, tema, kekerapan, tahun, sumber, config.sourceSearch]);

  const totalPages = Math.ceil(filtered.length / rowsPerPage);
  const pageData = filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage);

  const choose = (groupId, kek) => {
    setGroup(groupId);
    setOpenGroup(groupId);
    setKekerapan(kek);
    setPage(1);
    if (window.innerWidth <= 768) setCollapsed(true);
  };

  const goPage = (p) => {
    setPage(p);
    if (titleRef.current) window.scrollTo({ top: titleRef.current.offsetTop - 100, behavior: 'smooth' });
  };

  const displayTema = isEn ? (TEMA_EN[tema] || tema) : tema;
  const displayKek = isEn ? (KEKERAPAN_EN[kekerapan] || kekerapan) : kekerapan;
  const label = t(config.titleBm, config.titleEn);
  const sep = <span className="breadcrumb-separator" style={{ margin: '0 8px', color: '#333' }}>&gt;</span>;

  const sourceOf = (item) => {
    const s = item.sumber || 'Jabatan Perangkaan Malaysia';
    if (config.kind === 'kenyataan' && isEn && s === 'Jabatan Perangkaan Malaysia') return 'Department of Statistics Malaysia';
    return s;
  };
  const freqOf = (item) => {
    if (config.kind === 'kenyataan') {
      if (!isEn) return item.kekerapan;
      return ({ 'Suku Tahunan': 'Quarterly', Tahunan: 'Yearly', Bulanan: 'Monthly', Khas: 'Special' })[item.kekerapan] || item.kekerapan;
    }
    return displayKek;
  };

  return (
    <>
      <SiteHeader search={config.kind === 'liputan' ? { id: 'sourceFilter', placeholder: t('Cari di sini', 'Search here') } : { id: 'sourceFilter', placeholder: t('Cari di sini...', 'Search here...') }} />
      <div className="main-dashboard">
        <aside className={'sidebar-left' + (collapsed ? ' collapsed' : '')}>
          <div className="sidebar-header">
            <button id="toggleSidebar" className="toggle-btn-inner" onClick={() => setCollapsed((c) => !c)}>☰</button>
          </div>

          {config.menu.map((g) => (
            <Fragment key={g.id}>
              <div
                className={'menu-item' + (openGroup === g.id ? ' active' : '')}
                onClick={() => setOpenGroup((o) => (o === g.id ? null : g.id))}
              >
                {config.kind === 'kenyataan'
                  ? (<><span className="lang-txt">{t(g.bm, g.en)}</span> <span className="arrow">▼</span></>)
                  : <span>{t(g.bm, g.en)} ▼</span>}
              </div>
              <ul className="sub-menu" id={`dropdown-${g.id}`} style={{ display: openGroup === g.id ? 'block' : 'none' }}>
                {g.items.map((it) => {
                  const active = group === g.id && kekerapan === it.bm;
                  return (
                    <li
                      key={it.bm}
                      onClick={() => choose(g.id, it.bm)}
                      style={{ color: active ? 'white' : '#cbd5e0', fontWeight: active ? 'bold' : 'normal', backgroundColor: active ? '#1a4a70' : 'transparent' }}
                    >
                      {config.kind === 'kenyataan' ? <span className="lang-txt">{t(it.bm, it.en)}</span> : t(it.bm, it.en)}
                    </li>
                  );
                })}
              </ul>
            </Fragment>
          ))}

          {config.kind === 'liputan' && (
            <Link to="/liputan-media/keratan-akhbar" style={{ textDecoration: 'none' }}>
              <div className="menu-item" style={{ borderTop: '2px solid rgba(255,255,255,0.2)' }}>
                <span>NEWSPAPER CUTTING</span>
              </div>
            </Link>
          )}
        </aside>

        <main className="content-center">
          <div className="breadcrumb" id="breadcrumb-text">
            {t('KOMUNIKASI', 'COMMUNICATION')} {sep}{' '}
            {config.kind === 'kenyataan' ? label.toUpperCase() : label} {sep}{' '}
            {config.kind === 'kenyataan' ? displayTema.toUpperCase() : displayTema} {sep}{' '}
            {config.kind === 'kenyataan' ? displayKek.toUpperCase() : displayKek}
          </div>

          <div className="powerbi-container">
            <div className="content-card">
              <h2 id="dynamic-title" ref={titleRef} style={{ color: '#0b3557', marginBottom: '15px' }}>
                {label}: {titleCase(displayTema)} ({titleCase(displayKek)})
              </h2>

              <div className="pagination-controls">
                <div className="filter-row" style={{ display: 'flex', gap: config.kind === 'kenyataan' ? '15px' : '20px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div className="input-item" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label style={{ fontSize: '11px', fontWeight: 'bold' }}>{t('Paparan:', config.kind === 'kenyataan' ? 'Display:' : 'Show:')}</label>{' '}
                    <select id="pageSize" value={rowsPerPage} onChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(1); }} style={{ fontSize: '11px', padding: '4px' }}>
                      <option value="5">5</option>
                      <option value="10">10</option>
                      <option value="20">20</option>
                    </select>
                  </div>
                  <div className="input-item" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label style={{ fontSize: '11px', fontWeight: 'bold' }}>{t('Tahun:', 'Year:')}</label>{' '}
                    <select id="yearFilter" value={tahun} onChange={(e) => { setTahun(e.target.value); setPage(1); }} style={{ fontSize: '11px', padding: '4px' }}>
                      <option value="Semua">{t('Semua Tahun', 'All Years')}</option>
                      {years.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                  </div>
                  {config.sourceSearch && (
                    <div className="input-item" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label style={{ fontSize: '11px', fontWeight: 'bold' }}>{t('Cari Akhbar:', 'Search Newspaper:')}</label>{' '}
                      <input
                        type="text"
                        id="akhbarFilter"
                        value={sumber}
                        placeholder={t('Contoh: Berita Harian', 'e.g. News Times')}
                        onChange={(e) => { setSumber(e.target.value); setPage(1); }}
                        style={{ fontSize: '11px', padding: '4px', border: '1px solid #ccc', borderRadius: '4px', width: '150px', outline: 'none' }}
                      />
                    </div>
                  )}
                </div>
                <div id="pagination-numbers">
                  {pageList(totalPages, page, config.ellipsisPaging).map((p, i) => (
                    p === '…'
                      ? <span key={`e${i}`} className="pagination-ellipsis" style={{ margin: '0 5px' }}>...</span>
                      : <button key={p} className={p === page ? 'page-btn active-page' : 'page-btn'} onClick={() => goPage(p)}>{p}</button>
                  ))}
                </div>
              </div>

              <div className="media-list" id="media-list-container">
                {pageData.length === 0 && (
                  <p style={{ padding: '20px', color: '#666' }}>
                    {config.kind === 'kenyataan'
                      ? t('Tiada kenyataan media ditemui.', 'No media statements found.')
                      : t('Tiada liputan media ditemui.', 'No media coverage found.')}
                  </p>
                )}
                {pageData.map((item, i) => (
                  <div className="media-item" key={`${item.link}-${i}`}>
                    <div className="date-badge">
                      {String(item.tahun).split(' ').map((part, j) => <Fragment key={j}>{j > 0 && <br />}{part}</Fragment>)}
                    </div>
                    <div className="media-text">
                      <a href={item.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                        <h4>{item.tajuk}</h4>
                      </a>
                      <p>{t('Sumber:', 'Source:')} {sourceOf(item)} • {freqOf(item)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
      <BackToTop />
      <SiteFooter />
    </>
  );
}

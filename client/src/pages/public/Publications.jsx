import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import { api } from '../../api/client.js';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import NotFound from './NotFound.jsx';
import { PublicationCard } from '../../components/PublicationCards.jsx';
import {
  getBreadcrumbText, getFilterLabel, getMonthName, getQuarterName, getSearchText, getTemaName, pageTranslations,
} from '../../data/publicationI18n.js';
import {
  CATEGORIES_WITH_FREQUENCY, PAGE_SIZE, TYPE_ORDER, mapItem, pageWindow, sortByRelease, themeMapFor,
} from '../../utils/publications.js';
import css from './Publications.css?inline';

/*
 * The penerbitan/*.php pages were not in the upload, but their script
 * (assets/js/new_penerbitan-dosm.js), stylesheet (assets/new_main-penerbitan.css)
 * and translations (assets/js/new_i18n.js) were. This page rebuilds them from
 * those files. One component serves every category:
 *   /penerbitan/penerbitan-dosm | infografik | newsletter | kertas-kajian | piawaian-klasifikasi
 */
const VALID = ['penerbitan-dosm', 'infografik', 'newsletter', 'kertas-kajian', 'piawaian-klasifikasi'];
const PILL_ICONS = { '': 'fas fa-layer-group', annually: 'far fa-calendar', quarterly: 'fas fa-chart-pie', monthly: 'far fa-calendar-alt', timeseries: 'fas fa-chart-line' };

export default function Publications() {
  const { category } = useParams();
  if (!VALID.includes(category)) return <NotFound />;
  return <PublicationsPage key={category} category={category} />;
}

function PublicationsPage({ category }) {
  const { langCode, setLang } = useLang();
  const lang = langCode; // 'ms' | 'en'
  usePageStyles(css, 'Publications');
  useDocumentTitle(`${getBreadcrumbText(category, 'ms')} - MyLabourHub`);

  const [params, setParams] = useSearchParams();
  const [all, setAll] = useState(null); // null = loading
  const [error, setError] = useState(false);
  const [tema, setTema] = useState(params.get('tema') || '');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState({ type: '', year: '', period: '' });
  const [applied, setApplied] = useState({ type: '', year: '', period: '' });
  const [page, setPage] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const searchRef = useRef(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  const themeMap = themeMapFor(category);
  const showFrequency = CATEGORIES_WITH_FREQUENCY.includes(category);

  // ?lang=en|ms used by the old pages
  useEffect(() => {
    const l = params.get('lang');
    if (l === 'en' || l === 'ms') setLang(l === 'en' ? 'en' : 'bm');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load data (was get_data.php?category=…)
  useEffect(() => {
    let alive = true;
    api.get('/data', { category })
      .then((rows) => { if (alive) setAll(rows.map((r) => mapItem(r, category))); })
      .catch(() => { if (alive) { setAll([]); setError(true); } });
    return () => { alive = false; };
  }, [category]);

  // Themes that actually have data
  const availableThemes = useMemo(() => {
    if (!all) return [];
    const slugs = Object.keys(themeMap);
    return slugs.filter((slug) => all.some((item) => themeMap[slug].toLowerCase().trim() === item.theme.toLowerCase().trim()));
  }, [all, themeMap]);

  // Default theme
  useEffect(() => {
    if (!all || availableThemes.includes(tema)) return;
    let next = availableThemes[0] || '';
    if (category === 'newsletter' && availableThemes.includes('mbls')) next = 'mbls';
    else if (availableThemes.includes('penawaran-buruh')) next = 'penawaran-buruh';
    setTema(next);
  }, [all, availableThemes, tema, category]);

  // Keep ?tema= in the URL
  useEffect(() => {
    if (tema && params.get('tema') !== tema) setParams({ tema }, { replace: true });
  }, [tema, params, setParams]);

  const themeData = useMemo(() => {
    const target = themeMap[tema];
    return all && target ? all.filter((i) => i.theme === target) : [];
  }, [all, tema, themeMap]);

  const availableTypes = useMemo(() => [...new Set(themeData.map((c) => c.type).filter(Boolean))], [themeData]);

  const yearOptions = useMemo(() => {
    const data = draft.type ? themeData.filter((c) => c.type === draft.type) : themeData;
    const years = [...new Set(data.map((c) => String(c.year)).filter((y) => y && y !== '0'))];
    return years.sort((a, b) => String(b).localeCompare(String(a), undefined, { numeric: true }));
  }, [themeData, draft.type]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    const { type, year, period } = applied;
    return sortByRelease(themeData.filter((card) => {
      const typeMatch = !type || card.type === type;
      const yearMatch = !year || String(card.year) === String(year);
      const periodMatch = !period
        || (type === 'quarterly' && String(card.quarter) === String(period))
        || (type === 'monthly' && String(card.month) === String(period));
      const title = (lang === 'en' ? card.title_en : card.title_ms).toLowerCase();
      const searchMatch = !q || title.includes(q) || card.tags.some((tg) => String(tg).toLowerCase().includes(q));
      return typeMatch && yearMatch && periodMatch && searchMatch;
    }));
  }, [themeData, applied, query, lang]);

  const total = filtered.length;
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const start = (page - 1) * PAGE_SIZE;
  const pageData = filtered.slice(start, start + PAGE_SIZE);

  // Changing theme resets search & filters (applyThemeFilter)
  const chooseTema = (slug) => {
    setTema(slug);
    setQuery('');
    setDraft({ type: '', year: '', period: '' });
    setApplied({ type: '', year: '', period: '' });
    setPage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.innerWidth <= 768) setTimeout(() => setMobileSidebar(false), 300);
  };

  // "/" focuses the search box
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Close the filter menu when clicking elsewhere
  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target) && !triggerRef.current?.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const [hitsOverride, setHitsOverride] = useState({});
  const onHit = useCallback((id, n) => setHitsOverride((h) => ({ ...h, [id]: n })), []);

  const pickType = (val) => setDraft({ type: val, year: '', period: '' });
  const applyFilters = () => { setApplied(draft); setPage(1); setMenuOpen(false); };
  const resetFilters = () => {
    const empty = { type: '', year: '', period: '' };
    setDraft(empty); setApplied(empty); setPage(1); setMenuOpen(false);
  };

  const showPeriod = draft.type === 'quarterly' || draft.type === 'monthly';
  const activeFilterCount = ['type', 'year', 'period'].filter((k) => applied[k]).length;
  const f = pageTranslations.filter[lang] || pageTranslations.filter.ms;
  const dr = pageTranslations.dataRequest[lang] || pageTranslations.dataRequest.ms;
  const mob = pageTranslations.mobile[lang] || pageTranslations.mobile.ms;
  const pillText = { '': f.pillAll, annually: f.pillAnnually, quarterly: f.pillQuarterly, monthly: f.pillMonthly, timeseries: f.pillTimeseries };

  return (
    <>
      <SiteHeader />
      <div className="main-dashboard">
        <div id="sidebar-overlay" className={'sidebar-overlay' + (mobileSidebar ? ' active' : '')} onClick={() => setMobileSidebar(false)} />
        <aside className={'sidebar-left' + (collapsed ? ' collapsed' : '') + (mobileSidebar ? ' active' : '')}>
          <div className="sidebar-header">
            <h3>{getFilterLabel('TEMA', lang)}</h3>
            <button id="toggleSidebar" className="toggle-btn-inner" onClick={() => setCollapsed((c) => !c)}>{collapsed ? '☰' : '✕'}</button>
          </div>
          <ul className="sidebar-menu">
            {Object.keys(themeMap).filter((slug) => availableThemes.includes(slug)).map((slug) => (
              <li key={slug} data-tema={slug} className={slug === tema ? 'active' : ''} onClick={() => chooseTema(slug)}>
                {getTemaName(slug, lang)}
              </li>
            ))}
          </ul>
        </aside>

        <main className={'content-center' + (collapsed ? ' expanded' : '')}>
          <div className="breadcrumb">
            <span id="breadcrumb-p1">{getBreadcrumbText('PENERBITAN', lang)}</span>
            <span className="breadcrumb-separator"> &gt; </span>
            <span id="breadcrumb-p2">{getBreadcrumbText(category, lang)}</span>
            <span className="breadcrumb-separator"> &gt; </span>
            <span id="tema-title">{getTemaName(tema, lang).toUpperCase()}</span>
          </div>

          <button className="mobile-filter-btn" id="open-sidebar" onClick={() => { setMobileSidebar(true); setCollapsed(false); }}>
            🔍 <span id="mobile-btn-label">{mob.sidebarBtn}</span>
          </button>

          <div className="filters-top-layout filter-container">
            <div className="action-bar-left">
              <div className="filter-dropdown-container">
                <button ref={triggerRef} className="btn-filter-trigger" id="open-filter-trigger" onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}>
                  <i className="fas fa-sliders-h"></i> <span id="filter-trigger-label">{f.triggerLabel}</span>
                  {activeFilterCount > 0 && <span className="filter-badge">{activeFilterCount}</span>}
                </button>

                <div ref={menuRef} className={'filter-context-menu' + (menuOpen ? ' active' : '')} id="filter-context-menu">
                  <div className="context-body">
                    {showFrequency && (
                      <div className="context-section">
                        <span className="category-title" id="freq-label">{f.freqLabel}</span>
                        <div className="pill-container-vertical">
                          {['', ...TYPE_ORDER].map((val) => {
                            if (val === 'timeseries' && tema !== 'penawaran-buruh') return null;
                            const disabled = val !== '' && !availableTypes.includes(val);
                            return (
                              <button
                                key={val || 'all'}
                                type="button"
                                className={'pill' + (draft.type === val ? ' active' : '') + (disabled ? ' disabled' : '')}
                                data-value={val}
                                disabled={disabled}
                                onClick={(e) => { e.stopPropagation(); pickType(val); }}
                              >
                                <i className={PILL_ICONS[val]}></i> {pillText[val]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="context-section">
                      <label className="filter-label" id="year-filter-label"><i className="far fa-calendar-alt"></i> {f.yearLabel}</label>
                      <div className="select-wrapper">
                        <select id="filter-year" className="context-select" value={draft.year} onChange={(e) => setDraft((d) => ({ ...d, year: e.target.value }))}>
                          <option value="">{getFilterLabel('Semua', lang)}</option>
                          {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                        </select>
                      </div>
                    </div>

                    {showFrequency && showPeriod && (
                      <div className="context-section" id="month-group">
                        <label className="filter-label">
                          <i className="fas fa-filter"></i> {getFilterLabel(draft.type === 'quarterly' ? 'Suku Tahun' : 'Bulan', lang)}
                        </label>
                        <div className="select-wrapper">
                          <select
                            id="filter-month"
                            className="context-select"
                            value={draft.period}
                            onChange={(e) => {
                              const next = { ...draft, period: e.target.value };
                              setDraft(next); setApplied(next); setPage(1);
                            }}
                          >
                            <option value="">{getFilterLabel('Semua', lang)}</option>
                            {draft.type === 'quarterly'
                              ? [1, 2, 3, 4].map((q) => <option key={q} value={q}>{getQuarterName(q, lang)}</option>)
                              : Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{getMonthName(m, lang)}</option>)}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="context-footer">
                    <button className="btn-clear-link" id="reset-filter-btn" onClick={resetFilters}>
                      <i className="fas fa-times"></i> <span id="btn-clear-label">{f.clearBtn}</span>
                    </button>
                    <button className="btn-apply-sm" id="apply-filter-btn" onClick={applyFilters}>{f.applyBtn}</button>
                  </div>
                </div>
              </div>
            </div>

            <div className="action-bar-right">
              <div className="filter-search-wrapper">
                <label id="label-carian">{getFilterLabel('carian_label', lang)}</label>
                <div className="filter-search-box" style={{ position: 'relative' }}>
                  <i className="fas fa-search search-main-icon"></i>
                  <input
                    ref={searchRef}
                    type="text"
                    id="searchInput"
                    placeholder={getSearchText('search_placeholder', lang)}
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                  />
                  {query ? (
                    <button id="clearSearch" style={{ display: 'block' }} onClick={() => { setQuery(''); searchRef.current?.focus(); }}>✕</button>
                  ) : (
                    <span className="search-shortcut" onClick={() => searchRef.current?.focus()}>
                      <span id="text-press">{getSearchText('press', lang)}</span> <kbd>/</kbd> <span id="text-to-search">{getSearchText('to_search', lang)}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {total > 0 && (
            <div id="pagination-info" className="pagination-info">
              {lang === 'ms'
                ? `Memaparkan ${start + 1} - ${Math.min(start + PAGE_SIZE, total)} daripada ${total} rekod`
                : `Showing ${start + 1} - ${Math.min(start + PAGE_SIZE, total)} of ${total} records`}
            </div>
          )}

          <div className="cards">
            {all === null && <p className="loading-text">{lang === 'en' ? 'Loading data...' : 'Memuatkan data...'}</p>}
            {all !== null && error && <p className="loading-text">{lang === 'en' ? 'Failed to load data.' : 'Gagal memuatkan data.'}</p>}
            {all !== null && !error && total === 0 && (
              <div className="no-results-container">
                <div style={{ fontSize: '50px', marginBottom: '10px' }}>🔍</div>
                <h3>{lang === 'ms' ? 'Tiada data dijumpai' : 'No data found'}</h3>
                <p>{lang === 'ms' ? 'Cuba cari kata kunci yang lain.' : 'Try searching for different keywords.'}</p>
              </div>
            )}
            {pageData.map((card) => (
              <PublicationCard
                key={card.id_auto}
                card={hitsOverride[card.id_auto] !== undefined ? { ...card, hits: hitsOverride[card.id_auto] } : card}
                table={category}
                query={query}
                onHit={onHit}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button disabled={page === 1} onClick={() => setPage(1)}>«</button>
              <button disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹</button>
              {pageWindow(page, totalPages).map((p) => (
                <button key={p} className={p === page ? 'active' : ''} onClick={() => setPage(p)}>{p}</button>
              ))}
              <button disabled={page === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>›</button>
              <button disabled={page === totalPages} onClick={() => setPage(totalPages)}>»</button>
            </div>
          )}

          <div className="section-container">
            <hr className="section-divider" />
            <div className="data-request-card">
              <div className="request-content">
                <div className="request-icon"><i className="fas fa-database"></i></div>
                <div className="request-text">
                  <h4 id="data-request-title">{dr.title}</h4>
                  <p id="data-request-desc">{dr.desc}</p>
                </div>
              </div>
              <div className="request-actions">
                {/* The original link target was in the missing PHP page; eStatistik is DOSM's data request portal. */}
                <a href="https://newss.statistics.gov.my/" target="_blank" rel="noreferrer" className="btn-estatistik-sm">eStatistik</a>
              </div>
            </div>
          </div>
        </main>
      </div>
      <SiteFooter />
    </>
  );
}


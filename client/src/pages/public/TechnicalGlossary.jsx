import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import { api } from '../../api/client.js';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import { PublicationCard } from '../../components/PublicationCards.jsx';
import {
  getBreadcrumbText, getFilterLabel, getMonthName, getQuarterName, getSearchText, getTemaName, pageTranslations,
} from '../../data/publicationI18n.js';
import { TYPE_ORDER, highlightParts, mapItem, sortByRelease } from '../../utils/publications.js';
import css from './Publications.css?inline';

/*
 * Rebuilt penerbitan/teknikal-glosari.php (page missing from the upload) from
 * assets/js/new_teknikal-glosari.js:
 *   • "Terma & Konsep"  – glossary table with A–Z filter, search and "load more"
 *   • "Nota Teknikal"   – technical-note cards per theme with filters
 */
const NOTA_THEMES = ['penawaran-buruh', 'permintaan-buruh', 'produktiviti', 'siswazah', 'sektor-informal', 'kos-buruh', 'pmks', 'lain-lain'];
const slugOf = (theme) => String(theme || '').toLowerCase().trim().replace(/\s+/g, '-');
const PILL_ICONS = { '': 'fas fa-layer-group', annually: 'far fa-calendar', quarterly: 'fas fa-chart-pie', monthly: 'far fa-calendar-alt', timeseries: 'fas fa-chart-line' };
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function TechnicalGlossary() {
  const { langCode } = useLang();
  const lang = langCode;
  usePageStyles(css, 'TechnicalGlossary');
  useDocumentTitle('Nota Teknikal - MyLabourHub');
  const [params, setParams] = useSearchParams();

  const view = params.get('view');
  const termaMode = view ? view === 'terma-teknikal' : !params.get('tema');
  const tema = params.get('tema') || 'penawaran-buruh';

  const [terms, setTerms] = useState(null);
  const [notes, setNotes] = useState(null);
  const [query, setQuery] = useState('');
  const [letter, setLetter] = useState('ALL');
  const [visible, setVisible] = useState(10);
  const [submenuOpen, setSubmenuOpen] = useState(!termaMode);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draft, setDraft] = useState({ type: '', year: '', month: '' });
  const [applied, setApplied] = useState({ type: '', year: '', month: '' });
  const [collapsed, setCollapsed] = useState(false);
  const [hits, setHits] = useState({});
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    api.get('/terms', { lang }).then(setTerms).catch(() => setTerms([]));
  }, [lang]);
  useEffect(() => {
    api.get('/data', { category: 'nota-teknikal' }).then(setNotes).catch(() => setNotes([]));
  }, []);

  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target) && !triggerRef.current?.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const goTerma = () => {
    setParams({ view: 'terma-teknikal' });
    setQuery(''); setLetter('ALL'); setVisible(10);
  };
  const goNota = (slug) => {
    setParams({ view: 'nota-teknikal', tema: slug });
    setQuery('');
    setDraft({ type: '', year: '', month: '' });
    setApplied({ type: '', year: '', month: '' });
  };

  // ── Terma & Konsep ────────────────────────────────────────────────────────
  const termField = lang === 'en' ? 'term_en' : 'term_ms';
  const letters = useMemo(() => new Set((terms || []).map((it) => (it[termField] || it.term_ms || '').trim().charAt(0).toUpperCase())), [terms, termField]);
  const termRows = useMemo(() => {
    const list = terms || [];
    const q = query.toLowerCase().trim();
    if (q) {
      return list.filter((it) => ['term_ms', 'term_en', 'definition_ms', 'definition_en'].some((k) => (it[k] || '').toLowerCase().includes(q)));
    }
    if (letter === 'ALL') return list;
    return list.filter((it) => (it[termField] || it.term_ms || '').trim().charAt(0).toUpperCase() === letter);
  }, [terms, query, letter, termField]);
  const shownTerms = query.trim() ? termRows.slice(0, 100) : termRows.slice(0, visible);

  // ── Nota Teknikal ─────────────────────────────────────────────────────────
  const themeNotes = useMemo(() => (notes || []).filter((it) => slugOf(it.theme) === tema), [notes, tema]);
  const availableThemes = useMemo(() => new Set((notes || []).map((it) => slugOf(it.theme))), [notes]);
  const mapped = useMemo(() => themeNotes.map((it) => mapItem(it, 'nota-teknikal')), [themeNotes]);
  const availableTypes = useMemo(() => new Set(mapped.map((c) => c.type).filter(Boolean)), [mapped]);
  const years = useMemo(() => [...new Set(mapped.map((c) => c.year).filter(Boolean))].sort((a, b) => b - a), [mapped]);
  const filteredNotes = useMemo(() => {
    const q = query.toLowerCase().trim();
    return sortByRelease(mapped.filter((c) => {
      const period = c.month || c.quarter || '';
      return (!applied.type || c.type === applied.type)
        && (!applied.year || String(c.year) === String(applied.year))
        && (!applied.month || String(period) === String(applied.month))
        && (!q || c.title_ms.toLowerCase().includes(q) || c.title_en.toLowerCase().includes(q));
    }));
  }, [mapped, applied, query]);

  const f = pageTranslations.filter[lang] || pageTranslations.filter.ms;
  const pillText = { '': f.pillAll, annually: f.pillAnnually, quarterly: f.pillQuarterly, monthly: f.pillMonthly, timeseries: f.pillTimeseries };
  const showInfo = !termaMode && (query.trim() || applied.year || applied.type);

  return (
    <>
      <SiteHeader />
      <div className="main-dashboard">
        <aside className={'sidebar-left' + (collapsed ? ' collapsed' : '')}>
          <div className="sidebar-header">
            <h3>{getFilterLabel('TEMA', lang)}</h3>
            <button id="toggleSidebar" className="toggle-btn-inner" onClick={() => setCollapsed((c) => !c)}>{collapsed ? '☰' : '✕'}</button>
          </div>
          <div className="sidebar-menu">
            <div id="menu-terma" className={'main-cat-btn' + (termaMode ? ' active' : '')} data-mode="terma" onClick={goTerma}>
              {getBreadcrumbText('terma-konsep', lang)}
            </div>
            <div className={'has-submenu' + (submenuOpen ? ' open' : '')}>
              <div className="submenu-header" onClick={() => setSubmenuOpen((o) => !o)}>
                {getBreadcrumbText('nota-teknikal', lang)}
                <span className="arrow-icon" style={{ transform: submenuOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>▼</span>
              </div>
              <ul className="submenu-list" style={{ display: submenuOpen ? 'block' : 'none' }}>
                {NOTA_THEMES.filter((slug) => !notes || availableThemes.has(slug)).map((slug) => (
                  <li key={slug} data-tema={slug} className={!termaMode && tema === slug ? 'active' : ''} onClick={() => goNota(slug)} style={{ display: 'flex' }}>
                    <span className="menu-text">{getTemaName(slug, lang)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        <main className={'content-center' + (collapsed ? ' expanded' : '')}>
          <div className="breadcrumb">
            <span id="breadcrumb-p1">{getBreadcrumbText('PENERBITAN', lang)}</span>
            <span className="breadcrumb-separator"> &gt; </span>
            <span id="breadcrumb-p2">{getBreadcrumbText('teknikal-glosari', lang)}</span>
            <span className="breadcrumb-separator"> &gt; </span>
            <span id="tema-title">{termaMode ? getBreadcrumbText('terma-konsep', lang) : getTemaName(tema, lang).toUpperCase()}</span>
          </div>

          <div className="filters-top-layout">
            <div className="action-bar-left" style={{ visibility: termaMode ? 'hidden' : 'visible' }}>
              <div className="filter-dropdown-container">
                <button ref={triggerRef} className="btn-filter-trigger" id="open-filter-trigger" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMenuOpen((o) => !o); }}>
                  <i className="fas fa-sliders-h"></i> <span>{f.triggerLabel}</span>
                </button>
                <div ref={menuRef} className="filter-context-menu" id="filter-context-menu" style={{ display: menuOpen && !termaMode ? 'block' : 'none' }} onClick={(e) => e.stopPropagation()}>
                  <div className="context-body">
                    <div className="context-section">
                      <span className="category-title">{f.freqLabel}</span>
                      <div className="pill-container-vertical">
                        {['', ...TYPE_ORDER.filter((x) => x !== 'timeseries')].map((val) => {
                          const disabled = val !== '' && !availableTypes.has(val);
                          return (
                            <button
                              key={val || 'all'}
                              type="button"
                              data-value={val}
                              disabled={disabled}
                              className={'pill' + (draft.type === val ? ' active' : '')}
                              style={{ opacity: disabled ? 0.4 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
                              onClick={() => setDraft((d) => ({ ...d, type: val, month: '' }))}
                            >
                              <i className={PILL_ICONS[val]}></i> {pillText[val]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="context-section">
                      <label className="filter-label"><i className="far fa-calendar-alt"></i> {f.yearLabel}</label>
                      <div className="select-wrapper">
                        <select id="filter-year" className="context-select" value={draft.year} onChange={(e) => setDraft((d) => ({ ...d, year: e.target.value }))}>
                          <option value="">{lang === 'en' ? 'All Years' : 'Semua Tahun'}</option>
                          {years.map((y) => <option key={y} value={y}>{y}</option>)}
                        </select>
                      </div>
                    </div>
                    {(draft.type === 'quarterly' || draft.type === 'monthly') && (
                      <div className="context-section" id="month-group" style={{ display: 'flex' }}>
                        <label className="filter-label" id="month-label">{getFilterLabel(draft.type === 'quarterly' ? 'Suku Tahun' : 'Bulan', lang)}</label>
                        <div className="select-wrapper">
                          <select id="filter-month" className="context-select" value={draft.month} onChange={(e) => setDraft((d) => ({ ...d, month: e.target.value }))}>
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
                    <button className="btn-clear-link" id="reset-filter-btn" onClick={() => { const e = { type: '', year: '', month: '' }; setDraft(e); setApplied(e); setMenuOpen(false); }}>
                      <i className="fas fa-times"></i> {f.clearBtn}
                    </button>
                    <button className="btn-apply-sm" id="apply-filter-btn" onClick={() => { setApplied(draft); setMenuOpen(false); }}>{f.applyBtn}</button>
                  </div>
                </div>
              </div>
            </div>

            <div className="action-bar-right">
              <div className="filter-search-wrapper">
                <label id="label-carian">{getFilterLabel('carian_label', lang)}</label>
                <div className="filter-search-box" style={{ position: 'relative' }}>
                  <i className="fas fa-search search-main-icon"></i>
                  <input ref={searchRef} type="text" id="searchInput" placeholder={getSearchText('search_placeholder', lang)} value={query} onChange={(e) => setQuery(e.target.value)} />
                  {query && <button id="clearSearch" style={{ display: 'block' }} onClick={() => setQuery('')}>✕</button>}
                </div>
              </div>
            </div>
          </div>

          {termaMode && query.trim() && (
            <div id="pagination-info" style={{ display: 'block', margin: '0 40px 15px', padding: '10px', backgroundColor: '#e7f3ff', borderRadius: '5px', color: '#1a365d' }}>
              {lang === 'en' ? 'Found' : 'Menjumpai'} <strong>{termRows.length}</strong> {lang === 'en' ? 'results for' : 'hasil untuk'} "<em>{query}</em>"
            </div>
          )}
          {showInfo && (
            <div id="pagination-info" style={{ display: 'block', margin: '0 40px 15px', padding: '10px', backgroundColor: '#e7f3ff', borderRadius: '5px' }}>
              {lang === 'en' ? 'Found' : 'Menjumpai'} <strong>{filteredNotes.length}</strong> {lang === 'en' ? 'technical notes' : 'nota teknikal'}
            </div>
          )}

          {termaMode ? (
            <>
              {terms && (
                <div id="az-filter-container" style={{ display: 'flex' }}>
                  <button className={'az-btn' + (letter === 'ALL' ? ' active' : '')} id="btn-ALL" onClick={() => { setLetter('ALL'); setVisible(10); }}>
                    {lang === 'en' ? 'ALL' : 'SEMUA'}
                  </button>
                  {ALPHABET.map((L) => {
                    const has = letters.has(L);
                    return (
                      <button key={L} id={`btn-${L}`} className={'az-btn' + (letter === L ? ' active' : '') + (has ? '' : ' disabled')} onClick={has ? () => { setLetter(L); setVisible(10); } : undefined}>
                        {L}
                      </button>
                    );
                  })}
                </div>
              )}
              <div id="terma-section" style={{ display: 'block' }}>
                <table className="modern-table">
                  <thead>
                    <tr><th>{lang === 'en' ? 'Term' : 'Terma'}</th><th>{lang === 'en' ? 'Definition' : 'Definisi'}</th></tr>
                  </thead>
                  <tbody id="terma-table-body">
                    {terms === null && <tr><td colSpan="2" style={{ textAlign: 'center', padding: '20px' }}>⏳ {lang === 'en' ? 'Loading terms...' : 'Memuatkan data terma...'}</td></tr>}
                    {terms !== null && termRows.length === 0 && <tr><td colSpan="2" style={{ textAlign: 'center', padding: '20px' }}>{lang === 'en' ? 'No data found.' : 'Tiada maklumat dijumpai.'}</td></tr>}
                    {shownTerms.map((it, i) => {
                      const term = lang === 'en' ? (it.term_en || it.term_ms) : it.term_ms;
                      const def = lang === 'en' ? (it.definition_en || it.definition_ms) : it.definition_ms;
                      return (
                        <tr key={i}>
                          <td style={{ padding: '15px', borderBottom: '1px solid #ddd', width: '30%', verticalAlign: 'top' }}>
                            <strong>{highlightParts(term, query).map((p, j) => (p.hit ? <mark key={j} className="highlight">{p.text}</mark> : p.text))}</strong>
                          </td>
                          <td style={{ padding: '15px', borderBottom: '1px solid #ddd', lineHeight: 1.6 }}>
                            {highlightParts(def, query).map((p, j) => (p.hit ? <mark key={j} className="highlight">{p.text}</mark> : p.text))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!query.trim() && termRows.length > visible && (
                  <div id="load-more-container" style={{ textAlign: 'center', margin: '20px 0' }}>
                    <button className="btn-apply-sm" onClick={() => setVisible((v) => v + 10)}>{lang === 'en' ? 'Load more' : 'Lihat lagi'}</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="cards" style={{ minHeight: 0 }}>
              {notes === null && <p style={{ gridColumn: '1/-1', textAlign: 'center', padding: '20px' }}>⏳ {lang === 'en' ? 'Loading technical notes...' : 'Memuatkan nota teknikal...'}</p>}
              {notes !== null && filteredNotes.length === 0 && (
                <p style={{ gridColumn: '1/-1', textAlign: 'center', padding: '20px' }}>
                  {lang === 'en' ? 'No technical notes found for this sub-theme.' : 'Tiada nota teknikal dijumpai untuk sub-tema ini.'}
                </p>
              )}
              {filteredNotes.map((card) => (
                <PublicationCard
                  key={card.id_auto}
                  card={hits[card.id_auto] !== undefined ? { ...card, hits: hits[card.id_auto] } : card}
                  table="nota-teknikal"
                  query={query}
                  onHit={(id, n) => setHits((h) => ({ ...h, [id]: n }))}
                />
              ))}
            </div>
          )}
        </main>
      </div>
      <SiteFooter />
    </>
  );
}

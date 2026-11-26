import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import SiteFooter from '../../components/SiteFooter.jsx';
import { OGA_CARDS, AGENCY_EN } from '../../data/ogaAgencies.js';
import css from './DashboardOga.css?inline';

// Converted from "dashboard oga.html"
const ITEMS_PER_PAGE = 9;
const AGENCIES = [...new Set(OGA_CARDS.map((c) => c.dept))];

export default function DashboardOga() {
  const { t, isEn, setLang } = useLang();
  usePageStyles(css, 'DashboardOga');
  useDocumentTitle('Dashboard OGA One Stop Centre');

  const [tab, setTab] = useState('dashboard');
  const [agency, setAgency] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const deptLabel = (bm) => (isEn && AGENCY_EN[bm] ? AGENCY_EN[bm] : bm);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    const a = agency.toLowerCase();
    return OGA_CARDS.filter((c) => {
      const title = c.title.toLowerCase();
      const dept = deptLabel(c.dept).toLowerCase();
      return (title.includes(q) || dept.includes(q)) && (a === '' || c.dept.toLowerCase().includes(a));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, agency, isEn]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const pageItems = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const choose = (l) => { setLang(l === 'ms' ? 'bm' : 'en'); setPage(1); };

  return (
    <>
      <header>
        <div className="header-logos">
          <img src="/images/jata-negara.jpg" alt="Jata Negara" className="logo-img" />{' '}
          <Link to="/"><img src="/images/mylabourhub.png" className="logo-img" alt="MyLabourHub" style={{ cursor: 'pointer' }} /></Link>
        </div>
        <div className="lang-switcher">
          <span id="txt-pilihan">{t('Pilihan Bahasa:', 'Language:')}</span>{' '}
          <button className={'lang-btn' + (!isEn ? ' lang-active' : '')} onClick={() => choose('ms')}>BM</button>{' '}
          <span className="lang-divider">/</span>{' '}
          <button className={'lang-btn' + (isEn ? ' lang-active' : '')} onClick={() => choose('en')}>EN</button>{' '}
          <Link to="/" className="btn-home" id="btn-laman-utama">{t('Laman Utama', 'Home')}</Link>
        </div>
      </header>

      <section className="hero-bg">
        <div className="hero-overlay">
          <h3 id="txt-title-hero">{t('Hab Informasi Setempat Agensi Berkaitan', 'One Stop Information Hub for Other Government Agencies')}</h3>
        </div>
      </section>

      <div className="tab-wrapper">
        <div className="segmented-control">
          <button className={'tab-btn' + (tab === 'dashboard' ? ' active' : '')} onClick={() => setTab('dashboard')}>
            <span className="tab-icon">📊</span> Dashboard OGA
          </button>
          <button className={'tab-btn' + (tab === 'penerbitan' ? ' active' : '')} onClick={() => setTab('penerbitan')}>
            <span className="tab-icon">📖</span> Penerbitan OGA
          </button>
        </div>
      </div>

      <p id="txt-desc" style={{ padding: '0 40px', color: '#666' }}>
        Akses data terbuka dan penerbitan berkaitan pasaran buruh daripada pelbagai agensi di sini.
      </p>

      <div className="filter-row">
        <div className="filter-item">
          <select id="agencySelect" value={agency} onChange={(e) => { setAgency(e.target.value); setPage(1); }}>
            <option value="" id="opt-all">{t('Pilih Agensi', 'Select Agency')}</option>
            {AGENCIES.map((a) => <option key={a} value={a}>{deptLabel(a)}</option>)}
          </select>
        </div>
        <div className="filter-item">
          <input
            type="text"
            id="sourceFilter"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={t('Carian...', 'Search...')}
          />
        </div>
      </div>

      <div className="main-layout" style={{ paddingTop: '0' }}>
        <div className="dashboard-area">
          <div className="dashboard-container" id="dashboardContainer">
            {pageItems.map((c) => (
              <div className="card" key={c.title + c.url} data-title={c.title} data-dept={c.dept} style={{ display: 'block' }}>
                <h4>{c.title}</h4>
                <p>{deptLabel(c.dept)}</p>
                <button className="view-btn" onClick={() => window.open(c.url)}>{t('Lihat', 'View')}</button>
              </div>
            ))}
          </div>
        </div>

        <div className="pagination-wrapper">
          <div className="pagination-info">
            Showing <span id="showing-count">{pageItems.length}</span> of <span id="total-count">{filtered.length}</span> items
          </div>
          <div className="pagination-controls">
            <button id="prevPage" className="page-btn" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              <i className="fas fa-chevron-left"></i> Previous
            </button>
            <div id="pageNumbers" className="page-numbers">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <span
                  key={p}
                  className={'page-number' + (p === page ? ' active' : '')}
                  onClick={() => { setPage(p); window.scrollTo({ top: 400, behavior: 'smooth' }); }}
                >
                  {p}
                </span>
              ))}
            </div>
            <button id="nextPage" className="page-btn" disabled={page === totalPages || totalPages === 0} onClick={() => setPage((p) => p + 1)}>
              Next <i className="fas fa-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>

      <SiteFooter />
    </>
  );
}

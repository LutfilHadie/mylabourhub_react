import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import css from './NewspaperCutting.css?inline';

// Converted from newspaper_cutting.php
const POWERBI_URL = 'https://app.powerbi.com/reportEmbed?reportId=f203f201-dc39-41d2-9397-2c8f1e22ee5f&autoAuth=true&ctid=d53108df-d07c-4d79-babd-ba7ca7cc87ed';
const OTHER_GROUPS = ['PERMINTAAN BURUH', 'PRODUKTIVITI BURUH', 'SISWAZAH', 'KOS BURUH', 'LAIN-LAIN'];

export default function NewspaperCutting() {
  usePageStyles(css, 'NewspaperCutting');
  useDocumentTitle('Newspaper Cutting - MyLabourHub');
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 768);
  const [penawaranOpen, setPenawaranOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const hasUrl = POWERBI_URL && !POWERBI_URL.includes('LETAK_URL');

  useEffect(() => {
    const onScroll = () => setShowTop(document.documentElement.scrollTop > 400 || document.body.scrollTop > 400);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <SiteHeader />
      <div className="main-dashboard">
        <aside className={'sidebar-left' + (collapsed ? ' collapsed' : '')}>
          <div className="sidebar-header">
            <button id="toggleSidebar" className="toggle-btn-inner" onClick={() => setCollapsed((c) => !c)}>☰</button>
          </div>
          <Link to="/liputan-media" className="menu-item-link" onClick={(e) => { e.preventDefault(); setPenawaranOpen((o) => !o); }}>
            <div className={'menu-item' + (penawaranOpen ? ' active' : '')}>
              <span>PENAWARAN BURUH ▼</span>
            </div>
          </Link>
          <ul className="sub-menu" id="dropdown-penawaran" style={{ display: penawaranOpen ? 'block' : 'none' }}>
            <li onClick={() => navigate('/liputan-media')}>Tahunan</li>
            <li onClick={() => navigate('/liputan-media')}>Bulanan & Suku Tahunan</li>
          </ul>
          {OTHER_GROUPS.map((g) => (
            <Link key={g} to="/liputan-media" className="menu-item-link">
              <div className="menu-item"><span>{g} ▼</span></div>
            </Link>
          ))}
          <Link to="/liputan-media/keratan-akhbar" className="menu-item-link">
            <div className="menu-item newspaper-active" style={{ borderTop: '2px solid rgba(255,255,255,0.2)' }}>
              <span>NEWSPAPER CUTTING</span>
            </div>
          </Link>
        </aside>

        <main className="content-center">
          <div className="breadcrumb">KOMUNIKASI &gt; LIPUTAN MEDIA &gt; NEWSPAPER CUTTING</div>
          <div className="content-card">
            <h2>Newspaper Cutting</h2>
            {hasUrl ? (
              <div className="powerbi-wrapper">
                <iframe title="Newspaper Cutting" src={POWERBI_URL} allowFullScreen></iframe>
              </div>
            ) : (
              <div className="powerbi-placeholder" id="placeholder-msg">
                <div style={{ fontSize: '48px', marginBottom: '15px' }}>📊</div>
                <h3>Dashboard Newspaper Cutting</h3>
                <p>Sila letak embed URL Power BI dalam POWERBI_URL (NewspaperCutting.jsx).</p>
              </div>
            )}
          </div>
        </main>
      </div>
      <SiteFooter />
      <button id="backToTop" title="Kembali ke atas" className={showTop ? 'show' : ''} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>▲</button>
    </>
  );
}

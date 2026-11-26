import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import { api } from '../../api/client.js';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import { INDICATORS } from '../../data/indicators.js';
import css from './Home.css?inline';

// Converted from index.php

// ── Indicator carousel settings (same numbers as the original script) ───────
const VISIBLE = 5;
const STEP_WIDTH = 200 + 20; // card width + gap
const SLIDE_SPEED = 4000;
const TOTAL = INDICATORS.length;
// Clones at both ends make the infinite loop
const TRACK = [...INDICATORS.slice(-VISIBLE), ...INDICATORS, ...INDICATORS.slice(0, VISIBLE)];

const BANNERS = [
  { src: '/images/banner hebahan.png', bm: 'Hebahan 1', en: 'Announcement 1' },
  { src: '/images/banner hebahan 2.png', bm: 'Hebahan 2', en: 'Announcement 2' },
];

function Trend({ current, previous }) {
  const diff = Number((current - previous).toFixed(1));
  if (diff > 0) {
    return (<><span style={{ color: '#1d6e3e' }}>▲</span>{' '}<span style={{ color: '#1d6e3e' }}>+{diff.toFixed(1)}%</span></>);
  }
  if (diff < 0) {
    return (<><span style={{ color: '#ff4444' }}>▼</span>{' '}<span style={{ color: '#ff4444' }}>{diff.toFixed(1)}%</span></>);
  }
  return (<><span style={{ color: '#444444' }}>▬</span>{' '}<span style={{ color: '#444444' }}>0.0%</span></>);
}

// ── 1. Indicator carousel (looping, auto-play, dots) ────────────────────────
function IndicatorCarousel() {
  const { t } = useLang();
  const [step, setStep] = useState(VISIBLE);
  const [animate, setAnimate] = useState(false);
  const busy = useRef(false);
  const timer = useRef(null);

  const move = useCallback((dir) => {
    if (busy.current) return;
    busy.current = true;
    setAnimate(true);
    setStep((s) => s + dir);
  }, []);

  const stepRef = useRef(step);
  useEffect(() => { stepRef.current = step; }, [step]);

  const onTransitionEnd = (e) => {
    if (e.target !== e.currentTarget) return; // ignore transitions bubbling from the cards
    busy.current = false;
    // "teleport" back into the real cards once we are on a clone
    const s = stepRef.current;
    if (s >= TOTAL + VISIBLE) { setAnimate(false); setStep(VISIBLE); }
    else if (s <= 0) { setAnimate(false); setStep(TOTAL); }
  };

  const start = useCallback(() => {
    clearInterval(timer.current);
    timer.current = setInterval(() => move(1), SLIDE_SPEED);
  }, [move]);
  const stop = () => clearInterval(timer.current);

  useEffect(() => {
    start();
    return () => clearInterval(timer.current);
  }, [start]);

  // Safety: if a transition never fires (tab hidden), release the lock
  useEffect(() => {
    if (!animate) return undefined;
    const id = setTimeout(() => { busy.current = false; }, 700);
    return () => clearTimeout(id);
  }, [animate, step]);

  const pages = Math.ceil(TOTAL / VISIBLE);
  let rel = step - VISIBLE;
  if (rel < 0) rel = TOTAL - VISIBLE;
  if (rel >= TOTAL) rel = 0;
  const activePage = Math.floor(rel / VISIBLE);

  const goToPage = (i) => {
    if (busy.current) return;
    setAnimate(true);
    setStep(VISIBLE + i * VISIBLE);
  };

  return (
    <section className="hero">
      <h2 className="lang-txt">{t('INDIKATOR UTAMA', 'MAIN INDICATORS')}</h2>
      <div className="carousel-container" onMouseEnter={stop} onMouseLeave={start}>
        <button className="nav-btn prev-btn" onClick={() => move(-1)} aria-label="Previous">❮</button>

        <div className="carousel-window" style={{ overflow: 'hidden', width: '1100px', margin: '0 auto' }}>
          <div
            className="indicators-track"
            id="indicatorTrack"
            onTransitionEnd={onTransitionEnd}
            style={{
              display: 'flex',
              transition: animate ? 'transform 0.5s ease-in-out' : 'none',
              transform: `translateX(-${step * STEP_WIDTH}px)`,
            }}
          >
            {TRACK.map((c, i) => (
              <div className="indicator-card" key={`${c.id}-${i}`}>
                <h3 className="lang-txt">{t(c.bm, c.en)}</h3>
                <div className="value">{c.value}</div>
                <div className="date-label">
                  <span className="lang-txt">{t(c.releaseBm, c.releaseEn)}</span>
                </div>
                <div className="trend-wrapper">
                  <Trend current={c.current} previous={c.previous} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="carousel-dots" id="carouselDots">
          {Array.from({ length: pages }, (_, i) => (
            <div key={i} className={'dot' + (i === activePage ? ' active' : '')} onClick={() => goToPage(i)} />
          ))}
        </div>

        <button className="nav-btn prev-btn" onClick={() => move(-1)} aria-label="Previous">❮</button>
        <button className="nav-btn next-btn" onClick={() => move(1)} aria-label="Next">❯</button>
      </div>
    </section>
  );
}

// ── 2. Announcement banner (auto-slide every 10s) ───────────────────────────
function AnnouncementBanner() {
  const { t } = useLang();
  const [index, setIndex] = useState(0);
  const timer = useRef(null);

  const startTimer = useCallback(() => {
    clearInterval(timer.current);
    timer.current = setInterval(() => setIndex((i) => (i + 1) % BANNERS.length), 10000);
  }, []);

  useEffect(() => {
    startTimer();
    return () => clearInterval(timer.current);
  }, [startTimer]);

  const manualMove = (step) => {
    setIndex((i) => (i + step + BANNERS.length) % BANNERS.length);
    startTimer();
  };

  return (
    <div className="news-container-wrapper">
      <div className="announcement-banner">
        <button type="button" className="nav-btn-banner prev-banner" onClick={() => manualMove(-1)}>❮</button>
        <div className="banner-viewport">
          <div className="announcement-track" id="announcementTrack" style={{ transform: `translateX(-${index * 100}%)` }}>
            {BANNERS.map((b) => (
              <img key={b.src} src={b.src} className="lang-txt" alt={t(b.bm, b.en)} />
            ))}
          </div>
        </div>
        <button type="button" className="nav-btn-banner next-banner" onClick={() => manualMove(1)}>❯</button>
        <div className="banner-dots" id="bannerDotsContainer">
          {BANNERS.map((b, i) => (
            <div key={b.src} className={i === index ? 'active' : ''} onClick={() => { setIndex(i); startTimer(); }} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── 3. Latest infographics slider (data from /api/infografik/latest) ────────
const arrowStyle = (side) => ({
  position: 'absolute', [side]: '15px', top: '50%', transform: 'translateY(-50%)', zIndex: 30,
  background: 'rgba(11, 53, 87, 0.7)', border: 'none', color: 'white', cursor: 'pointer', fontSize: '20px',
  width: '45px', height: '45px', borderRadius: '50%', display: 'flex', alignItems: 'center',
  justifyContent: 'center', transition: '0.3s', boxShadow: '0 4px 10px rgba(0,0,0,0.2)',
});

function infographicSrc(item) {
  const thumb = item.thumbnail_ms || '';
  if (!thumb) return null;
  if (/^https?:\/\//.test(thumb) || thumb.startsWith('/')) return thumb;
  return thumb.includes('/') ? `/${thumb}` : `/assets/thumbnails/infografik/${thumb}`;
}

function InfographicSlider() {
  const { t, isEn } = useLang();
  const [items, setItems] = useState([]);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    api.get('/infografik/latest')
      .then((rows) => setItems(Array.isArray(rows) ? rows.filter((r) => r.thumbnail_ms) : []))
      .catch((err) => console.error('Gagal memuat infografik:', err));
  }, []);

  const move = useCallback((dir) => {
    setIndex((i) => (items.length ? (i + dir + items.length) % items.length : 0));
  }, [items.length]);

  const start = useCallback(() => {
    clearInterval(timer.current);
    if (items.length) timer.current = setInterval(() => move(1), 10000);
  }, [items.length, move]);
  const stop = () => clearInterval(timer.current);

  useEffect(() => {
    if (zoom === null) start();
    return () => clearInterval(timer.current);
  }, [start, zoom]);

  // Arrow keys / Escape while zoomed
  useEffect(() => {
    if (zoom === null) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') setZoom((z) => (z - 1 + items.length) % items.length);
      else if (e.key === 'ArrowRight') setZoom((z) => (z + 1) % items.length);
      else if (e.key === 'Escape') setZoom(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [zoom, items.length]);

  return (
    <div className="infographic-main">
      <div style={{ padding: '16px 20px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '0.5px solid #e2e8f0' }}>
        <div>
          <p style={{ fontSize: '11px', color: '#94a3b8', margin: '0 0 2px', textTransform: 'uppercase', letterSpacing: '0.6px' }}>{t('Terbaru', 'Latest')}</p>
          <p style={{ fontSize: '16px', fontWeight: '600', color: '#0b3557', margin: '0' }}>{t('Infografik', 'Infographics')}</p>
        </div>
        <Link
          to="/penerbitan/infografik"
          style={{ fontSize: '13px', color: '#0b3557', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px', opacity: '0.7', transition: 'opacity 0.2s' }}
          onMouseOver={(e) => { e.currentTarget.style.opacity = '1'; }}
          onMouseOut={(e) => { e.currentTarget.style.opacity = '0.7'; }}
        >
          {t('Lihat semua ›', 'View all ›')}
        </Link>
      </div>

      <div
        className="infographic-placeholder"
        onMouseEnter={stop}
        onMouseLeave={start}
        style={{ flexGrow: '1', position: 'relative', overflow: 'hidden', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '580px' }}
      >
        <button onClick={() => move(-1)} style={arrowStyle('left')}>❮</button>

        <div id="infoSliderContainer" style={{ width: '100%', height: '100%', position: 'relative' }}>
          {items.map((item, i) => {
            const active = i === index;
            const title = isEn ? item.title_en : item.title_ms;
            return (
              <div
                key={item.id_auto ?? i}
                className={'info-slide' + (active ? ' active' : '')}
                style={{
                  height: '100%', width: '100%', padding: '30px', display: active ? 'flex' : 'none',
                  alignItems: 'center', justifyContent: 'center', position: 'absolute',
                  transition: 'opacity 0.5s ease', opacity: active ? 1 : 0,
                }}
              >
                <img
                  src={infographicSrc(item)}
                  alt={title || ''}
                  className="slide"
                  onClick={() => setZoom(i)}
                  style={{ cursor: 'zoom-in', maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', filter: 'drop-shadow(0 15px 25px rgba(0,0,0,0.15))' }}
                />
              </div>
            );
          })}
        </div>

        <button onClick={() => move(1)} style={arrowStyle('right')}>❯</button>

        <div id="infoDotsContainer" style={{ position: 'absolute', bottom: '15px', display: 'flex', gap: '8px', zIndex: 30 }}>
          {items.map((item, i) => {
            const active = i === index;
            return (
              <div
                key={item.id_auto ?? i}
                onClick={() => setIndex(i)}
                style={{
                  width: active ? '12px' : '10px', height: active ? '12px' : '10px', borderRadius: '50%',
                  backgroundColor: active ? '#ffcc00' : 'rgba(255,255,255,0.5)', cursor: 'pointer', transition: '0.3s',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* openZoom() in the PHP page referenced a #myModalZoom element that was never added; this is that modal */}
      {zoom !== null && items[zoom] && (
        <div
          id="myModalZoom"
          onClick={() => setZoom(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 5000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <button type="button" onClick={(e) => { e.stopPropagation(); setZoom((z) => (z - 1 + items.length) % items.length); }} style={{ ...arrowStyle('left'), left: '30px' }}>❮</button>
          <img id="imgZoomed" src={infographicSrc(items[zoom])} alt="" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain' }} />
          <button type="button" onClick={(e) => { e.stopPropagation(); setZoom((z) => (z + 1) % items.length); }} style={{ ...arrowStyle('right'), right: '30px' }}>❯</button>
          <span onClick={() => setZoom(null)} style={{ position: 'absolute', top: '20px', right: '35px', color: 'white', fontSize: '40px', cursor: 'pointer' }}>&times;</span>
        </div>
      )}
    </div>
  );
}

// ── 4. Latest publications (was get_latest_publications.php) ───────────────
function LatestPublications() {
  const { t, isEn } = useLang();
  const [items, setItems] = useState([]);

  useEffect(() => {
    api.get('/publications/latest').then(setItems).catch(() => setItems([]));
  }, []);

  return (
    <div className="news-right-column" style={{ flex: '1', background: '#B2C3B9', padding: '25px 30px', borderRadius: '12px', display: 'flex', flexDirection: 'column', height: '600px' }}>
      <h2 style={{ fontWeight: '600', fontSize: '22px', color: '#333333', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '15px' }}>
        {t('Penerbitan Terkini', 'Latest Publications')}
      </h2>
      <div className="news-list" style={{ flexGrow: '1', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start' }}>
        <div className="news-container">
          {items.map((item, i) => (
            <a key={i} href={(isEn && item.url_en) || item.url_ms} className="news-item-link" target="_blank" rel="noreferrer">
              <div className="news-item-row">
                <span className="news-date">{item.released_date}</span>
                <span className="news-title">{(isEn && item.title_en) || item.title_ms}</span>
              </div>
            </a>
          ))}
        </div>
      </div>
      <div style={{ textAlign: 'center', marginTop: '10px' }}>
        <Link
          to="/penerbitan/penerbitan-dosm"
          className="view-all-btn lang-txt"
          style={{ display: 'inline-block', padding: '10px 30px', background: 'white', color: '#0b3557', borderRadius: '25px', textDecoration: 'none', fontWeight: 'bold', border: '1px solid #0b3557' }}
        >
          {t('Lihat Semua', 'View All')}
        </Link>
      </div>
    </div>
  );
}

const boxStyle = {
  display: 'flex', flexDirection: 'column', borderRadius: '12px', border: '1px solid #eef2f5', overflow: 'hidden',
  background: '#fff', boxShadow: '0 10px 25px rgba(0,0,0,0.05)', transition: 'transform 0.3s ease',
};
const labelStyle = { background: '#0b3557', color: 'white', padding: '15px', textAlign: 'center', fontWeight: 'bold', fontSize: '15px' };

export default function Home() {
  const { t } = useLang();
  const navigate = useNavigate();
  usePageStyles(css, 'Home');
  useDocumentTitle('MyLabourHub');

  return (
    <>
      <SiteHeader />
      <IndicatorCarousel />
      <AnnouncementBanner />

      <section className="about">
        <div className="about-container">
          <div className="about-content-text">
            <h2 className="lang-txt">{t('Kenali MyLabourHub', 'About MyLabourHub')}</h2>
            <p className="lang-txt">{t(
              'Hab Data Pasaran Buruh Malaysia. Jelajahi statistik pasaran buruh Malaysia dengan MyLabourHub: Data dan info penting di hujung jari anda.',
              "Malaysia's Labour Market Data Hub. Explore Malaysia's labour market statistics with MyLabourHub: Essential data and information at your fingertips.",
            )}</p>
          </div>
          <div className="video-overlap-container">
            <video controls>
              <source src="/images/kenali mylabourhub.mp4" type="video/mp4" />
            </video>
          </div>
          <div className="image-overlap-right">
            <img src="/images/kayra.png" className="lang-txt" alt={t('Hiasan Kayra', 'Kayra Illustration')} />
          </div>
        </div>
      </section>

      <section className="apps">
        <h2 className="lang-txt">{t('APLIKASI PERKHIDMATAN', 'SERVICE APPLICATIONS')}</h2>
        <div className="app-buttons">
          <button onClick={() => navigate('/visualisasi')} className="lang-txt">{t('Visualisasi', 'Visualisation')}</button>{' '}
          <button onClick={() => navigate('/eksplorasi')} className="lang-txt">{t('Eksplorasi Stats', 'Stats Exploration')}</button>{' '}
          <button onClick={() => navigate('/dashboard-oga')} className="lang-txt">{t('Dashboard OGA', 'OGA Dashboard')}</button>{' '}
          <button onClick={() => { window.location.href = 'https://mystudentshub.netlify.app/'; }}>MyStudentHub</button>
        </div>
      </section>

      <div style={{ width: '100%', display: 'flex', justifyContent: 'center', background: 'white' }}>
        <section className="news-container-wrapper">
          <div className="news-top-row">
            <InfographicSlider />
            <LatestPublications />
          </div>

          <div className="news-bottom-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '25px' }}>
            <a href="https://www.dosm.gov.my/portal-main/arc-calendar" target="_blank" rel="noreferrer" className="news-group-box" style={{ ...boxStyle, textDecoration: 'none', color: 'inherit' }}>
              <div className="visual-area" style={{ height: '240px', width: '100%' }}>
                <img src="/images/kalendar arc.jpg" alt="Kalendar" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
              <div className="label-area lang-txt" style={labelStyle}>{t('📅 Kalendar Awal Keluaran', '📅 Advance Release Calendar')}</div>
            </a>
            <div className="news-group-box" style={boxStyle}>
              <div className="visual-area" style={{ height: '240px', width: '100%' }}>
                <iframe title="Teaser" src="https://www.youtube.com/embed/2R5ElWQ1k2o?rel=0&controls=1" style={{ width: '100%', height: '100%', border: 'none', display: 'block' }} allowFullScreen></iframe>
              </div>
              <div className="label-area lang-txt" style={labelStyle}>{t('📢 Teaser Keluaran', '📢 Release Teaser')}</div>
            </div>
          </div>
        </section>
      </div>

      <SiteFooter />
    </>
  );
}

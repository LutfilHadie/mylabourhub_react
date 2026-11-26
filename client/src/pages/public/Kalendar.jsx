import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import { dataKalendar, warnKategori, namaBulan, namaHari } from '../../data/kalendar.js';
import css from './Kalendar.css?inline';

// Converted from kalendar.php (data: js/data_kalendar.js → src/data/kalendar.js)
const FALLBACK = { bg: '#f1f5f9', text: '#475569' };
const sameMonth = (d, y, m) => d.getFullYear() === y && d.getMonth() === m;

export default function Kalendar() {
  const { setLang } = useLang();
  usePageStyles(css, 'Kalendar');
  useDocumentTitle('Kalendar Penerbitan - MyLabourHub');

  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [tip, setTip] = useState(null); // { ev, x, y }

  const changeMonth = (dir) => {
    let m = month + dir;
    let y = year;
    if (m > 11) { m = 0; y += 1; }
    if (m < 0) { m = 11; y -= 1; }
    setMonth(m);
    setYear(y);
  };
  const goToday = () => { setYear(today.getFullYear()); setMonth(today.getMonth()); };

  // Calendar cells
  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrev = new Date(year, month, 0).getDate();
    const evMap = {};
    dataKalendar.filter((e) => sameMonth(new Date(e.tarikh), year, month)).forEach((e) => {
      const day = parseInt(e.tarikh.split('-')[2], 10);
      (evMap[day] ||= []).push(e);
    });
    const total = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    return Array.from({ length: total }, (_, i) => {
      if (i < firstDay) return { day: daysInPrev - firstDay + i + 1, other: true, dow: i % 7 };
      if (i >= firstDay + daysInMonth) return { day: i - firstDay - daysInMonth + 1, other: true, dow: i % 7 };
      const day = i - firstDay + 1;
      return { day, other: false, dow: i % 7, events: evMap[day] || [] };
    });
  }, [year, month]);

  // Sidebar: upcoming events (current month) or all events of the month being viewed
  const isCurrentMonth = month === today.getMonth() && year === today.getFullYear();
  const sidebarEvents = useMemo(() => {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    return dataKalendar
      .filter((e) => { const d = new Date(e.tarikh); return sameMonth(d, year, month) && (isCurrentMonth ? d >= t0 : true); })
      .sort((a, b) => new Date(a.tarikh) - new Date(b.tarikh));
  }, [year, month, isCurrentMonth]);

  // Tooltip follows the mouse
  useEffect(() => {
    if (!tip) return undefined;
    const move = (e) => setTip((t) => (t ? { ...t, x: e.clientX, y: e.clientY } : t));
    document.addEventListener('mousemove', move);
    return () => document.removeEventListener('mousemove', move);
  }, [tip?.ev]);

  const tipStyle = tip ? {
    left: Math.min(tip.x + 12, window.innerWidth - 300 - 16) + 'px',
    top: Math.min(tip.y + 12, window.innerHeight - 120 - 16) + 'px',
  } : undefined;
  const tipDate = tip ? new Date(tip.ev.tarikh) : null;
  const tipColour = tip ? (warnKategori[tip.ev.kategori] || FALLBACK) : FALLBACK;

  return (
    <>
      <header>
        <div className="logo">
          <a href="https://www.dosm.gov.my/" target="_blank" rel="noreferrer"><img src="/images/jata-negara.jpg" alt="Jata Negara" /></a>{' '}
          <Link to="/"><img src="/images/mylabourhub.png" alt="MyLabourHub" /></Link>
        </div>
        <div className="header-right">
          <div className="top-tools">
            <div className="language-selector">
              <a href="#" onClick={(e) => { e.preventDefault(); setLang('bm'); }}>BM</a> | <a href="#" onClick={(e) => { e.preventDefault(); setLang('en'); }}>EN</a>
            </div>
            <div className="search-container">
              <input type="text" placeholder="Cari di sini" /> <span className="search-icon">🔍</span>
            </div>
            <Link to="/log-masuk" className="login-btn">Log Masuk</Link>
          </div>
          <nav>
            <Link to="/">Laman Utama</Link> <Link to="/mengenai-kami">Mengenai Kami</Link>
            <div className="dropdown">
              <Link to="/visualisasi">Modul Interaktif</Link>
              <div className="dropdown-content">
                <Link to="/visualisasi">Visualisasi</Link> <Link to="/eksplorasi">Eksplorasi Statistik</Link> <Link to="/dashboard-oga">Dashboard OGA</Link>
              </div>
            </div>
            <div className="dropdown">
              <a href="#" onClick={(e) => e.preventDefault()}>Penerbitan</a>
              <div className="dropdown-content">
                <Link to="/penerbitan/penerbitan-dosm">Penerbitan DOSM</Link> <Link to="/penerbitan/infografik">Infografik</Link>
              </div>
            </div>
            <div className="dropdown">
              <a href="#" onClick={(e) => e.preventDefault()}>Komunikasi</a>
              <div className="dropdown-content">
                <Link to="/kenyataan-media">Kenyataan Media</Link> <Link to="/liputan-media">Liputan Media</Link>
              </div>
            </div>
            <a href="#" onClick={(e) => e.preventDefault()}>Komuniti</a>
          </nav>
        </div>
      </header>

      <div className="main-content">
        <div className="breadcrumb">
          <Link to="/">Laman Utama</Link> &rsaquo; Kalendar Penerbitan
        </div>
        <div className="cal-layout">
          <div className="calendar-card">
            <div className="cal-toolbar">
              <div className="cal-nav">
                <button className="cal-nav-btn" onClick={() => changeMonth(-1)}>&#8249;</button>
                <div className="cal-month-label" id="calMonthLabel">{namaBulan[month]} {year}</div>
                <button className="cal-nav-btn" onClick={() => changeMonth(1)}>&#8250;</button>
                <button className="cal-today-btn" onClick={goToday}>Hari Ini</button>
              </div>
              <div className="cal-legend" id="calLegend">
                {Object.entries(warnKategori).map(([kat, w]) => (
                  <div className="legend-item" key={kat}><span className="legend-dot" style={{ background: w.dot }}></span>{kat}</div>
                ))}
              </div>
            </div>
            <div className="cal-grid-header">
              <div>Ahad</div><div>Isnin</div><div>Selasa</div><div>Rabu</div><div>Khamis</div><div>Jumaat</div><div>Sabtu</div>
            </div>
            <div className="cal-grid" id="calGrid">
              {cells.map((c, i) => {
                const isToday = !c.other && c.day === today.getDate() && isCurrentMonth;
                return (
                  <div key={i} className={'cal-cell' + (c.other ? ' other-month' : '') + (isToday ? ' today' : '')}>
                    <div className={'cal-cell-day' + (c.dow === 0 || c.dow === 6 ? ' weekend' : '')}>{c.day}</div>
                    {!c.other && c.events.slice(0, 2).map((ev, j) => {
                      const w = warnKategori[ev.kategori] || FALLBACK;
                      return (
                        <div
                          key={j}
                          className="cal-event"
                          style={{ background: w.bg, color: w.text }}
                          onMouseEnter={(e) => setTip({ ev, x: e.clientX, y: e.clientY })}
                          onMouseLeave={() => setTip(null)}
                        >
                          {ev.tajuk}
                        </div>
                      );
                    })}
                    {!c.other && c.events.length > 2 && <div className="cal-more">+{c.events.length - 2} lagi</div>}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="cal-sidebar">
            <div className="cal-sidebar-header" id="sidebarTitle">
              {(isCurrentMonth ? 'Akan Datang — ' : 'Penerbitan — ') + namaBulan[month] + ' ' + year}
            </div>
            <div className="sidebar-event-list" id="sidebarList">
              {sidebarEvents.length === 0 && (
                <div style={{ padding: '20px', color: '#94a3b8', fontSize: '13px' }}>Tiada penerbitan bulan ini.</div>
              )}
              {sidebarEvents.map((ev, i) => {
                const d = new Date(ev.tarikh);
                const w = warnKategori[ev.kategori] || FALLBACK;
                return (
                  <div className="sidebar-event-item" key={i}>
                    <div className="sidebar-date-badge">
                      <div className="s-day">{d.getDate()}</div>
                      <div className="s-bln">{namaBulan[d.getMonth()].substring(0, 3)}</div>
                    </div>
                    <div className="sidebar-event-info">
                      <div className="s-title">{ev.tajuk}</div>
                      <span className="s-kat" style={{ background: w.bg, color: w.text }}>{ev.kategori}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className={'tooltip-box' + (tip ? ' show' : '')} id="tooltipBox" style={tipStyle}>
        {tip && (
          <>
            <div className="tooltip-date" id="ttDate">
              {namaHari[tipDate.getDay()]}, {tipDate.getDate()} {namaBulan[tipDate.getMonth()]} {tipDate.getFullYear()}
            </div>
            <div className="tooltip-title" id="ttTitle">{tip.ev.tajuk}</div>
            <span className="tooltip-kat" id="ttKat" style={{ background: tipColour.bg, color: tipColour.text }}>{tip.ev.kategori}</span>
          </>
        )}
      </div>

      <footer className="footer-section">
        <div className="footer-top">
          <div className="contact-info">
            <h4>Hubungi Kami</h4>
            <p>📧 mylabourhub@dosm.gov.my</p>
            <p>📞 03 8885 7000</p>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="footer-links">
            <a href="#">HUBUNGI KAMI</a> | <a href="#">MAKLUM BALAS</a> | <a href="#">SOALAN LAZIM</a> | <a href="#">PENAFIAN</a> | <a href="#">DASAR PRIVASI</a> | <a href="#">PETA LAMAN</a>
          </div>
          <p className="copyright-text">© 2026 Jabatan Perangkaan Malaysia. Hakcipta Terpelihara.</p>
        </div>
      </footer>
    </>
  );
}

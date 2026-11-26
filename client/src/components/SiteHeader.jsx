import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';

/**
 * The <header> block that was copy-pasted into every public PHP page.
 *
 * `search` lets a page wire the header search box to its own filter
 * (liputan_media.php used it as #sourceFilter).
 */
export default function SiteHeader({ search }) {
  const { t, lang, setLang } = useLang();
  const bmRef = useRef(null);
  const enRef = useRef(null);

  // language-manager.js forced the active colour with `!important`
  useLayoutEffect(() => {
    const paint = (el, active) => {
      if (!el) return;
      el.style.setProperty('color', active ? '#ffcc00' : '#ffffff', 'important');
      el.style.fontWeight = active ? 'bold' : 'normal';
    };
    paint(bmRef.current, lang === 'bm');
    paint(enRef.current, lang === 'en');
  }, [lang]);

  const choose = (l) => (e) => {
    e.preventDefault();
    setLang(l);
  };

  return (
    <header>
      <div className="logo">
        <a href="https://www.dosm.gov.my/" target="_blank" rel="noreferrer">
          <img src={t('/images/jata-negara.jpg', '/images/jata-negara-en.png')} className="lang-txt" alt="Jata Negara" />
        </a>{' '}
        <Link to="/">
          <img src="/images/mylabourhub.png" alt="MyLabourHub" />
        </Link>
      </div>

      <div className="header-right-content">
        <div className="top-tools">
          <div className="language-selector">
            <span className="lang-txt">{t('Pilihan Bahasa: ', 'Language: ')}</span>{' '}
            <a href="#" id="lang-bm" ref={bmRef} onClick={choose('bm')}>BM</a>
            {' '}|{' '}
            <a href="#" id="lang-en" ref={enRef} onClick={choose('en')}>EN</a>
          </div>
          <div className="search-container">
            <input
              type="text"
              id={search?.id}
              placeholder={search?.placeholder ?? t('Cari di sini...', 'Search Here...')}
              value={search?.value}
              onChange={search?.onChange}
              onKeyUp={search?.onKeyUp}
            />{' '}
            <span className="search-icon">🔍</span>
          </div>
          <Link to="/log-masuk" className="login-btn lang-txt">{t('Log Masuk', 'Login')}</Link>
        </div>

        <nav>
          <Link to="/"><span className="lang-txt">{t('Laman Utama', 'Home')}</span></Link>{' '}
          <Link to="/mengenai-kami"><span className="lang-txt">{t('Mengenai Kami', 'About Us')}</span></Link>

          <div className="dropdown">
            <Link to="/visualisasi"><span className="lang-txt">{t('Modul Interaktif', 'Interactive Modules')}</span></Link>
            <div className="dropdown-content">
              <Link to="/visualisasi"><span className="lang-txt">{t('Visualisasi', 'Visualisation')}</span></Link>{' '}
              <Link to="/eksplorasi"><span className="lang-txt">{t('Eksplorasi Statistik', 'Statistical Exploration')}</span></Link>{' '}
              <Link to="/dashboard-oga"><span className="lang-txt">{t('Dashboard OGA', 'OGA Dashboard')}</span></Link>{' '}
              <a href="https://mystudentshub.netlify.app/">MyStudentHub</a>
            </div>
          </div>

          <div className="dropdown">
            <a href="#" className="dropbtn" onClick={(e) => e.preventDefault()}>
              <span className="lang-txt">{t('Penerbitan', 'Publications')}</span>
            </a>
            <div className="dropdown-content">
              <Link to="/penerbitan/penerbitan-dosm"><span className="lang-txt">{t('Penerbitan DOSM', 'DOSM Publications')}</span></Link>{' '}
              <Link to="/penerbitan/teknikal-glosari"><span className="lang-txt">{t('Nota Teknikal (TBC)', 'Technical Notes (TBC)')}</span></Link>{' '}
              <Link to="/penerbitan/piawaian-klasifikasi"><span className="lang-txt">{t('Piawaian & Klasifikasi', 'Standards & Classifications')}</span></Link>{' '}
              <Link to="/penerbitan/kertas-kajian"><span className="lang-txt">{t('Kertas Kajian', 'Research Papers')}</span></Link>{' '}
              <Link to="/penerbitan/newsletter"><span className="lang-txt">{t('Newsletter', 'Newsletter')}</span></Link>{' '}
              <Link to="/penerbitan/infografik"><span className="lang-txt">{t('Infografik', 'Infographics')}</span></Link>
            </div>
          </div>

          <div className="dropdown">
            <a href="#" className="dropbtn" onClick={(e) => e.preventDefault()}>
              <span className="lang-txt">{t('Komunikasi', 'Communications')}</span>
            </a>
            <div className="dropdown-content">
              <Link to="/kenyataan-media"><span className="lang-txt">{t('Kenyataan Media', 'Media Statements')}</span></Link>{' '}
              <Link to="/liputan-media"><span className="lang-txt">{t('Liputan Media', 'Media Coverage')}</span></Link>{' '}
              <Link to="/hubungi-kami"><span className="lang-txt">{t('Hubungi Kami & Maklum Balas', 'Contact Us & Feedback')}</span></Link>
              <div className="dropdown-divider"></div>
              {/* kayra_gpt.html was linked but not part of the upload — put it in client/public/ */}
              <a href="/kayra_gpt.html" style={{ background: '#fff9e6', fontWeight: 'bold', color: '#0b3557' }}>✨ KAYRA-GPT</a>
            </div>
          </div>

          <a href="#" onClick={(e) => e.preventDefault()}>
            <span className="lang-txt">{t('Komuniti', 'Community')}</span>
          </a>
        </nav>
      </div>
    </header>
  );
}

import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';

/** The smaller header used by login.php and register.php. */
export default function SimpleHeader() {
  const { t, lang, setLang } = useLang();
  const bmRef = useRef(null);
  const enRef = useRef(null);

  useLayoutEffect(() => {
    const paint = (el, active) => {
      if (!el) return;
      el.style.setProperty('color', active ? '#ffcc00' : '#ffffff', 'important');
      el.style.fontWeight = active ? 'bold' : 'normal';
    };
    paint(bmRef.current, lang === 'bm');
    paint(enRef.current, lang === 'en');
  }, [lang]);

  return (
    <header>
      <div className="logo">
        <a href="https://www.dosm.gov.my/" target="_blank" rel="noreferrer">
          <img src={t('/images/jata-negara.jpg', '/images/jata-negara-en.png')} alt="Jata Negara" />
        </a>{' '}
        <Link to="/"><img src="/images/mylabourhub.png" alt="MyLabourHub" /></Link>
      </div>
      <div className="header-right-content">
        <div className="language-selector">
          <span className="lang-txt">{t('Pilihan Bahasa:', 'Language:')}</span>{' '}
          <a href="#" id="lang-bm" ref={bmRef} onClick={(e) => { e.preventDefault(); setLang('bm'); }}>BM</a>
          {' '}|{' '}
          <a href="#" id="lang-en" ref={enRef} onClick={(e) => { e.preventDefault(); setLang('en'); }}>EN</a>
        </div>
        <Link to="/" className="back-btn-small lang-txt">{t('Laman Utama', 'Home')}</Link>
      </div>
    </header>
  );
}

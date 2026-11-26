import { useLang } from '../i18n/LanguageContext.jsx';
import VisitorCount from './VisitorCount.jsx';

const LINKS = [
  ['HUBUNGI KAMI', 'CONTACT US'],
  ['MAKLUM BALAS', 'FEEDBACK'],
  ['SOALAN LAZIM', 'FAQ'],
  ['PENAFIAN', 'DISCLAIMER'],
  ['DASAR PRIVASI', 'PRIVACY POLICY'],
  ['DASAR KESELAMATAN', 'SECURITY POLICY'],
  ['SYARAT PENGGUNAAN DATA', 'DATA TERMS OF USE'],
  ['KEPERLUAN SISTEM', 'SYSTEM REQUIREMENTS'],
  ['PETA LAMAN', 'SITE MAP'],
];

const ICONS = {
  Instagram: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z',
  Facebook: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
  'X (Twitter)': 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  YouTube: 'M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
};
const SOCIAL = [
  ['https://www.instagram.com/statsmalaysia/', 'Instagram'],
  ['https://www.facebook.com/StatsMalaysia/', 'Facebook'],
  ['https://x.com/StatsMalaysia', 'X (Twitter)'],
  ['https://www.youtube.com/@StatsMalaysia', 'YouTube'],
];

/** The <footer class="footer-section"> block shared by the public pages. */
export default function SiteFooter({ showVisitors = true }) {
  const { t } = useLang();
  return (
    <footer className="footer-section">
      <div className="footer-top">
        <div className="contact-info">
          <h4 className="lang-txt">{t('Hubungi Kami', 'Contact Us')}</h4>
          <div className="contact-details">
            <p>📧 mylabourhub@dosm.gov.my</p>
            <p>📞 03 8885 7000 / 03 8888 9248</p>
          </div>
        </div>
        <div className="stats-social-wrapper">
          {showVisitors && (
            <p id="footer-visitor-text">
              <span className="lang-txt">{t('Jumlah Pelawat: ', 'Visitor Count: ')}</span>{' '}
              <strong style={{ fontFamily: "'Courier New', monospace", color: '#ffffff', padding: '2px 8px', borderRadius: '4px' }}>
                <VisitorCount />
              </strong>
            </p>
          )}
          <div className="social-icons">
            {SOCIAL.map(([href, title]) => (
              <a key={title} href={href} className="social-box" title={title} target="_blank" rel="noreferrer">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d={ICONS[title]} />
                </svg>
              </a>
            ))}
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="footer-links">
          {LINKS.map(([bm, en], i) => (
            <span key={bm}>
              {i > 0 && ' | '}
              <a href="#" onClick={(e) => e.preventDefault()}><span className="lang-txt">{t(bm, en)}</span></a>
            </span>
          ))}
        </div>
        <p className="copyright-text lang-txt" style={{ marginTop: '10px' }}>
          {t('© 2026 Jabatan Perangkaan Malaysia. Hakcipta Terpelihara.', '© 2026 Department of Statistics Malaysia. All Rights Reserved.')}
        </p>
      </div>
    </footer>
  );
}

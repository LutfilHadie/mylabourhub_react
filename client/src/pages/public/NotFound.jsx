import { Link } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { useDocumentTitle } from '../../hooks/usePageStyles.js';

export default function NotFound() {
  const { t } = useLang();
  useDocumentTitle('404 - MyLabourHub');
  return (
    <div style={{ fontFamily: 'Inter, Arial, sans-serif', textAlign: 'center', padding: '80px 20px', color: '#0b3557' }}>
      <h1 style={{ fontSize: '64px', margin: 0 }}>404</h1>
      <p style={{ margin: '10px 0 25px', color: '#64748b' }}>{t('Halaman tidak dijumpai.', 'Page not found.')}</p>
      <Link to="/" style={{ background: '#0b3557', color: 'white', padding: '10px 24px', borderRadius: '25px', textDecoration: 'none', fontWeight: 600 }}>
        {t('Kembali ke Laman Utama', 'Back to Home')}
      </Link>
    </div>
  );
}

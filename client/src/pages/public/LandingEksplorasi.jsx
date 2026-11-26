import { Link } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import css from './LandingEksplorasi.css?inline';

// Converted from landing_eks.php
export default function LandingEksplorasi() {
  const { t } = useLang();
  usePageStyles(css, 'LandingEksplorasi');
  useDocumentTitle('Eksplorasi Statistik - MyLabourHub');

  return (
    <>
      <SiteHeader />
      <div className="breadcrumb">
        <span className="lang-txt">{t("MODUL INTERAKTIF", "INTERACTIVE MODULE")}</span>
        {' '}
        <span className="breadcrumb-separator">&gt;</span>
        {' '}
        <span className="lang-txt">{t("EKSPLORASI STATISTIK", "STATISTICAL EXPLORATION")}</span>
      </div>
      <main>
        <div className="container-wrapper">
          <Link to="/eksplorasi/papar?tema=penawaran" className="card">
            <img src="/images/landing page thumbnail/penawaran buruh.png" className="card-image" alt="1" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("PENAWARAN BURUH", "LABOUR SUPPLY")}</span>
              </h3>
            </div>
          </Link>
          {' '}
          <Link to="/eksplorasi/papar?tema=permintaan" className="card">
            <img src="/images/landing page thumbnail/permintaan buruh.jpeg" className="card-image" alt="2" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("PERMINTAAN BURUH", "LABOUR DEMAND")}</span>
              </h3>
            </div>
          </Link>
          {' '}
          <Link to="/eksplorasi/papar?tema=produktiviti" className="card">
            <img src="/images/landing page thumbnail/produktiviti buruh.png" className="card-image" alt="3" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("PRODUKTIVITI BURUH", "LABOUR PRODUCTIVITY")}</span>
              </h3>
            </div>
          </Link>
          {' '}
          <Link to="/eksplorasi/papar?tema=siswazah" className="card">
            <img src="/images/landing page thumbnail/siswazah.jpg" className="card-image" alt="4" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("SISWAZAH", "GRADUATES")}</span>
              </h3>
            </div>
          </Link>
          {' '}
          <Link to="/eksplorasi/papar?tema=informal" className="card">
            <img src="/images/landing page thumbnail/sektor informal.jpeg" className="card-image" alt="5" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("SEKTOR INFORMAL", "INFORMAL SECTOR")}</span>
              </h3>
            </div>
          </Link>
          {' '}
          <Link to="/eksplorasi/papar?tema=kos" className="card">
            <img src="/images/landing page thumbnail/kos buruh.jpeg" className="card-image" alt="6" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("KOS BURUH", "LABOUR COST")}</span>
              </h3>
            </div>
          </Link>
          {' '}
          <Link to="/eksplorasi/papar?tema=pmks" className="card">
            <img src="/images/landing page thumbnail/pmks.jpeg" className="card-image" alt="7" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("PMKS", "MSME")}</span>
              </h3>
            </div>
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

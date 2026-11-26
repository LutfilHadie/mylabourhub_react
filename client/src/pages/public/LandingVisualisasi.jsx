import { Link } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import css from './LandingVisualisasi.css?inline';

// Converted from landing_vis.php
export default function LandingVisualisasi() {
  const { t } = useLang();
  usePageStyles(css, 'LandingVisualisasi');
  useDocumentTitle('Visualisasi - MyLabourHub');

  return (
    <>
      <SiteHeader />
      <div className="breadcrumb">
        <span className="lang-txt">{t("MODUL INTERAKTIF", "INTERACTIVE MODULE")}</span>
        {' '}
        <span className="breadcrumb-separator">&gt;</span>
        {' '}
        <span className="lang-txt">{t("VISUALISASI", "VISUALIZATION")}</span>
      </div>
      <main>
        <div className="container-wrapper">
          <Link to="/visualisasi/papar?tema=penawaran" className="card">
            <img src="/images/landing page thumbnail/penawaran buruh.png" className="card-image" alt="Penawaran" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("PENAWARAN BURUH", "LABOUR SUPPLY")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
          {' '}
          <Link to="/visualisasi/papar?tema=permintaan" className="card">
            <img src="/images/landing page thumbnail/permintaan buruh.jpeg" className="card-image" alt="Permintaan" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("PERMINTAAN BURUH", "LABOUR DEMAND")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
          {' '}
          <Link to="/visualisasi/papar?tema=produktiviti" className="card">
            <img src="/images/landing page thumbnail/produktiviti buruh.png" className="card-image" alt="Produktiviti" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("PRODUKTIVITI BURUH", "LABOUR PRODUCTIVITY")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
          {' '}
          <Link to="/visualisasi/papar?tema=siswazah" className="card">
            <img src="/images/landing page thumbnail/siswazah.jpg" className="card-image" alt="Siswazah" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("SISWAZAH", "GRADUATES")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
          {' '}
          <Link to="/visualisasi/papar?tema=informal" className="card">
            <img src="/images/landing page thumbnail/sektor informal.jpeg" className="card-image" alt="Informal" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("SEKTOR INFORMAL", "INFORMAL SECTOR")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
          {' '}
          <Link to="/visualisasi/papar?tema=kos" className="card">
            <img src="/images/landing page thumbnail/kos buruh.jpeg" className="card-image" alt="Kos" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("KOS BURUH", "LABOUR COST")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
          {' '}
          <Link to="/visualisasi/papar?tema=pmks" className="card">
            <img src="/images/landing page thumbnail/pmks.jpeg" className="card-image" alt="PMKS" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("PMKS", "MSME")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
          {' '}
          <Link to="/visualisasi/papar?tema=sdg" className="card">
            <img src="/images/landing page thumbnail/sdg.jpeg" className="card-image" alt="SDG" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("SDG", "SDG")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
          {' '}
          <Link to="/visualisasi/papar?tema=khas" className="card">
            <img src="/images/landing page thumbnail/edisi khas.jpeg" className="card-image" alt="Khas" />
            <div className="card-content">
              <h3>
                <span className="lang-txt">{t("EDISI KHAS", "SPECIAL EDITION")}</span>
              </h3>
              <p>
                <span className="lang-txt">{t("Keluaran Terkini", "Latest Release")}</span>
                : XXX
              </p>
            </div>
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

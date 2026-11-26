import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';
import SiteHeader from './SiteHeader.jsx';
import SiteFooter from './SiteFooter.jsx';
import { GUIDE_PDF, GUIDE_VIDEO } from '../data/dashboards.js';

/**
 * Shared layout of visualisasi.php and eksplorasi.php:
 * left sidebar with themes → indicators, a Power BI iframe, a right sidebar,
 * the floating "user guide" button and its modal.
 *
 * variant: 'visualisasi' | 'eksplorasi'
 */
export default function PowerBiExplorer({ variant, menu, translations }) {
  const { t, lang, isEn } = useLang();
  const [params] = useSearchParams();
  const tr = translations[lang] || translations.bm;

  const [openGroup, setOpenGroup] = useState(null);
  const [selected, setSelected] = useState(null); // { groupId, index }
  const [showGuide, setShowGuide] = useState(false);
  const [collapsed, setCollapsed] = useState(() => window.innerWidth <= 768);
  const [guideModal, setGuideModal] = useState(false);
  const [floatingHidden, setFloatingHidden] = useState(false);
  const [modalVideoKey, setModalVideoKey] = useState(0);

  const current = useMemo(() => {
    if (!selected) return null;
    return menu.find((g) => g.id === selected.groupId)?.items[selected.index] ?? null;
  }, [menu, selected]);

  // Initial selection: ?tema=xxx opens that group and its first indicator
  useEffect(() => {
    const tema = (params.get('tema') || '').toLowerCase();
    const group = menu.find((g) => g.id === tema) || menu[0];
    setOpenGroup(group.id);
    setSelected({ groupId: group.id, index: 0 });
    setShowGuide(false);
  }, [params, menu]);

  const pick = useCallback((groupId, index) => {
    setSelected({ groupId, index });
    setShowGuide(false);
    if (window.innerWidth <= 768) setCollapsed(true);
  }, []);

  const toggleGroup = (id) => setOpenGroup((g) => (g === id ? null : id));

  // URL for the iframe — the bilingual reports switch with the language
  let frameUrl = 'about:blank';
  if (current) {
    const raw = typeof current.url === 'object' ? (current.url[isEn ? 'en' : 'bm'] || current.url.bm) : current.url;
    frameUrl = raw.startsWith('metadata.html') ? raw.replace('metadata.html', '/metadata') : raw;
  }

  // Breadcrumb text
  let breadcrumb;
  if (showGuide) {
    breadcrumb = t('PANDUAN PENGGUNA', 'USER GUIDE');
  } else if (current && variant === 'visualisasi') {
    const tema = tr[current.tema] || current.tema;
    const ind = tr[current.indikator] || current.indikator;
    breadcrumb = `${tr.modul} > ${tr.page} > ${tema.toUpperCase()} > ${ind.toUpperCase()}`;
  } else if (current) {
    const tema = tr[current.tema] || current.tema;
    breadcrumb = `${tr['breadcrumb-base']} > ${tema} > ${current.indikator.toUpperCase()}`;
  } else {
    breadcrumb = variant === 'visualisasi' ? `${tr.modul} > ` : tr['breadcrumb-base'];
  }

  const openGuideInContainer = () => {
    setShowGuide(true);
    setSelected((s) => (variant === 'eksplorasi' ? null : s));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    document.body.style.overflow = guideModal ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [guideModal]);

  const closeModal = () => {
    setGuideModal(false);
    setModalVideoKey((k) => k + 1); // reload iframe = stop the video
  };

  const guideMenuStyle = variant === 'visualisasi'
    ? { backgroundColor: '#ffcc00', color: '#0b3557', fontWeight: 'bold', marginTop: '15px', borderRadius: '4px', border: '1px solid #0b3557', textAlign: 'left', paddingLeft: '20px', display: 'block', width: '100%' }
    : { backgroundColor: '#ffcc00', color: '#0b3557', fontWeight: 'bold', marginTop: '10px' };

  return (
    <>
      <SiteHeader />
      <div className="main-dashboard">
        <aside className={'sidebar-left' + (collapsed ? ' collapsed' : '')}>
          <div className="sidebar-header">
            <button id="toggleSidebar" className="toggle-btn-inner" onClick={() => setCollapsed((c) => !c)}>☰</button>
          </div>

          {menu.map((group) => (
            <Fragment key={group.id}>
              <div className={'menu-item' + (openGroup === group.id ? ' active' : '')} onClick={() => toggleGroup(group.id)}>
                <span className="lang-txt">{t(group.bm, group.en)}</span> <span className="arrow">▼</span>
              </div>
              <ul className="sub-menu" id={`dropdown-${group.id}`} style={{ display: openGroup === group.id ? 'block' : 'none' }}>
                {group.items.map((item, i) => (
                  <li
                    key={i}
                    className={!showGuide && selected?.groupId === group.id && selected?.index === i ? 'active' : undefined}
                    onClick={() => pick(group.id, i)}
                  >
                    <span className="lang-txt">{t(item.bm, item.en)}</span>
                  </li>
                ))}
              </ul>
            </Fragment>
          ))}

          <div className="menu-item lang-txt" onClick={openGuideInContainer} style={guideMenuStyle}>
            {t('PANDUAN PENGGUNA', 'USER GUIDE')}
          </div>
        </aside>

        <main className="content-center">
          <div className="breadcrumb" id="breadcrumb-text">{breadcrumb}</div>

          {!showGuide && (
            <div className="powerbi-container" id="main-powerbi-view">
              <div className="powerbi-wrapper">
                <iframe id="powerbi-frame" title="Power BI" src={frameUrl} allowFullScreen></iframe>
              </div>
            </div>
          )}

          {showGuide && (
            <div className="powerbi-container" id="main-guide-view">
              <div className="powerbi-wrapper" style={{ padding: '30px', background: '#f9f9f9', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px', border: '1px solid #ccc', height: 'auto', minHeight: '550px', overflow: 'visible' }}>
                <div className="video-container" style={{ position: 'relative', width: '80%', paddingBottom: '45%', height: '0', overflow: 'hidden', borderRadius: '8px', background: '#000', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
                  <iframe id="containerGuideVideo" title="Panduan" src={GUIDE_VIDEO} style={{ position: 'absolute', top: '0', left: '0', width: '100%', height: '100%', border: 'none' }} allowFullScreen></iframe>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                  <a href={GUIDE_PDF} className="download-pdf-btn" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '10px', width: 'auto', minWidth: '300px', padding: '12px 25px', background: '#0b3557', color: 'white', textDecoration: 'none', borderRadius: '5px', fontWeight: 'bold', fontSize: '14px', transition: '0.3s', border: 'none', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }}>
                    <span id="pdf-btn-text">{t('MUAT TURUN PDF PANDUAN', 'DOWNLOAD PDF GUIDE')}</span>
                    <span style={{ fontSize: '18px' }}>📥</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </main>

        <aside className="sidebar-right">
          <strong className="lang-txt">{t('Kandungan', variant === 'visualisasi' ? 'Contents' : 'Content')}</strong>
          {variant === 'visualisasi' ? (
            <ul>
              <li><a href="#" onClick={(e) => e.preventDefault()}><span className="lang-txt">{t('Infografik', 'Infographics')}</span></a></li>
              <li><a href="#" onClick={(e) => e.preventDefault()}><span className="lang-txt">{t('Penerbitan', 'Publications')}</span></a></li>
              <li><a href="#" onClick={(e) => e.preventDefault()}><span className="lang-txt">{t('Kenyataan Media', 'Media Statement')}</span></a></li>
            </ul>
          ) : (
            <ul>
              <li className="lang-txt">{t('Infografik', 'Infographics')}</li>
              <li className="lang-txt">{t('Penerbitan', 'Publications')}</li>
              <li className="lang-txt">{t('Kenyataan Media', 'Media Statement')}</li>
            </ul>
          )}
          {variant === 'visualisasi' && (
            <div className="menu-item lang-txt" onClick={openGuideInContainer} style={{ backgroundColor: '#ffcc00', color: '#0b3557', fontWeight: 'bold', marginTop: '15px', borderRadius: '4px', border: '1px solid #0b3557', textAlign: 'center' }}>
              {t('PANDUAN PENGGUNA', 'USER GUIDE')}
            </div>
          )}
        </aside>
      </div>

      {!floatingHidden && (
        <div id="floating-guide-container" style={{ position: 'fixed', bottom: '30px', right: '30px', zIndex: 9999 }}>
          <div className="guide-button" id="full-guide-btn" onClick={() => setGuideModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="guide-icon">📺</span>
            <span
              onClick={(e) => { e.stopPropagation(); setFloatingHidden(true); }}
              style={{ marginLeft: '10px', fontSize: '20px', borderLeft: '1px solid #0b3557', paddingLeft: '10px', cursor: 'pointer' }}
            >−</span>
          </div>
        </div>
      )}

      <div id="userGuideModal" className="video-modal" style={{ display: guideModal ? 'block' : 'none' }} onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
        <div className="modal-content" style={{ maxWidth: '700px', width: '90%' }}>
          <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 20px', background: '#0b3557', color: 'white' }}>
            <h3 className="lang-txt">{t('Panduan Pengguna MyLabourHub', 'MyLabourHub User Guide')}</h3>
            <span className="close-modal" onClick={closeModal} style={{ cursor: 'pointer', fontSize: '28px', color: 'white' }}>&times;</span>
          </div>
          <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="video-container" style={{ paddingBottom: '56.25%', position: 'relative', height: '0', background: '#000', borderRadius: '8px', overflow: 'hidden' }}>
              <iframe key={modalVideoKey} id="guideVideo" title="Panduan Pengguna" src={GUIDE_VIDEO} style={{ position: 'absolute', top: '0', left: '0', width: '100%', height: '100%', border: 'none' }} allowFullScreen></iframe>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', borderTop: '1px solid #eee', paddingTop: '15px' }}>
              <a href={GUIDE_PDF} className="download-pdf-btn" style={{ width: '100%', justifyContent: 'center', padding: '12px' }}>
                <span style={{ fontSize: '14px' }}>{t('Muat Turun PDF Panduan Pengguna', 'Download User Guide PDF')}</span>{' '}
                <i style={{ fontStyle: 'normal', fontSize: '18px' }}>📥</i>
              </a>
            </div>
          </div>
        </div>
      </div>

      <SiteFooter />
    </>
  );
}

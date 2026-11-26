import { api } from '../api/client.js';
import { useLang } from '../i18n/LanguageContext.jsx';
import { getTranslatedSource, paparTranslation } from '../data/publicationI18n.js';
import { DEFAULT_THUMB, cardThumb, highlightParts } from '../utils/publications.js';

/** Count a view (was update_hits.php) */
export async function countHit(id, table) {
  if (!id) return null;
  try {
    const r = await api.post('/hits', { id, category: table });
    return r.success ? r.new_hits : null;
  } catch {
    return null;
  }
}

/** One card in the publication grid (renderCards() in new_penerbitan-dosm.js). */
export function PublicationCard({ card, table, query, onHit }) {
  const { langCode } = useLang();
  const isEn = langCode === 'en';
  const title = isEn && card.title_en ? card.title_en : card.title_ms;
  const url = isEn && card.url_en ? card.url_en : card.url_ms;
  const thumb = cardThumb(card, langCode, table);

  const open = () => {
    if (url) window.open(url, '_blank');
    countHit(card.id_auto, table).then((n) => n !== null && onHit?.(card.id_auto, n));
  };

  return (
    <div className="card newsletter-card clickable-card">
      <div className="card-img-container" style={{ position: 'relative', background: '#f4f4f4' }} onClick={open}>
        <div className="card-shade-overlay" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '50%', background: 'linear-gradient(to bottom,rgba(0,0,0,0.5) 0%,rgba(0,0,0,0) 100%)', zIndex: 1, pointerEvents: 'none' }} />
        {card.series_id && <span className="series-badge-overlay" style={{ zIndex: 2 }}>{card.series_id}</span>}
        <img
          src={thumb}
          alt=""
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(DEFAULT_THUMB)) e.currentTarget.src = DEFAULT_THUMB;
            else e.currentTarget.style.opacity = '0';
          }}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', zIndex: 0 }}
        />
      </div>
      <div className="card-body" onClick={open}>
        <h3 className="newsletter-title">
          {highlightParts(title, query).map((p, i) => (p.hit ? <mark key={i} className="highlight">{p.text}</mark> : p.text))}
        </h3>
        {card.source && (
          <p className="card-source">{isEn ? 'Source' : 'Sumber'}: {getTranslatedSource(card.source, langCode)}</p>
        )}
      </div>
      <div className="card-footer">
        <div className="hits-container">
          <span>Hits: <strong id={`hits-${card.id_auto}`}>{card.hits || 0}</strong></span>
        </div>
        <div className="action-buttons">
          <a
            href={url}
            className="papar-btn"
            data-hit-id={card.id_auto}
            target="_blank"
            rel="noreferrer"
            onClick={() => countHit(card.id_auto, table).then((n) => n !== null && onHit?.(card.id_auto, n))}
          >
            {paparTranslation(langCode)}
          </a>
          <a href={url} download className="download-btn" title="Download">
            <i className="fas fa-download"></i>
          </a>
        </div>
      </div>
    </div>
  );
}

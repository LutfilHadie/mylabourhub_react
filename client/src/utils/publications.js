// Helpers shared by the publication pages (port of assets/js/new_penerbitan-dosm.js)

export const PAGE_SIZE = 15;

// DB value → internal frequency key
export const TYPE_MAP = {
  Tahunan: 'annually',
  'Suku Tahunan': 'quarterly',
  Bulanan: 'monthly',
  'Siri Masa': 'timeseries',
};
export const TYPE_ORDER = ['annually', 'quarterly', 'monthly', 'timeseries'];

export const CATEGORIES_WITH_FREQUENCY = ['penerbitan-dosm', 'infografik', 'teknikal-glosari'];
export const CATEGORIES_WITH_SPLIT_THUMB = ['infografik', 'nota-teknikal'];

// Theme slug → value stored in the database, per category
export const THEME_MASTER_MAP = {
  default: {
    'penawaran-buruh': 'Penawaran Buruh',
    'permintaan-buruh': 'Permintaan Buruh',
    produktiviti: 'Produktiviti',
    siswazah: 'Siswazah',
    'sektor-informal': 'Sektor Informal',
    pmks: 'PMKS',
    'kos-buruh': 'Kos Buruh',
    'lain-lain': 'Lain-Lain',
  },
  'piawaian-klasifikasi': { antarabangsa: 'Antarabangsa', malaysia: 'Malaysia' },
  newsletter: { mbls: 'mbls', ilmia: 'ilmia' },
  'kertas-kajian': { 'kertas-kajian': 'Kertas Kajian' },
  'teknikal-glosari': { 'terma-konsep': 'Terma & Konsep', 'nota-teknikal': 'Nota Teknikal' },
};

export const themeMapFor = (category) => THEME_MASTER_MAP[category] || THEME_MASTER_MAP.default;

/** mapItem(): normalise one DB row */
export function mapItem(item, table) {
  const rawFreq = String(item.frequency || item.type || '').trim();
  const type = TYPE_MAP[rawFreq] || null;
  const split = CATEGORIES_WITH_SPLIT_THUMB.includes(table);
  return {
    id_auto: item.id_auto,
    title_ms: item.title_ms || '',
    title_en: item.title_en || '',
    url_ms: item.url_ms || '',
    url_en: item.url_en || '',
    theme: item.theme || '',
    type,
    series_id: item.series_id || '',
    source: item.sources || '',
    category: item.category || '',
    year: type === 'timeseries' ? String(item.year) : (parseInt(item.year, 10) || 0),
    month: item.month ? parseInt(item.month, 10) : null,
    quarter: item.quarter ? parseInt(item.quarter, 10) : null,
    released_date: item.released_date || null,
    thumbnail: split ? null : (item.thumbnail || item.thumbnails || null),
    thumbnail_ms: split ? (item.thumbnail_ms || item.thumbnails || null) : null,
    thumbnail_en: split ? (item.thumbnail_en || null) : null,
    hits: parseInt(item.hits, 10) || 0,
    tags: Array.isArray(item.tags) ? item.tags : [],
  };
}

export const DEFAULT_THUMB = '/assets/thumbnails/default-thumbnail.jpg';

/** Resolve a thumbnail value from the DB to a URL under /assets/thumbnails/<folder>/ */
export function thumbUrl(value, folder) {
  if (!value || !String(value).trim() || value === 'null' || value === 'undefined') return DEFAULT_THUMB;
  const v = String(value).trim();
  if (/^https?:\/\//.test(v)) return v;
  const file = v.split('/').pop();
  if (v.includes('assets/thumbnails/') || !v.includes('/')) return `/assets/thumbnails/${folder}/${file}`;
  return '/' + v.replace(/^(\.\.\/|\.\/|\/)+/, '');
}

export function cardThumb(card, lang, table) {
  const chosen = CATEGORIES_WITH_SPLIT_THUMB.includes(table)
    ? (lang === 'en' ? card.thumbnail_en : card.thumbnail_ms) || card.thumbnail_ms || card.thumbnail_en
    : card.thumbnail;
  return thumbUrl(chosen, table);
}

/** sortData(): released_date DESC, fallback id_auto DESC */
export function sortByRelease(list) {
  return [...list].sort((a, b) => {
    const da = a.released_date ? new Date(a.released_date) : null;
    const db = b.released_date ? new Date(b.released_date) : null;
    if (da && db) return db - da;
    if (da && !db) return -1;
    if (!da && db) return 1;
    return (b.id_auto || 0) - (a.id_auto || 0);
  });
}

/** Split text so the search term can be wrapped in <mark class="highlight"> */
export function highlightParts(text, query) {
  const q = (query || '').trim();
  if (!q) return [{ text, hit: false }];
  const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return String(text).split(re).filter((s) => s !== '').map((s) => ({ text: s, hit: s.toLowerCase() === q.toLowerCase() }));
}

export function pageWindow(current, total, maxVisible = 5) {
  let start = Math.max(1, current - Math.floor(maxVisible / 2));
  const end = Math.min(total, start + maxVisible - 1);
  start = Math.max(1, end - maxVisible + 1);
  const out = [];
  for (let i = start; i <= end; i++) out.push(i);
  return out;
}

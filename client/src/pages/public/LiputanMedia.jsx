import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import MediaListPage from '../../components/MediaListPage.jsx';
import css from './LiputanMedia.css?inline';

// Converted from liputan_media.php (data: js/data_berita.js → src/data/liputanMedia.js)
const CONFIG = {
  kind: 'liputan',
  titleBm: 'Liputan Media',
  titleEn: 'Media Coverage',
  sourceSearch: true,
  ellipsisPaging: true,
  // the data file is large, so it is loaded as a separate chunk
  loadData: () => import('../../data/liputanMedia.js').then((m) => m.default),
  menu: [
    { id: 'penawaran', temaKey: 'Penawaran Buruh', bm: 'PENAWARAN BURUH', en: 'LABOUR SUPPLY',
      items: [{ bm: 'Tahunan', en: 'Annual' }, { bm: 'Bulanan & Suku Tahunan', en: 'Monthly & Quarterly' }] },
    { id: 'permintaan', temaKey: 'Permintaan Buruh', bm: 'PERMINTAAN BURUH', en: 'LABOUR DEMAND',
      items: [{ bm: 'Suku Tahunan', en: 'Quarterly' }] },
    { id: 'produktiviti', temaKey: 'Produktiviti Buruh', bm: 'PRODUKTIVITI BURUH', en: 'LABOUR PRODUCTIVITY',
      items: [{ bm: 'Suku Tahunan', en: 'Quarterly' }] },
    { id: 'siswazah', temaKey: 'Siswazah', bm: 'SISWAZAH', en: 'GRADUATES',
      items: [{ bm: 'Tahunan', en: 'Annual' }] },
    { id: 'kos', temaKey: 'Kos Buruh', bm: 'KOS BURUH', en: 'LABOUR COST',
      items: [{ bm: 'Tahunan', en: 'Annual' }] },
    { id: 'lain', temaKey: 'Lain-Lain', bm: 'LAIN-LAIN', en: 'OTHERS',
      items: [{ bm: 'Suku Tahunan', en: 'Quarterly' }] },
  ],
};

export default function LiputanMedia() {
  usePageStyles(css, 'LiputanMedia');
  useDocumentTitle('Liputan Media - MyLabourHub');
  return <MediaListPage config={CONFIG} />;
}

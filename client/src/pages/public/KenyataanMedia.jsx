import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import MediaListPage from '../../components/MediaListPage.jsx';
import css from './KenyataanMedia.css?inline';

// Converted from kenyataan_media.php (data: js/data_kenyataan.js → src/data/kenyataanMedia.js)
const CONFIG = {
  kind: 'kenyataan',
  titleBm: 'Kenyataan Media',
  titleEn: 'Media Release',
  sourceSearch: false,
  ellipsisPaging: false,
  loadData: () => import('../../data/kenyataanMedia.js').then((m) => m.default),
  menu: [
    { id: 'penawaran', temaKey: 'Penawaran Buruh', bm: 'PENAWARAN BURUH', en: 'LABOUR SUPPLY',
      items: [{ bm: 'Tahunan', en: 'Annual' }, { bm: 'Bulanan', en: 'Monthly' }, { bm: 'Suku Tahunan', en: 'Quarterly' }] },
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

export default function KenyataanMedia() {
  usePageStyles(css, 'KenyataanMedia');
  useDocumentTitle('Kenyataan Media - MyLabourHub');
  return <MediaListPage config={CONFIG} />;
}

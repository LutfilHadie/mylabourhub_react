import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import PowerBiExplorer from '../../components/PowerBiExplorer.jsx';
import { EKSPLORASI_MENU, EKSPLORASI_TRANSLATIONS } from '../../data/dashboards.js';
import css from './Eksplorasi.css?inline';

// Converted from eksplorasi.php
export default function Eksplorasi() {
  usePageStyles(css, 'Eksplorasi');
  useDocumentTitle('MyLabourHub - Eksplorasi Statistik');
  return <PowerBiExplorer variant="eksplorasi" menu={EKSPLORASI_MENU} translations={EKSPLORASI_TRANSLATIONS} />;
}

import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import PowerBiExplorer from '../../components/PowerBiExplorer.jsx';
import { VISUALISASI_MENU, VISUALISASI_TRANSLATIONS } from '../../data/dashboards.js';
import css from './Visualisasi.css?inline';

// Converted from visualisasi.php
export default function Visualisasi() {
  usePageStyles(css, 'Visualisasi');
  useDocumentTitle('MyLabourHub - Visualisasi Interaktif');
  return <PowerBiExplorer variant="visualisasi" menu={VISUALISASI_MENU} translations={VISUALISASI_TRANSLATIONS} />;
}

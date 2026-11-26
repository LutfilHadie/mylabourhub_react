import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { RequireAuth } from './auth/AuthContext.jsx';

// Public pages (one per PHP/HTML page)
import Home from './pages/public/Home.jsx';
import About from './pages/public/About.jsx';
import LandingVisualisasi from './pages/public/LandingVisualisasi.jsx';
import LandingEksplorasi from './pages/public/LandingEksplorasi.jsx';
import Visualisasi from './pages/public/Visualisasi.jsx';
import Eksplorasi from './pages/public/Eksplorasi.jsx';
import DashboardOga from './pages/public/DashboardOga.jsx';
import Metadata from './pages/public/Metadata.jsx';
import KenyataanMedia from './pages/public/KenyataanMedia.jsx';
import LiputanMedia from './pages/public/LiputanMedia.jsx';
import NewspaperCutting from './pages/public/NewspaperCutting.jsx';
import Kalendar from './pages/public/Kalendar.jsx';
import HubungiKami from './pages/public/HubungiKami.jsx';
import Login from './pages/public/Login.jsx';
import Register from './pages/public/Register.jsx';
import Publications from './pages/public/Publications.jsx';
import TechnicalGlossary from './pages/public/TechnicalGlossary.jsx';
import NotFound from './pages/public/NotFound.jsx';

// Admin panel is split into its own bundle (it also pulls in Chart.js)
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminPublications = lazy(() => import('./pages/admin/AdminPublications.jsx'));
const AdminMedia = lazy(() => import('./pages/admin/AdminMedia.jsx'));
const AdminTerms = lazy(() => import('./pages/admin/AdminTerms.jsx'));
const AdminTags = lazy(() => import('./pages/admin/AdminTags.jsx'));
const AdminLogs = lazy(() => import('./pages/admin/AdminLogs.jsx'));
const AdminAccount = lazy(() => import('./pages/admin/AdminAccount.jsx'));
// Modul Analisis Data (own bundle: DuckDB-WASM, ECharts, Python/R engines load on demand)
const AnalysisDatasets = lazy(() => import('./pages/admin/analysis/AnalysisDatasets.jsx'));
const AnalysisDatasetDetail = lazy(() => import('./pages/admin/analysis/AnalysisDatasetDetail.jsx'));
const AnalysisTabulate = lazy(() => import('./pages/admin/analysis/AnalysisTabulate.jsx'));
const AnalysisCharts = lazy(() => import('./pages/admin/analysis/AnalysisCharts.jsx'));
const AnalysisConsole = lazy(() => import('./pages/admin/analysis/AnalysisConsole.jsx'));
const AnalysisReports = lazy(() => import('./pages/admin/analysis/AnalysisReports.jsx'));
const AnalysisReportEditor = lazy(() => import('./pages/admin/analysis/AnalysisReportEditor.jsx'));

/**
 * Old PHP URLs → new routes, so bookmarks and links from other sites keep
 * working (e.g. /liputan_media.php → /liputan-media).
 */
export const LEGACY_ROUTES = {
  '/index.php': '/',
  '/index.html': '/',
  '/index_v2.php': '/',
  '/about_us.php': '/mengenai-kami',
  '/landing_vis.php': '/visualisasi',
  '/landing_vis.html': '/visualisasi',
  '/visualisasi.php': '/visualisasi/papar',
  '/visualisasi.html': '/visualisasi/papar',
  '/landing_eks.php': '/eksplorasi',
  '/landing_eks.html': '/eksplorasi',
  '/eksplorasi.php': '/eksplorasi/papar',
  '/dashboard oga.html': '/dashboard-oga',
  '/dashboard%20oga.html': '/dashboard-oga',
  '/dashboard_oga.html': '/dashboard-oga',
  '/metadata.html': '/metadata',
  '/kenyataan_media.php': '/kenyataan-media',
  '/liputan_media.php': '/liputan-media',
  '/newspaper_cutting.php': '/liputan-media/keratan-akhbar',
  '/kalendar.php': '/kalendar',
  '/hubungi_kami.php': '/hubungi-kami',
  '/login.php': '/log-masuk',
  '/register.php': '/daftar',
  '/penerbitan/penerbitan-dosm.php': '/penerbitan/penerbitan-dosm',
  '/penerbitan/infografik.php': '/penerbitan/infografik',
  '/penerbitan/newsletter.php': '/penerbitan/newsletter',
  '/penerbitan/kertas-kajian.php': '/penerbitan/kertas-kajian',
  '/penerbitan/piawaian-klasifikasi.php': '/penerbitan/piawaian-klasifikasi',
  '/penerbitan/teknikal-glosari.php': '/penerbitan/teknikal-glosari',
  '/admin/admin_dashboard.php': '/admin',
  '/admin/admin_dashboard2.php': '/admin',
  '/admin/admin_penerbitan.php': '/admin/penerbitan',
  '/admin/admin_list.php': '/admin/penerbitan',
  '/admin/admin_add.php': '/admin/penerbitan',
  '/admin/admin_media.php': '/admin/media',
  '/admin/admin_terma.php': '/admin/terma',
  '/admin/admin_tags.php': '/admin/tags',
  '/admin/admin_logs.php': '/admin/log',
  '/admin/admin_account.php': '/admin/akaun',
  '/admin/logout.php': '/log-masuk',
};

function LegacyRedirect() {
  const { pathname, search } = useLocation();
  const target = LEGACY_ROUTES[pathname] ?? LEGACY_ROUTES[decodeURI(pathname)];
  if (!target) return <NotFound />;
  let qs = search;
  // admin_list.php?table=x → admin/penerbitan?tab=x ; admin_add.php → open the add modal
  if (pathname.endsWith('admin_list.php')) qs = search.replace('table=', 'tab=');
  if (pathname.endsWith('admin_add.php')) qs = '?tambah=1';
  return <Navigate to={target + qs} replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

const admin = (el) => (
  <RequireAuth>
    <Suspense fallback={<div className="page-loading">Memuatkan…</div>}>{el}</Suspense>
  </RequireAuth>
);

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/mengenai-kami" element={<About />} />
        <Route path="/visualisasi" element={<LandingVisualisasi />} />
        <Route path="/visualisasi/papar" element={<Visualisasi />} />
        <Route path="/eksplorasi" element={<LandingEksplorasi />} />
        <Route path="/eksplorasi/papar" element={<Eksplorasi />} />
        <Route path="/dashboard-oga" element={<DashboardOga />} />
        <Route path="/metadata" element={<Metadata />} />
        <Route path="/kenyataan-media" element={<KenyataanMedia />} />
        <Route path="/liputan-media" element={<LiputanMedia />} />
        <Route path="/liputan-media/keratan-akhbar" element={<NewspaperCutting />} />
        <Route path="/kalendar" element={<Kalendar />} />
        <Route path="/hubungi-kami" element={<HubungiKami />} />
        <Route path="/log-masuk" element={<Login />} />
        <Route path="/daftar" element={<Register />} />
        <Route path="/penerbitan/teknikal-glosari" element={<TechnicalGlossary />} />
        <Route path="/penerbitan/:category" element={<Publications />} />

        <Route path="/admin" element={admin(<AdminDashboard />)} />
        <Route path="/admin/penerbitan" element={admin(<AdminPublications />)} />
        <Route path="/admin/media" element={admin(<AdminMedia />)} />
        <Route path="/admin/terma" element={admin(<AdminTerms />)} />
        <Route path="/admin/tags" element={admin(<AdminTags />)} />
        <Route path="/admin/log" element={admin(<AdminLogs />)} />
        <Route path="/admin/akaun" element={admin(<AdminAccount />)} />
        <Route path="/admin/analisis" element={admin(<AnalysisDatasets />)} />
        <Route path="/admin/analisis/set-data/:id" element={admin(<AnalysisDatasetDetail />)} />
        <Route path="/admin/analisis/jadual" element={admin(<AnalysisTabulate />)} />
        <Route path="/admin/analisis/visualisasi" element={admin(<AnalysisCharts />)} />
        <Route path="/admin/analisis/kueri" element={admin(<AnalysisConsole />)} />
        <Route path="/admin/analisis/laporan" element={admin(<AnalysisReports />)} />
        <Route path="/admin/analisis/laporan/:id" element={admin(<AnalysisReportEditor />)} />

        <Route path="*" element={<LegacyRedirect />} />
      </Routes>
    </>
  );
}

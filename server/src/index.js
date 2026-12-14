import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import session from 'express-session';
import MySQLStoreFactory from 'express-mysql-session';
import { pool, isPostgres } from './db.js';
import { ASSETS_DIR } from './utils/uploads.js';
import * as storage from './storage/index.js';
import { requireAuth, requireAdmin } from './middleware/auth.js';
import publicRoutes from './routes/public.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/admin/dashboard.js';
import publicationRoutes from './routes/admin/publications.js';
import mediaRoutes from './routes/admin/media.js';
import termRoutes from './routes/admin/terms.js';
import tagRoutes from './routes/admin/tags.js';
import userRoutes from './routes/admin/users.js';
import searchRoutes from './routes/admin/search.js';
import analysisRoutes from './routes/admin/analysis.js';
import { assertProductionConfig, securityHeaders } from './middleware/security.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);

// Behind a reverse proxy, req.ip / secure cookies depend on this.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));
app.disable('x-powered-by');

// Stop the server rather than expose a public site with dev credentials.
let configWarnings = [];
try {
  configWarnings = assertProductionConfig();
} catch {
  process.exit(1); // assertProductionConfig has already explained what to fix
}
app.use(securityHeaders);
// Reports in the Data Analysis module carry chart/table snapshots, so they get a larger body limit.
const jsonSmall = express.json({ limit: '2mb' });
const jsonLarge = express.json({ limit: '25mb' });
app.use((req, res, next) => (req.path.startsWith('/api/admin/analysis/') ? jsonLarge : jsonSmall)(req, res, next));
app.use(express.urlencoded({ extended: true }));

// Sessions are stored in the database (table `sessions`, created
// automatically), replacing PHP's session_start().
const sessionStore = isPostgres
  ? new ((await import('connect-pg-simple')).default(session))({ pool, tableName: 'sessions', createTableIfMissing: true })
  : new (MySQLStoreFactory(session))({ createDatabaseTable: true }, pool);

app.use(session({
  name: 'mlh.sid',
  secret: process.env.SESSION_SECRET || 'dev-only-secret',
  resave: false,
  saveUninitialized: false,
  store: sessionStore,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: String(process.env.COOKIE_SECURE) === 'true',
    maxAge: 1000 * 60 * 60 * 8,
  },
}));

// ── API ─────────────────────────────────────────────────────────────────────
app.use('/api', publicRoutes);
app.use('/api/auth', authRoutes);
const admin = express.Router();
admin.use(requireAuth, requireAdmin);
admin.use(dashboardRoutes, publicationRoutes, mediaRoutes, termRoutes, tagRoutes, userRoutes, searchRoutes, analysisRoutes);
app.use('/api/admin', admin);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Tidak dijumpai.' }));

// ── Static files ────────────────────────────────────────────────────────────
const clientDist = path.resolve(process.env.CLIENT_DIST || '../client/dist');

// Two different things live under /assets: Vite's build output
// (/assets/index-*.js) and the thumbnails inherited from the PHP site. The
// built site is served first, so only paths it does not claim fall through to
// the thumbnail handling below — otherwise the React bundle gets redirected to
// object storage, where it does not exist, and every page renders blank.
const builtAssets = path.join(clientDist, 'assets');
if (fs.existsSync(builtAssets)) {
  app.use('/assets', express.static(builtAssets, { fallthrough: true, index: false }));
}

// Thumbnails / uploads from the old PHP "assets" folder.
// On Supabase these are public objects, so the browser is sent straight to the
// CDN rather than streaming every thumbnail through this process.
if (storage.isRemote) {
  app.get(/^\/assets\/(.+)/, (req, res, next) => {
    let url;
    try { url = storage.publicUrl(`assets/${req.params[0]}`); } catch { return next(); }
    if (!url) return next();
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.redirect(302, url);
  });
} else {
  app.use('/assets', express.static(ASSETS_DIR, { fallthrough: true }));
}

// Built React app (npm run build in /client). SPA fallback to index.html.
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api\/|assets\/).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// ── Errors ──────────────────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.message || 'Ralat pelayan.' });
});

app.listen(PORT, () => {
  console.log(`MyLabourHub API listening on http://localhost:${PORT}`);
  console.log(`  database: ${isPostgres ? 'PostgreSQL' : 'MySQL'} · files: ${storage.describe()}`);
  if (process.env.NODE_ENV === 'production') {
    console.log(`  mode: production · registration ${process.env.ALLOW_REGISTRATION === 'false' ? 'closed' : 'OPEN'} · secure cookies ${process.env.COOKIE_SECURE === 'true' ? 'on' : 'off'}`);
    for (const w of configWarnings) console.warn(`  ! ${w}`);
  }
});

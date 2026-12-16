# MyLabourHub — React version

This is the MyLabourHub portal converted from PHP to a React front end with a
Node.js (Express) API. It uses the **same MySQL database** as the PHP site, and
the pages, styles and Malay/English text are carried over from the PHP files.

```
mylabourhub-react/
├── client/      React 19 + Vite + React Router (public site + admin panel)
├── server/      Express API that replaces every PHP endpoint, and serves the built site
└── database/    mylabourhub_db.sql (the original dump, unchanged)
```

## Documentation

| For | Read |
| --- | --- |
| People using the site, and staff using the Data Analysis module | [USER_GUIDE.md](USER_GUIDE.md) — or as a PDF to print and send on: [English](MyLabourHub-user-guide.pdf), [Bahasa Melayu](Panduan-Pengguna-MyLabourHub-BM.pdf) |
| Deploying it | [DEPLOYMENT.md](DEPLOYMENT.md) |
| Setting it up locally | the rest of this file |

## Before your first commit

The repository is public, and `database/mylabourhub_db.sql` holds real staff
names, `@dosm.gov.my` addresses, phone numbers and password hashes.
`.gitignore` keeps it out, but silently: `git add -f`, a renamed copy, or a
dump saved somewhere else all go through. Turn on the hook that refuses them:

```bash
git config core.hooksPath .githooks
```

One line, per clone — git does not carry hook settings across a clone. It
stops SQL dumps, real `.env` files and private keys by name, and bulk staff
data by content, while letting through the published contact addresses and
the few example addresses in these docs. To check the tree by hand:

```bash
node .githooks/check-secrets.mjs --all
```

## Requirements

- Node.js 18.18 or newer (20 LTS recommended)
- MySQL 5.7+/8 or MariaDB 10.4+ (the same server XAMPP/Laragon used for PHP is fine)

## 1. Set up the database

If the PHP site's database is already running, skip the import and point the
server at it. Otherwise:

```bash
mysql -u root -p -e "CREATE DATABASE mylabourhub_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
mysql -u root -p mylabourhub_db < database/mylabourhub_db.sql
```

The dump in the PHP zip is older than the PHP code (several columns and
tables the code uses are missing from it). Run the migration once; it only
adds what is missing and is safe to re-run on a live database:

```bash
cd server
cp .env.example .env        # then edit DB_USER / DB_PASSWORD etc.
npm install
npm run migrate
```

It adds `frequency`, `quarter`, `month`, `status`, `released_date`,
`thumbnail_ms/en` columns where missing, converts `terma_teknikal.status`
to `'aktif'/'draf'/'tidak_aktif'`, and creates `activity_logs`,
`visitor_logs`, `tags`, `global_item_tags`, `liputan_media`,
`kenyataan_media` if they do not exist.

Create (or reset) an admin account — this replaces `reset_admin.php`, which
anyone could open in a browser to reset the admin password:

```bash
npm run create-admin -- admin@dosm.gov.my "NewPassword123" superadmin "Admin DOSM"
```

Existing PHP passwords keep working (the `$2y$` bcrypt hashes are accepted).

## 2. Copy the static files

These were not stored in the database, so copy them from the PHP site:

| From the PHP site | To | Notes |
| --- | --- | --- |
| `assets/` (thumbnails, img/uploads, …) | `server/storage/assets/` | or set `ASSETS_DIR` in `.env` to the PHP `assets` folder. Admin uploads are written here. |
| `images/` | `client/public/images/` | **not included in the zip you sent** — copy from the live server |
| `logos/` | `client/public/logos/` | **not included in the zip you sent** — copy from the live server |

## 3. Run it

Development (two terminals, hot reload):

```bash
cd server && npm run dev          # API on http://localhost:4000
cd client && npm install && npm run dev   # site on http://localhost:5173 (proxies /api and /assets)
```

Production (one process serves both the API and the site):

```bash
cd client && npm install && npm run build
cd ../server && NODE_ENV=production npm start   # http://localhost:4000
```

Or from the root folder: `npm run setup`, `npm run build`, `npm start`.

Behind Apache/Nginx, reverse-proxy everything to port 4000 and set
`COOKIE_SECURE=true` when the site is on HTTPS.

**Putting this on a server?** Read [DEPLOYMENT.md](DEPLOYMENT.md) first. It covers
why Netlify/Vercel cannot host this, the security settings that must change
before the site is public (chiefly `ALLOW_REGISTRATION=false` — otherwise anyone
can register and reach the admin panel), nginx and systemd samples, and backups.
In production the server now refuses to start with development credentials.

## Modul Analisis Data (Data Analysis module)

Admin panel → sidebar **Analisis Data**. Available to every admin account; the
Superadmin sees and can edit everything, other admins see their own items plus
items marked *Dikongsi* (shared), and can only edit their own.

| Page | Route | What it does |
| --- | --- | --- |
| Set Data | `/admin/analisis` | Upload CSV / TSV / Excel / JSON / Parquet, or import a portal table (read-only copy, whitelisted tables only). Dataset profile at `/admin/analisis/set-data/:id`. |
| Tabulasi | `/admin/analisis/jadual` | Drag-and-drop pivot table: rows × column, SUM/AVG/COUNT/MEDIAN…, totals, row/column/total %, filters, automatic findings. |
| Visualisasi | `/admin/analisis/visualisasi` | 16 chart types (Apache ECharts): bar, line, area, pie, donut, scatter, heatmap, treemap, funnel, box plot, histogram, radar, gauge, table… Save, PNG, add to report. |
| Konsol Kueri | `/admin/analisis/kueri` | SQL (DuckDB), Python (Pyodide: pandas, numpy, matplotlib; scipy etc. load on `import`), R (WebR) and a SAS subset (DATA step, PROC SORT/PRINT/MEANS/SUMMARY/FREQ/UNIVARIATE/CORR/CONTENTS/SQL). |
| Laporan | `/admin/analisis/laporan` | Report editor with headings, text, findings, charts, tables and plots; AI narrative (Claude); export to Word (.docx) or print/PDF. Autosaves. |

**Where code runs.** All queries run in the user's browser (DuckDB-WASM, Pyodide,
WebR). Nothing a user types is executed on the server or against MySQL; the API only
stores files and metadata. Datasets are kept as CSV in `server/storage/datasets`,
report contents as JSON in `server/storage/reports` (MySQL's 1 MB packet limit is
too small for reports with charts and images). Practical size limit: ~100–200 MB per
dataset on an ordinary PC (`DATASET_MAX_MB`).

**First run of Python / R** downloads the runtime (≈10–30 MB) from
`cdn.jsdelivr.net/pyodide` and `webr.r-wasm.org`. If those are blocked on the
DOSM network, host the files yourself and set `VITE_PYODIDE_URL` /
`VITE_WEBR_URL` in `client/.env` before `npm run build`.

**AI narrative.** The provider is pluggable via `AI_PROVIDER` in `server/.env`:

| Provider | Set these |
| --- | --- |
| `azure` (default) | `AZURE_OPENAI_ENDPOINT` (must end `/openai/v1/`), `AZURE_OPENAI_DEPLOYMENT` (the deployment name from the Azure portal, not the model name), `AZURE_OPENAI_API_KEY` |
| `anthropic` | `ANTHROPIC_API_KEY` from console.anthropic.com — note a claude.ai Pro/Max subscription does **not** include API access |

Check the setup without opening the admin panel:

```bash
cd server
npm run ai-check            # config + a short live test generation
npm run ai-check -- --list  # also list the deployments/models the key can see
```

Only the report title, findings and summary tables the user put in the report
are sent — never the raw datasets. Set `AI_NARRATIVE_ENABLED=false` (or leave the
key empty) to switch it off; the rest of the module, including the rule-based
*Penemuan Automatik*, works without it.

To add another provider, drop a module in `server/src/utils/aiProviders/`
exporting `id`, `label`, `isConfigured()`, `generate()` and `listModels()`, then
register it in `server/src/utils/aiNarrative.js`.

After pulling this change run `npm run migrate` once (creates `da_datasets`,
`da_queries`, `da_charts`, `da_reports`).


### Running on Supabase (PostgreSQL + Storage)

The app runs on either MySQL or PostgreSQL, and keeps files either on disk or in
Supabase Storage. Both are switches in `server/.env`:

| Setting | Values |
| --- | --- |
| `DB_CLIENT` | `mysql` (default) or `postgres` |
| `DATABASE_URL` | the Supabase connection string, port **5432** (session pooler, not 6543) |
| `STORAGE_BACKEND` | `local` (default) or `supabase` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | from Project Settings -> API (the **Secret key**, formerly `service_role`) |

Moving an existing MySQL install across:

```bash
cd server
npm run db:to-postgres -- --fresh   # schema generated from MySQL, then the rows
npm run files:to-supabase           # 1,000+ files into two buckets
#   then set DB_CLIENT=postgres and STORAGE_BACKEND=supabase and restart
```

Both scripts are safe to re-run; the file upload skips what is already there.
Start-up prints which engine and storage are actually in use, so a half-applied
switch is visible immediately.

**How the SQL works on both.** The route files are written in MySQL's dialect
and `server/src/sqlDialect.js` translates at query time (`?` to `$1`, backticks
to double quotes, `LIKE` to `ILIKE`, `INSERT IGNORE` and `ON DUPLICATE KEY` to
their `ON CONFLICT` equivalents). Two things it cannot translate, so avoid them
in new code: passing an array to a single `?` for `IN (?)` (expand the
placeholders yourself), and `DATABASE()` (use `SCHEMA_FN()` from `db.js`).

**Buckets.** `mylabourhub-assets` is public — thumbnails and PDFs are served
straight from the CDN by a redirect. `mylabourhub-data` is private; datasets and
report contents are streamed through the app, which checks permissions first.

## Page mapping

Old `.php` URLs automatically redirect to the new ones, so existing links and
bookmarks keep working.

| PHP | React route |
| --- | --- |
| index.php | `/` |
| about_us.php | `/mengenai-kami` |
| landing_vis.php / visualisasi.php | `/visualisasi`, `/visualisasi/papar?tema=…` |
| landing_eks.php / eksplorasi.php | `/eksplorasi`, `/eksplorasi/papar?tema=…` |
| dashboard oga.html | `/dashboard-oga` |
| metadata.html | `/metadata` |
| penerbitan/*.php | `/penerbitan/penerbitan-dosm`, `/infografik`, `/newsletter`, `/kertas-kajian`, `/piawaian-klasifikasi`, `/teknikal-glosari` |
| kenyataan_media.php | `/kenyataan-media` |
| liputan_media.php / newspaper_cutting.php | `/liputan-media`, `/liputan-media/keratan-akhbar` |
| kalendar.php | `/kalendar` |
| hubungi_kami.php | `/hubungi-kami` |
| login.php / register.php | `/log-masuk`, `/daftar` |
| admin/admin_dashboard.php | `/admin` |
| admin/admin_penerbitan.php, admin_list.php, admin_add.php | `/admin/penerbitan` |
| admin/admin_media.php | `/admin/media` |
| admin/admin_terma.php | `/admin/terma` |
| admin/admin_tags.php | `/admin/tags` |
| admin/admin_logs.php (incl. user management) | `/admin/log` |
| admin/admin_account.php | `/admin/akaun` |

| PHP endpoint | API |
| --- | --- |
| get_visitor_count.php, track_visitor.php | `GET /api/visitors/count` |
| get_latest_publications.php | `GET /api/publications/latest` |
| get_infografik.php | `GET /api/infografik/latest` |
| get_terms.php | `GET /api/terms` |
| submit_feedback.php | `POST /api/feedback` |
| get_data.php | `GET /api/data?category=…` |
| update_hits.php | `POST /api/hits` |
| login / logout / register | `/api/auth/*` |
| admin/*.php actions, get_trend_data.php | `/api/admin/*` (login required) |

## Files that were missing from the PHP zip

Several files the PHP code links to were not in the zip. They were rebuilt
from how the rest of the code uses them; check them against the live site:

- `penerbitan/*.php` (publication listing pages) — rebuilt using `assets/new_main-penerbitan.css` and the publication tables
- `get_data.php`, `update_hits.php` — rebuilt as `/api/data` and `/api/hits`
- `admin/admin_add.php`, `admin_list.php`, `admin_account.php` — folded into `/admin/penerbitan` and `/admin/akaun`
- `kayra_gpt.html` (KAYRA-GPT link in the menu) — not in the zip; drop the file into `client/public/` and the link works
- `images/` and `logos/` folders — see step 2

Test/backup files (`test*.php`, `test_db.php`, `index-haziq*.php`, `index_v2.php`)
were not converted.

## Bugs fixed during conversion

- Uploading an English/Malay thumbnail wrote to a non-existent `thumbnails_ms` column.
- Editing tags used `id_tags` instead of `id`, so tag edits never saved.
- `get_terms.php` filtered on `status = 1` but the admin saved `'aktif'`, so new terms never showed publicly.
- Latest publications on the home page included drafts; now only published items.
- Login errors were never displayed; registration now checks the password confirmation.
- `reset_admin.php` (public password reset) removed — use `npm run create-admin`.

## Things kept the same on purpose (worth reviewing)

- As in the PHP site, **any registered user can log in to the admin panel**
  (non-superadmins are limited to the "Penawaran Buruh" theme). Set
  `ALLOW_REGISTRATION=false` in `server/.env` to close public sign-up.
- User management on the Log Audit page is open to any admin, as in PHP.
- Power BI dashboards, Google Fonts, Font Awesome and Tabler icons still load from their public CDNs.

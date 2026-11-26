# Deploying MyLabourHub to Azure

Companion to [DEPLOYMENT.md](DEPLOYMENT.md), which explains *what* must be
secured before going public. This file is the Azure-specific how.

Two resources are needed:

| Resource | Purpose |
| --- | --- |
| **App Service** (Linux, Node 20 LTS) | runs the Express server and serves the built site |
| **Azure Database for MySQL — Flexible Server** | the database |

Put both in the same region. If the data must stay in Malaysia, check whether
**Malaysia West (Kuala Lumpur)** offers both; otherwise Southeast Asia
(Singapore) is the usual nearest. Decide this with whoever owns the data
classification — it is not purely a technical choice.

Rough cost for a small internal portal: a B1 App Service plus a Burstable
B1ms MySQL. Confirm current pricing in the portal; both can be scaled later.

---

## 1. Create the database

Portal → **Azure Database for MySQL — Flexible Server**:

- Workload type: *Development* (or Burstable B1ms) to start
- MySQL version: **8.0**
- Admin username and password: record them for the app settings below
- Networking: **Public access**, then tick *Allow public access from any Azure
  service within Azure*. Add your own IP too, so you can load the dump.
- Leave **Require secure transport** ON. The app connects over TLS automatically
  for any `*.mysql.database.azure.com` host.

Then create the database and load your data:

```bash
mysql -h <server>.mysql.database.azure.com -u <admin> -p \
      --ssl-mode=REQUIRED \
      -e "CREATE DATABASE mylabourhub_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"

mysql -h <server>.mysql.database.azure.com -u <admin> -p \
      --ssl-mode=REQUIRED mylabourhub_db < mylabourhub_db-2026-11-18.sql
```

Use a current dump, not the old one in `database/` — that is the original PHP
export and has none of the `da_*` analysis tables.

---

## 2. Create the App Service

Portal → **Web App**:

- Publish: **Code**
- Runtime stack: **Node 20 LTS**
- Operating System: **Linux**
- Region: same as the database

Then under **Configuration → General settings**:

- **Startup Command**: `npm start`

---

## 3. App settings

Configuration → **Environment variables** → *App settings*. These replace
`server/.env`, which is deliberately not in the deployment package.

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `SCM_DO_BUILD_DURING_DEPLOYMENT` | `true` — makes Azure run `npm install` on deploy |
| `WEBSITE_RUN_FROM_PACKAGE` | `0` — the app writes to `/home`, so leave it unmounted |
| `SESSION_SECRET` | output of `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `ALLOW_REGISTRATION` | `false` — **required**; the server refuses to start otherwise |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | `1` |
| `TZ` | `Asia/Kuala_Lumpur` |
| `CLIENT_DIST` | `client-dist` |
| `ASSETS_DIR` | `/home/data/assets` |
| `DATASETS_DIR` | `/home/data/datasets` |
| `REPORTS_DIR` | `/home/data/reports` |
| `DB_HOST` | `<server>.mysql.database.azure.com` |
| `DB_PORT` | `3306` |
| `DB_NAME` | `mylabourhub_db` |
| `DB_USER` | your MySQL admin user |
| `DB_PASSWORD` | your MySQL password |
| `AI_PROVIDER` | `azure` |
| `AI_NARRATIVE_ENABLED` | `true` |
| `AZURE_OPENAI_ENDPOINT` | `https://9pointsix-resource.openai.azure.com/openai/v1/` |
| `AZURE_OPENAI_DEPLOYMENT` | `gpt-6.1-terra` |
| `AZURE_OPENAI_API_KEY` | **a freshly rotated key** |

Do not set `PORT` — App Service provides it.

**Why the storage paths point at `/home/data`.** On App Service Linux, `/home`
is the only directory that survives restarts, and `/home/site/wwwroot` is
replaced on every deploy. Uploaded datasets, report contents and thumbnails
therefore live beside the site rather than inside it. Keeping them in `wwwroot`
would silently delete every uploaded dataset on the next deployment.

---

## 4. Build and upload

On your machine:

```bash
npm run package:azure
```

That builds the React site and writes `dist-azure/mylabourhub-azure.zip`
(~52 MB): server source, `client-dist/`, and `package.json`. It contains no
`node_modules` (Azure installs Linux-native ones) and no `.env`.

Upload it either way:

- **VS Code** — install the *Azure App Service* extension, sign in, right-click
  your Web App → *Deploy to Web App*, and choose `dist-azure/package`.
- **Portal** — Deployment Center → *Zip Deploy*, or drop the zip at
  `https://<app-name>.scm.azurewebsites.net/ZipDeployUI`.

First deploy takes a few minutes while `npm install` runs.

---

## 5. Finish setup

App Service → **Development Tools → SSH** (a shell inside the container):

```bash
cd /home/site/wwwroot

# create the analysis tables and any missing columns
npm run migrate

# create the first admin (registration is closed)
npm run create-admin -- admin@dosm.gov.my "AStrongPassword" superadmin "Admin DOSM"

# confirm the AI narrative reaches Azure OpenAI
npm run ai-check
```

Then open `https://<app-name>.azurewebsites.net` and log in.

---

## 6. Check it came up correctly

**Log stream** (Monitoring → Log stream) should show:

```
MyLabourHub API listening on http://localhost:8080
  mode: production · registration closed · secure cookies on
```

If a warning line follows, it names what is still weak. If the app refuses to
start, the message says which setting to fix — that guard is deliberate.

---

## Troubleshooting

**Application Error / container won't start** — Log stream first. Usually a
missing app setting, or `ALLOW_REGISTRATION` not set to `false`.

**`ER_NOT_SUPPORTED_AUTH_MODE` or TLS errors** — the database host must end in
`.mysql.database.azure.com` for TLS to switch on automatically. If you use a
custom hostname, set `DB_SSL=true` as well.

**Login works, then immediately logs out** — `COOKIE_SECURE=true` without
`TRUST_PROXY=1`, so Express thinks the request arrived over plain HTTP and
drops the session cookie.

**Uploaded datasets vanish after a deploy** — the storage paths are pointing
inside `wwwroot`. They must be under `/home/data`.

**Dataset upload fails on large files** — App Service caps request bodies around
100 MB on some tiers, below the app's own 200 MB default. Lower
`DATASET_MAX_MB` to match, or scale the plan.

**AI narrative fails but `ai-check` passed locally** — the App Service outbound
IP may not be allowed on the Azure OpenAI resource if you restricted its
networking.

---

## Keeping it updated

```bash
npm run package:azure
```

…then upload again. `/home/data` and the database are untouched by a deploy.
Run `npm run migrate` afterwards if the update added tables or columns; it only
adds what is missing and is safe to re-run.

## Backups

Azure Database for MySQL takes automatic backups — check the retention setting
on the server. That covers the database but **not** `/home/data`, which holds
uploaded datasets and report contents. Snapshot it periodically from the SSH
console, or move that folder to Azure Files if it becomes important.

# Deploying MyLabourHub

## Why not Netlify / Vercel / GitHub Pages

Those hosts serve static files and short-lived serverless functions. This
application needs three things none of them provide:

| Requirement | Why |
| --- | --- |
| A long-running Node process | Express with MySQL-backed sessions |
| A MySQL database | publications, media, users, sessions, the `da_*` analysis tables |
| A persistent filesystem | `server/storage/` holds uploaded datasets, report JSON and thumbnails; serverless disks are wiped between requests |

The React front end alone would publish to Netlify, but every page that needs
data would fail: no login, no admin panel, no Analisis Data module.

## What this needs instead

- Node.js 18.18+ (20 LTS recommended)
- MySQL 5.7+/8 or MariaDB 10.4+
- A writable folder for `server/storage/`
- HTTPS (a reverse proxy terminating TLS)
- One process, started with `npm start`, serving both the API and the built site

Suitable hosts: DOSM's own server (physical or VM), a government cloud tenancy,
or a VPS. Managed platforms that run containers (Render, Railway, Fly.io) also
work, but they place the database and uploaded data outside DOSM's control —
check that against your data-classification policy before choosing one.

> **Deploying to Azure?** Follow **[AZURE.md](AZURE.md)** instead of the generic
> steps below — App Service and Azure Database for MySQL need particular
> settings, especially for file storage and TLS. Build the upload with
> `npm run package:azure`.

## Before going public — required

The application was converted from a PHP site that assumed it ran on an internal
network. Two of its behaviours are unsafe on the open internet.

### 1. Close public self-registration

`register.php` let anyone create an account, and `requireAuth` only checks that
*somebody* is logged in — it does not check the role. So with registration open,
any visitor can sign up and reach the admin panel.

```
ALLOW_REGISTRATION=false
```

In production the server now refuses to start unless this is set. Create staff
accounts from the command line instead:

```bash
cd server
npm run create-admin -- nama@dosm.gov.my "KataLaluanKuat" superadmin "Nama Penuh"
```

Roles: `superadmin` sees everything; any other role is limited to the
"Penawaran Buruh" theme for publications, but still reaches the admin panel.
If you need genuinely read-only accounts, that is a change still to be made.

### 2. Generate a real session secret

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Put the result in `SESSION_SECRET`. The server refuses to start in production
with the example value. Changing it later logs everyone out, which is harmless.

### 3. A database user that is not root

Create a dedicated user with only the privileges the app uses:

```sql
CREATE USER 'mylabourhub'@'localhost' IDENTIFIED BY 'a-strong-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP
  ON mylabourhub_db.* TO 'mylabourhub'@'localhost';
FLUSH PRIVILEGES;
```

`CREATE`/`ALTER`/`DROP` are needed by `npm run migrate` and by the session table.
Set `DB_USER` and `DB_PASSWORD` accordingly.

### 4. HTTPS and secure cookies

```
COOKIE_SECURE=true
TRUST_PROXY=1
```

`COOKIE_SECURE=true` without HTTPS in front will stop logins working, because
the browser refuses to store the cookie.

### 5. Rotate any key that has been shared

`AZURE_OPENAI_API_KEY` grants paid access to your Azure resource. If it has ever
been pasted into a chat, an email or a screenshot, regenerate it in the Azure
portal before going live.

## Already in place

- Login and registration are rate limited (10 and 5 attempts per window)
- Login gives one message for a wrong email and a wrong password, so the form
  cannot be used to discover which addresses are registered
- `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and HSTS are set;
  `X-Powered-By` is removed; API responses are `Cache-Control: no-store`
- The AI narrative endpoint is capped per user per hour (`AI_MAX_PER_HOUR`)
- Admin API routes reject unauthenticated requests with 401
- Dataset downloads are scoped to the owner, items marked *Dikongsi*, or superadmin

## Deploy

```bash
# 1. Code
git clone <repo> /opt/mylabourhub      # or copy the folder
cd /opt/mylabourhub

# 2. Configuration
cp server/.env.example server/.env
#    edit: DB_*, SESSION_SECRET, ALLOW_REGISTRATION=false, COOKIE_SECURE=true,
#          AI_PROVIDER + AZURE_OPENAI_*, ASSETS_DIR, DATASETS_DIR, REPORTS_DIR

# 3. Dependencies and database
npm run setup
npm run migrate
cd server && npm run create-admin -- admin@dosm.gov.my "KataLaluanKuat" superadmin "Admin DOSM"
cd ..

# 4. Build the site
npm run build

# 5. Run (one process serves the API and the site on PORT)
NODE_ENV=production npm start
```

Check the startup line — it states the mode, whether registration is closed and
whether secure cookies are on, then warns about anything still weak.

Verify the AI narrative separately: `cd server && npm run ai-check`.

## Keeping it running

**Linux (systemd)** — `/etc/systemd/system/mylabourhub.service`:

```ini
[Unit]
Description=MyLabourHub
After=network.target mysql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/mylabourhub/server
Environment=NODE_ENV=production
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now mylabourhub
sudo journalctl -u mylabourhub -f
```

**Windows** — run it as a service with [NSSM](https://nssm.cc/) pointing at
`node.exe src/index.js` with `NODE_ENV=production`, working directory
`...\mylabourhub-react\server`. Set MySQL to start as a service too.

## Reverse proxy (nginx)

```nginx
server {
    listen 443 ssl http2;
    server_name mylabourhub.dosm.gov.my;

    ssl_certificate     /etc/ssl/certs/mylabourhub.crt;
    ssl_certificate_key /etc/ssl/private/mylabourhub.key;

    # Dataset uploads default to 200 MB (DATASET_MAX_MB)
    client_max_body_size 210M;

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;   # large imports and AI narrative generation
    }
}

server {
    listen 80;
    server_name mylabourhub.dosm.gov.my;
    return 301 https://$host$request_uri;
}
```

`X-Forwarded-Proto` is what makes `COOKIE_SECURE=true` work behind the proxy;
without it, Express thinks the connection is plain HTTP and drops the cookie.


## Deploying to Render (database and files already in Supabase)

Once `DB_CLIENT=postgres` and `STORAGE_BACKEND=supabase` are in use, the app
keeps no state of its own, so it runs unchanged on any host that runs Node.
`render.yaml` in the repository root describes the service.

**1. Put the code in a Git repository.** Render deploys from GitHub, GitLab or
Bitbucket. `.gitignore` already excludes `server/.env`, `node_modules` and
`server/storage`, so no secrets or uploads are committed — but check with
`git status` before the first push, and use a **private** repository: this is
government source code.

```bash
git add -A
git commit -m "MyLabourHub portal"
git remote add origin <your private repo URL>
git push -u origin main
```

**2. Create the service.** Render → New → Blueprint → pick the repository. It
reads `render.yaml` and creates the web service with the right build and start
commands.

**3. Add the secrets.** `render.yaml` deliberately leaves these blank
(`sync: false`); set them under Environment → Environment Variables:

| Variable | Where it comes from |
| --- | --- |
| `PG_HOST`, `PG_USER` | Supabase → Project Settings → Database |
| `PG_PASSWORD` | the database password you set |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API → Secret keys |

`SESSION_SECRET` is generated by Render automatically. Everything else is
already in `render.yaml`.

**4. Create the first admin**, since registration is closed. Render → Shell:

```bash
cd server && npm run create-admin -- admin@dosm.gov.my "APassword" superadmin "Admin DOSM"
```

**5. Check it.** The service URL should load the portal; `npm run doctor` in the
Render shell verifies the database, storage and security settings in one go.

### What to expect on the free plan

- The service **sleeps after 15 minutes idle** and takes roughly 30–60 seconds
  to wake. Fine for a demo, not for anything people depend on.
- No disk is attached, and none is needed — uploads go to Supabase.
- Supabase's own free tier pauses a project after a week of inactivity; opening
  the dashboard resumes it.

### Railway instead

Railway works the same way and does not sleep, but the free allowance is credit
rather than a permanent tier. Its CLI can deploy a local folder without a Git
repository (`npm i -g @railway/cli`, `railway init`, `railway up`), which suits
you if the code should not go to GitHub at all. Set the same variables under
Variables in its dashboard.

## Backups

Three things hold state. All three must be backed up together, or a restore will
produce reports pointing at datasets that no longer exist.

```bash
mysqldump -u mylabourhub -p --single-transaction --routines --events \
  mylabourhub_db > mylabourhub_db-$(date +%F).sql

tar -czf storage-$(date +%F).tar.gz server/storage/
```

`server/storage/` contains `assets/` (thumbnails), `datasets/` (uploaded CSVs)
and `reports/` (report contents). `server/.env` holds the secrets and should be
backed up separately, somewhere restricted.

## Updating

```bash
git pull
npm run setup
npm run migrate      # safe to re-run; only adds what is missing
npm run build
sudo systemctl restart mylabourhub
```

## Still worth doing

- **Read-only accounts.** Every account that can log in reaches the admin panel.
- **Content-Security-Policy.** Not set, because the pages load fonts and icons
  from CDNs and embed Power BI; a policy needs to be written against that list.
- **Audit log retention.** `activity_logs` grows without limit.
- **Dataset quotas.** No per-user cap on uploaded dataset size.

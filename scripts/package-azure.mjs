/**
 * Build a deployment package for Azure App Service (Linux, Node).
 *
 *   npm run package:azure
 *
 * Produces dist-azure/mylabourhub-azure.zip laid out as App Service expects:
 *
 *   /                 <- becomes /home/site/wwwroot
 *     package.json      the server's, so `npm start` works from the root
 *     src/  scripts/
 *     client-dist/      the built React site
 *
 * node_modules is deliberately left out: App Service runs `npm install` on
 * deploy (SCM_DO_BUILD_DURING_DEPLOYMENT=true), which installs the right
 * binaries for Linux. Shipping Windows node_modules would break bcrypt/esbuild.
 *
 * server/.env is never included — secrets belong in App Service settings.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist-azure');
const stage = path.join(out, 'package');
const zip = path.join(out, 'mylabourhub-azure.zip');

const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
const step = (n, s) => console.log(`\n[${n}/5] ${s}`);

/** First two bytes of a file, without reading all of it. */
function magicOf(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const b = Buffer.alloc(2);
    fs.readSync(fd, b, 0, 2, 0);
    return b.toString('latin1');
  } finally {
    fs.closeSync(fd);
  }
}

/** A real ZIP — App Service rejects anything else. Verified before returning. */
function makeZip(from, to) {
  fs.rmSync(to, { force: true });
  const attempts = process.platform === 'win32'
    ? [['powershell', ['-NoProfile', '-NonInteractive', '-Command',
        `$ProgressPreference='SilentlyContinue'; Compress-Archive -Path '${from}\\*' -DestinationPath '${to}' -Force`]]]
    : [['zip', ['-q', '-r', to, '.'], from], ['tar', ['-a', '-c', '-f', to, '-C', from, '.']]];

  for (const [cmd, args, cwd] of attempts) {
    try {
      execFileSync(cmd, args, { cwd, stdio: 'inherit' });
    } catch {
      continue;
    }
    // "PK" — without this check a plain tar named .zip slips through silently.
    if (fs.existsSync(to) && magicOf(to) === 'PK') return;
    fs.rmSync(to, { force: true });
  }
  console.error('\n  Could not produce a valid .zip. Install the `zip` command, or compress\n' +
    `  the folder manually: ${from}\n`);
  process.exit(1);
}

step(1, 'Building the React site…');
run('npm', ['run', 'build'], root);

step(2, 'Preparing a clean staging folder…');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

step(3, 'Copying the server…');
for (const entry of ['src', 'scripts', 'package.json', 'package-lock.json']) {
  const from = path.join(root, 'server', entry);
  if (!fs.existsSync(from)) { console.log(`      (skipped missing ${entry})`); continue; }
  fs.cpSync(from, path.join(stage, entry), { recursive: true });
}
// Guard against ever shipping secrets.
for (const leak of ['.env', '.env.local']) {
  const p = path.join(stage, leak);
  if (fs.existsSync(p)) fs.rmSync(p);
}

step(4, 'Copying the built site…');
const dist = path.join(root, 'client', 'dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('\n  client/dist/index.html is missing — the build did not produce a site.');
  process.exit(1);
}
fs.cpSync(dist, path.join(stage, 'client-dist'), { recursive: true });

step(5, 'Zipping…');
makeZip(stage, zip);

const mb = (fs.statSync(zip).size / 1024 / 1024).toFixed(1);
const files = fs.readdirSync(stage).sort().join(', ');
console.log(`\n  Done — ${zip}  (${mb} MB)`);
console.log(`  Contains: ${files}`);
console.log(`
  Next:
    1. Upload this zip to your App Service (portal → Deployment Center → Zip
       deploy, or the Azure App Service extension in VS Code).
    2. Make sure these App Service settings are in place — see AZURE.md:
         NODE_ENV=production   ALLOW_REGISTRATION=false   COOKIE_SECURE=true
         SESSION_SECRET=…      DB_*                       AZURE_OPENAI_*
         SCM_DO_BUILD_DURING_DEPLOYMENT=true
         ASSETS_DIR=/home/data/assets
         DATASETS_DIR=/home/data/datasets
         REPORTS_DIR=/home/data/reports
         CLIENT_DIST=client-dist
    3. Startup command:  npm start
`);

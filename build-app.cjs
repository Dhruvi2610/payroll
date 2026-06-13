/**
 * build-app.cjs  —  Fast Electron desktop build using robocopy
 * Run:  node build-app.cjs
 */
'use strict';

const fs   = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT      = __dirname;
const RELEASE   = path.join(ROOT, 'release', 'CollegePayroll');
const RESOURCES = path.join(RELEASE, 'resources', 'app');

const log = (m) => console.log('\x1b[36m»\x1b[0m', m);
const ok  = (m) => console.log('\x1b[32m✓\x1b[0m', m);
const die = (m) => { console.error('\x1b[31m✗\x1b[0m', m); process.exit(1); };

// robocopy exit codes 0-7 = success, 8+ = error
function rcopy(src, dest, extraArgs = []) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  const args = [src, dest, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/MT:16', ...extraArgs];
  const r = spawnSync('robocopy', args, { stdio: 'inherit', shell: true });
  if (r.status !== null && r.status >= 8) die(`robocopy failed (${r.status}): ${src}`);
}

// ── 1. Vite build ─────────────────────────────────────────────
log('Building frontend…');
const vite = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit', shell: true });
if (vite.status !== 0) die('Vite build failed');
ok('Frontend built → dist/');

// ── 2. Prepare folders ────────────────────────────────────────
log('Preparing release folder…');
// Keep the Electron binary if already there — only wipe resources/app
const appDir = RESOURCES;
if (fs.existsSync(appDir)) fs.rmSync(appDir, { recursive: true, force: true });
fs.mkdirSync(appDir, { recursive: true });

// Copy Electron runtime only if not already present
if (!fs.existsSync(path.join(RELEASE, 'CollegePayroll.exe')) &&
    !fs.existsSync(path.join(RELEASE, 'electron.exe'))) {
  log('Copying Electron runtime (first time only)…');
  const eDist = path.join(ROOT, 'node_modules', 'electron', 'dist');
  if (!fs.existsSync(eDist)) die('Electron not found — run: npm install');
  rcopy(eDist, RELEASE);
  // Rename electron.exe → CollegePayroll.exe
  const src = path.join(RELEASE, 'electron.exe');
  if (fs.existsSync(src)) fs.renameSync(src, path.join(RELEASE, 'CollegePayroll.exe'));
  ok('Electron runtime ready');
} else {
  ok('Electron runtime already present — skipped');
}

// ── 3. Copy dist (frontend build) ────────────────────────────
log('Copying frontend dist…');
rcopy(path.join(ROOT, 'dist'), path.join(appDir, 'dist'));
ok('dist/ copied');

// ── 4. Copy electron/ (main process) ─────────────────────────
log('Copying electron main process…');
rcopy(
  path.join(ROOT, 'electron'),
  path.join(appDir, 'electron'),
  ['/XF', 'generate-icon.js']
);
ok('electron/ copied');

// ── 5. Write package.json files ──────────────────────────────
fs.writeFileSync(
  path.join(appDir, 'package.json'),
  JSON.stringify({ name: 'college-payroll', version: '1.0.0', main: 'electron/main.js' }, null, 2)
);
fs.writeFileSync(
  path.join(appDir, 'electron', 'package.json'),
  JSON.stringify({ type: 'commonjs' }, null, 2)
);
ok('package.json files written');

// ── 6. Copy backend (exclude puppeteer Chromium cache) ───────
log('Copying backend…');
rcopy(
  path.join(ROOT, 'backend'),
  path.join(appDir, 'backend'),
  [
    '/XD', '.cache',
    '/XF', '.env.example', 'test-email.js',
  ]
);
// Remove puppeteer's downloaded Chromium if present (~280MB, not needed)
const chromiumPaths = [
  path.join(appDir, 'backend', 'node_modules', 'puppeteer', '.local-chromium'),
  path.join(appDir, 'backend', 'node_modules', 'puppeteer-core', '.local-chromium'),
  path.join(appDir, 'backend', 'node_modules', '.cache'),
];
chromiumPaths.forEach(p => {
  if (fs.existsSync(p)) { fs.rmSync(p, { recursive: true, force: true }); log(`Removed ${path.basename(p)}`); }
});
ok('backend/ copied');

// ── 7. Create launcher .bat ───────────────────────────────────
fs.writeFileSync(
  path.join(ROOT, 'release', 'Launch CollegePayroll.bat'),
  `@echo off\ncd /d "%~dp0CollegePayroll"\nstart "" "CollegePayroll.exe"\n`
);
ok('Launcher .bat created');

// ── Done ──────────────────────────────────────────────────────
const sizeMB = Math.round(
  (fs.readdirSync(RELEASE, { recursive: true })
    .reduce((s, f) => {
      try { return s + fs.statSync(path.join(RELEASE, f)).size; } catch { return s; }
    }, 0)) / 1024 / 1024
);

console.log('\n\x1b[32m══════════════════════════════════════════\x1b[0m');
console.log('\x1b[32m  BUILD COMPLETE\x1b[0m');
console.log('\x1b[32m══════════════════════════════════════════\x1b[0m');
console.log(`\n  EXE  →  release\\CollegePayroll\\CollegePayroll.exe`);
console.log(`  Size →  ~${sizeMB} MB`);
console.log('\n  Double-click CollegePayroll.exe to launch.');
console.log('  PostgreSQL must be running first.\n');

'use strict';

const { app, BrowserWindow, shell, dialog } = require('electron');
const path   = require('path');
const { spawn } = require('child_process');
const http   = require('http');
const fs     = require('fs');

// ── Paths ─────────────────────────────────────────────────────
const isDev = !app.isPackaged;

// __dirname = .../resources/app/electron  (packaged)
//           = .../electron                (dev)
const backendDir = path.join(__dirname, '..', 'backend');
const distDir    = path.join(__dirname, '..', 'dist');

const BACKEND_PORT = 5000;
const FRONTEND_PORT = 5173;

let mainWindow  = null;
let backendProc = null;
let splashWin   = null;

// ── Find node.exe to run the backend ─────────────────────────
// In packaged Electron, process.execPath is the Electron exe.
// We need a real node.exe — look for it next to the exe, then in PATH.
function findNode() {
  // 1. node.exe bundled next to CollegePayroll.exe
  const beside = path.join(path.dirname(process.execPath), 'node.exe');
  if (fs.existsSync(beside)) return beside;
  // 2. node.exe in PATH (works if Node is installed on the machine)
  return 'node';
}

// ── Splash ────────────────────────────────────────────────────
function createSplash() {
  splashWin = new BrowserWindow({
    width: 420, height: 260,
    frame: false, transparent: true,
    alwaysOnTop: true, resizable: false, skipTaskbar: true,
    webPreferences: { contextIsolation: true },
  });
  splashWin.loadFile(path.join(__dirname, 'splash.html'));
  splashWin.center();
}

// ── Main window ───────────────────────────────────────────────
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400, height: 900,
    minWidth: 900, minHeight: 600,
    show: false,
    title: 'College Payroll Management System',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });

  const url = isDev
    ? `http://localhost:${FRONTEND_PORT}`
    : `file://${path.join(distDir, 'index.html').replace(/\\/g, '/')}`;

  mainWindow.loadURL(url);

  mainWindow.webContents.setWindowOpenHandler(({ url: u }) => {
    if (u.startsWith('http')) { shell.openExternal(u); return { action: 'deny' }; }
    return { action: 'allow' };
  });

  mainWindow.once('ready-to-show', () => {
    if (splashWin && !splashWin.isDestroyed()) { splashWin.destroy(); splashWin = null; }
    mainWindow.show();
    mainWindow.focus();
    if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

// ── Start Express backend ─────────────────────────────────────
function startBackend() {
  return new Promise((resolve, reject) => {
    const envPath    = path.join(backendDir, '.env');
    const serverPath = path.join(backendDir, 'server.js');

    if (!fs.existsSync(serverPath)) {
      return reject(new Error('server.js not found at: ' + serverPath));
    }

    // Build env — read .env manually so dotenv inside server.js also works
    const env = { ...process.env, PORT: String(BACKEND_PORT) };

    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const t = line.trim();
        if (!t || t.startsWith('#')) continue;
        const eq = t.indexOf('=');
        if (eq === -1) continue;
        const k = t.slice(0, eq).trim();
        const v = t.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (k) env[k] = v;   // always set — overrides stale process.env
      }
    }

    // Pass DOTENV_CONFIG_PATH so dotenv.config() inside server.js finds the file
    env.DOTENV_CONFIG_PATH = envPath;

    const nodeExe = findNode();
    console.log('[electron] Starting backend with:', nodeExe);
    console.log('[electron] server.js:', serverPath);
    console.log('[electron] backendDir:', backendDir);
    console.log('[electron] DB_HOST:', env.DB_HOST, 'DB_NAME:', env.DB_NAME);

    backendProc = spawn(nodeExe, [serverPath], {
      cwd: backendDir,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    backendProc.stdout.on('data', (d) => {
      const msg = d.toString();
      console.log('[backend]', msg.trim());
      if (msg.includes('Server running') || msg.includes('Database connected')) {
        resolve();
      }
    });

    backendProc.stderr.on('data', (d) => {
      console.error('[backend err]', d.toString().trim());
    });

    backendProc.on('error', (e) => {
      console.error('[backend] spawn error:', e.message);
      reject(e);
    });

    backendProc.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        console.error(`[backend] exited with code ${code}`);
      }
    });

    // Fallback: open window after 20s even if backend didn't log success
    setTimeout(resolve, 20000);
  });
}

// ── Wait for /health ──────────────────────────────────────────
function waitForBackend(retries = 40, delay = 500) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      const req = http.get(`http://localhost:${BACKEND_PORT}/health`, (res) => {
        if (res.statusCode === 200) return resolve();
        retry();
      });
      req.on('error', retry);
      req.setTimeout(1000, () => { req.destroy(); retry(); });
    };
    const retry = () => {
      attempts++;
      if (attempts >= retries) return reject(new Error('Backend did not respond after ' + retries + ' attempts'));
      setTimeout(check, delay);
    };
    check();
  });
}

function stopBackendProcess() {
  if (backendProc && !backendProc.killed) {
    backendProc.kill('SIGTERM');
  }
}

// ── App lifecycle ─────────────────────────────────────────────
app.whenReady().then(async () => {
  createSplash();

  try {
    await startBackend();
    await waitForBackend();
    console.log('[electron] Backend ready ✓');
  } catch (e) {
    console.error('[electron] Backend error:', e.message);
    if (splashWin && !splashWin.isDestroyed()) {
      splashWin.destroy();
      splashWin = null;
    }
    stopBackendProcess();
    dialog.showErrorBox(
      'Database Connection Failed',
      'Could not connect to the database.\n\n' +
      'Make sure PostgreSQL is running.\n\n' +
      'Error: ' + e.message + '\n\n' +
      'Backend folder: ' + backendDir
    );
    app.quit();
    return;
  }

  createMainWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
});

app.on('before-quit', () => {
  if (backendProc && !backendProc.killed) backendProc.kill('SIGTERM');
});

process.on('exit', () => {
  if (backendProc && !backendProc.killed) backendProc.kill();
});

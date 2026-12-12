'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');
const { app, shell, nativeImage } = require('electron');

const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';

const SPECIAL = IS_MAC
  ? [
    { id: 'sp-thispc', name: 'Macintosh HD', type: 'special', kind: 'finder', target: '/' },
    { id: 'sp-explorer', name: 'Finder', type: 'special', kind: 'folder-app', target: 'finder' },
    { id: 'sp-settings', name: 'System Settings', type: 'special', kind: 'settings', target: 'x-apple.systempreferences:' },
    { id: 'sp-recycle', name: 'Trash', type: 'special', kind: 'trash', target: 'trash' },
  ]
  : [
    { id: 'sp-thispc', name: 'This PC', type: 'special', kind: 'finder', target: 'shell:MyComputerFolder' },
    { id: 'sp-explorer', name: 'File Explorer', type: 'special', kind: 'folder-app', target: 'explorer' },
    { id: 'sp-settings', name: 'Pengaturan', type: 'special', kind: 'settings', target: 'ms-settings:' },
    { id: 'sp-recycle', name: 'Recycle Bin', type: 'special', kind: 'trash', target: 'shell:RecycleBinFolder' },
  ];

const KIND_RULES = [
  [/chrome\.exe|google chrome/i, 'chrome'], [/msedge|microsoft edge/i, 'edge'], [/firefox/i, 'firefox'],
  [/brave/i, 'brave'], [/opera/i, 'opera'], [/\bcode\.exe|visual studio code|vs ?code/i, 'vscode'],
  [/cursor/i, 'cursor'], [/antigravity/i, 'antigravity'],
  [/spotify/i, 'spotify'], [/whatsapp/i, 'whatsapp'], [/telegram/i, 'telegram'], [/discord/i, 'discord'],
  [/zoom/i, 'zoom'], [/winword|\bword\b/i, 'word'], [/excel/i, 'excel'], [/powerpnt|powerpoint/i, 'powerpoint'],
  [/outlook/i, 'outlook'], [/teams/i, 'teams'], [/photoshop/i, 'photoshop'], [/illustrator/i, 'illustrator'],
  [/premiere/i, 'premiere'], [/after effects/i, 'aftereffects'], [/figma/i, 'figma'], [/notion/i, 'notion'],
  [/slack/i, 'slack'], [/steam/i, 'steam'], [/obs/i, 'obs'], [/vlc/i, 'vlc'], [/capcut/i, 'capcut'],
  [/notepad/i, 'notes'], [/\bwt\.exe|terminal|powershell|cmd\.exe/i, 'terminal'], [/calc/i, 'calculator'],
  [/control panel/i, 'settings'], [/postman/i, 'postman'], [/canva/i, 'canva'], [/github/i, 'github'],
];

function desktopDirs() {
  const dirs = [app.getPath('desktop')];
  if (IS_WIN) {
    const pub = path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop');
    if (fs.existsSync(pub)) dirs.push(pub);
    const od = process.env.OneDrive && path.join(process.env.OneDrive, 'Desktop');
    if (od && fs.existsSync(od) && !dirs.includes(od)) dirs.push(od);
  }
  return [...new Set(dirs)];
}

const idOf = (p) => 'f-' + crypto.createHash('sha1').update(p.toLowerCase()).digest('hex').slice(0, 12);

function detectKind(name, target, isDir) {
  if (isDir) return 'folder';
  const hay = `${name} ${target || ''}`;
  for (const [re, k] of KIND_RULES) if (re.test(hay)) return k;
  return null;
}

function scanDesktop() {
  const items = [];
  const seen = new Set();
  for (const dir of desktopDirs()) {
    let list = [];
    try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const ent of list) {
      const n = ent.name;
      if (/^desktop\.ini$/i.test(n) || n.startsWith('~$') || n.startsWith('.')) continue;
      const full = path.join(dir, n);
      let stat; try { stat = fs.statSync(full); } catch { continue; }
      try {
        const attrs = fs.statSync(full);
        if (!attrs) continue;
      } catch { continue; }
      const isAppBundle = IS_MAC && stat.isDirectory() && n.toLowerCase().endsWith('.app');
      const isDir = stat.isDirectory() && !isAppBundle;
      const ext = isDir ? '' : path.extname(n).toLowerCase();
      let target = '';
      if (IS_WIN && ext === '.lnk') {
        try { target = shell.readShortcutLink(full).target || ''; } catch { }
      } else if (ext === '.url') {
        try { const m = /URL=(.*)/i.exec(fs.readFileSync(full, 'utf8')); target = m ? m[1].trim() : ''; } catch { }
      }
      const display = (ext === '.lnk' || ext === '.url' || isAppBundle) ? n.slice(0, -ext.length) : n;
      const key = display.toLowerCase() + '|' + (target || full).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: idOf(full), name: display, path: full, type: isDir ? 'folder' : 'file', ext, target,
        kind: detectKind(display, target, isDir), mtime: stat.mtimeMs,
      });
    }
  }
  items.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1));
  return items;
}

function cacheDir() {
  const d = path.join(app.getPath('userData'), 'icon-cache');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

async function extractIcons(items) {
  const dir = cacheDir();
  const need = items.filter((it) => {
    const p = path.join(dir, it.id + '.png');
    try { return !(fs.statSync(p).mtimeMs >= (it.mtime || 0)); } catch { return true; }
  });
  if (!need.length) return;

  if (!IS_WIN) {
    // macOS / Linux: ekstrak ikon native via Electron app.getFileIcon
    for (const it of need) {
      try {
        const img = await app.getFileIcon(it.path, { size: 'normal' });
        fs.writeFileSync(path.join(dir, it.id + '.png'), img.toPNG());
      } catch { }
    }
    return;
  }

  return new Promise((resolve) => {
    const inFile = path.join(dir, 'req.json');
    fs.writeFileSync(inFile, JSON.stringify(need.map((i) => ({ id: i.id, path: i.path }))));
    const script = path.join(__dirname, 'icons.ps1').replace('app.asar', 'app.asar.unpacked');
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-InFile', inFile, '-OutDir', dir],
      { windowsHide: true, timeout: 60000 }, (err) => {
        if (err) console.warn('[icons] ekstraksi gagal:', err.message);
        resolve();
      });
  });
}

let extracting = false;

function readCachedIcons(items) {
  const dir = cacheDir();
  const need = [];
  for (const it of items) {
    const p = path.join(dir, it.id + '.png');
    try {
      if (fs.statSync(p).mtimeMs >= (it.mtime || 0)) {
        it.icon = `app://icon/${it.id}.png?v=${Math.floor(it.mtime || 0)}`;
        continue;
      }
    } catch { }
    it.icon = null;
    if (!it.kind) need.push(it);
  }
  return need;
}

async function getDesktopItems(onIconsReady) {
  const items = scanDesktop();
  const need = readCachedIcons(items);
  if (need.length && !extracting) {
    extracting = true;
    extractIcons(need).then(() => {
      extracting = false;
      if (typeof onIconsReady === 'function') onIconsReady();
    });
  }
  return [...SPECIAL.map((s) => ({ ...s })), ...items];
}

function launch(item) {
  if (!item) return;
  if (item.type === 'special') {
    if (IS_MAC) {
      if (item.target === 'finder') return spawn('open', ['-a', 'Finder'], { detached: true, stdio: 'ignore' }).unref();
      if (item.target === 'trash') return shell.openPath(path.join(app.getPath('home'), '.Trash'));
      if (item.target.startsWith('x-apple.')) return shell.openExternal(item.target);
      return shell.openPath(item.target);
    }
    if (item.target === 'explorer') return spawn('explorer.exe', [], { detached: true, stdio: 'ignore' }).unref();
    if (item.target.startsWith('shell:')) return spawn('explorer.exe', [item.target], { detached: true, stdio: 'ignore' }).unref();
    return shell.openExternal(item.target);
  }
  return shell.openPath(item.path);
}

function watchDesktop(onChange) {
  let t = null;
  const watchers = [];
  for (const dir of desktopDirs()) {
    try {
      watchers.push(fs.watch(dir, () => { clearTimeout(t); t = setTimeout(onChange, 800); }));
    } catch { }
  }
  return () => watchers.forEach((w) => w.close());
}

module.exports = { getDesktopItems, launch, watchDesktop, desktopDirs };

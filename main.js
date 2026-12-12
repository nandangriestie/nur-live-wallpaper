'use strict';
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const {
  app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, Notification, shell, dialog, protocol, net, powerMonitor, session,
} = require('electron');

const { Store } = require('./src/main/store');
const { computePrayerTimes, PRAYERS, LABELS } = require('./src/main/prayer');
const { gregorianToHijri } = require('./src/main/hijri');
const win32 = require('./src/main/platform');
const desktop = require('./src/main/desktopIcons');
const { crescentIcon } = require('./src/main/png');

const AUMID = 'id.nanda.nurwallpaper';
const ROOT = __dirname;
const DEV = process.argv.includes('--dev');
const TEST_LOCK = process.argv.includes('--test-lock');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId(AUMID);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-features', 'Spellcheck,AutofillServerCommunication,MediaRouter,BackForwardCache');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

let store, tray, wallWins = [], embedded = false, quitting = false;
let lockState = null; // { prayer, start, end, windows: [], test }
let adzanActive = false;
const fired = new Set();
let lastDayKey = '';

/* ------------------------------ util ------------------------------ */
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const S = () => store.get('settings');
const trayImage = () => nativeImage.createFromBuffer(crescentIcon(64));
const primaryWall = () => wallWins.find((w) => w.isPrimary && !w.win.isDestroyed())?.win || wallWins.find((w) => !w.win.isDestroyed())?.win || null;

function prayerTimes(date = new Date()) {
  const { lat, lng } = S().location;
  return computePrayerTimes(date, lat, lng, S().method);
}

function send(channel, payload, { exceptWebContentsId = null } = {}) {
  for (const item of wallWins) {
    if (!item.win.isDestroyed() && item.win.webContents.id !== exceptWebContentsId) {
      item.win.webContents.send(channel, payload);
    }
  }
}

function sendPrimary(channel, payload) {
  const w = primaryWall();
  if (w && !w.isDestroyed()) w.webContents.send(channel, payload);
}

function sendLock(channel, payload) {
  if (!lockState) return;
  for (const w of lockState.windows) {
    if (!w.isDestroyed()) w.webContents.send(channel, payload);
  }
}

function notify(title, body, { urgent = false, silent = true } = {}) {
  try {
    if (Notification.isSupported()) {
      const n = new Notification({ title, body, icon: trayImage(), silent, urgency: urgent ? 'critical' : 'normal', timeoutType: urgent ? 'never' : 'default' });
      n.show();
    }
  } catch (e) { console.warn('notif', e); }
  sendPrimary('toast', { title, body, urgent, at: Date.now() });
}

/* ---- Pintasan Start Menu agar notifikasi Windows (toast) muncul saat mode dev ---- */
function ensureStartMenuShortcut() {
  if (!win32.isWin || app.isPackaged) return;
  try {
    const lnk = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Nur Live Wallpaper.lnk');
    const opts = { target: process.execPath, args: `"${ROOT}"`, appUserModelId: AUMID, description: 'Nur Live Wallpaper', cwd: ROOT };
    shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? 'replace' : 'create', opts);
  } catch (e) { console.warn('shortcut', e.message); }
}

function applyAutostart() {
  const opts = win32.isMac
    ? { openAtLogin: !!S().autostart, openAsHidden: true }
    : { openAtLogin: !!S().autostart, args: app.isPackaged ? ['--hidden'] : [ROOT] };
  if (win32.isWin && !app.isPackaged) opts.path = process.execPath;
  try { app.setLoginItemSettings(opts); } catch (e) { console.warn(e); }
}

/* ------------------------------ lokasi ------------------------------ */
async function detectLocation(force = false) {
  const loc = S().location;
  if (!force && (loc.mode !== 'auto' || Date.now() - (loc.detectedAt || 0) < 12 * 3600e3)) return loc;
  const tryFetch = async (url, map) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    try {
      const r = await net.fetch(url, { signal: ctrl.signal });
      const j = await r.json();
      return map(j);
    } finally { clearTimeout(t); }
  };
  const sources = [
    ['http://ip-api.com/json/?fields=status,city,regionName,country,lat,lon', (j) => j.status === 'success' && { name: j.city, region: j.regionName, country: j.country, lat: j.lat, lng: j.lon }],
    ['https://ipwho.is/', (j) => j.success && { name: j.city, region: j.region, country: j.country, lat: j.latitude, lng: j.longitude }],
    ['https://ipapi.co/json/', (j) => j.latitude && { name: j.city, region: j.region, country: j.country_name, lat: j.latitude, lng: j.longitude }],
  ];
  for (const [url, map] of sources) {
    try {
      const r = await tryFetch(url, map);
      if (r && isFinite(r.lat)) {
        store.patchSettings({ location: { ...r, mode: 'auto', detectedAt: Date.now() } });
        broadcastSettings();
        return S().location;
      }
    } catch { /* coba sumber berikutnya */ }
  }
  return loc;
}

function broadcastSettings() {
  send('settings', S());
  send('prayer-updated', null);
}

/* ------------------------------ wallpaper window ------------------------------ */
function getTargetDisplays() {
  const primary = screen.getPrimaryDisplay();
  const mode = S().monitorMode || 'primary';
  if (mode === 'primary') return [{ disp: primary, isPrimary: true, viewMode: 'full' }];
  const all = screen.getAllDisplays();
  const secondaryView = mode === 'all-full' ? 'full' : 'clean';
  return all.map((disp) => ({
    disp,
    isPrimary: disp.id === primary.id,
    viewMode: disp.id === primary.id ? 'full' : secondaryView,
  }));
}

function createWallpaper() {
  const targets = getTargetDisplays();
  embedded = false;

  for (const { disp, isPrimary, viewMode } of targets) {
    const b = disp.bounds, wa = disp.workArea;
    const winOpts = {
      x: b.x, y: b.y, width: b.width, height: b.height,
      frame: false, show: false, skipTaskbar: true, resizable: false, movable: false,
      minimizable: false, maximizable: false, fullscreenable: false, hasShadow: false,
      backgroundColor: '#060914', title: isPrimary ? 'Nur Live Wallpaper' : 'Nur Live Wallpaper (Secondary)', icon: trayImage(),
      webPreferences: {
        preload: path.join(ROOT, 'preload.js'), contextIsolation: true, sandbox: true,
        backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', spellcheck: false,
      },
    };
    if (win32.isMac && S().embed) {
      winOpts.type = 'desktop';
      winOpts.enableLargerThanScreen = true;
    }
    const win = new BrowserWindow(winOpts);
    const entry = { win, displayId: disp.id, bounds: b, isPrimary, viewMode, embedded: false, lastCovered: null };
    wallWins.push(entry);

    const insets = { top: wa.y - b.y, left: wa.x - b.x, right: b.x + b.width - (wa.x + wa.width), bottom: b.y + b.height - (wa.y + wa.height) };
    const qs = new URLSearchParams({
      insets: JSON.stringify(insets),
      role: isPrimary ? 'primary' : 'secondary',
      mode: viewMode,
    });
    win.loadURL(`app://bundle/renderer/index.html?${qs}`);

    win.once('ready-to-show', () => {
      win.showInactive();
      entry.embedded = false;
      if (S().embed && win32.available) {
        try { entry.embedded = win32.embedWindow(win, { hideIcons: isPrimary }); } catch (e) { console.warn('embed gagal', e); }
      }
      if (entry.embedded) embedded = true;
      if (!entry.embedded && isPrimary) { win.setSkipTaskbar(false); }
      win.webContents.send('embed-state', { embedded: entry.embedded, win32: win32.available });
      if (DEV && isPrimary) win.webContents.openDevTools({ mode: 'detach' });
    });

    win.on('closed', () => {
      win32.unembedWindow(win);
      wallWins = wallWins.filter((x) => x.win !== win);
      if (!quitting && wallWins.length === 0) {
        setTimeout(() => { if (wallWins.length === 0 && !quitting) createWallpaper(); }, 1500);
      }
    });
    win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('console-message', (_e, level, msg, line, src) => {
      if (level >= 2) console.error(`[renderer:${level}] ${msg} (${src}:${line})`);
    });
    win.webContents.on('render-process-gone', () => { if (!quitting && !win.isDestroyed()) win.reload(); });
  }
}

let recreateTimer = null;
function recreateWallpaper() {
  clearTimeout(recreateTimer);
  const old = [...wallWins];
  wallWins = [];
  embedded = false;
  for (const item of old) {
    if (!item.win.isDestroyed()) {
      win32.unembedWindow(item.win);
      item.win.removeAllListeners('closed');
      item.win.destroy();
    }
  }
  createWallpaper();
}

/* ------------------------------ lock screen ------------------------------ */
function startLock({ prayer, start, end, playAdzan, test = false }) {
  if (lockState) return;
  const displays = screen.getAllDisplays();
  const primaryId = screen.getPrimaryDisplay().id;
  lockState = { prayer, start, end, test, playAdzan, windows: [] };
  for (const d of displays) {
    const isPrimary = d.id === primaryId;
    const w = new BrowserWindow({
      x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
      frame: false, show: false, fullscreen: true, kiosk: true, alwaysOnTop: true, skipTaskbar: true,
      resizable: false, movable: false, minimizable: false, maximizable: false, closable: false,
      backgroundColor: '#03050d', title: 'Waktu Shalat',
      webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, sandbox: true, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false },
    });
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setVisibleOnAllWorkspaces(true);
    w.on('close', (e) => { if (lockState) e.preventDefault(); });
    const q = new URLSearchParams({ primary: isPrimary ? '1' : '0' });
    w.loadURL(`app://bundle/renderer/lock.html?${q}`);
    w.once('ready-to-show', () => { w.show(); w.focus(); });
    lockState.windows.push(w);
  }
  win32.blockKeyboard(true);
  lockState.enforcer = setInterval(() => {
    if (!lockState) return;
    if (Date.now() >= lockState.end) return endLock('selesai');
    const ws = lockState.windows.filter((w) => !w.isDestroyed());
    ws.forEach((w, i) => {
      if (!w.isAlwaysOnTop()) w.setAlwaysOnTop(true, 'screen-saver');
      w.moveTop();
      if (i === 0 && !w.isFocused()) w.focus();
    });
  }, 500);
  send('lock-state', { locked: true, prayer, end });
  if (playAdzan) sendPrimary('play-adzan', { prayer, canStop: false });
  powerMonitor.removeListener('resume', checkLockOnResume);
  powerMonitor.on('resume', checkLockOnResume);
}

function endLock(reason) {
  if (!lockState) return;
  const st = lockState; lockState = null;
  clearInterval(st.enforcer);
  powerMonitor.removeListener('resume', checkLockOnResume);
  win32.blockKeyboard(false);
  for (const w of st.windows) { if (!w.isDestroyed()) { w.setClosable(true); w.destroy(); } }
  send('lock-state', { locked: false, prayer: st.prayer, reason });
  if (reason === 'darurat') notify('Kunci dibuka (darurat)', 'Semoga tetap sempat menunaikan shalat ' + LABELS[st.prayer] + '.');
  else if (!st.test) notify('Terima kasih 🤍', `Semoga shalat ${LABELS[st.prayer]} diterima. Komputer kembali normal.`);
}

function checkLockOnResume() { if (lockState && Date.now() >= lockState.end) endLock('selesai'); }

/* ------------------------------ scheduler ------------------------------ */
function once(key, cond, fn) {
  if (!cond || fired.has(key)) return;
  fired.add(key);
  try { fn(); } catch (e) { console.error(e); }
}

function occursOn(ev, day) {
  const dk = dayKey(day);
  if (!ev.date || ev.date > dk) return false;
  if (ev.until && ev.until < dk) return false;
  const evd = new Date(ev.date + 'T00:00:00');
  switch (ev.repeat) {
    case 'daily': return true;
    case 'weekdays': return day.getDay() >= 1 && day.getDay() <= 5;
    case 'weekly': return evd.getDay() === day.getDay();
    case 'monthly': return evd.getDate() === day.getDate();
    default: return ev.date === dk;
  }
}

function purgeTodos() {
  const today = dayKey(new Date());
  const todos = store.get('todos');
  const kept = todos.filter((t) => !t.due || t.due >= today);
  if (kept.length !== todos.length) {
    store.set('todos', kept);
    send('data', { key: 'todos', value: kept });
  }
}

function lockEnabledFor(p) { const l = S().lock; return l.enabled && l.perPrayer[p]; }
function adzanEnabledFor(p) { const a = S().adzan; return a.enabled && a.perPrayer[p]; }

function triggerPrayer(p, t) {
  const st = S();
  if (lockEnabledFor(p)) {
    startLock({ prayer: p, start: t, end: t + st.lock.duration * 60000, playAdzan: adzanEnabledFor(p) });
  } else if (adzanEnabledFor(p)) {
    sendPrimary('play-adzan', { prayer: p, canStop: false });
  }
  notify(`🕌 Waktu Shalat ${LABELS[p]}`, `Telah masuk waktu ${LABELS[p]} (${hhmm(new Date(t))}) untuk ${st.location.name || 'wilayah Anda'}. Hayya ‘alash-shalah.`, { urgent: true, silent: true });
}

function tick() {
  const now = Date.now();
  const today = new Date();
  const dk = dayKey(today);
  const st = S();
  if (dk !== lastDayKey) {
    lastDayKey = dk;
    purgeTodos();
    for (const k of [...fired]) if (!k.startsWith(dk)) fired.delete(k);
    send('day-changed', dk);
    send('prayer-updated', null);
  }
  const times = prayerTimes(today);
  const W = 90 * 1000;

  for (const p of PRAYERS) {
    const t = times[p].getTime();
    const key = `${dk}:${p}`;
    const pre = st.adzan.preReminder;
    if (pre > 0) {
      const pt = t - pre * 60000;
      once(key + ':pre', now >= pt && now < pt + W, () => notify(`⏳ ${pre} menit lagi ${LABELS[p]}`, `Adzan ${LABELS[p]} pukul ${hhmm(times[p])}. Bersiaplah dan ambil wudhu.`));
    }
    if (lockEnabledFor(p) && st.lock.warnBefore > 0 && st.lock.warnBefore !== pre) {
      const wt = t - st.lock.warnBefore * 60000;
      once(key + ':warn', now >= wt && now < wt + W, () => notify(`🔒 Layar dikunci ${st.lock.warnBefore} menit lagi`, `Simpan pekerjaan Anda. Komputer akan dikunci ${st.lock.duration} menit saat adzan ${LABELS[p]}.`, { urgent: true }));
    }
    once(key + ':adzan', now >= t && now < t + W, () => triggerPrayer(p, t));
    // lanjutkan kunci bila aplikasi baru dibuka saat masih dalam masa kunci
    if (!lockState && lockEnabledFor(p) && now >= t + W && now < t + st.lock.duration * 60000) {
      once(key + ':resume', true, () => startLock({ prayer: p, start: t, end: t + st.lock.duration * 60000, playAdzan: false }));
    }
  }

  if (st.duha.enabled) {
    const dt = times.duha.getTime() + (st.duha.afterStart || 0) * 60000;
    once(`${dk}:duha`, now >= dt && now < dt + W, () => {
      notify('☀️ Waktunya Shalat Duha', `Waktu Duha hingga ${hhmm(times.duhaEnd)}. Luangkan sejenak untuk 2–8 rakaat.`, { urgent: true });
      sendPrimary('duha', { until: times.duhaEnd.getTime() });
    });
  }

  // Pengingat kegiatan Ramadhan & 10 Malam Terakhir
  const ram = st.ramadhan;
  if (ram && ram.enabled) {
    const hij = gregorianToHijri(today, st.hijriOffset || 0);
    if (hij.month === 9) {
      const sahurAt = times.imsak.getTime() - (ram.sahurBeforeImsak || 45) * 60000;
      once(`${dk}:ram:sahur`, now >= sahurAt && now < sahurAt + W, () => {
        notify(`🌙 Waktunya Sahur (Ramadhan Hari ke-${hij.day})`, `Imsak pukul ${hhmm(times.imsak)}. Jangan lupa niat puasa dan perbanyak istighfar.`, { urgent: true });
      });
      if (ram.tilawahTime && /^\d{2}:\d{2}$/.test(ram.tilawahTime)) {
        const [th, tm] = ram.tilawahTime.split(':').map(Number);
        const tilAt = new Date(today.getFullYear(), today.getMonth(), today.getDate(), th, tm).getTime();
        once(`${dk}:ram:tilawah`, now >= tilAt && now < tilAt + W, () => {
          notify('📖 Pengingat Tilawah Al-Qur’an', `Ramadhan Hari ke-${hij.day} — luangkan waktu membaca Al-Qur’an agar target khatam tercapai.`);
        });
      }
      const iftarAt = times.maghrib.getTime() - (ram.iftarBeforeMaghrib || 15) * 60000;
      once(`${dk}:ram:iftar`, now >= iftarAt && now < iftarAt + W, () => {
        notify(`🌅 ${ram.iftarBeforeMaghrib || 15} Menit Menuju Berbuka Puasa`, `Maghrib pukul ${hhmm(times.maghrib)}. Siapkan takjil dan panjatkan doa menjelang berbuka.`, { urgent: true });
      });
      const tarawihAt = times.isya.getTime() + (ram.tarawihAfterIsya || 15) * 60000;
      once(`${dk}:ram:tarawih`, now >= tarawihAt && now < tarawihAt + W, () => {
        notify('🕌 Waktunya Shalat Tarawih & Witir', `Ramadhan Malam ke-${hij.day + 1}. Mari hidupkan malam Ramadhan dengan qiyam.`, { urgent: true });
      });
      if (ram.lastTenRemind && hij.day >= 20) {
        const nightNum = hij.day + 1;
        const maghribPlus = times.maghrib.getTime() + 10 * 60000;
        once(`${dk}:ram:l10-eve`, nightNum >= 21 && nightNum <= 30 && now >= maghribPlus && now < maghribPlus + W, () => {
          const ganjil = nightNum % 2 === 1 ? ' (Malam Ganjil — Raih Lailatul Qadar!)' : '';
          notify(`✨ 10 Malam Terakhir — Malam ke-${nightNum}${ganjil}`, 'Perbanyak doa: Allahumma innaka ‘afuwwun tuhibbul ‘afwa fa‘fu ‘anni, i’tikaf, dan tilawah.', { urgent: true });
        });
        const qiyamAt = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 2, 30).getTime();
        once(`${dk}:ram:l10-qiyam`, hij.day >= 21 && now >= qiyamAt && now < qiyamAt + W, () => {
          notify(`✨ Qiyamul Lail — 10 Malam Terakhir (Hari ke-${hij.day})`, 'Bangun untuk Tahajud, dzikir, dan memohon ampunan di sepertiga malam terakhir.', { urgent: true });
        });
      }
    }
  }

  for (const ev of store.get('events')) {
    if (!ev.start || !occursOn(ev, today)) continue;
    const [h, m] = ev.start.split(':').map(Number);
    const at = new Date(today.getFullYear(), today.getMonth(), today.getDate(), h, m).getTime();
    const r = Number(ev.remind || 0);
    if (r > 0) once(`${dk}:ev:${ev.id}:r`, now >= at - r * 60000 && now < at - r * 60000 + W,
      () => notify(`📅 ${ev.title}`, `Dimulai ${r} menit lagi · ${ev.start}${ev.end ? '–' + ev.end : ''}${ev.location ? ' · ' + ev.location : ''}`, { urgent: true }));
    once(`${dk}:ev:${ev.id}:s`, now >= at && now < at + W, () => notify(`▶️ ${ev.title}`, `Sekarang · ${ev.start}${ev.end ? '–' + ev.end : ''}`, { urgent: true }));
  }
}

/* ------------------------------ tray ------------------------------ */
function buildTray() {
  const sz = win32.isMac ? 18 : 16;
  tray = new Tray(trayImage().resize({ width: sz, height: sz }));
  tray.setToolTip('Nur Live Wallpaper');
  const menu = () => Menu.buildFromTemplate([
    { label: 'Nur Live Wallpaper', enabled: false },
    { type: 'separator' },
    { label: 'Pengaturan…', click: () => sendPrimary('open-settings') },
    {
      label: 'Ganti Background',
      submenu: [
        { label: 'Masjid Nabawi', type: 'radio', checked: S().background?.mode === 'nabawi', click: () => { store.patchSettings({ background: { mode: 'nabawi' } }); broadcastSettings(); } },
        { label: 'Masjidil Haram', type: 'radio', checked: S().background?.mode === 'haram', click: () => { store.patchSettings({ background: { mode: 'haram' } }); broadcastSettings(); } },
        { label: 'Bergantian (Nabawi & Haram)', type: 'radio', checked: S().background?.mode === 'rotate', click: () => { store.patchSettings({ background: { mode: 'rotate' } }); broadcastSettings(); } },
        { label: 'Langit Aurora 3D', type: 'radio', checked: S().background?.mode === 'aurora', click: () => { store.patchSettings({ background: { mode: 'aurora' } }); broadcastSettings(); } },
      ],
    },
    { label: 'Muat ulang wallpaper', click: () => recreateWallpaper() },
    { label: 'Uji adzan', click: () => sendPrimary('play-adzan', { prayer: 'dzuhur', test: true, canStop: true }) },
    { label: 'Uji kunci layar (20 detik)', click: () => startLock({ prayer: 'dzuhur', start: Date.now(), end: Date.now() + 20000, playAdzan: false, test: true }) },
    { type: 'separator' },
    { label: win32.isMac ? 'Mulai bersama macOS' : 'Mulai bersama Windows', type: 'checkbox', checked: !!S().autostart, click: (i) => { store.patchSettings({ autostart: i.checked }); applyAutostart(); } },
    { label: win32.isMac ? 'Pulihkan ikon desktop Finder' : 'Pulihkan ikon desktop Windows', click: () => win32.restoreDesktopIcons() },
    { type: 'separator' },
    { label: 'Keluar', click: () => { quitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu());
  tray.on('right-click', () => tray.setContextMenu(menu()));
  tray.on('double-click', () => sendPrimary('open-settings'));
}

/* ------------------------------ IPC ------------------------------ */
function serializeTimes(t) { return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.getTime()])); }

function registerIpc() {
  ipcMain.handle('state:get', () => ({
    settings: S(), events: store.get('events'), todos: store.get('todos'), notes: store.get('notes'), ramadhanLog: store.get('ramadhanLog') || {},
    embedded, win32: win32.available, version: app.getVersion(), lock: lockState ? { prayer: lockState.prayer, end: lockState.end } : null,
  }));
  ipcMain.handle('settings:patch', (e, patch) => {
    const before = JSON.stringify([S().location, S().method]);
    const st = store.patchSettings(patch);
    if ('autostart' in patch) applyAutostart();
    if (JSON.stringify([st.location, st.method]) !== before) send('prayer-updated', null);
    send('settings', st, { exceptWebContentsId: e.sender.id });
    if (patch.embed !== undefined || patch.monitorMode !== undefined) {
      clearTimeout(recreateTimer);
      recreateTimer = setTimeout(recreateWallpaper, 250);
    }
    return st;
  });
  ipcMain.handle('data:set', (e, key, value) => {
    if (!['events', 'todos', 'notes', 'ramadhanLog'].includes(key)) return false;
    store.set(key, value);
    send('data', { key, value }, { exceptWebContentsId: e.sender.id });
    return true;
  });
  ipcMain.handle('displays:count', () => screen.getAllDisplays().length);
  ipcMain.handle('prayer:get', (_e, ms) => {
    const d = ms ? new Date(ms) : new Date();
    const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    const yesterday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return { today: serializeTimes(prayerTimes(d)), tomorrow: serializeTimes(prayerTimes(tomorrow)), yesterday: serializeTimes(prayerTimes(yesterday)), labels: LABELS, location: S().location };
  });
  ipcMain.handle('prayer:month', (_e, y, m) => {
    const days = new Date(y, m + 1, 0).getDate();
    const out = [];
    for (let i = 1; i <= days; i++) out.push(serializeTimes(prayerTimes(new Date(y, m, i))));
    return out;
  });
  ipcMain.handle('desktop:items', () => desktop.getDesktopItems(() => send('desktop-changed')));
  ipcMain.handle('desktop:launch', (_e, item) => { desktop.launch(item); return true; });
  ipcMain.handle('desktop:reveal', (_e, p) => { if (p) shell.showItemInFolder(p); return true; });
  ipcMain.handle('desktop:openFolder', () => shell.openPath(desktop.desktopDirs()[0]));
  ipcMain.handle('location:detect', () => detectLocation(true));
  ipcMain.handle('audio:pick', async (_e, which) => {
    const r = await dialog.showOpenDialog({ title: 'Pilih file suara adzan', properties: ['openFile'], filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'opus', 'flac'] }] });
    if (r.canceled || !r.filePaths[0]) return S();
    return store.patchSettings({ adzan: { [which === 'subuh' ? 'fileSubuh' : 'file']: r.filePaths[0] } });
  });
  ipcMain.handle('audio:clear', (_e, which) => store.patchSettings({ adzan: { [which === 'subuh' ? 'fileSubuh' : 'file']: '' } }));
  ipcMain.handle('bg:pick', async () => {
    const r = await dialog.showOpenDialog({
      title: 'Pilih gambar background wallpaper',
      properties: ['openFile'],
      filters: [{ name: 'Gambar', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }],
    });
    if (r.canceled || !r.filePaths[0]) return S();
    const st = store.patchSettings({ background: { mode: 'custom', customFile: r.filePaths[0] } });
    broadcastSettings();
    return st;
  });
  ipcMain.handle('bg:clear', () => {
    const st = store.patchSettings({ background: { mode: 'nabawi', customFile: '' } });
    broadcastSettings();
    return st;
  });
  ipcMain.on('adzan:status', (_e, playing) => {
    adzanActive = !!playing;
    sendLock('adzan-status', adzanActive);
  });
  ipcMain.handle('lock:info', () => lockState && {
    prayer: lockState.prayer, label: LABELS[lockState.prayer], start: lockState.start, end: lockState.end, test: lockState.test,
    playAdzan: lockState.playAdzan, adzanActive, emergency: S().lock.emergency, volume: S().adzan.volume, location: S().location.name,
    time: hhmm(new Date(lockState.start)),
  });
  ipcMain.handle('lock:emergency', () => { if (lockState && (S().lock.emergency || lockState.test)) endLock('darurat'); return true; });
  ipcMain.handle('lock:test', (_e, seconds = 20) => { startLock({ prayer: 'dzuhur', start: Date.now(), end: Date.now() + seconds * 1000, playAdzan: true, test: true }); return true; });
  ipcMain.handle('notify', (_e, title, body) => { notify(title, body); return true; });
  ipcMain.handle('app:quit', () => { quitting = true; app.quit(); });
  ipcMain.handle('input:focus', (e, active) => {
    const targetWin = BrowserWindow.fromWebContents(e.sender) || primaryWall();
    if (!targetWin || targetWin.isDestroyed()) return false;
    const entry = wallWins.find((x) => x.win === targetWin);
    if (entry?.embedded) {
      const ok = win32.setInputFocus(targetWin, !!active);
      if (active) { targetWin.focus(); targetWin.webContents.focus(); }
      return ok;
    }
    if (active) { targetWin.focus(); targetWin.webContents.focus(); }
    return true;
  });
  ipcMain.handle('icons:restore', () => { win32.restoreDesktopIcons(); return true; });
  ipcMain.handle('open:external', (_e, url) => { if (/^(https?:|ms-settings:)/.test(url)) shell.openExternal(url); return true; });
  ipcMain.handle('quran:fetch', async (_e, key) => {
    if (!/^\d{1,3}:\d{1,3}$/.test(String(key || ''))) return null;
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), 5000);
    try {
      const r = await net.fetch(`https://api.quran.com/api/v4/verses/by_key/${key}?translations=33&fields=text_uthmani`, { signal: ctrl.signal });
      if (!r.ok) return null;
      const j = await r.json();
      const v = j?.verse;
      if (!v?.text_uthmani) return null;
      const tr = (v.translations?.[0]?.text || '')
        .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      return { key, ar: v.text_uthmani, tr };
    } catch { return null; } finally { clearTimeout(tm); }
  });
}

/* ------------------------------ protocol ------------------------------ */
function registerProtocol() {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    if (u.host === 'audio') {
      const which = u.pathname.replace(/^\//, '');
      const a = S().adzan;
      let file = which === 'subuh' ? (a.fileSubuh || a.file) : a.file;
      if (!file) {
        const bundled = path.join(ROOT, 'assets', 'audio', which === 'subuh' ? 'adzan-subuh.mp3' : 'adzan.mp3');
        file = fs.existsSync(bundled) ? bundled : path.join(ROOT, 'assets', 'audio', 'adzan.mp3');
      }
      if (!fs.existsSync(file)) return new Response('not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    }
    if (u.host === 'icon') {
      const name = path.basename(decodeURIComponent(u.pathname));
      const file = path.join(app.getPath('userData'), 'icon-cache', name);
      if (!fs.existsSync(file)) return new Response('not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    }
    if (u.host === 'wallpaper') {
      const which = u.pathname.replace(/^\//, '');
      let file = '';
      if (which === 'custom') file = S().background?.customFile || '';
      else if (which === 'nabawi') file = path.join(ROOT, 'assets', 'wallpapers', 'masjid-nabawi.jpg');
      else if (which === 'haram') file = path.join(ROOT, 'assets', 'wallpapers', 'masjidil-haram.jpg');
      if (!file || !fs.existsSync(file)) return new Response('not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    }
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

/* ------------------------------ lifecycle ------------------------------ */
app.whenReady().then(async () => {
  if (win32.isMac && app.dock) app.dock.hide();
  store = new Store(app.getPath('userData'));
  registerProtocol();
  registerIpc();
  ensureStartMenuShortcut();
  applyAutostart();
  buildTray();
  createWallpaper();
  detectLocation().catch(() => { });

  let unwatch = desktop.watchDesktop(() => send('desktop-changed'));
  screen.on('display-metrics-changed', () => setTimeout(recreateWallpaper, 600));
  screen.on('display-added', () => setTimeout(recreateWallpaper, 600));
  screen.on('display-removed', () => setTimeout(recreateWallpaper, 600));

  // watchdog: pasang ulang bila Explorer restart
  setInterval(() => {
    if (embedded && wallWins.length > 0 && !win32.embedAlive()) {
      console.log('[watchdog] desktop berubah, menanam ulang');
      recreateWallpaper();
    }
  }, 4000);

  // jeda animasi per monitor saat aplikasi maximized/fullscreen menutupi monitor tersebut
  setInterval(() => {
    const ownWins = wallWins.map((x) => x.win);
    for (const item of wallWins) {
      if (item.win.isDestroyed()) continue;
      let covered = false;
      try { covered = win32.foregroundCoversDesktop(ownWins, item.bounds); } catch { }
      if (covered !== item.lastCovered) {
        item.lastCovered = covered;
        item.win.webContents.send('occlusion', covered);
      }
    }
  }, 1500);

  powerMonitor.on('resume', () => { send('prayer-updated', null); tick(); });

  tick();
  setInterval(tick, 5000);

  if (TEST_LOCK) setTimeout(() => startLock({ prayer: 'dzuhur', start: Date.now(), end: Date.now() + 25000, playAdzan: true, test: true }), 6000);

  app.on('before-quit', (e) => {
    if (lockState && !lockState.test && Date.now() < lockState.end) { e.preventDefault(); return; }
    quitting = true;
    unwatch();
  });
});

app.on('second-instance', () => sendPrimary('open-settings'));
app.on('window-all-closed', (e) => { if (!quitting) e.preventDefault?.(); });
app.on('will-quit', () => {
  for (const item of wallWins) {
    try { win32.setInputFocus(item.win, false); } catch { }
  }
  try { win32.blockKeyboard(false); } catch { }
  win32.restoreDesktopIcons();
  store && store.flush();
});
process.on('exit', () => { try { win32.restoreDesktopIcons(); } catch { } });

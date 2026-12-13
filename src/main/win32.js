'use strict';
/**
 * Integrasi Win32 via koffi (FFI tanpa kompilasi):
 *  - menanamkan jendela wallpaper ke lapisan desktop (di bawah semua jendela, ikut saat Win+D)
 *  - menyembunyikan / memulihkan ikon desktop bawaan Windows
 *  - hook keyboard tingkat rendah saat layar dikunci (blok Win, Alt+Tab, dll)
 *  - deteksi aplikasi layar penuh/maximized untuk menjeda animasi (hemat baterai)
 */
let koffi = null;
let ok = false;
const api = {};

try {
  koffi = require('koffi');
  const user32 = koffi.load('user32.dll');
  const kernel32 = koffi.load('kernel32.dll');

  koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
  koffi.struct('KBDLLHOOKSTRUCT', { vkCode: 'uint32', scanCode: 'uint32', flags: 'uint32', time: 'uint32', dwExtraInfo: 'uintptr_t' });
  const WNDENUMPROC = koffi.proto('bool __stdcall WNDENUMPROC(intptr_t hwnd, intptr_t lParam)');
  const HOOKPROC = koffi.proto('intptr_t __stdcall HOOKPROC(int nCode, uintptr_t wParam, void *lParam)');
  api.HOOKPROC = HOOKPROC;

  api.FindWindowW = user32.func('intptr_t __stdcall FindWindowW(const char16_t *cls, const char16_t *name)');
  api.FindWindowExW = user32.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, const char16_t *cls, const char16_t *name)');
  api.EnumWindows = user32.func('bool __stdcall EnumWindows(WNDENUMPROC *cb, intptr_t lParam)');
  api.SetParent = user32.func('intptr_t __stdcall SetParent(intptr_t child, intptr_t parent)');
  api.GetParent = user32.func('intptr_t __stdcall GetParent(intptr_t hwnd)');
  api.IsWindow = user32.func('bool __stdcall IsWindow(intptr_t hwnd)');
  api.IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(intptr_t hwnd)');
  api.IsZoomed = user32.func('bool __stdcall IsZoomed(intptr_t hwnd)');
  api.GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int idx)');
  api.SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hwnd, int idx, intptr_t val)');
  api.SetWindowPos = user32.func('bool __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int cx, int cy, uint32 flags)');
  api.ShowWindow = user32.func('bool __stdcall ShowWindow(intptr_t hwnd, int cmd)');
  api.GetWindowRect = user32.func('bool __stdcall GetWindowRect(intptr_t hwnd, _Out_ RECT *rect)');
  api.GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()');
  api.GetClassNameW = user32.func('int __stdcall GetClassNameW(intptr_t hwnd, _Out_ char16_t *buf, int max)');
  api.GetSystemMetrics = user32.func('int __stdcall GetSystemMetrics(int idx)');
  api.SetWindowsHookExW = user32.func('intptr_t __stdcall SetWindowsHookExW(int id, HOOKPROC *fn, intptr_t hmod, uint32 tid)');
  api.UnhookWindowsHookEx = user32.func('bool __stdcall UnhookWindowsHookEx(intptr_t hhk)');
  api.CallNextHookEx = user32.func('intptr_t __stdcall CallNextHookEx(intptr_t hhk, int code, uintptr_t wParam, void *lParam)');
  api.SendMessageTimeoutW = user32.func('intptr_t __stdcall SendMessageTimeoutW(intptr_t hwnd, uint32 msg, uintptr_t w, intptr_t l, uint32 flags, uint32 timeout, _Out_ uintptr_t *result)');
  api.GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t hwnd, intptr_t pidPtr)');
  api.AttachThreadInput = user32.func('bool __stdcall AttachThreadInput(uint32 idAttach, uint32 idAttachTo, bool fAttach)');
  api.SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(intptr_t hwnd)');
  api.SetFocus = user32.func('intptr_t __stdcall SetFocus(intptr_t hwnd)');
  api.GetModuleHandleW = kernel32.func('intptr_t __stdcall GetModuleHandleW(const char16_t *name)');
  api.GetCurrentProcess = kernel32.func('intptr_t __stdcall GetCurrentProcess()');
  api.OpenProcess = kernel32.func('intptr_t __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)');
  api.CloseHandle = kernel32.func('bool __stdcall CloseHandle(intptr_t handle)');
  api.SetProcessWorkingSetSize = kernel32.func('bool __stdcall SetProcessWorkingSetSize(intptr_t hProcess, intptr_t minSize, intptr_t maxSize)');
  ok = true;
} catch (e) {
  console.warn('[win32] koffi tidak tersedia, mode terbatas:', e.message);
}

const GWL_STYLE = -16;
const WS_CHILD = 0x40000000, WS_POPUP = 0x80000000, WS_CLIPSIBLINGS = 0x04000000, WS_VISIBLE = 0x10000000;
const SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOACTIVATE = 0x10, SWP_SHOWWINDOW = 0x40, SWP_FRAMECHANGED = 0x20;
const HWND_TOP = 0;

function hwndOf(win) {
  const b = win.getNativeWindowHandle();
  return b.length >= 8 ? Number(b.readBigUInt64LE(0)) : b.readUInt32LE(0);
}

function className(h) {
  const buf = Buffer.alloc(512);
  const n = api.GetClassNameW(h, buf, 256);
  return buf.toString('utf16le', 0, n * 2);
}

/** Cari jendela SHELLDLL_DefView (wadah ikon desktop) beserta induknya. */
function findDesktop() {
  if (!ok) return null;
  let result = null;
  const progman = api.FindWindowW('Progman', null);
  // Pancing Explorer membuat WorkerW (dibutuhkan pada sebagian versi Windows)
  if (progman) { const out = [0]; api.SendMessageTimeoutW(progman, 0x052C, 0xD, 0x1, 0, 1000, out); }
  api.EnumWindows((h) => {
    const dv = api.FindWindowExW(h, 0, 'SHELLDLL_DefView', null);
    if (dv) { result = { host: h, defView: dv }; return false; }
    return true;
  }, 0);
  if (!result && progman) {
    const dv = api.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null);
    if (dv) result = { host: progman, defView: dv };
  }
  if (result) result.listView = api.FindWindowExW(result.defView, 0, 'SysListView32', null);
  return result;
}

const embeddedMap = new Map(); // hwnd -> { hwnd, defView, host, listView }
let lastDesktop = null;

/** Tanamkan jendela sebagai anak SHELLDLL_DefView sehingga berada di lapisan desktop dan tetap bisa diklik. */
function embedWindow(win, { hideIcons = true } = {}) {
  if (!ok || !win || win.isDestroyed()) return false;
  const d = findDesktop();
  if (!d) return false;
  lastDesktop = d;
  const hwnd = hwndOf(win);
  const wr = {}; api.GetWindowRect(hwnd, wr);
  const pr = {}; api.GetWindowRect(d.defView, pr);

  let style = Number(api.GetWindowLongPtrW(hwnd, GWL_STYLE));
  style = ((style & ~WS_POPUP) | WS_CHILD | WS_CLIPSIBLINGS | WS_VISIBLE) >>> 0;
  api.SetWindowLongPtrW(hwnd, GWL_STYLE, style | 0);
  api.SetParent(hwnd, d.defView);
  api.SetWindowPos(hwnd, HWND_TOP, wr.left - pr.left, wr.top - pr.top, wr.right - wr.left, wr.bottom - wr.top,
    SWP_SHOWWINDOW | SWP_FRAMECHANGED | SWP_NOACTIVATE);
  if (hideIcons && d.listView) api.ShowWindow(d.listView, 0);
  embeddedMap.set(hwnd, { hwnd, defView: d.defView, host: d.host, listView: d.listView });
  return true;
}

function unembedWindow(win) {
  if (!ok || !win || win.isDestroyed()) return;
  try { embeddedMap.delete(hwndOf(win)); } catch { }
}

/* ---------------- Fokus keyboard saat tertanam di desktop ---------------- */
let attachedTids = null; // [wallTid, defTid]
function setInputFocus(win, enable) {
  if (!ok || !win || win.isDestroyed()) return false;
  try {
    const wallHwnd = hwndOf(win);
    const emb = embeddedMap.get(wallHwnd);
    if (!emb) return false;
    const wallTid = api.GetWindowThreadProcessId(wallHwnd, 0);
    const defTid = api.GetWindowThreadProcessId(emb.defView, 0);
    if (enable) {
      if (wallTid && defTid && wallTid !== defTid && !attachedTids) {
        if (api.AttachThreadInput(wallTid, defTid, true)) attachedTids = [wallTid, defTid];
      }
      if (emb.host) api.SetForegroundWindow(emb.host);
      const renderHwnd = api.FindWindowExW(wallHwnd, 0, 'Chrome_RenderWidgetHostHWND', null);
      api.SetFocus(renderHwnd || wallHwnd);
      return true;
    } else {
      if (attachedTids) {
        api.AttachThreadInput(attachedTids[0], attachedTids[1], false);
        attachedTids = null;
      }
      return true;
    }
  } catch (e) {
    console.warn('[win32] setInputFocus error:', e.message);
    return false;
  }
}

/** Cek apakah tertanam masih valid (Explorer bisa restart). */
function embedAlive(win) {
  if (!ok || embeddedMap.size === 0) return false;
  if (win && !win.isDestroyed()) {
    const emb = embeddedMap.get(hwndOf(win));
    if (!emb) return false;
    return api.IsWindow(emb.defView) && Number(api.GetParent(emb.hwnd)) === Number(emb.defView);
  }
  for (const emb of embeddedMap.values()) {
    if (!api.IsWindow(emb.defView) || Number(api.GetParent(emb.hwnd)) !== Number(emb.defView)) return false;
  }
  return true;
}

function restoreDesktopIcons() {
  if (!ok) return;
  try {
    const d = findDesktop();
    const lv = (d && d.listView) || (lastDesktop && lastDesktop.listView);
    if (lv) api.ShowWindow(lv, 5);
  } catch (e) { console.warn(e); }
}

/* ---------------- Hook keyboard saat terkunci ---------------- */
let hook = 0, hookCb = null;
const ALLOWED_VK = new Set([0xAD, 0xAE, 0xAF, 0xB0, 0xB1, 0xB2, 0xB3]); // volume & media
function blockKeyboard(enable) {
  if (!ok) return false;
  if (enable && !hook) {
    hookCb = koffi.register((nCode, wParam, lParam) => {
      try {
        if (nCode >= 0) {
          const k = koffi.decode(lParam, 'KBDLLHOOKSTRUCT');
          if (!ALLOWED_VK.has(k.vkCode)) return 1;
        }
      } catch { return 1; }
      return api.CallNextHookEx(0, nCode, wParam, lParam);
    }, koffi.pointer(api.HOOKPROC));
    hook = api.SetWindowsHookExW(13 /* WH_KEYBOARD_LL */, hookCb, api.GetModuleHandleW(null), 0);
    return !!hook;
  }
  if (!enable && hook) {
    api.UnhookWindowsHookEx(hook); hook = 0;
    if (hookCb) { koffi.unregister(hookCb); hookCb = null; }
  }
  return true;
}

/** True bila jendela aktif adalah aplikasi maximized / fullscreen yang menutupi area monitor tertentu. */
function foregroundCoversDesktop(ownWins = [], displayBounds = null) {
  if (!ok) return false;
  const fg = api.GetForegroundWindow();
  if (!fg) return false;
  const fgNum = Number(fg);
  const cls = className(fg);
  if (cls === 'Progman' || cls === 'WorkerW' || cls === 'Shell_TrayWnd' || cls === 'Shell_SecondaryTrayWnd') return false;
  if (embeddedMap.has(fgNum)) return false;
  for (const w of ownWins) {
    if (w && !w.isDestroyed()) {
      try { if (Number(hwndOf(w)) === fgNum) return false; } catch { }
    }
  }
  const r = {}; api.GetWindowRect(fg, r);
  const bx = displayBounds ? displayBounds.x : 0;
  const by = displayBounds ? displayBounds.y : 0;
  const bw = displayBounds ? displayBounds.width : api.GetSystemMetrics(0);
  const bh = displayBounds ? displayBounds.height : api.GetSystemMetrics(1);
  const midX = (r.left + r.right) / 2, midY = (r.top + r.bottom) / 2;
  if (midX < bx || midX > bx + bw || midY < by || midY > by + bh) return false;
  if (api.IsZoomed(fg)) return true;
  return r.left <= bx && r.top <= by && r.right >= bx + bw && r.bottom >= by + bh;
}

function trimMemory(pids = []) {
  if (!ok) return false;
  try { api.SetProcessWorkingSetSize(api.GetCurrentProcess(), -1, -1); } catch { }
  const PROCESS_SET_QUOTA = 0x0100;
  for (const pid of pids) {
    if (!pid || pid === process.pid) continue;
    let h = 0;
    try {
      h = api.OpenProcess(PROCESS_SET_QUOTA, false, pid);
      if (h) api.SetProcessWorkingSetSize(h, -1, -1);
    } catch { } finally {
      if (h) try { api.CloseHandle(h); } catch { }
    }
  }
  return true;
}

module.exports = {
  get available() { return ok; },
  embedWindow, unembedWindow, embedAlive, restoreDesktopIcons, blockKeyboard, foregroundCoversDesktop, findDesktop, trimMemory, setInputFocus,
};

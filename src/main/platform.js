'use strict';
/**
 * Adaptor lintas platform (Windows 11 & macOS).
 *  - Windows: meneruskan ke win32.js (koffi FFI: SHELLDLL_DefView, WH_KEYBOARD_LL, SetProcessWorkingSetSize)
 *  - macOS  : menggunakan API bawaan Electron/macOS (type: 'desktop', Kiosk Presentation Mode, visibleOnAllWorkspaces)
 */
const { execFile } = require('child_process');

const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const win32 = isWin ? require('./win32') : null;

let macIconsHidden = false;

function macSetDesktopIcons(show) {
  if (!isMac) return;
  const args = show
    ? ['-c', 'defaults delete com.apple.finder CreateDesktop 2>/dev/null; killall Finder']
    : ['-c', 'defaults write com.apple.finder CreateDesktop false && killall Finder'];
  execFile('/bin/sh', args, () => { });
}

function embedWindow(win, opts = {}) {
  if (isWin && win32) return win32.embedWindow(win, opts);
  if (isMac && win && !win.isDestroyed()) {
    try {
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
      return true;
    } catch { return false; }
  }
  return false;
}

function unembedWindow(win) {
  if (isWin && win32) return win32.unembedWindow(win);
}

function embedAlive(win) {
  if (isWin && win32) return win32.embedAlive(win);
  return isMac; // di macOS, BrowserWindow type:'desktop' dikelola langsung oleh WindowServer
}

function restoreDesktopIcons() {
  if (isWin && win32) return win32.restoreDesktopIcons();
  if (isMac && macIconsHidden) {
    macIconsHidden = false;
    macSetDesktopIcons(true);
  }
}

function blockKeyboard(enable) {
  if (isWin && win32) return win32.blockKeyboard(enable);
  // Di macOS, mode kiosk:true pada lock window otomatis mengaktifkan Presentation Mode
  return isMac;
}

function foregroundCoversDesktop(ownWins = [], displayBounds = null) {
  if (isWin && win32) return win32.foregroundCoversDesktop(ownWins, displayBounds);
  return false;
}

function trimMemory(pids = []) {
  if (isWin && win32) return win32.trimMemory(pids);
  return false;
}

function setInputFocus(win, enable) {
  if (isWin && win32) return win32.setInputFocus(win, enable);
  if (isMac && enable && win && !win.isDestroyed()) {
    win.focus();
    win.webContents.focus();
    return true;
  }
  return true;
}

module.exports = {
  isWin,
  isMac,
  get available() { return isWin ? !!(win32 && win32.available) : isMac; },
  embedWindow,
  unembedWindow,
  embedAlive,
  restoreDesktopIcons,
  blockKeyboard,
  foregroundCoversDesktop,
  trimMemory,
  setInputFocus,
};

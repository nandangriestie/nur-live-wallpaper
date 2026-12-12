'use strict';
const { contextBridge, ipcRenderer, webFrame } = require('electron');

const on = (channel, cb) => {
  const fn = (_e, payload) => cb(payload);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};

contextBridge.exposeInMainWorld('nur', {
  getState: () => ipcRenderer.invoke('state:get'),
  patchSettings: (p) => ipcRenderer.invoke('settings:patch', p),
  setData: (key, value) => ipcRenderer.invoke('data:set', key, value),
  prayer: (ms) => ipcRenderer.invoke('prayer:get', ms),
  prayerMonth: (y, m) => ipcRenderer.invoke('prayer:month', y, m),
  desktopItems: () => ipcRenderer.invoke('desktop:items'),
  launch: (item) => ipcRenderer.invoke('desktop:launch', item),
  reveal: (p) => ipcRenderer.invoke('desktop:reveal', p),
  openDesktopFolder: () => ipcRenderer.invoke('desktop:openFolder'),
  detectLocation: () => ipcRenderer.invoke('location:detect'),
  pickAudio: (which) => ipcRenderer.invoke('audio:pick', which),
  clearAudio: (which) => ipcRenderer.invoke('audio:clear', which),
  pickBackground: () => ipcRenderer.invoke('bg:pick'),
  clearBackground: () => ipcRenderer.invoke('bg:clear'),
  lockInfo: () => ipcRenderer.invoke('lock:info'),
  reportAdzanStatus: (playing) => ipcRenderer.send('adzan:status', !!playing),
  emergencyUnlock: () => ipcRenderer.invoke('lock:emergency'),
  testLock: (s) => ipcRenderer.invoke('lock:test', s),
  notify: (t, b) => ipcRenderer.invoke('notify', t, b),
  restoreIcons: () => ipcRenderer.invoke('icons:restore'),
  openExternal: (u) => ipcRenderer.invoke('open:external', u),
  fetchQuranVerse: (key) => ipcRenderer.invoke('quran:fetch', key),
  quit: () => ipcRenderer.invoke('app:quit'),
  focusInput: (active) => ipcRenderer.invoke('input:focus', !!active),
  displayCount: () => ipcRenderer.invoke('displays:count'),
  clearCache: () => { try { webFrame.clearCache(); } catch { } },
  on,
});

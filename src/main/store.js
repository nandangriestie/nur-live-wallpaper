'use strict';
const fs = require('fs');
const path = require('path');

const DEFAULT_DB = {
  settings: {
    location: { mode: 'auto', name: 'Jakarta', lat: -6.2088, lng: 106.8456, detectedAt: 0 },
    method: { fajr: 20, isha: 18, asr: 1, ihtiyat: 2, imsak: 10, duhaAngle: 4.5, duhaEndBefore: 10, tune: { subuh: 1, dzuhur: 1, ashar: 0, maghrib: 1, isya: 0 } },
    adzan: {
      enabled: true,
      file: '', fileSubuh: '',
      volume: 0.85,
      perPrayer: { subuh: true, dzuhur: true, ashar: true, maghrib: true, isya: true },
      preReminder: 10,
    },
    lock: {
      enabled: true,
      duration: 15,
      warnBefore: 5,
      perPrayer: { subuh: true, dzuhur: true, ashar: true, maghrib: true, isya: true },
      emergency: true,
    },
    duha: { enabled: true, afterStart: 15 },
    ramadhan: {
      enabled: true,
      sahurBeforeImsak: 45,
      iftarBeforeMaghrib: 15,
      tarawihAfterIsya: 15,
      tilawahTime: '06:30',
      lastTenRemind: true,
      customActivities: [],
    },
    hijriOffset: 0,
    autostart: true,
    embed: true,
    monitorMode: 'primary', // 'primary' | 'all-clean' | 'all-full'
    fps: 30,
    quality: 'high',
    background: {
      mode: 'nabawi',
      customFile: '',
      rotateMinutes: 15,
      dim: 0.32,
      particles: true,
    },
    dock: [],
    iconLayout: {},
    hiddenIcons: [],
    userName: '',
  },
  events: [],
  todos: [],
  notes: [],
  ramadhanLog: {},
};

function deepMerge(base, over) {
  if (Array.isArray(base)) return Array.isArray(over) ? over : base;
  if (base && typeof base === 'object') {
    const out = { ...base };
    if (over && typeof over === 'object') {
      for (const k of Object.keys(over)) out[k] = k in base ? deepMerge(base[k], over[k]) : over[k];
    }
    return out;
  }
  return over === undefined ? base : over;
}

class Store {
  constructor(dir) {
    this.file = path.join(dir, 'nur-data.json');
    this.data = JSON.parse(JSON.stringify(DEFAULT_DB));
    try {
      if (fs.existsSync(this.file)) {
        this.data = deepMerge(this.data, JSON.parse(fs.readFileSync(this.file, 'utf8')));
      }
    } catch (e) {
      console.error('Gagal membaca data, memakai default:', e);
      try { fs.copyFileSync(this.file, this.file + '.corrupt-' + Date.now()); } catch { }
    }
    this._timer = null;
  }
  get(key) { return this.data[key]; }
  set(key, value) { this.data[key] = value; this.save(); }
  patchSettings(patch) { this.data.settings = deepMerge(this.data.settings, patch); this.save(); return this.data.settings; }
  save() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), 250);
  }
  flush() {
    clearTimeout(this._timer);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (e) { console.error('Gagal menyimpan data:', e); }
  }
}

module.exports = { Store, DEFAULT_DB };

'use strict';
/**
 * Perhitungan waktu shalat (astronomis, offline).
 * Default mengikuti standar Kemenag RI: Subuh 20°, Isya 18°, Ashar Syafi'i,
 * ihtiyat +2 menit. Algoritma berbasis PrayTimes.org (Hamid Zarrabi-Zadeh).
 */

const DEG = Math.PI / 180;
const dsin = (d) => Math.sin(d * DEG);
const dcos = (d) => Math.cos(d * DEG);
const dtan = (d) => Math.tan(d * DEG);
const darcsin = (x) => Math.asin(x) / DEG;
const darccos = (x) => Math.acos(Math.max(-1, Math.min(1, x))) / DEG;
const darctan2 = (y, x) => Math.atan2(y, x) / DEG;
const darccot = (x) => Math.atan(1 / x) / DEG;
const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };
const fixAngle = (a) => fix(a, 360);
const fixHour = (a) => fix(a, 24);

function julian(year, month, day) {
  if (month <= 2) { year -= 1; month += 12; }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = fixHour(darctan2(dcos(e) * dsin(L), dcos(L)) / 15);
  const eqt = q / 15 - RA;
  const decl = darcsin(dsin(e) * dsin(L));
  return { declination: decl, equation: eqt };
}

const DEFAULT_METHOD = { fajr: 20, isha: 18, asr: 1, ihtiyat: 2, imsak: 10, duhaAngle: 4.5, duhaEndBefore: 10, tune: { subuh: 1, dzuhur: 1, ashar: 0, maghrib: 1, isya: 0 } };

/**
 * @param {Date} date   tanggal lokal
 * @param {number} lat
 * @param {number} lng
 * @param {object} method
 * @returns {{imsak,subuh,terbit,duha,duhaEnd,dzuhur,ashar,maghrib,isya}} -> Date
 */
function computePrayerTimes(date, lat, lng, method = {}) {
  const m = { ...DEFAULT_METHOD, ...method };
  const y = date.getFullYear(), mo = date.getMonth() + 1, d = date.getDate();
  const tz = -new Date(y, mo - 1, d, 12).getTimezoneOffset() / 60;
  const jDate = julian(y, mo, d) - lng / (15 * 24);

  const midDay = (t) => fixHour(12 - sunPosition(jDate + t).equation);
  const sunAngleTime = (angle, t, ccw) => {
    const decl = sunPosition(jDate + t).declination;
    const noon = midDay(t);
    const v = darccos((-dsin(angle) - dsin(decl) * dsin(lat)) / (dcos(decl) * dcos(lat))) / 15;
    return noon + (ccw ? -v : v);
  };
  const asrTime = (factor, t) => {
    const decl = sunPosition(jDate + t).declination;
    const angle = -darccot(factor + dtan(Math.abs(lat - decl)));
    return sunAngleTime(angle, t);
  };

  // tebakan awal (jam) lalu 2x iterasi untuk akurasi
  let t = { fajr: 5, sunrise: 6, duha: 7, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    const p = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / 24]));
    t = {
      fajr: sunAngleTime(m.fajr, p.fajr, true),
      sunrise: sunAngleTime(0.833, p.sunrise, true),
      duha: sunAngleTime(-m.duhaAngle, p.duha, true),
      dhuhr: midDay(p.dhuhr),
      asr: asrTime(m.asr, p.asr),
      sunset: sunAngleTime(0.833, p.sunset),
      isha: sunAngleTime(m.isha, p.isha),
    };
  }
  const adj = (h) => h + tz - lng / 15; // ke waktu lokal
  const base = new Date(y, mo - 1, d, 0, 0, 0, 0).getTime();
  // Kemenag membulatkan ke atas (kecuali terbit dibulatkan ke bawah)
  const toDate = (h, plusMin = 0, down = false) => {
    const min = adj(h) * 60 + plusMin;
    return new Date(base + (down ? Math.floor(min) : Math.ceil(min - 1e-6)) * 60000);
  };
  const ih = m.ihtiyat;
  const tu = { ...DEFAULT_METHOD.tune, ...(m.tune || {}) };
  const subuh = toDate(t.fajr, ih + tu.subuh);
  const dzuhur = toDate(t.dhuhr, ih + tu.dzuhur);
  return {
    imsak: new Date(subuh.getTime() - m.imsak * 60000),
    subuh,
    terbit: toDate(t.sunrise, -ih, true),
    duha: toDate(t.duha, ih),
    duhaEnd: new Date(dzuhur.getTime() - m.duhaEndBefore * 60000),
    dzuhur,
    ashar: toDate(t.asr, ih + tu.ashar),
    maghrib: toDate(t.sunset, ih + tu.maghrib),
    isya: toDate(t.isha, ih + tu.isya),
  };
}

const PRAYERS = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];
const LABELS = {
  imsak: 'Imsak', subuh: 'Subuh', terbit: 'Terbit', duha: 'Duha', duhaEnd: 'Akhir Duha',
  dzuhur: 'Dzuhur', ashar: 'Ashar', maghrib: 'Maghrib', isya: 'Isya',
};

module.exports = { computePrayerTimes, PRAYERS, LABELS, DEFAULT_METHOD };

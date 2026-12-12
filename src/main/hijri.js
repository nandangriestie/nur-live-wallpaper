'use strict';
/**
 * Konversi Masehi -> Hijriah (sinkron dengan renderer/js/hijri.js)
 * untuk penjadwalan pengingat Ramadhan & 10 malam terakhir di main process.
 */
function gregorianToHijri(date, offsetDays = 0) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + (Number(offsetDays) || 0));
  let day = d.getDate(), month = d.getMonth(), year = d.getFullYear();
  let m = month + 1, y = year;
  if (m < 3) { y -= 1; m += 12; }
  const a = Math.floor(y / 100);
  let b = 2 - a + Math.floor(a / 4);
  if (y < 1583) b = 0;
  if (y === 1582) { if (m > 10) b = -10; if (m === 10) { b = 0; if (day > 4) b = -10; } }
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524;

  const iyear = 10631 / 30;
  const epochastro = 1948084;
  const shift1 = 8.01 / 60;
  let z = jd - epochastro;
  const cyc = Math.floor(z / 10631);
  z -= 10631 * cyc;
  const j = Math.floor((z - shift1) / iyear);
  const iy = 30 * cyc + j;
  z -= Math.floor(j * iyear + shift1);
  let im = Math.floor((z + 28.5001) / 29.5);
  if (im === 13) im = 12;
  const id = Math.floor(z - Math.floor(29.5001 * im - 29));
  return { day: id, month: im, year: iy };
}

function getNextRamadhanDate(now = new Date(), offsetDays = 0) {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i <= 380; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const h = gregorianToHijri(d, offsetDays);
    if (h.month === 9 && h.day === 1) return { date: d, hijriYear: h.year, daysLeft: i };
  }
  return null;
}

module.exports = { gregorianToHijri, getNextRamadhanDate };

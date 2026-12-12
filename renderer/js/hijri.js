/**
 * Kalender Hijriah (algoritma tabular Kuwaiti / Microsoft yang akurat ±1 hari,
 * dilengkapi offset manual ±2 hari untuk menyesuaikan rukyatul hilal Kemenag).
 */

export const HIJRI_MONTHS_ID = [
  'Muharram', 'Safar', 'Rabiul Awal', 'Rabiul Akhir',
  'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Sya’ban',
  'Ramadhan', 'Syawal', 'Dzulkaidah', 'Dzulhijjah',
];

export const HIJRI_MONTHS_AR = [
  'مُحَرَّم', 'صَفَر', 'رَبِيعُ الأَوَّل', 'رَبِيعُ الثَّانِي',
  'جُمَادَى الأُولَى', 'جُمَادَى الآخِرَة', 'رَجَب', 'شَعْبَان',
  'رَمَضَان', 'شَوَّال', 'ذُو القَعْدَة', 'ذُو الحِجَّة',
];

export const GREG_MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
export const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);

export function gregorianToHijri(date, offsetDays = 0) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + (Number(offsetDays) || 0));
  let day = d.getDate();
  let month = d.getMonth();
  let year = d.getFullYear();

  let m = month + 1;
  let y = year;
  if (m < 3) { y -= 1; m += 12; }
  const a = Math.floor(y / 100);
  let b = 2 - a + Math.floor(a / 4);
  if (y < 1583) b = 0;
  if (y === 1582) {
    if (m > 10) b = -10;
    if (m === 10) { b = 0; if (day > 4) b = -10; }
  }
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524;

  let b2 = 0;
  if (jd > 2299160) {
    const a2 = Math.floor((jd - 1867216.25) / 36524.25);
    b2 = 1 + a2 - Math.floor(a2 / 4);
  }
  const bb = jd + b2 + 1524;
  let cc = Math.floor((bb - 122.1) / 365.25);
  const dd = Math.floor(365.25 * cc);
  const ee = Math.floor((bb - dd) / 30.6001);
  day = (bb - dd) - Math.floor(30.6001 * ee);
  month = ee - 1;
  if (ee > 13) { cc += 1; month = ee - 13; }
  year = cc - 4716;

  const iyear = 10631 / 30;
  const epochastro = 1948084;
  const shift1 = 8.01 / 60;

  let z = jd - epochastro;
  const cyc = Math.floor(z / 10631);
  z = z - 10631 * cyc;
  const j = Math.floor((z - shift1) / iyear);
  const iy = 30 * cyc + j;
  z = z - Math.floor(j * iyear + shift1);
  let im = Math.floor((z + 28.5001) / 29.5);
  if (im === 13) im = 12;
  const id = Math.floor(z - Math.floor(29.5001 * im - 29));

  return {
    day: id,
    month: im, // 1..12
    year: iy,
    monthName: HIJRI_MONTHS_ID[im - 1] || '',
    monthAr: HIJRI_MONTHS_AR[im - 1] || '',
    formatted: `${id} ${HIJRI_MONTHS_ID[im - 1]} ${iy} H`,
    arabic: `${toArabicDigits(id)} ${HIJRI_MONTHS_AR[im - 1]} ${toArabicDigits(iy)} هـ`,
  };
}

const ISLAMIC_EVENTS = {
  '1-1': 'Tahun Baru Islam',
  '1-9': 'Puasa Tasu’a',
  '1-10': 'Hari Asyura',
  '3-12': 'Maulid Nabi Muhammad ﷺ',
  '7-27': 'Isra’ Mi’raj',
  '8-15': 'Nisfu Sya’ban',
  '9-1': 'Awal Ramadhan',
  '9-17': 'Nuzulul Qur’an',
  '9-27': 'Malam Lailatul Qadar',
  '10-1': 'Hari Raya Idul Fitri',
  '12-8': 'Hari Tarwiyah',
  '12-9': 'Puasa Arafah',
  '12-10': 'Hari Raya Idul Adha',
  '12-11': 'Hari Tasyrik',
  '12-12': 'Hari Tasyrik',
  '12-13': 'Hari Tasyrik',
};

export function getIslamicEvent(hijri) {
  const key = `${hijri.month}-${hijri.day}`;
  if (ISLAMIC_EVENTS[key]) return ISLAMIC_EVENTS[key];
  if (hijri.month === 9 && hijri.day >= 21) {
    return hijri.day % 2 === 1 ? `10 Malam Terakhir (Malam Ganjil ke-${hijri.day})` : `10 Malam Terakhir Ramadhan (Hari ke-${hijri.day})`;
  }
  if (hijri.day >= 13 && hijri.day <= 15 && hijri.month !== 9 && hijri.month !== 12) {
    return 'Puasa Ayyamul Bidh';
  }
  return null;
}

/**
 * Menghitung status Ramadhan saat ini & tanggal Masehi menuju 1 Ramadhan berikutnya.
 */
export function getRamadhanStatus(now = new Date(), offsetDays = 0) {
  const h = gregorianToHijri(now, offsetDays);
  const inRamadhan = h.month === 9;
  const isLastTen = inRamadhan && h.day >= 21;
  const isOddNight = isLastTen && h.day % 2 === 1;

  // Cari 1 Ramadhan berikutnya (jika sedang Ramadhan, cari tahun Hijriah berikutnya)
  const startOffset = inRamadhan ? 30 : 0;
  let nextDate = null;
  let nextYear = h.year + (inRamadhan ? 1 : 0);
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = startOffset; i <= 385; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const hd = gregorianToHijri(d, offsetDays);
    if (hd.month === 9 && hd.day === 1) {
      nextDate = d;
      nextYear = hd.year;
      break;
    }
  }
  const msLeft = nextDate ? Math.max(0, nextDate.getTime() - now.getTime()) : 0;
  const totalSec = Math.floor(msLeft / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    inRamadhan,
    isLastTen,
    isOddNight,
    day: h.day,
    year: h.year,
    nextDate,
    nextYear,
    countdown: { days, hours, minutes, seconds, msLeft },
  };
}

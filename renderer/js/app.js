/**
 * Kontroler utama Nur Live Wallpaper (renderer).
 */
import { WallpaperScene } from './scene.js';
import { gregorianToHijri, getIslamicEvent, getRamadhanStatus, GREG_MONTHS_ID, DAYS_ID } from './hijri.js';
import { renderMacIcon } from './macIcons.js';
import { adzanPlayer } from './adzan.js';
import { ICONS } from './icons.js';
import { openEventModal, openNoteModal, openSettingsModal, openRamadhanModal } from './modals.js';
import { VERIFIED_AYAHS } from './quran.js';

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const AYAHS = VERIFIED_AYAHS;

const PRAYER_META = [
  { key: 'imsak',   label: 'Imsak',   icon: 'moon',    minor: true },
  { key: 'subuh',   label: 'Subuh',   icon: 'sunrise', major: true },
  { key: 'terbit',  label: 'Terbit',  icon: 'sunrise', minor: true },
  { key: 'duha',    label: 'Duha',    icon: 'sun',     minor: true },
  { key: 'dzuhur',  label: 'Dzuhur',  icon: 'sun',     major: true },
  { key: 'ashar',   label: 'Ashar',   icon: 'sun',     major: true },
  { key: 'maghrib', label: 'Maghrib', icon: 'sunset',  major: true },
  { key: 'isya',    label: 'Isya',    icon: 'moon',    major: true },
];
const MAJOR_PRAYERS = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];

/* ======================== State ======================== */
const state = {
  settings: null,
  events: [],
  todos: [],
  notes: [],
  ramadhanLog: {},
  prayer: null,
  desktop: [],
  selectedIcon: null,
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  selectedDate: dayKey(new Date()),
  agendaMode: 'today', // 'today' | 'week'
  todoDue: dayKey(new Date()),
  ayahIdx: Math.floor(Math.random() * AYAHS.length),
};

let scene = null;

/* ======================== Insets & Monitor Role ======================== */
const urlParams = new URLSearchParams(location.search);
const WINDOW_ROLE = urlParams.get('role') || 'primary';
const VIEW_MODE = urlParams.get('mode') || 'full';
const IS_CLEAN_SECONDARY = WINDOW_ROLE === 'secondary' && VIEW_MODE === 'clean';
if (IS_CLEAN_SECONDARY) document.body.classList.add('secondary-clean');

try {
  const q = urlParams.get('insets');
  if (q) {
    const ins = JSON.parse(q);
    const rs = document.documentElement.style;
    rs.setProperty('--inset-top', `${ins.top || 0}px`);
    rs.setProperty('--inset-bottom', `${ins.bottom || 0}px`);
    rs.setProperty('--inset-left', `${ins.left || 0}px`);
    rs.setProperty('--inset-right', `${ins.right || 0}px`);
  }
} catch { }

/* ======================== Helper tanggal & jadwal ======================== */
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

function getPrayerPhase(nowMs) {
  if (!state.prayer) return { current: 'isya', next: 'subuh', nextAt: nowMs + 3600e3, prevAt: nowMs - 3600e3, scenePeriod: 'isya', inDuha: false };
  const t = state.prayer.today;
  const tm = state.prayer.tomorrow;
  const yd = state.prayer.yesterday;

  let current = 'isya', next = 'subuh', prevAt = yd.isya, nextAt = t.subuh;
  for (let i = 0; i < MAJOR_PRAYERS.length; i++) {
    const k = MAJOR_PRAYERS[i];
    if (nowMs < t[k]) {
      next = k; nextAt = t[k];
      if (i === 0) { current = 'isya'; prevAt = yd.isya; }
      else { current = MAJOR_PRAYERS[i - 1]; prevAt = t[current]; }
      break;
    }
    if (i === MAJOR_PRAYERS.length - 1) {
      current = 'isya'; prevAt = t.isya;
      next = 'subuh'; nextAt = tm.subuh;
    }
  }

  let scenePeriod = current;
  if (nowMs >= t.duha && nowMs < t.dzuhur) scenePeriod = 'duha';
  const inDuha = nowMs >= t.duha && nowMs <= t.duhaEnd;
  return { current, next, prevAt, nextAt, scenePeriod, inDuha, duhaEnd: t.duhaEnd };
}

function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

let lastClockMetaKey = '';
let lastNextKey = '';
let lastRamKey = '';

/* ======================== Render Hero & Menu Bar ======================== */
function renderClock(force = false) {
  const now = new Date();
  const ms = now.getTime();
  const h = now.getHours(), m = now.getMinutes();
  const hh = pad(h), mm = pad(m);

  const clockEl = document.getElementById('clock');
  clockEl.querySelector('.hh').textContent = hh;
  clockEl.querySelector('.mm').textContent = mm;

  const metaKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${h}-${m}-${state.settings?.hijriOffset || 0}-${state.settings?.location?.name || ''}-${state.settings?.userName || ''}`;
  if (force || metaKey !== lastClockMetaKey) {
    lastClockMetaKey = metaKey;
    document.getElementById('mb-clock').textContent = `${DAYS_ID[now.getDay()].slice(0, 3)}, ${now.getDate()} ${GREG_MONTHS_ID[now.getMonth()].slice(0, 3)}  ${hh}:${mm}`;
    const name = state.settings?.userName ? `, ${state.settings.userName}` : '';
    const greet = h < 5 ? 'Selamat dini hari' : h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
    document.getElementById('greet').textContent = `${greet}${name}`;
    document.getElementById('date').textContent = `${DAYS_ID[now.getDay()]}, ${now.getDate()} ${GREG_MONTHS_ID[now.getMonth()]} ${now.getFullYear()}`;
    const hij = gregorianToHijri(now, state.settings?.hijriOffset || 0);
    document.getElementById('hijri').innerHTML = `${ICONS.moon} <span>${hij.formatted}</span> · <span class="ar">${hij.arabic}</span>`;
    document.getElementById('mb-hijri').textContent = hij.formatted;
    document.getElementById('mb-loc').innerHTML = `${ICONS.mapPin} ${esc(state.settings?.location?.name || 'Jakarta')}`;
  }

  const ph = getPrayerPhase(ms);
  if (scene) scene.setPeriod(ph.scenePeriod);

  const rem = ph.nextAt - ms;
  const cdStr = `-${fmtCountdown(rem)}`;
  const nextLabel = state.prayer?.labels?.[ph.next] || ph.next;
  const lockOn = state.settings?.lock?.enabled && state.settings?.lock?.perPrayer?.[ph.next];
  const nextKey = `${ph.next}-${ph.nextAt}-${lockOn}-${state.settings?.lock?.duration}-${ph.inDuha}-${state.settings?.duha?.enabled}`;

  if (force || nextKey !== lastNextKey) {
    lastNextKey = nextKey;
    document.getElementById('mb-next').innerHTML = `${ICONS.mosque} ${nextLabel} <b id="mb-cd">${cdStr}</b>`;
    document.getElementById('next-pill').innerHTML = `
      <div class="np-ico">${ICONS.mosque}</div>
      <div class="np-main">
        <div class="t1">Shalat Berikutnya</div>
        <div class="t2">${nextLabel} <span>${hhmm(ph.nextAt)}</span></div>
        ${lockOn ? `<div class="np-lock">${ICONS.lock} Kunci otomatis ${state.settings.lock.duration} menit</div>` : ''}
      </div>
      <div class="np-count" id="np-cd">${cdStr}</div>
    `;
    const duhaEl = document.getElementById('duha-pill');
    if (state.settings?.duha?.enabled && ph.inDuha) {
      duhaEl.hidden = false;
      duhaEl.innerHTML = `${ICONS.sun} Waktu Shalat Duha berlangsung · hingga ${hhmm(ph.duhaEnd)}`;
    } else {
      duhaEl.hidden = true;
    }
  } else {
    const mbCd = document.getElementById('mb-cd');
    if (mbCd) mbCd.textContent = cdStr;
    const npCd = document.getElementById('np-cd');
    if (npCd) npCd.textContent = cdStr;
  }

  // Update Ramadhan Pill (Hitung Mundur 1 Ramadhan / Bulan Ramadhan / 10 Malam Terakhir)
  const ramPill = document.getElementById('ramadhan-pill');
  if (ramPill) {
    const rs = getRamadhanStatus(now, state.settings?.hijriOffset || 0);
    const ramKey = `${rs.inRamadhan}-${rs.isLastTen}-${rs.isOddNight}-${rs.day}-${rs.nextYear}-${rs.countdown.days}`;
    if (force || ramKey !== lastRamKey) {
      lastRamKey = ramKey;
      ramPill.classList.toggle('last10', rs.isLastTen);
      if (rs.isLastTen) {
        ramPill.innerHTML = `
          <span class="rp-ico">${ICONS.sparkle}</span>
          <span class="rp-txt">
            <b>10 Malam Terakhir · Malam ke-${rs.day}${rs.isOddNight ? ' (Ganjil)' : ''}</b>
            <small>Raih Lailatul Qadar · Klik untuk doa & kegiatan</small>
          </span>
          <span class="rp-cd" id="rp-cd">★ Lailatul Qadar</span>
        `;
      } else if (rs.inRamadhan) {
        const mag = state.prayer?.today?.maghrib;
        const toMag = mag && ms < mag ? `Berbuka -${fmtCountdown(mag - ms)}` : `Hari ${rs.day}/30`;
        ramPill.innerHTML = `
          <span class="rp-ico">${ICONS.moon}</span>
          <span class="rp-txt">
            <b>Ramadhan Hari ke-${rs.day} / 30</b>
            <small>Klik untuk checklist ibadah & pengingat Ramadhan</small>
          </span>
          <span class="rp-cd" id="rp-cd">${toMag}</span>
        `;
      } else {
        const tgl = rs.nextDate ? `${rs.nextDate.getDate()} ${GREG_MONTHS_ID[rs.nextDate.getMonth()].slice(0, 3)} ${rs.nextDate.getFullYear()}` : '';
        ramPill.innerHTML = `
          <span class="rp-ico">${ICONS.moon}</span>
          <span class="rp-txt">
            <b>Menuju 1 Ramadhan ${rs.nextYear} H</b>
            <small>Perkiraan ${tgl} · Klik untuk jadwal & 10 malam terakhir</small>
          </span>
          <span class="rp-cd" id="rp-cd">${rs.countdown.days}h ${pad(rs.countdown.hours)}:${pad(rs.countdown.minutes)}:${pad(rs.countdown.seconds)}</span>
        `;
      }
    } else {
      const rpCd = document.getElementById('rp-cd');
      if (rpCd && !rs.isLastTen) {
        if (rs.inRamadhan) {
          const mag = state.prayer?.today?.maghrib;
          rpCd.textContent = mag && ms < mag ? `Berbuka -${fmtCountdown(mag - ms)}` : `Hari ${rs.day}/30`;
        } else {
          rpCd.textContent = `${rs.countdown.days}h ${pad(rs.countdown.hours)}:${pad(rs.countdown.minutes)}:${pad(rs.countdown.seconds)}`;
        }
      }
    }
  }

  // Update progress ring di kartu shalat
  const ringFg = document.querySelector('#card-prayer .rfg');
  const prCount = document.querySelector('#card-prayer .pr-next .c');
  if (ringFg && prCount) {
    const ratio = Math.max(0, Math.min(1, (ms - ph.prevAt) / Math.max(1, ph.nextAt - ph.prevAt)));
    const circ = 2 * Math.PI * 26;
    ringFg.style.strokeDashoffset = String(circ * (1 - ratio));
    prCount.textContent = `${cdStr} lagi`;
  }
}

async function renderAyah() {
  const idx = state.ayahIdx % AYAHS.length;
  const a = AYAHS[idx];
  const el = document.getElementById('ayah');
  el.title = 'Klik untuk ganti ayat · Sumber: Quran.com & Kemenag RI';
  const paint = (v) => {
    el.innerHTML = `
      <div class="ar" lang="ar">${esc(v.ar)}</div>
      <div class="tr">“${esc(v.tr)}”</div>
      <div class="src">${esc(v.src)} · Kemenag RI</div>
    `;
  };
  paint(a);
  if (a.key && !a._synced && window.nur?.fetchQuranVerse) {
    a._synced = true;
    const live = await window.nur.fetchQuranVerse(a.key);
    if (live?.ar) {
      a.ar = live.ar;
      if (live.tr) a.tr = live.tr;
      if ((state.ayahIdx % AYAHS.length) === idx) paint(a);
    }
  }
}

/* ======================== Card: Jadwal Shalat ======================== */
function renderPrayerCard() {
  const card = document.getElementById('card-prayer');
  if (!state.prayer) return;
  const now = Date.now();
  const t = state.prayer.today;
  const ph = getPrayerPhase(now);
  const st = state.settings;
  const circ = 2 * Math.PI * 26;
  const ratio = Math.max(0, Math.min(1, (now - ph.prevAt) / Math.max(1, ph.nextAt - ph.prevAt)));

  card.innerHTML = `
    <div class="card-h">
      <h3><span class="ic" style="background:rgba(126,240,207,.18);color:var(--accent)">${ICONS.mosque}</span>Jadwal Shalat</h3>
      <span class="sub">${esc(st.location.name || 'Jakarta')}</span>
    </div>
    <div class="pr-top">
      <div class="ring">
        <svg viewBox="0 0 64 64">
          <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7ef0cf"/><stop offset="100%" stop-color="#57c7ff"/></linearGradient></defs>
          <circle class="rbg" cx="32" cy="32" r="26" fill="none" stroke-width="5"/>
          <circle class="rfg" cx="32" cy="32" r="26" fill="none" stroke-width="5" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - ratio)}"/>
        </svg>
        <div class="rc">${ICONS.mosque}</div>
      </div>
      <div class="pr-next">
        <div class="l">Menuju Waktu</div>
        <div class="n">${state.prayer.labels[ph.next]} <small>${hhmm(ph.nextAt)}</small></div>
        <div class="c">-${fmtCountdown(ph.nextAt - now)} lagi</div>
      </div>
    </div>
    <div class="pr-list">
      ${PRAYER_META.map((p) => {
        const at = t[p.key];
        const isCurrent = p.major && ph.current === p.key && now >= t.subuh;
        const isNext = p.major && ph.next === p.key;
        const isPast = at < now && !isCurrent;
        const adzanOn = p.major && st.adzan.enabled && st.adzan.perPrayer[p.key];
        const lockOn = p.major && st.lock.enabled && st.lock.perPrayer[p.key];
        const duhaOn = p.key === 'duha' && st.duha.enabled;
        return `
          <div class="pr-row ${p.minor ? 'minor' : ''} ${isCurrent ? 'current' : ''} ${isNext ? 'next' : ''} ${isPast ? 'past' : ''}">
            <span class="pi">${ICONS[p.icon]}</span>
            <span class="pn">${p.label}${p.key === 'duha' ? ` <small style="opacity:.6">–${hhmm(t.duhaEnd)}</small>` : ''}</span>
            <span class="pt">${hhmm(at)}</span>
            ${p.major
              ? `<button class="tg ${adzanOn ? 'on' : ''}" data-tg-az="${p.key}" title="Suara adzan ${p.label}">${adzanOn ? ICONS.bell : ICONS.bellOff}</button>
                 <button class="tg ${lockOn ? 'on' : ''}" data-tg-lk="${p.key}" title="Kunci layar ${st.lock.duration} menit saat ${p.label}">${lockOn ? ICONS.lock : ICONS.unlock}</button>`
              : p.key === 'duha'
                ? `<button class="tg ${duhaOn ? 'on' : ''}" data-tg-duha title="Pengingat Shalat Duha">${duhaOn ? ICONS.bell : ICONS.bellOff}</button><span></span>`
                : `<span></span><span></span>`
            }
          </div>
        `;
      }).join('')}
    </div>
  `;

  card.querySelectorAll('[data-tg-az]').forEach((b) => {
    b.onclick = () => patchSettings({ adzan: { enabled: true, perPrayer: { [b.dataset.tgAz]: !st.adzan.perPrayer[b.dataset.tgAz] } } });
  });
  card.querySelectorAll('[data-tg-lk]').forEach((b) => {
    b.onclick = () => patchSettings({ lock: { enabled: true, perPrayer: { [b.dataset.tgLk]: !st.lock.perPrayer[b.dataset.tgLk] } } });
  });
  card.querySelector('[data-tg-duha]')?.addEventListener('click', () => patchSettings({ duha: { enabled: !st.duha.enabled } }));
}

/* ======================== Card: Kalender Hijriah & Masehi ======================== */
function renderCalendarCard() {
  const card = document.getElementById('card-calendar');
  const y = state.calYear, m = state.calMonth;
  const off = state.settings?.hijriOffset || 0;
  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7; // Mulai Senin
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const prevDays = new Date(y, m, 0).getDate();
  const todayK = dayKey(new Date());

  const hFirst = gregorianToHijri(new Date(y, m, 1), off);
  const hLast = gregorianToHijri(new Date(y, m, daysInMonth), off);
  const hijriSpan = hFirst.month === hLast.month
    ? `${hFirst.monthName} ${hFirst.year} H`
    : `${hFirst.monthName} – ${hLast.monthName} ${hLast.year} H`;

  const cells = [];
  for (let i = startOffset - 1; i >= 0; i--) cells.push({ date: new Date(y, m - 1, prevDays - i), out: true });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ date: new Date(y, m, d), out: false });
  while (cells.length < 42) cells.push({ date: new Date(y, m + 1, cells.length - startOffset - daysInMonth + 1), out: true });

  const selDate = new Date(state.selectedDate + 'T00:00:00');
  const selHij = gregorianToHijri(selDate, off);
  const selIsl = getIslamicEvent(selHij);
  const selEvents = state.events.filter((ev) => occursOn(ev, selDate));
  const selTodos = state.todos.filter((td) => td.due === state.selectedDate);

  card.innerHTML = `
    <div class="card-h">
      <div class="cal-title">${GREG_MONTHS_ID[m]} ${y}<small>${hijriSpan}</small></div>
      <div class="card-actions">
        <button class="icon-btn" id="cal-prev" title="Bulan sebelumnya">${ICONS.chevronL}</button>
        <button class="icon-btn" id="cal-today" title="Hari ini" style="font-size:.72rem;font-weight:700;width:auto;padding:0 .45rem">Hari Ini</button>
        <button class="icon-btn" id="cal-next" title="Bulan berikutnya">${ICONS.chevronR}</button>
      </div>
    </div>
    <div class="cal-grid">
      <div class="cal-wd">SEN</div><div class="cal-wd">SEL</div><div class="cal-wd">RAB</div><div class="cal-wd">KAM</div>
      <div class="cal-wd fri">JUM</div><div class="cal-wd">SAB</div><div class="cal-wd sun">MIN</div>
      ${cells.map((c) => {
        const dk = dayKey(c.date);
        const h = gregorianToHijri(c.date, off);
        const isl = getIslamicEvent(h);
        const wd = c.date.getDay();
        const hasEv = state.events.some((ev) => occursOn(ev, c.date));
        const cls = [
          'cal-d',
          c.out ? 'out' : '',
          wd === 0 ? 'sun' : '',
          wd === 5 ? 'fri' : '',
          dk === todayK ? 'today' : '',
          dk === state.selectedDate ? 'sel' : '',
          isl ? 'special' : '',
        ].join(' ');
        return `
          <button class="${cls}" data-dk="${dk}">
            <span class="g">${c.date.getDate()}</span>
            <span class="h">${h.day}</span>
            ${(hasEv || isl) ? `<span class="dots">${hasEv ? '<i></i>' : ''}${isl ? '<i class="isl"></i>' : ''}</span>` : ''}
          </button>
        `;
      }).join('')}
    </div>
    <div class="cal-info">
      <div class="ci-d">${DAYS_ID[selDate.getDay()]}, ${selDate.getDate()} ${GREG_MONTHS_ID[selDate.getMonth()]} · <span>${selHij.formatted}</span></div>
      <div>
        ${selIsl ? `<span class="tag">${ICONS.sparkle} ${esc(selIsl)}</span>` : ''}
        ${selEvents.map((e) => `<span class="tag blue">${esc(e.start)} ${esc(e.title)}</span>`).join('')}
        ${selTodos.map((t) => `<span class="tag green">✓ ${esc(t.text)}</span>`).join('')}
        ${(!selIsl && !selEvents.length && !selTodos.length) ? `<span style="color:var(--faint);font-size:.76rem">Tidak ada agenda di tanggal ini.</span>` : ''}
      </div>
    </div>
  `;

  card.querySelector('#cal-prev').onclick = () => {
    state.calMonth--; if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; }
    renderCalendarCard();
  };
  card.querySelector('#cal-next').onclick = () => {
    state.calMonth++; if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; }
    renderCalendarCard();
  };
  card.querySelector('#cal-today').onclick = () => {
    const n = new Date(); state.calYear = n.getFullYear(); state.calMonth = n.getMonth(); state.selectedDate = dayKey(n);
    renderCalendarCard();
  };
  card.querySelectorAll('.cal-d').forEach((b) => {
    b.onclick = () => { state.selectedDate = b.dataset.dk; renderCalendarCard(); };
    b.ondblclick = () => openNewEvent(b.dataset.dk);
  });
}

/* ======================== Card: Jadwal Pekerjaan ======================== */
function renderAgendaCard() {
  const card = document.getElementById('card-agenda');
  const today = new Date();
  const nowMin = today.getHours() * 60 + today.getMinutes();
  const days = state.agendaMode === 'today' ? 1 : 7;

  const sections = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const dk = dayKey(d);
    const items = state.events
      .filter((ev) => occursOn(ev, d))
      .map((ev) => ({ kind: 'ev', sort: ev.start || '99:99', ev }));

    // Sisipkan jadwal shalat hari ini sebagai referensi waktu kerja
    if (i === 0 && state.prayer) {
      for (const k of MAJOR_PRAYERS) {
        const tm = hhmm(state.prayer.today[k]);
        items.push({ kind: 'pr', sort: tm, label: state.prayer.labels[k], time: tm });
      }
    }
    items.sort((a, b) => a.sort.localeCompare(b.sort));
    if (items.length || i === 0) sections.push({ d, dk, isToday: i === 0, items });
  }

  const hasEvents = state.events.length > 0;
  card.innerHTML = `
    <div class="card-h">
      <h3><span class="ic" style="background:rgba(157,178,255,.2);color:var(--accent-3)">${ICONS.calendar}</span>Jadwal Kerja</h3>
      <div class="card-actions">
        <div class="seg">
          <button class="${state.agendaMode === 'today' ? 'on' : ''}" data-m="today">Hari Ini</button>
          <button class="${state.agendaMode === 'week' ? 'on' : ''}" data-m="week">7 Hari</button>
        </div>
        <button class="icon-btn primary" id="ag-add" title="Tambah jadwal kerja">${ICONS.plus}</button>
      </div>
    </div>
    <div class="scroll">
      <div class="ag-list">
        ${sections.map((sec) => {
          const evOnly = sec.items.filter((x) => x.kind === 'ev');
          return `
            ${days > 1 ? `<div class="ag-day">${sec.isToday ? 'Hari Ini' : `${DAYS_ID[sec.d.getDay()]}, ${sec.d.getDate()} ${GREG_MONTHS_ID[sec.d.getMonth()].slice(0, 3)}`}</div>` : ''}
            ${sec.isToday && !evOnly.length && !hasEvents ? `<div class="empty">${ICONS.calendar}Belum ada jadwal kerja.<br>Klik <b>+</b> untuk menambah jadwal dengan pengingat.</div>` : ''}
            ${sec.items.map((it) => {
              if (it.kind === 'pr') {
                return `<div class="ag-item prayer"><div class="tm">${it.time}</div><div class="bar" style="background:var(--accent-2)"></div><div class="ti">🕌 Shalat ${it.label}</div><div></div></div>`;
              }
              const ev = it.ev;
              const [sh, sm] = (ev.start || '00:00').split(':').map(Number);
              const startM = sh * 60 + sm;
              const endM = ev.end ? ev.end.split(':').map(Number).reduce((a, b) => a * 60 + b) : startM + 45;
              const isNow = sec.isToday && nowMin >= startM && nowMin < endM;
              const isPast = sec.isToday && nowMin >= endM;
              return `
                <div class="ag-item ${isNow ? 'now' : ''} ${isPast ? 'past' : ''}" data-ev="${ev.id}">
                  <div class="tm">${esc(ev.start)}${ev.end ? `<small>${esc(ev.end)}</small>` : ''}</div>
                  <div class="bar" style="background:${ev.color || '#7ef0cf'}"></div>
                  <div style="min-width:0">
                    <div class="ti">${esc(ev.title)}</div>
                    <div class="meta">
                      ${ev.remind > 0 ? `<span>${ICONS.bell}${ev.remind}m</span>` : ''}
                      ${ev.repeat && ev.repeat !== 'none' ? `<span>${ICONS.repeat}</span>` : ''}
                      ${ev.location ? `<span>${ICONS.mapPin}${esc(ev.location)}</span>` : ''}
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          `;
        }).join('')}
      </div>
    </div>
  `;

  card.querySelectorAll('.seg button').forEach((b) => b.onclick = () => { state.agendaMode = b.dataset.m; renderAgendaCard(); });
  card.querySelector('#ag-add').onclick = () => openNewEvent(state.selectedDate);
  card.querySelectorAll('[data-ev]').forEach((el) => {
    el.onclick = () => {
      const ev = state.events.find((x) => x.id === el.dataset.ev);
      if (ev) openEventModal({ ev, defaultDate: state.selectedDate, onSave: saveEvent, onDelete: deleteEvent });
    };
  });
}

function openNewEvent(dateStr) {
  openEventModal({ defaultDate: dateStr || dayKey(new Date()), onSave: saveEvent, onDelete: deleteEvent });
}
async function saveEvent(ev) {
  const idx = state.events.findIndex((x) => x.id === ev.id);
  if (idx >= 0) state.events[idx] = ev; else state.events.push(ev);
  await window.nur.setData('events', state.events);
  renderAgendaCard(); renderCalendarCard();
}
async function deleteEvent(id) {
  state.events = state.events.filter((x) => x.id !== id);
  await window.nur.setData('events', state.events);
  renderAgendaCard(); renderCalendarCard();
}

/* ======================== Card: To-Do List (Auto-hilang lewat tanggal) ======================== */
function renderTodoCard() {
  const card = document.getElementById('card-todo');
  const todayK = dayKey(new Date());
  // Filter otomatis tugas yang sudah lewat tanggal
  const active = state.todos.filter((t) => !t.due || t.due >= todayK);
  if (active.length !== state.todos.length) {
    state.todos = active;
    window.nur.setData('todos', state.todos);
  }
  const doneCount = active.filter((t) => t.done).length;
  const pct = active.length ? Math.round((doneCount / active.length) * 100) : 0;

  const sorted = [...active].sort((a, b) => (a.done - b.done) || (a.due || '9999').localeCompare(b.due || '9999'));

  const fmtDue = (dk) => {
    if (!dk) return '';
    if (dk === todayK) return 'Hari ini';
    const d = new Date(dk + 'T00:00:00');
    const diff = Math.round((d - new Date(todayK + 'T00:00:00')) / 86400e3);
    if (diff === 1) return 'Besok';
    return `${d.getDate()} ${GREG_MONTHS_ID[d.getMonth()].slice(0, 3)}`;
  };

  card.innerHTML = `
    <div class="card-h">
      <h3><span class="ic" style="background:rgba(87,199,255,.2);color:#7fd8ff">${ICONS.checklist}</span>Harus Dikerjakan</h3>
      <span class="sub">${doneCount}/${active.length} selesai</span>
    </div>
    <div class="td-progress"><i style="width:${pct}%"></i></div>
    <form class="td-add" id="td-form">
      <input type="text" id="td-inp" placeholder="Tambah tugas baru…" autocomplete="off" />
      <input type="date" id="td-date" value="${state.todoDue}" min="${todayK}" style="display:none" />
      <button type="button" class="td-when" id="td-when" title="Pilih batas tanggal">${fmtDue(state.todoDue)}</button>
      <button type="submit" class="icon-btn primary" title="Tambah">${ICONS.plus}</button>
    </form>
    <div class="scroll">
      <div class="td-list">
        ${!sorted.length ? `<div class="empty">Semua tugas bersih ✨<br>Tugas akan otomatis hilang setelah melewati tanggalnya.</div>` : sorted.map((t) => `
          <div class="td-item ${t.done ? 'done' : ''}" data-td="${t.id}">
            <button class="ck" data-ck="${t.id}">${ICONS.check}</button>
            <div class="tx">${esc(t.text)}</div>
            <span class="due ${t.due === todayK ? 'today' : ''}">${fmtDue(t.due)}</span>
            <button class="icon-btn del" data-del="${t.id}" title="Hapus">${ICONS.x}</button>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="td-foot">${ICONS.clock} Otomatis terhapus setelah melewati batas tanggal</div>
  `;

  const dateInp = card.querySelector('#td-date');
  card.querySelector('#td-when').onclick = () => {
    try { dateInp.showPicker(); } catch {
      const n = new Date(state.todoDue + 'T00:00:00'); n.setDate(n.getDate() + 1);
      state.todoDue = dayKey(n); renderTodoCard();
    }
  };
  dateInp.onchange = () => { state.todoDue = dateInp.value || todayK; renderTodoCard(); };

  card.querySelector('#td-form').onsubmit = async (e) => {
    e.preventDefault();
    const text = card.querySelector('#td-inp').value.trim();
    if (!text) return;
    state.todos.push({ id: 'td-' + Date.now().toString(36), text, due: state.todoDue || todayK, done: false, createdAt: Date.now() });
    await window.nur.setData('todos', state.todos);
    renderTodoCard(); renderCalendarCard();
  };
  card.querySelectorAll('[data-ck]').forEach((b) => {
    b.onclick = async () => {
      const t = state.todos.find((x) => x.id === b.dataset.ck);
      if (!t) return;
      t.done = !t.done;
      await window.nur.setData('todos', state.todos);
      renderTodoCard();
    };
  });
  card.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = async () => {
      state.todos = state.todos.filter((x) => x.id !== b.dataset.del);
      await window.nur.setData('todos', state.todos);
      renderTodoCard(); renderCalendarCard();
    };
  });
}

/* ======================== Card: Catatan Pekerjaan ======================== */
function renderNotesCard() {
  const card = document.getElementById('card-notes');
  const sorted = [...state.notes].sort((a, b) => (b.pinned - a.pinned) || ((b.updatedAt || 0) - (a.updatedAt || 0)));

  card.innerHTML = `
    <div class="card-h">
      <h3><span class="ic" style="background:rgba(255,210,122,.2);color:var(--accent-2)">${ICONS.note}</span>Catatan Kerja</h3>
      <button class="icon-btn primary" id="nt-add" title="Catatan baru">${ICONS.plus}</button>
    </div>
    <div class="scroll">
      <div class="nt-grid">
        ${sorted.map((n) => `
          <div class="nt c-${n.color || 'yellow'}" data-nt="${n.id}">
            ${n.pinned ? `<span class="pin">${ICONS.pin}</span>` : ''}
            <h4>${esc(n.title)}</h4>
            <p>${esc(n.body)}</p>
          </div>
        `).join('')}
        <button class="nt add" id="nt-add-tile" title="Tambah catatan">${ICONS.plus}</button>
      </div>
    </div>
  `;

  const openNew = () => openNoteModal({ onSave: saveNote, onDelete: deleteNote });
  card.querySelector('#nt-add').onclick = openNew;
  card.querySelector('#nt-add-tile').onclick = openNew;
  card.querySelectorAll('[data-nt]').forEach((el) => {
    el.onclick = () => {
      const note = state.notes.find((x) => x.id === el.dataset.nt);
      if (note) openNoteModal({ note, onSave: saveNote, onDelete: deleteNote });
    };
  });
}
async function saveNote(note) {
  const idx = state.notes.findIndex((x) => x.id === note.id);
  if (idx >= 0) state.notes[idx] = note; else state.notes.push(note);
  await window.nur.setData('notes', state.notes);
  renderNotesCard();
}
async function deleteNote(id) {
  state.notes = state.notes.filter((x) => x.id !== id);
  await window.nur.setData('notes', state.notes);
  renderNotesCard();
}

/* ======================== Ikon Desktop (macOS style + Drag Grid) ======================== */
const CELL_W = 104, CELL_H = 112;

function renderDesktopIcons() {
  const wrap = document.getElementById('icons');
  const hidden = new Set(state.settings?.hiddenIcons || []);
  const layout = state.settings?.iconLayout || {};
  const visible = state.desktop.filter((it) => !hidden.has(it.id));

  const maxRows = Math.max(4, Math.floor((wrap.clientHeight || 720) / CELL_H));
  const used = new Set();
  const posOf = {};

  for (const it of visible) {
    const saved = layout[it.id];
    if (saved && typeof saved.c === 'number' && typeof saved.r === 'number') {
      const k = `${saved.c},${saved.r}`;
      if (!used.has(k)) { used.add(k); posOf[it.id] = saved; }
    }
  }
  let c = 0, r = 0;
  for (const it of visible) {
    if (posOf[it.id]) continue;
    while (used.has(`${c},${r}`)) { r++; if (r >= maxRows) { r = 0; c++; } }
    used.add(`${c},${r}`);
    posOf[it.id] = { c, r };
  }

  wrap.innerHTML = visible.map((it) => {
    const p = posOf[it.id];
    return `
      <div class="dicon ${state.selectedIcon === it.id ? 'selected' : ''}" data-id="${it.id}" style="left:${p.c * CELL_W}px;top:${p.r * CELL_H}px" title="${esc(it.name)}">
        <div class="tile">${renderMacIcon(it)}</div>
        <div class="label">${esc(it.name)}</div>
      </div>
    `;
  }).join('');

  wrap.querySelectorAll('.dicon').forEach((el) => {
    const item = visible.find((x) => x.id === el.dataset.id);
    el.addEventListener('dblclick', (e) => { e.stopPropagation(); window.nur.launch(item); });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault(); e.stopPropagation();
      selectIcon(item.id);
      showContextMenu(e.clientX, e.clientY, item);
    });
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      selectIcon(item.id);
      const startX = e.clientX, startY = e.clientY;
      const origLeft = parseFloat(el.style.left) || 0;
      const origTop = parseFloat(el.style.top) || 0;
      let dragging = false;
      let ghost = null;

      const onMove = (ev) => {
        const dx = ev.clientX - startX, dy = ev.clientY - startY;
        if (!dragging && Math.hypot(dx, dy) > 6) {
          dragging = true;
          el.classList.add('dragging');
          ghost = document.createElement('div');
          ghost.className = 'drop-ghost';
          wrap.appendChild(ghost);
        }
        if (!dragging) return;
        const nx = Math.max(0, origLeft + dx);
        const ny = Math.max(0, origTop + dy);
        el.style.left = nx + 'px';
        el.style.top = ny + 'px';
        const gc = Math.max(0, Math.round(nx / CELL_W));
        const gr = Math.max(0, Math.min(maxRows - 1, Math.round(ny / CELL_H)));
        ghost.style.left = gc * CELL_W + 'px';
        ghost.style.top = gr * CELL_H + 'px';
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!dragging) return;
        el.classList.remove('dragging');
        const gc = Math.max(0, Math.round((parseFloat(el.style.left) || 0) / CELL_W));
        const gr = Math.max(0, Math.min(maxRows - 1, Math.round((parseFloat(el.style.top) || 0) / CELL_H)));
        ghost?.remove();
        el.style.left = gc * CELL_W + 'px';
        el.style.top = gr * CELL_H + 'px';
        patchSettings({ iconLayout: { [item.id]: { c: gc, r: gr } } });
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  });
}

function selectIcon(id) {
  state.selectedIcon = id;
  document.querySelectorAll('.dicon').forEach((el) => el.classList.toggle('selected', el.dataset.id === id));
}

/* ======================== Context Menu ======================== */
function showContextMenu(x, y, item) {
  const ctx = document.getElementById('ctx');
  ctx.innerHTML = item ? `
    <button data-a="open">${ICONS.external} Buka</button>
    ${item.path ? `<button data-a="reveal">${ICONS.folder} Tampilkan di Explorer</button>` : ''}
    <hr />
    <button data-a="hide">${ICONS.x} Sembunyikan Ikon</button>
  ` : `
    <button data-a="new-ev">${ICONS.calendar} Tambah Jadwal Kerja</button>
    <button data-a="new-nt">${ICONS.note} Catatan Baru</button>
    <hr />
    <button data-a="bg-nabawi">${ICONS.mosque} Background: Masjid Nabawi</button>
    <button data-a="bg-haram">${ICONS.mosque} Background: Masjidil Haram</button>
    <button data-a="bg-rotate">${ICONS.refresh} Background: Bergantian</button>
    <hr />
    <button data-a="refresh">${ICONS.refresh} Muat Ulang Ikon Desktop</button>
    <button data-a="folder">${ICONS.folder} Buka Folder Desktop</button>
    <button data-a="settings">${ICONS.settings} Pengaturan…</button>
  `;
  ctx.hidden = false;
  const r = ctx.getBoundingClientRect();
  ctx.style.left = Math.min(x, window.innerWidth - r.width - 12) + 'px';
  ctx.style.top = Math.min(y, window.innerHeight - r.height - 12) + 'px';

  ctx.querySelectorAll('button').forEach((b) => {
    b.onclick = async () => {
      ctx.hidden = true;
      const a = b.dataset.a;
      if (a === 'open') window.nur.launch(item);
      else if (a === 'reveal') window.nur.reveal(item.path);
      else if (a === 'hide') {
        const cur = new Set(state.settings.hiddenIcons || []);
        cur.add(item.id);
        await patchSettings({ hiddenIcons: [...cur] });
        renderDesktopIcons();
      }
      else if (a === 'new-ev') openNewEvent(state.selectedDate);
      else if (a === 'new-nt') openNoteModal({ onSave: saveNote, onDelete: deleteNote });
      else if (a === 'bg-nabawi') patchSettings({ background: { mode: 'nabawi' } });
      else if (a === 'bg-haram') patchSettings({ background: { mode: 'haram' } });
      else if (a === 'bg-rotate') patchSettings({ background: { mode: 'rotate' } });
      else if (a === 'refresh') loadDesktop();
      else if (a === 'folder') window.nur.openDesktopFolder();
      else if (a === 'settings') openSettings();
    };
  });
}

/* ======================== Toast & Adzan Bar ======================== */
function showToast({ title, body }) {
  const wrap = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `
    <div class="ti">${ICONS.mosque}</div>
    <div>
      <div class="tt"><span>${esc(title)}</span><small>baru saja</small></div>
      <div class="tb">${esc(body)}</div>
    </div>
  `;
  const dismiss = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
  el.onclick = dismiss;
  wrap.prepend(el);
  setTimeout(dismiss, 9000);
}

let adzanCanStop = false;

function playAdzanNow(prayer = 'dzuhur', { canStop = false } = {}) {
  adzanCanStop = !!canStop;
  adzanPlayer.play({ prayer, volume: state.settings?.adzan?.volume ?? 0.85 });
}

adzanPlayer.onState = (playing, prayer) => {
  window.nur.reportAdzanStatus?.(playing);
  const bar = document.getElementById('adzan-bar');
  if (!playing) { bar.hidden = true; return; }
  const lbl = state.prayer?.labels?.[prayer] || 'Shalat';
  bar.hidden = false;
  bar.innerHTML = `
    <div class="wave"><i></i><i></i><i></i><i></i></div>
    <div><b>Adzan ${lbl} berkumandang</b> <span>· Hayya ‘alash-shalah</span></div>
    ${adzanCanStop ? `<button class="btn sm danger" id="az-stop">Hentikan</button>` : ''}
  `;
  const stopBtn = bar.querySelector('#az-stop');
  if (stopBtn) stopBtn.onclick = () => { if (adzanCanStop) adzanPlayer.stop(); };
};

let rotateTimer = null;
let rotateIdx = 0;

function applyBackground() {
  if (!scene || !state.settings) return;
  const bg = state.settings.background || { mode: 'nabawi', customFile: '', rotateMinutes: 15, dim: 0.32, particles: true };
  clearInterval(rotateTimer); rotateTimer = null;

  const setFromKey = (k) => {
    const url = k === 'aurora' ? '' : (k === 'custom' ? `app://wallpaper/custom?f=${encodeURIComponent(bg.customFile || '')}` : `app://wallpaper/${k}`);
    scene.setBackground({ url, dim: bg.dim ?? 0.32, particles: bg.particles !== false });
  };

  if (bg.mode === 'rotate') {
    const seq = ['nabawi', 'haram'];
    setFromKey(seq[rotateIdx % seq.length]);
    const mins = Math.max(1, Number(bg.rotateMinutes) || 15);
    rotateTimer = setInterval(() => {
      rotateIdx = (rotateIdx + 1) % seq.length;
      setFromKey(seq[rotateIdx]);
    }, mins * 60000);
  } else {
    setFromKey(bg.mode || 'nabawi');
  }
}

/* ======================== Settings & Data sync ======================== */
async function patchSettings(patch) {
  state.settings = await window.nur.patchSettings(patch);
  scene?.setOptions({ fps: state.settings.fps, quality: state.settings.quality });
  applyBackground();
  renderClock(true);
  if (!IS_CLEAN_SECONDARY) {
    renderPrayerCard();
    renderCalendarCard();
  }
  return state.settings;
}

function openSettings() {
  openSettingsModal({
    settings: state.settings,
    onPatch: patchSettings,
    onTestAdzan: () => playAdzanNow('dzuhur', { canStop: true }),
    onTestLock: () => window.nur.testLock(20),
  });
}

function openRamadhanHub() {
  const tk = dayKey(new Date());
  openRamadhanModal({
    settings: state.settings,
    prayer: state.prayer,
    ramadhanLog: state.ramadhanLog,
    todayKey: tk,
    onToggleActivity: async (id) => {
      if (!state.ramadhanLog[tk]) state.ramadhanLog[tk] = {};
      state.ramadhanLog[tk][id] = !state.ramadhanLog[tk][id];
      await window.nur.setData('ramadhanLog', state.ramadhanLog);
    },
    onAddCustomActivity: async (title) => {
      const list = [...(state.settings?.ramadhan?.customActivities || [])];
      list.push({ id: 'rc-' + Date.now().toString(36), title, desc: 'Kegiatan Ramadhan kustom', time: 'Harian', custom: true });
      await patchSettings({ ramadhan: { customActivities: list } });
    },
    onDeleteCustomActivity: async (id) => {
      const list = (state.settings?.ramadhan?.customActivities || []).filter((x) => x.id !== id);
      await patchSettings({ ramadhan: { customActivities: list } });
    },
    onOpenSettings: () => openSettings(),
  });
}

async function refreshPrayer() {
  state.prayer = await window.nur.prayer();
  renderClock(true);
  if (!IS_CLEAN_SECONDARY) {
    renderPrayerCard();
    renderAgendaCard();
  }
}

async function loadDesktop() {
  if (IS_CLEAN_SECONDARY) return;
  state.desktop = await window.nur.desktopItems();
  renderDesktopIcons();
}

/* ======================== Bootstrap ======================== */
async function init() {
  const initData = await window.nur.getState();
  state.settings = initData.settings;
  state.events = initData.events || [];
  state.todos = initData.todos || [];
  state.notes = initData.notes || [];
  state.ramadhanLog = initData.ramadhanLog || {};

  // Mulai Three.js scene
  scene = new WallpaperScene(document.getElementById('bg'), {
    quality: state.settings.quality,
    fps: state.settings.fps,
  });
  applyBackground();

  // Menu bar actions
  document.querySelectorAll('[data-action]').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.action;
      if (a === 'settings') openSettings();
      else if (a === 'ramadhan') openRamadhanHub();
      else if (a === 'new-event') openNewEvent(state.selectedDate);
      else if (a === 'new-todo') document.getElementById('td-inp')?.focus();
      else if (a === 'new-note') openNoteModal({ onSave: saveNote, onDelete: deleteNote });
    };
  });
  document.getElementById('ramadhan-pill')?.addEventListener('click', () => openRamadhanHub());

  // Aktifkan fokus keyboard Win32 setiap kali input/textarea/select difokuskan
  const isEditable = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
  document.addEventListener('pointerdown', (e) => {
    const tgt = e.target?.closest?.('input, textarea, select');
    if (tgt) window.nur.focusInput(true);
  }, true);
  document.addEventListener('focusin', (e) => {
    if (isEditable(e.target)) window.nur.focusInput(true);
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (!isEditable(document.activeElement)) window.nur.focusInput(false);
    }, 60);
  });

  // Klik & Klik Kanan di seluruh area wallpaper
  document.addEventListener('pointerdown', (e) => {
    if (e.button === 0 && !e.target.closest('#ctx')) {
      document.getElementById('ctx').hidden = true;
    }
  });
  document.getElementById('icons').addEventListener('click', () => selectIcon(null));
  window.addEventListener('contextmenu', (e) => {
    if (e.target.closest('input, textarea, .modal-back, #ctx')) return;
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY, null);
  });

  await refreshPrayer();
  renderAyah();
  document.getElementById('ayah').onclick = () => { state.ayahIdx++; renderAyah(); };
  if (!IS_CLEAN_SECONDARY) {
    renderCalendarCard();
    renderTodoCard();
    renderNotesCard();
    loadDesktop();
  }

  // Timer 1 detik untuk jam & countdown
  setInterval(renderClock, 1000);
  // Ganti ayat tiap 4 menit
  setInterval(() => { state.ayahIdx++; renderAyah(); }, 240000);
  // Refresh agenda tiap menit (highlight event berjalan)
  if (!IS_CLEAN_SECONDARY) setInterval(renderAgendaCard, 60000);

  // IPC events dari main process
  window.nur.on('settings', (s) => {
    state.settings = s;
    scene?.setOptions({ fps: s.fps, quality: s.quality });
    applyBackground();
    renderClock(true);
    if (!IS_CLEAN_SECONDARY) {
      renderPrayerCard();
      renderCalendarCard();
    }
  });
  window.nur.on('prayer-updated', () => refreshPrayer());
  window.nur.on('desktop-changed', () => loadDesktop());
  window.nur.on('day-changed', () => {
    state.todoDue = dayKey(new Date());
    refreshPrayer();
    if (!IS_CLEAN_SECONDARY) { renderCalendarCard(); renderTodoCard(); }
  });
  window.nur.on('data', ({ key, value }) => {
    state[key] = value;
    if (IS_CLEAN_SECONDARY) return;
    if (key === 'todos') renderTodoCard();
    if (key === 'events') renderAgendaCard();
    if (key === 'notes') renderNotesCard();
    renderCalendarCard();
  });
  window.nur.on('toast', (t) => showToast(t));
  window.nur.on('play-adzan', ({ prayer, canStop }) => playAdzanNow(prayer, { canStop: !!canStop }));
  window.nur.on('open-settings', () => openSettings());
  window.nur.on('occlusion', (covered) => { scene?.setPaused(covered); });
  window.nur.on('lock-state', ({ locked }) => {
    scene?.setPaused(locked);
  });
  window.nur.on('duha', ({ until }) => {
    showToast({ title: '☀️ Waktunya Shalat Duha', body: `Waktu Duha hingga ${hhmm(until)}. Luangkan sejenak untuk 2–8 rakaat.` });
  });
}

init();

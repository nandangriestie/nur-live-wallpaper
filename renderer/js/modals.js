/**
 * Modal untuk tambah/edit Jadwal Kerja, Catatan, dan Pengaturan lengkap.
 */
import { ICONS } from './icons.js';
import { CITIES } from './cities.js';
import { getRamadhanStatus, GREG_MONTHS_ID, DAYS_ID } from './hijri.js';

const root = () => document.getElementById('modal-root');
let modalCleanup = null;
let escHandler = null;
let closeTimer = null;

export function closeModal() {
  if (escHandler) { window.removeEventListener('keydown', escHandler); escHandler = null; }
  if (modalCleanup) { try { modalCleanup(); } catch { } modalCleanup = null; }
  const el = root().firstElementChild;
  if (!el) return;
  window.nur.focusInput(false);
  el.classList.add('out');
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => { root().innerHTML = ''; closeTimer = null; }, 200);
}

function openBackdrop(html, onMount) {
  clearTimeout(closeTimer);
  closeTimer = null;
  if (escHandler) { window.removeEventListener('keydown', escHandler); escHandler = null; }
  if (modalCleanup) { try { modalCleanup(); } catch { } modalCleanup = null; }
  root().innerHTML = `<div class="modal-back">${html}</div>`;
  const back = root().firstElementChild;
  back.addEventListener('mousedown', (e) => { if (e.target === back) closeModal(); });
  escHandler = (e) => { if (e.key === 'Escape') closeModal(); };
  window.addEventListener('keydown', escHandler);
  onMount(back);
  const firstInput = back.querySelector('input[autofocus], textarea[autofocus], input.inp');
  if (firstInput) {
    window.nur.focusInput(true).then(() => { setTimeout(() => firstInput.focus(), 30); });
  }
}

const escHtml = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ======================== Modal Jadwal Kerja ======================== */
const EV_COLORS = ['#7ef0cf', '#57c7ff', '#9db2ff', '#ffd27a', '#ff90b3', '#b692ff'];

export function openEventModal({ ev = null, defaultDate, onSave, onDelete }) {
  const isNew = !ev;
  const item = ev || {
    id: 'ev-' + Date.now().toString(36),
    title: '', date: defaultDate, start: '09:00', end: '10:00',
    remind: 10, repeat: 'none', color: EV_COLORS[0], location: '', notes: '',
  };

  openBackdrop(`
    <div class="modal">
      <div class="modal-h">
        <h2>${isNew ? 'Jadwal Pekerjaan Baru' : 'Edit Jadwal'}</h2>
        <button class="icon-btn" data-close>${ICONS.x}</button>
      </div>
      <div class="modal-b">
        <div class="field">
          <label>Judul Pekerjaan</label>
          <input class="inp title" id="ev-title" placeholder="Contoh: Meeting tim produk" value="${escHtml(item.title)}" autofocus />
        </div>
        <div class="row">
          <div class="field">
            <label>Tanggal</label>
            <input class="inp" type="date" id="ev-date" value="${escHtml(item.date)}" />
          </div>
          <div class="field">
            <label>Pengulangan</label>
            <select class="inp" id="ev-repeat">
              <option value="none" ${item.repeat === 'none' ? 'selected' : ''}>Sekali</option>
              <option value="daily" ${item.repeat === 'daily' ? 'selected' : ''}>Setiap hari</option>
              <option value="weekdays" ${item.repeat === 'weekdays' ? 'selected' : ''}>Hari kerja (Sen–Jum)</option>
              <option value="weekly" ${item.repeat === 'weekly' ? 'selected' : ''}>Mingguan</option>
              <option value="monthly" ${item.repeat === 'monthly' ? 'selected' : ''}>Bulanan</option>
            </select>
          </div>
        </div>
        <div class="row">
          <div class="field">
            <label>Mulai</label>
            <input class="inp" type="time" id="ev-start" value="${escHtml(item.start)}" />
          </div>
          <div class="field">
            <label>Selesai</label>
            <input class="inp" type="time" id="ev-end" value="${escHtml(item.end || '')}" />
          </div>
          <div class="field">
            <label>Reminder</label>
            <select class="inp" id="ev-remind">
              <option value="0" ${item.remind == 0 ? 'selected' : ''}>Tepat waktu</option>
              <option value="5" ${item.remind == 5 ? 'selected' : ''}>5 mnt sblm</option>
              <option value="10" ${item.remind == 10 ? 'selected' : ''}>10 mnt sblm</option>
              <option value="15" ${item.remind == 15 ? 'selected' : ''}>15 mnt sblm</option>
              <option value="30" ${item.remind == 30 ? 'selected' : ''}>30 mnt sblm</option>
              <option value="60" ${item.remind == 60 ? 'selected' : ''}>1 jam sblm</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>Lokasi / Link (opsional)</label>
          <input class="inp" id="ev-loc" placeholder="Ruang Rapat / Google Meet" value="${escHtml(item.location || '')}" />
        </div>
        <div class="field">
          <label>Warna Penanda</label>
          <div class="colors" id="ev-colors">
            ${EV_COLORS.map((c) => `<button type="button" data-c="${c}" style="background:${c}" class="${item.color === c ? 'on' : ''}"></button>`).join('')}
          </div>
        </div>
      </div>
      <div class="modal-f">
        ${!isNew ? `<button class="btn danger" id="ev-del">${ICONS.trash} Hapus</button>` : '<span></span>'}
        <div class="r">
          <button class="btn" data-close>Batal</button>
          <button class="btn primary" id="ev-save">Simpan Jadwal</button>
        </div>
      </div>
    </div>
  `, (el) => {
    let color = item.color || EV_COLORS[0];
    el.querySelectorAll('[data-close]').forEach((b) => b.onclick = closeModal);
    el.querySelectorAll('#ev-colors button').forEach((b) => {
      b.onclick = () => {
        color = b.dataset.c;
        el.querySelectorAll('#ev-colors button').forEach((x) => x.classList.toggle('on', x === b));
      };
    });
    const save = () => {
      const title = el.querySelector('#ev-title').value.trim();
      if (!title) { el.querySelector('#ev-title').focus(); return; }
      onSave({
        ...item,
        title,
        date: el.querySelector('#ev-date').value || defaultDate,
        start: el.querySelector('#ev-start').value || '09:00',
        end: el.querySelector('#ev-end').value || '',
        remind: Number(el.querySelector('#ev-remind').value || 0),
        repeat: el.querySelector('#ev-repeat').value,
        location: el.querySelector('#ev-loc').value.trim(),
        color,
      });
      closeModal();
    };
    el.querySelector('#ev-save').onclick = save;
    el.querySelector('#ev-title').addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    if (!isNew) el.querySelector('#ev-del').onclick = () => { onDelete(item.id); closeModal(); };
  });
}

/* ======================== Modal Catatan Pekerjaan ======================== */
const NOTE_COLORS = [
  ['yellow', '#ffd666'], ['mint', '#7ef0cf'], ['blue', '#78a0ff'],
  ['pink', '#ff8cbe'], ['purple', '#b48cff'], ['gray', '#94a3b8'],
];

export function openNoteModal({ note = null, onSave, onDelete }) {
  const isNew = !note;
  const item = note || {
    id: 'nt-' + Date.now().toString(36),
    title: '', body: '', color: 'yellow', pinned: false, updatedAt: Date.now(),
  };

  openBackdrop(`
    <div class="modal">
      <div class="modal-h">
        <h2>${isNew ? 'Catatan Pekerjaan Baru' : 'Edit Catatan'}</h2>
        <div style="display:flex;gap:.35rem;align-items:center">
          <button class="icon-btn ${item.pinned ? 'primary' : ''}" id="nt-pin" title="Sematkan catatan">${ICONS.pin}</button>
          <button class="icon-btn" data-close>${ICONS.x}</button>
        </div>
      </div>
      <div class="modal-b">
        <div class="field">
          <input class="inp title" id="nt-title" placeholder="Judul catatan…" value="${escHtml(item.title)}" autofocus />
        </div>
        <div class="field">
          <textarea class="inp" id="nt-body" placeholder="Tulis poin rapat, ide, progres pekerjaan…">${escHtml(item.body)}</textarea>
        </div>
        <div class="field">
          <label>Warna Kartu</label>
          <div class="colors" id="nt-colors">
            ${NOTE_COLORS.map(([k, hex]) => `<button type="button" data-c="${k}" style="background:${hex}" class="${item.color === k ? 'on' : ''}"></button>`).join('')}
          </div>
        </div>
      </div>
      <div class="modal-f">
        ${!isNew ? `<button class="btn danger" id="nt-del">${ICONS.trash} Hapus</button>` : '<span></span>'}
        <div class="r">
          <button class="btn" data-close>Batal</button>
          <button class="btn primary" id="nt-save">Simpan</button>
        </div>
      </div>
    </div>
  `, (el) => {
    let color = item.color || 'yellow';
    let pinned = !!item.pinned;
    el.querySelectorAll('[data-close]').forEach((b) => b.onclick = closeModal);
    el.querySelector('#nt-pin').onclick = (e) => {
      pinned = !pinned;
      e.currentTarget.classList.toggle('primary', pinned);
    };
    el.querySelectorAll('#nt-colors button').forEach((b) => {
      b.onclick = () => {
        color = b.dataset.c;
        el.querySelectorAll('#nt-colors button').forEach((x) => x.classList.toggle('on', x === b));
      };
    });
    el.querySelector('#nt-save').onclick = () => {
      const title = el.querySelector('#nt-title').value.trim();
      const body = el.querySelector('#nt-body').value.trim();
      if (!title && !body) { el.querySelector('#nt-title').focus(); return; }
      onSave({ ...item, title: title || 'Tanpa judul', body, color, pinned, updatedAt: Date.now() });
      closeModal();
    };
    if (!isNew) el.querySelector('#nt-del').onclick = () => { onDelete(item.id); closeModal(); };
  });
}

/* ======================== Modal Pengaturan ======================== */
const PRAYERS = [['subuh', 'Subuh'], ['dzuhur', 'Dzuhur'], ['ashar', 'Ashar'], ['maghrib', 'Maghrib'], ['isya', 'Isya']];

export function openSettingsModal({ settings, onPatch, onTestAdzan, onTestLock }) {
  let tab = 'prayer';
  let cur = JSON.parse(JSON.stringify(settings));
  let monitorCount = 1;
  let unameTimer = null;
  let dimTimer = null;
  let renderMain = () => {};

  const mergeLocal = (base, over) => {
    if (Array.isArray(base)) return Array.isArray(over) ? over : base;
    if (base && typeof base === 'object' && over && typeof over === 'object') {
      const out = { ...base };
      for (const k of Object.keys(over)) out[k] = k in base ? mergeLocal(base[k], over[k]) : over[k];
      return out;
    }
    return over === undefined ? base : over;
  };

  let patchQueue = Promise.resolve();
  const patch = (p, { rerender = false } = {}) => {
    // Update state lokal segera (optimistic) agar klik beruntun selalu akurat
    cur = mergeLocal(cur, p);
    patchQueue = patchQueue.then(async () => {
      const bodyEl = document.getElementById('set-body');
      const prevScroll = bodyEl ? bodyEl.scrollTop : 0;
      const latest = await onPatch(p);
      cur = mergeLocal(cur, latest);
      if (rerender && document.getElementById('set-body')) {
        renderMain();
        const afterEl = document.getElementById('set-body');
        if (afterEl) afterEl.scrollTop = prevScroll;
      }
    }).catch((err) => console.error('[settings] patch error:', err));
    return patchQueue;
  };

  openBackdrop(`
    <div class="modal wide">
      <aside class="set-side">
        <h2>Pengaturan</h2>
        <button data-tab="prayer" class="on"><span class="si" style="background:linear-gradient(135deg,#2dd4bf,#0284c7)">${ICONS.mosque}</span>Shalat & Lokasi</button>
        <button data-tab="adzan"><span class="si" style="background:linear-gradient(135deg,#f59e0b,#ea580c)">${ICONS.volume}</span>Adzan & Duha</button>
        <button data-tab="ramadhan"><span class="si" style="background:linear-gradient(135deg,#eab308,#10b981)">${ICONS.moon}</span>Ramadhan</button>
        <button data-tab="lock"><span class="si" style="background:linear-gradient(135deg,#f43f5e,#9333ea)">${ICONS.lock}</span>Kunci Shalat</button>
        <button data-tab="display"><span class="si" style="background:linear-gradient(135deg,#6366f1,#3b82f6)">${ICONS.monitor}</span>Tampilan & Sistem</button>
        <div class="grow"></div>
        <button id="set-quit" style="color:var(--danger)"><span class="si" style="background:rgba(255,122,138,.2);color:var(--danger)">${ICONS.x}</span>Keluar Aplikasi</button>
      </aside>
      <div class="set-main">
        <div class="modal-h">
          <h2 id="set-title"></h2>
          <button class="icon-btn" data-close>${ICONS.x}</button>
        </div>
        <div class="modal-b" id="set-body"></div>
      </div>
    </div>
  `, (el) => {
    el.querySelectorAll('[data-close]').forEach((b) => b.onclick = closeModal);
    el.querySelector('#set-quit').onclick = () => { closeModal(); window.nur.quit(); };
    modalCleanup = () => {
      if (unameTimer) {
        clearTimeout(unameTimer);
        unameTimer = null;
        const inp = el.querySelector('#s-uname');
        if (inp) onPatch({ userName: inp.value.trim() });
      }
      if (dimTimer) { clearTimeout(dimTimer); dimTimer = null; }
    };
    window.nur.displayCount?.().then((n) => {
      monitorCount = n || 1;
      const info = el.querySelector('#s-mon-info');
      if (info) info.textContent = `Terdeteksi ${monitorCount} monitor · pilih apakah wallpaper diterapkan ke monitor utama saja atau semua monitor`;
    }).catch(() => { });
    el.querySelectorAll('.set-side [data-tab]').forEach((b) => {
      b.onclick = () => {
        if (unameTimer) {
          clearTimeout(unameTimer);
          unameTimer = null;
          const inp = el.querySelector('#s-uname');
          if (inp) patch({ userName: inp.value.trim() });
        }
        tab = b.dataset.tab;
        el.querySelectorAll('.set-side [data-tab]').forEach((x) => x.classList.toggle('on', x === b));
        renderMain();
        const bodyEl = el.querySelector('#set-body');
        if (bodyEl) bodyEl.scrollTop = 0;
      };
    });

    renderMain = function () {
      const title = el.querySelector('#set-title');
      const body = el.querySelector('#set-body');
      const loc = cur.location;

      if (tab === 'prayer') {
        title.textContent = 'Jadwal Shalat & Wilayah';
        body.innerHTML = `
          <div class="group">
            <div class="gi">
              <div class="gl">
                <b>Wilayah Saat Ini: ${escHtml(loc.name || 'Belum diatur')}</b>
                <small>Koordinat ${Number(loc.lat).toFixed(4)}, ${Number(loc.lng).toFixed(4)} · Mode ${loc.mode === 'auto' ? 'Otomatis' : 'Manual'}</small>
              </div>
              <button class="btn sm primary" id="s-detect">${ICONS.mapPin} Deteksi Otomatis</button>
            </div>
            <div class="gi" style="flex-direction:column;align-items:stretch;gap:.5rem">
              <input class="inp" id="s-city-q" placeholder="Cari kota (Jakarta, Bandung, Surabaya, Makkah…)" />
              <div class="loc-res chips" id="s-cities"></div>
            </div>
            <div class="gi">
              <div class="gl"><b>Koordinat Manual</b><small>Isi lintang & bujur jika kota tidak terdaftar</small></div>
              <div style="display:flex;gap:.4rem;align-items:center">
                <input class="inp" id="s-lat" type="number" step="0.0001" value="${loc.lat}" style="width:6.5rem" />
                <input class="inp" id="s-lng" type="number" step="0.0001" value="${loc.lng}" style="width:6.5rem" />
                <button class="btn sm" id="s-coord-save">Terapkan</button>
              </div>
            </div>
          </div>
          <div class="group">
            <div class="gi">
              <div class="gl"><b>Koreksi Tanggal Hijriah</b><small>Sesuaikan ±2 hari bila perlu mengikuti sidang isbat</small></div>
              <div class="chips" id="s-hijri">
                ${[-2, -1, 0, 1, 2].map((v) => `<button data-v="${v}" class="${cur.hijriOffset === v ? 'on' : ''}">${v > 0 ? '+' + v : v} hari</button>`).join('')}
              </div>
            </div>
            <div class="gi">
              <div class="gl"><b>Nama Panggilan (opsional)</b><small>Ditampilkan pada sapaan di layar utama</small></div>
              <input class="inp" id="s-uname" placeholder="Contoh: Nanda" value="${escHtml(cur.userName || '')}" style="width:12rem" />
            </div>
          </div>
        `;
        const renderCities = (q = '') => {
          const list = CITIES.filter((c) => (c.name + ' ' + c.region).toLowerCase().includes(q.toLowerCase())).slice(0, 18);
          const wrap = body.querySelector('#s-cities');
          wrap.innerHTML = list.map((c) => `<button data-name="${escHtml(c.name)}" data-lat="${c.lat}" data-lng="${c.lng}" class="${cur.location.name === c.name ? 'on' : ''}">${escHtml(c.name)}</button>`).join('');
          wrap.querySelectorAll('button').forEach((b) => {
            b.onclick = () => patch({ location: { mode: 'manual', name: b.dataset.name, lat: Number(b.dataset.lat), lng: Number(b.dataset.lng) } }, { rerender: true });
          });
        };
        renderCities();
        body.querySelector('#s-city-q').oninput = (e) => renderCities(e.target.value);
        body.querySelector('#s-detect').onclick = async (e) => {
          e.currentTarget.textContent = 'Mendeteksi…';
          const nl = await window.nur.detectLocation();
          cur.location = nl;
          renderMain();
        };
        body.querySelector('#s-coord-save').onclick = () => {
          const lat = parseFloat(body.querySelector('#s-lat').value);
          const lng = parseFloat(body.querySelector('#s-lng').value);
          if (isFinite(lat) && isFinite(lng)) patch({ location: { mode: 'manual', name: `${lat.toFixed(2)}, ${lng.toFixed(2)}`, lat, lng } }, { rerender: true });
        };
        body.querySelectorAll('#s-hijri button').forEach((b) => {
          b.onclick = () => {
            const v = Number(b.dataset.v);
            body.querySelectorAll('#s-hijri button').forEach((x) => x.classList.toggle('on', x === b));
            patch({ hijriOffset: v });
          };
        });
        const unameInp = body.querySelector('#s-uname');
        unameInp.oninput = (e) => {
          const val = e.target.value.trim();
          clearTimeout(unameTimer);
          unameTimer = setTimeout(() => { unameTimer = null; patch({ userName: val }); }, 220);
        };
        unameInp.onchange = (e) => {
          clearTimeout(unameTimer);
          unameTimer = null;
          patch({ userName: e.target.value.trim() });
        };
      }

      else if (tab === 'adzan') {
        title.textContent = 'Notifikasi Adzan & Shalat Duha';
        const a = cur.adzan;
        const d = cur.duha;
        const baseName = (p) => p ? p.split(/[\\/]/).pop() : 'Belum dipilih (senyap)';
        body.innerHTML = `
          <div class="group">
            <div class="gi">
              <div class="gl"><b>Aktifkan Suara Adzan</b><small>Otomatis berkumandang saat masuk waktu shalat</small></div>
              <button class="switch ${a.enabled ? 'on' : ''}" id="s-az-en"></button>
            </div>
            <div class="gi">
              <div class="gl"><b id="s-az-vol-lbl">Volume Adzan (${Math.round((a.volume ?? 0.85) * 100)}%)</b></div>
              <input type="range" id="s-az-vol" min="0.1" max="1" step="0.05" value="${a.volume ?? 0.85}" />
            </div>
            <div class="gi">
              <div class="gl"><b>Audio Adzan Utama</b><small>${escHtml(baseName(a.file))}</small></div>
              <div style="display:flex;gap:.35rem">
                <button class="btn sm" id="s-az-pick">Pilih MP3/WAV</button>
                ${a.file ? `<button class="btn sm danger" id="s-az-clr">Reset</button>` : ''}
                <button class="btn sm primary" id="s-az-test">Uji</button>
              </div>
            </div>
            <div class="gi">
              <div class="gl"><b>Audio Adzan Subuh (opsional)</b><small>${escHtml(baseName(a.fileSubuh))}</small></div>
              <div style="display:flex;gap:.35rem">
                <button class="btn sm" id="s-azs-pick">Pilih MP3/WAV</button>
                ${a.fileSubuh ? `<button class="btn sm danger" id="s-azs-clr">Reset</button>` : ''}
              </div>
            </div>
            <div class="gi">
              <div class="gl"><b>Pengingat Sebelum Adzan</b><small>Notifikasi persiapan wudhu</small></div>
              <select class="inp" id="s-az-pre">
                ${[0, 5, 10, 15, 20].map((m) => `<option value="${m}" ${a.preReminder === m ? 'selected' : ''}>${m === 0 ? 'Nonaktif' : m + ' menit sebelumnya'}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="group">
            <div class="gi">
              <div class="gl"><b>Pengingat Shalat Duha</b><small>Tampil di layar & notifikasi Windows saat waktu Duha tiba</small></div>
              <button class="switch ${d.enabled ? 'on' : ''}" id="s-duha-en"></button>
            </div>
            <div class="gi">
              <div class="gl"><b>Waktu Pengingat Duha</b><small>Berapa menit setelah awal waktu Duha</small></div>
              <select class="inp" id="s-duha-after">
                ${[0, 15, 30, 60, 90].map((m) => `<option value="${m}" ${d.afterStart === m ? 'selected' : ''}>${m === 0 ? 'Tepat awal Duha' : '+' + m + ' menit'}</option>`).join('')}
              </select>
            </div>
          </div>
        `;
        body.querySelector('#s-az-en').onclick = (e) => {
          const next = !cur.adzan.enabled;
          e.currentTarget.classList.toggle('on', next);
          patch({ adzan: { enabled: next } });
        };
        body.querySelector('#s-az-vol').oninput = (e) => {
          const v = Number(e.target.value);
          const lbl = body.querySelector('#s-az-vol-lbl');
          if (lbl) lbl.textContent = `Volume Adzan (${Math.round(v * 100)}%)`;
        };
        body.querySelector('#s-az-vol').onchange = (e) => patch({ adzan: { volume: Number(e.target.value) } });
        body.querySelector('#s-az-pick').onclick = async () => { cur = await window.nur.pickAudio('normal'); renderMain(); };
        body.querySelector('#s-az-clr')?.addEventListener('click', async () => { cur = await window.nur.clearAudio('normal'); renderMain(); });
        body.querySelector('#s-az-test').onclick = () => onTestAdzan();
        body.querySelector('#s-azs-pick').onclick = async () => { cur = await window.nur.pickAudio('subuh'); renderMain(); };
        body.querySelector('#s-azs-clr')?.addEventListener('click', async () => { cur = await window.nur.clearAudio('subuh'); renderMain(); });
        body.querySelector('#s-az-pre').onchange = (e) => patch({ adzan: { preReminder: Number(e.target.value) } });
        body.querySelector('#s-duha-en').onclick = (e) => {
          const next = !cur.duha.enabled;
          e.currentTarget.classList.toggle('on', next);
          patch({ duha: { enabled: next } });
        };
        body.querySelector('#s-duha-after').onchange = (e) => patch({ duha: { afterStart: Number(e.target.value) } });
      }

      else if (tab === 'ramadhan') {
        title.textContent = 'Pengingat Ramadhan & 10 Malam Terakhir';
        const r = cur.ramadhan || { enabled: true, sahurBeforeImsak: 45, iftarBeforeMaghrib: 15, tarawihAfterIsya: 15, tilawahTime: '06:30', lastTenRemind: true };
        body.innerHTML = `
          <div class="note-box">
            Saat memasuki bulan suci Ramadhan, pengingat kegiatan harian (Sahur, Tilawah, Berbuka, Tarawih) dan pengingat khusus <b>10 Malam Terakhir (Lailatul Qadar)</b> akan aktif otomatis.
          </div>
          <div class="group">
            <div class="gi">
              <div class="gl"><b>Aktifkan Pengingat Kegiatan Ramadhan</b><small>Notifikasi otomatis selama bulan Ramadhan</small></div>
              <button class="switch ${r.enabled ? 'on' : ''}" id="s-ram-en"></button>
            </div>
            <div class="gi">
              <div class="gl"><b>Pengingat Sahur</b><small>Berapa menit sebelum waktu Imsak</small></div>
              <select class="inp" id="s-ram-sahur">
                ${[30, 45, 60, 90].map((m) => `<option value="${m}" ${(r.sahurBeforeImsak || 45) === m ? 'selected' : ''}>${m} menit sebelum Imsak</option>`).join('')}
              </select>
            </div>
            <div class="gi">
              <div class="gl"><b>Pengingat Tilawah Al-Qur’an Harian</b><small>Jam pengingat membaca Al-Qur’an setiap hari</small></div>
              <input class="inp" type="time" id="s-ram-til" value="${escHtml(r.tilawahTime || '06:30')}" />
            </div>
            <div class="gi">
              <div class="gl"><b>Pengingat Persiapan Berbuka Puasa</b><small>Menjelang waktu Maghrib</small></div>
              <select class="inp" id="s-ram-iftar">
                ${[5, 10, 15, 20, 30].map((m) => `<option value="${m}" ${(r.iftarBeforeMaghrib || 15) === m ? 'selected' : ''}>${m} menit sebelum Maghrib</option>`).join('')}
              </select>
            </div>
            <div class="gi">
              <div class="gl"><b>Pengingat Shalat Tarawih & Witir</b><small>Setelah masuk waktu Isya</small></div>
              <select class="inp" id="s-ram-tar">
                ${[10, 15, 20, 30].map((m) => `<option value="${m}" ${(r.tarawihAfterIsya || 15) === m ? 'selected' : ''}>${m} menit setelah Isya</option>`).join('')}
              </select>
            </div>
            <div class="gi">
              <div class="gl"><b>Pengingat 10 Malam Terakhir (Lailatul Qadar)</b><small>Notifikasi ba’da Maghrib (penanda malam ganjil) & Qiyamul Lail 02:30</small></div>
              <button class="switch ${r.lastTenRemind !== false ? 'on' : ''}" id="s-ram-l10"></button>
            </div>
          </div>
        `;
        body.querySelector('#s-ram-en').onclick = (e) => {
          const next = !(cur.ramadhan?.enabled);
          e.currentTarget.classList.toggle('on', next);
          patch({ ramadhan: { enabled: next } });
        };
        body.querySelector('#s-ram-sahur').onchange = (e) => patch({ ramadhan: { sahurBeforeImsak: Number(e.target.value) } });
        body.querySelector('#s-ram-til').onchange = (e) => patch({ ramadhan: { tilawahTime: e.target.value || '06:30' } });
        body.querySelector('#s-ram-iftar').onchange = (e) => patch({ ramadhan: { iftarBeforeMaghrib: Number(e.target.value) } });
        body.querySelector('#s-ram-tar').onchange = (e) => patch({ ramadhan: { tarawihAfterIsya: Number(e.target.value) } });
        body.querySelector('#s-ram-l10').onclick = (e) => {
          const next = !(cur.ramadhan?.lastTenRemind !== false);
          e.currentTarget.classList.toggle('on', next);
          patch({ ramadhan: { lastTenRemind: next } });
        };
      }

      else if (tab === 'lock') {
        title.textContent = 'Kunci Layar Waktu Shalat';
        const l = cur.lock;
        body.innerHTML = `
          <div class="note-box">
            Saat adzan berkumandang, komputer akan terkunci penuh dengan tampilan tenang selama <b id="s-lk-dur-txt">${l.duration} menit</b> agar Anda dapat menunaikan shalat dengan khusyuk, lalu kembali normal secara otomatis.
          </div>
          <div class="group">
            <div class="gi">
              <div class="gl"><b>Aktifkan Kunci Otomatis</b><small>Mengunci layar dan keyboard selama waktu shalat</small></div>
              <button class="switch ${l.enabled ? 'on' : ''}" id="s-lk-en"></button>
            </div>
            <div class="gi">
              <div class="gl"><b>Durasi Kunci (menit)</b><small>Standar 15 menit sejak adzan</small></div>
              <input class="inp" type="number" min="1" max="45" id="s-lk-dur" value="${l.duration}" />
            </div>
            <div class="gi">
              <div class="gl"><b>Peringatan Sebelum Kunci</b><small>Pengingat untuk menyimpan pekerjaan</small></div>
              <select class="inp" id="s-lk-warn">
                ${[0, 2, 3, 5, 10].map((m) => `<option value="${m}" ${l.warnBefore === m ? 'selected' : ''}>${m === 0 ? 'Nonaktif' : m + ' menit sebelumnya'}</option>`).join('')}
              </select>
            </div>
            <div class="gi">
              <div class="gl"><b>Aktif pada Shalat</b></div>
              <div class="chips" id="s-lk-pr">
                ${PRAYERS.map(([k, lbl]) => `<button data-p="${k}" class="${l.perPrayer[k] ? 'on' : ''}">${lbl}</button>`).join('')}
              </div>
            </div>
            <div class="gi">
              <div class="gl"><b>Tombol Buka Darurat</b><small>Tahan tombol selama 5 detik jika ada keadaan mendesak</small></div>
              <button class="switch ${l.emergency ? 'on' : ''}" id="s-lk-emg"></button>
            </div>
            <div class="gi">
              <div class="gl"><b>Simulasi Kunci Layar</b><small>Uji tampilan kunci selama 20 detik</small></div>
              <button class="btn sm primary" id="s-lk-test">${ICONS.lock} Uji Kunci (20 dtk)</button>
            </div>
          </div>
        `;
        body.querySelector('#s-lk-en').onclick = (e) => {
          const next = !cur.lock.enabled;
          e.currentTarget.classList.toggle('on', next);
          patch({ lock: { enabled: next } });
        };
        body.querySelector('#s-lk-dur').onchange = (e) => {
          const val = Math.max(1, Math.min(45, Number(e.target.value) || 15));
          e.target.value = val;
          const txt = body.querySelector('#s-lk-dur-txt');
          if (txt) txt.textContent = `${val} menit`;
          patch({ lock: { duration: val } });
        };
        body.querySelector('#s-lk-warn').onchange = (e) => patch({ lock: { warnBefore: Number(e.target.value) } });
        body.querySelectorAll('#s-lk-pr button').forEach((b) => {
          b.onclick = () => {
            const p = b.dataset.p;
            const next = !cur.lock.perPrayer[p];
            b.classList.toggle('on', next);
            patch({ lock: { perPrayer: { [p]: next } } });
          };
        });
        body.querySelector('#s-lk-emg').onclick = (e) => {
          const next = !cur.lock.emergency;
          e.currentTarget.classList.toggle('on', next);
          patch({ lock: { emergency: next } });
        };
        body.querySelector('#s-lk-test').onclick = () => { closeModal(); onTestLock(); };
      }

      else if (tab === 'display') {
        title.textContent = 'Background, Tampilan & Sistem';
        const bg = cur.background || { mode: 'nabawi', customFile: '', rotateMinutes: 15, dim: 0.32, particles: true };
        const customName = bg.customFile ? bg.customFile.split(/[\\/]/).pop() : 'Belum memilih gambar';
        body.innerHTML = `
          <div class="group">
            <div class="gi" style="flex-direction:column;align-items:stretch;gap:.65rem">
              <div class="gl"><b>Pilih Background Wallpaper</b><small>Masjid Nabawi, Masjidil Haram, bergantian otomatis, atau foto sendiri</small></div>
              <div class="bg-grid" id="s-bg-grid">
                <button class="bg-opt ${bg.mode === 'nabawi' ? 'on' : ''}" data-bg="nabawi">
                  <img src="app://wallpaper/nabawi" alt="" />
                  <span>Masjid Nabawi</span>
                </button>
                <button class="bg-opt ${bg.mode === 'haram' ? 'on' : ''}" data-bg="haram">
                  <img src="app://wallpaper/haram" alt="" />
                  <span>Masjidil Haram</span>
                </button>
                <button class="bg-opt ${bg.mode === 'rotate' ? 'on' : ''}" data-bg="rotate">
                  <img src="app://wallpaper/nabawi" alt="" style="clip-path:inset(0 50% 0 0)" />
                  <img src="app://wallpaper/haram" alt="" style="clip-path:inset(0 0 0 50%)" />
                  <span>Bergantian</span>
                </button>
                <button class="bg-opt ${bg.mode === 'aurora' ? 'on' : ''}" data-bg="aurora">
                  <div class="bg-grad"></div>
                  <span>Aurora 3D</span>
                </button>
              </div>
            </div>
            <div class="gi">
              <div class="gl"><b>Gambar Sendiri (Custom)</b><small>${escHtml(customName)}</small></div>
              <div style="display:flex;gap:.35rem">
                <button class="btn sm primary" id="s-bg-pick">Pilih Gambar…</button>
                ${bg.customFile ? `<button class="btn sm danger" id="s-bg-clr">Reset</button>` : ''}
              </div>
            </div>
            ${bg.mode === 'rotate' ? `
              <div class="gi">
                <div class="gl"><b>Interval Bergantian</b><small>Otomatis berganti antara Masjid Nabawi & Masjidil Haram</small></div>
                <select class="inp" id="s-bg-rot">
                  ${[5, 10, 15, 30, 60].map((m) => `<option value="${m}" ${(bg.rotateMinutes || 15) === m ? 'selected' : ''}>Setiap ${m} menit</option>`).join('')}
                </select>
              </div>
            ` : ''}
            <div class="gi">
              <div class="gl"><b id="s-bg-dim-lbl">Kegelapan Latar (${Math.round((bg.dim ?? 0.32) * 100)}%)</b><small>Atur kontras agar jam & widget tetap nyaman dibaca</small></div>
              <input type="range" id="s-bg-dim" min="0" max="0.7" step="0.05" value="${bg.dim ?? 0.32}" />
            </div>
            <div class="gi">
              <div class="gl"><b>Efek Cahaya & Bintang 3D (Three.js)</b><small>Partikel cahaya halus melayang di atas background</small></div>
              <button class="switch ${bg.particles !== false ? 'on' : ''}" id="s-bg-part"></button>
            </div>
          </div>

          <div class="group">
            <div class="gi">
              <div class="gl"><b>Tampilan Multi-Monitor</b><small id="s-mon-info">Terdeteksi ${monitorCount} monitor · pilih apakah wallpaper diterapkan ke monitor utama saja atau semua monitor</small></div>
              <div class="chips" id="s-mon">
                <button data-v="primary" class="${(cur.monitorMode || 'primary') === 'primary' ? 'on' : ''}">Utama Saja</button>
                <button data-v="all-clean" class="${cur.monitorMode === 'all-clean' ? 'on' : ''}">Semua (Bersih)</button>
                <button data-v="all-full" class="${cur.monitorMode === 'all-full' ? 'on' : ''}">Semua (Lengkap)</button>
              </div>
            </div>
            <div class="gi">
              <div class="gl"><b>Tanamkan sebagai Live Wallpaper Desktop</b><small>Menempel di belakang semua jendela dan menggantikan ikon desktop Windows</small></div>
              <button class="switch ${cur.embed ? 'on' : ''}" id="s-embed"></button>
            </div>
            <div class="gi">
              <div class="gl"><b>Jalankan Otomatis Saat Windows Menyala</b></div>
              <button class="switch ${cur.autostart ? 'on' : ''}" id="s-auto"></button>
            </div>
            <div class="gi">
              <div class="gl"><b>Kualitas Grafis Three.js</b><small>Tinggi untuk visual terbaik, Hemat untuk baterai laptop</small></div>
              <div class="chips" id="s-qual">
                <button data-v="high" class="${cur.quality === 'high' ? 'on' : ''}">Tinggi</button>
                <button data-v="low" class="${cur.quality === 'low' ? 'on' : ''}">Hemat</button>
              </div>
            </div>
            <div class="gi">
              <div class="gl"><b>Batas FPS Animasi</b><small>Otomatis jeda saat aplikasi lain layar penuh</small></div>
              <div class="chips" id="s-fps">
                ${[24, 30, 60].map((v) => `<button data-v="${v}" class="${cur.fps === v ? 'on' : ''}">${v} FPS</button>`).join('')}
              </div>
            </div>
            <div class="gi">
              <div class="gl"><b>Ikon Desktop Windows Bawaan</b><small>Pulihkan ikon asli Windows jika diperlukan</small></div>
              <button class="btn sm" id="s-restore">Pulihkan Ikon</button>
            </div>
          </div>
        `;
        body.querySelectorAll('#s-bg-grid [data-bg]').forEach((b) => {
          b.onclick = () => {
            const nextMode = b.dataset.bg;
            const prevMode = cur.background?.mode;
            body.querySelectorAll('#s-bg-grid [data-bg]').forEach((x) => x.classList.toggle('on', x === b));
            patch({ background: { mode: nextMode } }, { rerender: nextMode === 'rotate' || prevMode === 'rotate' });
          };
        });
        body.querySelector('#s-bg-pick').onclick = async () => { cur = await window.nur.pickBackground(); renderMain(); };
        body.querySelector('#s-bg-clr')?.addEventListener('click', async () => { cur = await window.nur.clearBackground(); renderMain(); });
        body.querySelector('#s-bg-rot')?.addEventListener('change', (e) => patch({ background: { rotateMinutes: Number(e.target.value) } }));
        body.querySelector('#s-bg-dim').oninput = (e) => {
          const v = Number(e.target.value);
          const lbl = body.querySelector('#s-bg-dim-lbl');
          if (lbl) lbl.textContent = `Kegelapan Latar (${Math.round(v * 100)}%)`;
          clearTimeout(dimTimer);
          dimTimer = setTimeout(() => { dimTimer = null; patch({ background: { dim: v } }); }, 60);
        };
        body.querySelector('#s-bg-part').onclick = (e) => {
          const next = !(cur.background?.particles !== false);
          e.currentTarget.classList.toggle('on', next);
          patch({ background: { particles: next } });
        };
        body.querySelectorAll('#s-mon button').forEach((b) => {
          b.onclick = () => {
            const v = b.dataset.v;
            body.querySelectorAll('#s-mon button').forEach((x) => x.classList.toggle('on', x === b));
            patch({ monitorMode: v });
          };
        });
        body.querySelector('#s-embed').onclick = (e) => {
          const next = !cur.embed;
          e.currentTarget.classList.toggle('on', next);
          patch({ embed: next });
        };
        body.querySelector('#s-auto').onclick = (e) => {
          const next = !cur.autostart;
          e.currentTarget.classList.toggle('on', next);
          patch({ autostart: next });
        };
        body.querySelectorAll('#s-qual button').forEach((b) => {
          b.onclick = () => {
            body.querySelectorAll('#s-qual button').forEach((x) => x.classList.toggle('on', x === b));
            patch({ quality: b.dataset.v });
          };
        });
        body.querySelectorAll('#s-fps button').forEach((b) => {
          b.onclick = () => {
            body.querySelectorAll('#s-fps button').forEach((x) => x.classList.toggle('on', x === b));
            patch({ fps: Number(b.dataset.v) });
          };
        });
        body.querySelector('#s-restore').onclick = () => window.nur.restoreIcons();
      }
    };
    renderMain();
  });
}

/* ======================== Modal Ramadhan Hub ======================== */
const DEFAULT_RAMADHAN_ACTIVITIES = [
  { id: 'sahur', title: 'Sahur & Niat Puasa', desc: 'Makan sahur penuh berkah sebelum Imsak', time: 'Pra-Imsak' },
  { id: 'puasa', title: 'Puasa Ramadhan', desc: 'Menjaga lisan, pandangan, dan amal seharian', time: 'Subuh – Maghrib' },
  { id: 'tilawah', title: 'Tilawah Al-Qur’an (Target 1 Juz)', desc: 'Membaca & tadabbur Al-Qur’an harian', time: 'Harian' },
  { id: 'dzikir', title: 'Dzikir Pagi & Petang', desc: 'Memperbanyak istighfar & shalawat', time: 'Pagi & Sore' },
  { id: 'sedekah', title: 'Sedekah Harian / Berbagi Takjil', desc: 'Bersedekah walau sedikit setiap hari', time: 'Fleksibel' },
  { id: 'tarawih', title: 'Shalat Tarawih & Witir', desc: 'Menghidupkan malam Ramadhan berjamaah/sendiri', time: 'Ba’da Isya' },
  { id: 'qiyam', title: 'Qiyamul Lail / I’tikaf (10 Malam Terakhir)', desc: 'Tahajud, doa Lailatul Qadar, & munajat malam', time: '02:30 – Subuh' },
];

export function openRamadhanModal({ settings, prayer, ramadhanLog, todayKey, onToggleActivity, onAddCustomActivity, onDeleteCustomActivity, onOpenSettings }) {
  const off = settings?.hijriOffset || 0;
  const st0 = getRamadhanStatus(new Date(), off);
  let tab = st0.isLastTen ? 'last10' : st0.inRamadhan ? 'activities' : 'countdown';
  const ram = settings?.ramadhan || {};
  const pad = (n) => String(n).padStart(2, '0');
  const hhmm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  const targetDateStr = st0.nextDate
    ? `${DAYS_ID[st0.nextDate.getDay()]}, ${st0.nextDate.getDate()} ${GREG_MONTHS_ID[st0.nextDate.getMonth()]} ${st0.nextDate.getFullYear()}`
    : '';

  const headline = st0.isLastTen
    ? `10 Malam Terakhir · Ramadhan Hari ke-${st0.day}`
    : st0.inRamadhan
      ? `Ramadhan Mubarak · Hari ke-${st0.day} / 30`
      : `Menuju 1 Ramadhan ${st0.nextYear} H`;

  const subline = st0.isLastTen
    ? (st0.isOddNight ? 'Malam Ganjil — perbanyak doa, i’tikaf, dan raih kemuliaan Lailatul Qadar.' : 'Perkuat ibadah, tilawah, dan qiyamul lail di 10 malam terakhir Ramadhan.')
    : st0.inRamadhan
      ? 'Kelola ibadah harian Ramadhan dan pengingat Sahur, Tilawah, Berbuka, serta Tarawih.'
      : `Perkiraan jatuh pada ${targetDateStr} (dapat dikoreksi ±2 hari di Pengaturan Hijriah).`;

  openBackdrop(`
    <div class="modal ram-hub">
      <div class="ram-hero">
        <div class="ram-hero-top">
          <div>
            <div class="ram-badge">${ICONS.sparkle} ${st0.isLastTen ? 'Lailatul Qadar' : st0.inRamadhan ? 'Bulan Suci Ramadhan' : 'Hitung Mundur Ramadhan'}</div>
            <h2>${escHtml(headline)}</h2>
            <p>${escHtml(subline)}</p>
          </div>
          <button class="icon-btn" data-close>${ICONS.x}</button>
        </div>
        <div class="ram-tabs">
          <button data-rt="countdown" class="${tab === 'countdown' ? 'on' : ''}">${ICONS.clock} Hitung Mundur</button>
          <button data-rt="activities" class="${tab === 'activities' ? 'on' : ''}">${ICONS.checklist} Kegiatan Ramadhan</button>
          <button data-rt="last10" class="${tab === 'last10' ? 'on' : ''}">${ICONS.sparkle} 10 Malam Terakhir</button>
        </div>
      </div>
      <div class="modal-b" id="ram-body" style="padding-top:1rem"></div>
      <div class="modal-f">
        <button class="btn sm" id="ram-open-set">${ICONS.settings} Atur Jadwal Pengingat</button>
        <div class="r"><button class="btn primary sm" data-close>Tutup</button></div>
      </div>
    </div>
  `, (el) => {
    el.querySelectorAll('[data-close]').forEach((b) => b.onclick = closeModal);
    el.querySelector('#ram-open-set').onclick = () => { closeModal(); onOpenSettings(); };
    el.querySelectorAll('.ram-tabs [data-rt]').forEach((b) => {
      b.onclick = () => {
        tab = b.dataset.rt;
        el.querySelectorAll('.ram-tabs [data-rt]').forEach((x) => x.classList.toggle('on', x === b));
        renderTab();
      };
    });

    let cdTimer = null;
    modalCleanup = () => { if (cdTimer) clearInterval(cdTimer); };

    function renderTab() {
      if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
      const body = el.querySelector('#ram-body');

      if (tab === 'countdown') {
        const cur = getRamadhanStatus(new Date(), off);
        const imsakStr = prayer?.today?.imsak ? hhmm(prayer.today.imsak) : '04:00';
        const maghribStr = prayer?.today?.maghrib ? hhmm(prayer.today.maghrib) : '18:00';
        const isyaStr = prayer?.today?.isya ? hhmm(prayer.today.isya) : '19:15';

        body.innerHTML = `
          <div class="ram-cd">
            <div class="ram-cd-box"><div class="num" id="rcd-d">${cur.countdown.days}</div><div class="unit">Hari</div></div>
            <div class="ram-cd-box"><div class="num" id="rcd-h">${pad(cur.countdown.hours)}</div><div class="unit">Jam</div></div>
            <div class="ram-cd-box"><div class="num" id="rcd-m">${pad(cur.countdown.minutes)}</div><div class="unit">Menit</div></div>
            <div class="ram-cd-box"><div class="num" id="rcd-s">${pad(cur.countdown.seconds)}</div><div class="unit">Detik</div></div>
          </div>
          <div class="lbl" style="margin-top:.3rem">Jadwal Pengingat Otomatis Selama Ramadhan</div>
          <div class="ram-sched">
            <div class="ram-sched-item"><div class="ri">${ICONS.moon}</div><div><b>Pengingat Sahur</b><small>${ram.sahurBeforeImsak || 45} mnt sebelum Imsak (${imsakStr})</small></div></div>
            <div class="ram-sched-item"><div class="ri">${ICONS.sparkle}</div><div><b>Tilawah Al-Qur’an</b><small>Setiap hari pukul ${escHtml(ram.tilawahTime || '06:30')}</small></div></div>
            <div class="ram-sched-item"><div class="ri">${ICONS.sunset}</div><div><b>Persiapan Berbuka</b><small>${ram.iftarBeforeMaghrib || 15} mnt sebelum Maghrib (${maghribStr})</small></div></div>
            <div class="ram-sched-item"><div class="ri">${ICONS.mosque}</div><div><b>Tarawih & Witir</b><small>${ram.tarawihAfterIsya || 15} mnt setelah Isya (${isyaStr})</small></div></div>
          </div>
          <div class="note-box">
            <b>Doa Menyambut Ramadhan:</b> “Ya Allah, berkahilah kami di bulan Rajab dan Sya’ban, serta sampaikanlah umur kami hingga bulan Ramadhan.”
          </div>
        `;
        cdTimer = setInterval(() => {
          const s = getRamadhanStatus(new Date(), off).countdown;
          const d = body.querySelector('#rcd-d'); if (!d) return;
          d.textContent = String(s.days);
          body.querySelector('#rcd-h').textContent = pad(s.hours);
          body.querySelector('#rcd-m').textContent = pad(s.minutes);
          body.querySelector('#rcd-s').textContent = pad(s.seconds);
        }, 1000);
      }

      else if (tab === 'activities') {
        const custom = settings?.ramadhan?.customActivities || [];
        const all = [...DEFAULT_RAMADHAN_ACTIVITIES, ...custom];
        const doneMap = (ramadhanLog && ramadhanLog[todayKey]) || {};
        const doneCount = all.filter((a) => doneMap[a.id]).length;
        const pct = all.length ? Math.round((doneCount / all.length) * 100) : 0;

        body.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="lbl">Target Ibadah Harian Ramadhan</span>
            <span style="font-size:.82rem;font-weight:700;color:var(--accent)">${doneCount}/${all.length} selesai (${pct}%)</span>
          </div>
          <div class="td-progress" style="margin:0"><i style="width:${pct}%"></i></div>
          <form class="td-add" id="ram-add-form" style="margin:0">
            <input type="text" id="ram-add-inp" placeholder="Tambah kegiatan Ramadhan sendiri (mis. Kajian Subuh, Hafalan)…" autocomplete="off" />
            <button type="submit" class="icon-btn primary" title="Tambah">${ICONS.plus}</button>
          </form>
          <div class="ram-act-list">
            ${all.map((a) => `
              <div class="ram-act ${doneMap[a.id] ? 'done' : ''}" data-aid="${a.id}">
                <button class="ck" data-ck="${a.id}">${ICONS.check}</button>
                <div class="tx"><b>${escHtml(a.title)}</b>${a.desc ? `<small>${escHtml(a.desc)}</small>` : ''}</div>
                <span class="tm">${escHtml(a.time || 'Harian')}</span>
                ${a.custom ? `<button class="icon-btn" data-del="${a.id}" title="Hapus">${ICONS.x}</button>` : '<span></span>'}
              </div>
            `).join('')}
          </div>
        `;
        body.querySelector('#ram-add-form').onsubmit = async (e) => {
          e.preventDefault();
          const title = body.querySelector('#ram-add-inp').value.trim();
          if (!title) return;
          await onAddCustomActivity(title);
          renderTab();
        };
        body.querySelectorAll('[data-ck]').forEach((b) => {
          b.onclick = async () => {
            await onToggleActivity(b.dataset.ck);
            renderTab();
          };
        });
        body.querySelectorAll('[data-del]').forEach((b) => {
          b.onclick = async () => {
            await onDeleteCustomActivity(b.dataset.del);
            renderTab();
          };
        });
      }

      else if (tab === 'last10') {
        const cur = getRamadhanStatus(new Date(), off);
        const nights = Array.from({ length: 10 }, (_, i) => 21 + i);
        body.innerHTML = `
          <div class="l10-banner">
            <div class="ar" lang="ar">اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي</div>
            <div class="tr">“Ya Allah, sesungguhnya Engkau Maha Pemaaf dan menyukai pemaafan, maka maafkanlah aku.”</div>
            <div class="src">Doa Lailatul Qadar · HR. Tirmidzi no. 3513 (Shahih)</div>
          </div>
          <div class="lbl" style="margin-top:.2rem">Pelacak 10 Malam Terakhir Ramadhan (Malam Ganjil Ditandai Emas)</div>
          <div class="l10-grid">
            ${nights.map((n) => {
              const odd = n % 2 === 1;
              const isNow = cur.inRamadhan && cur.day === n;
              return `
                <div class="l10-night ${odd ? 'odd' : ''} ${isNow ? 'now' : ''}">
                  <div class="n">${n}</div>
                  <div class="tag-s">${odd ? '★ Ganjil' : 'Genap'}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="ram-sched">
            <div class="ram-sched-item"><div class="ri">${ICONS.mosque}</div><div><b>I’tikaf & Qiyamul Lail</b><small>Pengingat otomatis pukul 02:30 setiap malam 21–30</small></div></div>
            <div class="ram-sched-item"><div class="ri">${ICONS.sparkle}</div><div><b>Pengingat Malam Ganjil</b><small>Notifikasi khusus ba’da Maghrib di malam 21, 23, 25, 27, 29</small></div></div>
          </div>
        `;
      }
    }
    renderTab();
  });
}

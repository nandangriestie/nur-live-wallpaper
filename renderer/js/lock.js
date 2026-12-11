/**
 * Layar kunci 15 menit saat adzan & waktu shalat.
 * Menampilkan latar Three.js tenang, hitung mundur, pemutaran adzan, dan opsi buka darurat (tahan 5 dtk).
 */
import * as THREE from '../../node_modules/three/build/three.module.js';
import { adzanPlayer } from './adzan.js';

const pad = (n) => String(n).padStart(2, '0');
const isPrimary = new URLSearchParams(location.search).get('primary') !== '0';

// Three.js latar malam tenang + mandala emas
function initScene() {
  const canvas = document.getElementById('lock-bg');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 14;

  // Mandala emas berputar pelan
  const group = new THREE.Group();
  const m1 = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.22 });
  const m2 = new THREE.LineBasicMaterial({ color: 0x7ef0cf, transparent: true, opacity: 0.16 });

  const sq = (r, rot, mat) => {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
  };
  const ring = (r, mat) => {
    const pts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
  };

  const g1 = new THREE.Group();
  g1.add(sq(6.2, 0, m1), sq(6.2, Math.PI / 4, m1), ring(6.2, m2));
  const g2 = new THREE.Group();
  g2.add(sq(4.4, Math.PI / 8, m2), sq(4.4, Math.PI / 8 + Math.PI / 4, m2), ring(4.4, m1));
  group.add(g1, g2);
  group.position.z = -3;
  scene.add(group);

  // Partikel cahaya tenang
  const N = 160;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 16;
    pos[i * 3 + 2] = -2 - Math.random() * 10;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffe4aa, size: 0.12, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending }));
  scene.add(pts);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let last = 0, t = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (now - last < 33) return;
    last = now; t += 0.033;
    g1.rotation.z = t * 0.04;
    g2.rotation.z = -t * 0.06;
    const arr = pGeo.attributes.position.array;
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] += 0.008;
      if (arr[i] > 8) arr[i] = -8;
    }
    pGeo.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }
  loop(0);
}

async function init() {
  initScene();
  const info = await window.nur.lockInfo();
  if (!info) return;

  document.getElementById('loc-badge').textContent = `🕌 ${info.location || 'Wilayah Anda'} · Adzan ${info.time}${info.test ? ' (Mode Uji)' : ''}`;
  document.getElementById('pr-title').textContent = `Waktu Shalat ${info.label}`;

  const endDate = new Date(info.end);
  document.getElementById('rem-end').textContent = `Normal pukul ${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`;

  const circ = 2 * Math.PI * 106;
  const fg = document.getElementById('ring-fg');
  fg.style.strokeDasharray = String(circ);
  const total = Math.max(1000, info.end - info.start);

  const tick = () => {
    const rem = Math.max(0, info.end - Date.now());
    const sec = Math.ceil(rem / 1000);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    document.getElementById('rem-time').textContent = `${pad(m)}:${pad(s)}`;
    fg.style.strokeDashoffset = String(circ * (1 - rem / total));
  };
  tick();
  setInterval(tick, 250);

  // Putar adzan di monitor utama
  if (isPrimary && info.playAdzan) {
    const pill = document.getElementById('audio-pill');
    adzanPlayer.onState = (playing) => { pill.hidden = !playing; };
    adzanPlayer.play({ prayer: info.prayer, volume: info.volume ?? 0.85 });
    document.getElementById('btn-mute').onclick = () => adzanPlayer.stop();
  }

  // Tombol buka darurat (tahan 5 detik — atau 2 detik di mode uji)
  if (info.emergency || info.test) {
    const wrap = document.getElementById('emg-wrap');
    const btn = document.getElementById('emg-btn');
    const fill = document.getElementById('emg-fill');
    const txt = document.getElementById('emg-text');
    const holdMs = info.test ? 2000 : 5000;
    wrap.hidden = false;
    txt.textContent = info.test ? 'Tahan 2 detik untuk tutup uji coba' : 'Tahan 5 detik untuk buka darurat';

    let timer = null, startAt = 0;
    const cancel = () => {
      clearInterval(timer); timer = null;
      fill.style.width = '0%';
    };
    btn.addEventListener('pointerdown', () => {
      startAt = Date.now();
      timer = setInterval(() => {
        const p = Math.min(1, (Date.now() - startAt) / holdMs);
        fill.style.width = (p * 100) + '%';
        if (p >= 1) { cancel(); adzanPlayer.stop(); window.nur.emergencyUnlock(); }
      }, 50);
    });
    btn.addEventListener('pointerup', cancel);
    btn.addEventListener('pointerleave', cancel);
    btn.addEventListener('pointercancel', cancel);
  }
}

init();

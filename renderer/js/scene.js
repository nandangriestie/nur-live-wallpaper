/**
 * Latar 3D Three.js dinamis yang berubah suasana mengikuti waktu shalat:
 *  - Fajar / Subuh   : langit nila dalam + semburat jingga lembut + bintang meredup
 *  - Duha / Pagi     : biru cerah hangat + sinar keemasan
 *  - Dzuhur / Siang  : biru kristal tenang + aurora awan halus
 *  - Ashar / Sore    : gradasi amber-karamel hangat
 *  - Maghrib / Senja : lembayung merah-ungu dramatis + bintang mulai muncul
 *  - Isya / Malam    : langit malam safir + aurora zamrud + bulan sabit 3D + bintang berkelip
 *
 * Dilengkapi ornamen bintang 8 sudut Islami (Rub el Hizb) tipis bercahaya di kedalaman,
 * gelombang cahaya sutra (shader GLSL), partikel cahaya (Nur), paralaks mouse,
 * pembatasan FPS, dan jeda otomatis saat tertutup aplikasi lain.
 */
import * as THREE from '../../node_modules/three/build/three.module.js';

const PALETTES = {
  subuh:   { top: '#08122b', mid: '#1f2b5e', bot: '#6e4c78', a1: '#7ef0cf', a2: '#ff9e7a', star: 0.72, moon: 0.55 },
  duha:    { top: '#0e3468', mid: '#2366a8', bot: '#e0a96d', a1: '#ffe099', a2: '#78d8ff', star: 0.12, moon: 0.05 },
  dzuhur:  { top: '#0a2f66', mid: '#18599e', bot: '#4697c4', a1: '#8ef5e4', a2: '#a8d5ff', star: 0.05, moon: 0.00 },
  ashar:   { top: '#132854', mid: '#3a4b82', bot: '#c97b54', a1: '#ffd27a', a2: '#ff9b70', star: 0.22, moon: 0.12 },
  maghrib: { top: '#0c102b', mid: '#482357', bot: '#c7524a', a1: '#ff9068', a2: '#c084fc', star: 0.62, moon: 0.75 },
  isya:    { top: '#040817', mid: '#0d193d', bot: '#152b54', a1: '#5ef2c8', a2: '#7f8cff', star: 1.00, moon: 1.00 },
};

const SKY_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.999, 1.0);
  }
`;

const SKY_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uBot;
  uniform vec3 uA1;
  uniform vec3 uA2;
  uniform vec2 uMouse;

  // Simplex-like value noise
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = rot * p * 2.02; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float y = clamp(uv.y, 0.0, 1.0);
    // Gradasi langit 3-stop
    vec3 col = y < 0.45
      ? mix(uBot, uMid, smoothstep(0.0, 0.45, y))
      : mix(uMid, uTop, smoothstep(0.45, 1.0, y));

    // Pita aurora sutra dinamis
    vec2 p = (uv - 0.5) * vec2(2.2, 1.4) + uMouse * 0.08;
    float w1 = sin(p.x * 2.3 + uTime * 0.16 + fbm(p * 1.4 + uTime * 0.05) * 3.0);
    float band1 = exp(-pow((p.y - 0.12 - w1 * 0.22) * 3.4, 2.0));
    float w2 = cos(p.x * 1.8 - uTime * 0.12 + fbm(p * 1.8 - uTime * 0.04) * 2.6);
    float band2 = exp(-pow((p.y + 0.08 - w2 * 0.26) * 2.8, 2.0));

    float mist = fbm(uv * vec2(3.5, 2.2) + vec2(uTime * 0.025, -uTime * 0.01));
    col += uA1 * band1 * (0.22 + 0.18 * mist);
    col += uA2 * band2 * (0.18 + 0.16 * mist);

    // Pendar halus di tengah atas (belakang jam)
    float glow = exp(-length((uv - vec2(0.47, 0.64)) * vec2(1.4, 1.8)) * 2.2);
    col += mix(uA1, uA2, 0.5) * glow * 0.14;

    // Vignette sinematik
    float vig = 1.0 - smoothstep(0.45, 1.35, length((uv - 0.5) * vec2(1.3, 1.1)));
    col *= mix(0.72, 1.04, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PHOTO_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform vec2 uSizeA;
  uniform vec2 uSizeB;
  uniform vec2 uScreen;
  uniform float uMix;
  uniform float uAlpha;
  uniform float uDim;
  uniform vec2 uMouse;
  uniform float uTime;

  vec2 coverUv(vec2 uv, vec2 imgSize, vec2 scr) {
    float sa = scr.x / max(1.0, scr.y);
    float ia = imgSize.x / max(1.0, imgSize.y);
    vec2 scale = sa > ia ? vec2(1.0, ia / sa) : vec2(sa / ia, 1.0);
    // sedikit zoom 1.05x agar gerak paralaks tidak memperlihatkan tepi
    vec2 c = (uv - 0.5) * scale / 1.055 + 0.5;
    c += vec2(-uMouse.x * 0.014, -uMouse.y * 0.010);
    c += vec2(sin(uTime * 0.12) * 0.004, cos(uTime * 0.09) * 0.003);
    return clamp(c, 0.001, 0.999);
  }

  void main() {
    if (uAlpha <= 0.002) discard;
    vec4 ca = texture2D(uTexA, coverUv(vUv, uSizeA, uScreen));
    vec4 cb = texture2D(uTexB, coverUv(vUv, uSizeB, uScreen));
    vec3 col = mix(ca.rgb, cb.rgb, uMix);
    // Vignette & gelap halus agar jam & widget tetap terbaca jelas
    float vig = 1.0 - smoothstep(0.45, 1.38, length((vUv - 0.5) * vec2(1.25, 1.1)));
    col *= mix(0.72, 1.02, vig);
    col = mix(col, vec3(0.02, 0.04, 0.10), clamp(uDim, 0.0, 0.8));
    gl_FragColor = vec4(col, uAlpha);
  }
`;

export class WallpaperScene {
  constructor(canvas, { quality = 'high', fps = 24 } = {}) {
    this.canvas = canvas;
    this.quality = quality;
    this.fps = fps;
    this.paused = false;
    this.period = 'isya';
    this.mouse = new THREE.Vector2(0, 0);
    this.targetMouse = new THREE.Vector2(0, 0);
    this.lastFrame = 0;
    this.elapsed = 0;
    this.raf = null;

    this.cur = {
      top: new THREE.Color(PALETTES.isya.top),
      mid: new THREE.Color(PALETTES.isya.mid),
      bot: new THREE.Color(PALETTES.isya.bot),
      a1: new THREE.Color(PALETTES.isya.a1),
      a2: new THREE.Color(PALETTES.isya.a2),
      star: 1,
      moon: 1,
    };
    this.dst = { ...PALETTES.isya };
    this.dstColors = {
      top: new THREE.Color(PALETTES.isya.top),
      mid: new THREE.Color(PALETTES.isya.mid),
      bot: new THREE.Color(PALETTES.isya.bot),
      a1: new THREE.Color(PALETTES.isya.a1),
      a2: new THREE.Color(PALETTES.isya.a2),
    };

    this._init();
  }

  _init() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: false, alpha: false, depth: false, stencil: false,
      preserveDrawingBuffer: false, powerPreference: 'default',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    this.renderer.setPixelRatio(this.quality === 'high' ? dpr : 0.75);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.set(0, 0, 14);

    // 1. Langit & aurora shader fullscreen
    this.skyUniforms = {
      uTime: { value: 0 },
      uTop: { value: this.cur.top.clone() },
      uMid: { value: this.cur.mid.clone() },
      uBot: { value: this.cur.bot.clone() },
      uA1: { value: this.cur.a1.clone() },
      uA2: { value: this.cur.a2.clone() },
      uMouse: { value: new THREE.Vector2(0, 0) },
    };
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: this.skyUniforms, depthWrite: false, depthTest: false })
    );
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.sky = sky;
    this.scene.add(sky);

    // 1b. Lapisan foto masjid / background custom dengan crossfade & paralaks 3D
    const dummyTex = new THREE.DataTexture(new Uint8Array([8, 14, 30, 255]), 1, 1);
    dummyTex.needsUpdate = true;
    this._dummyTex = dummyTex;
    this.photoUniforms = {
      uTexA: { value: dummyTex },
      uTexB: { value: dummyTex },
      uSizeA: { value: new THREE.Vector2(16, 9) },
      uSizeB: { value: new THREE.Vector2(16, 9) },
      uScreen: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uMix: { value: 1 },
      uAlpha: { value: 0 },
      uDim: { value: 0.32 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
    };
    this.photoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT, fragmentShader: PHOTO_FRAG, uniforms: this.photoUniforms,
        transparent: true, depthWrite: false, depthTest: false,
      })
    );
    this.photoMesh.frustumCulled = false;
    this.photoMesh.renderOrder = -9;
    this.scene.add(this.photoMesh);
    this.photoTargetAlpha = 0;
    this.photoMix = 1;
    this._photoUrl = '';
    this._texLoader = new THREE.TextureLoader();
    this._showParticles = true;

    // 2. Bintang berkelip
    const starCount = this.quality === 'high' ? 280 : 140;
    const starPos = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starPhase = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 44;
      starPos[i * 3 + 1] = (Math.random() - 0.35) * 26;
      starPos[i * 3 + 2] = -6 - Math.random() * 24;
      starSize[i] = 1.2 + Math.random() * 2.6;
      starPhase[i] = Math.random() * Math.PI * 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
    this.starMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uRatio: { value: this.renderer.getPixelRatio() } },
      vertexShader: `
        attribute float aSize; attribute float aPhase;
        uniform float uTime; uniform float uRatio;
        varying float vTwinkle;
        void main() {
          vTwinkle = 0.45 + 0.55 * sin(uTime * 1.4 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uRatio * (24.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity; varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float a = pow(1.0 - d, 2.4) * vTwinkle * uOpacity;
          gl_FragColor = vec4(0.92, 0.96, 1.0, a);
        }
      `,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.stars);

    // 3. Geometri suci Islami (Rub el Hizb / bintang 8 sudut melayang halus)
    this.mandala = new THREE.Group();
    this.mandala.position.set(-0.6, 0.6, -4.5);
    const lineMat1 = new THREE.LineBasicMaterial({ color: 0xffd88a, transparent: true, opacity: 0.14 });
    const lineMat2 = new THREE.LineBasicMaterial({ color: 0x7ef0cf, transparent: true, opacity: 0.12 });

    const makeSquare = (r, rot, mat) => {
      const pts = [];
      for (let i = 0; i <= 4; i++) {
        const a = rot + (i * Math.PI) / 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
      }
      return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
    };
    const makeRing = (r, segs, mat) => {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
      }
      return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
    };

    this.mandalaOuter = new THREE.Group();
    this.mandalaOuter.add(makeSquare(5.4, 0, lineMat1));
    this.mandalaOuter.add(makeSquare(5.4, Math.PI / 4, lineMat1));
    this.mandalaOuter.add(makeRing(5.4, 96, lineMat2));
    this.mandala.add(this.mandalaOuter);

    this.mandalaInner = new THREE.Group();
    this.mandalaInner.add(makeSquare(3.75, Math.PI / 8, lineMat2));
    this.mandalaInner.add(makeSquare(3.75, Math.PI / 8 + Math.PI / 4, lineMat2));
    this.mandalaInner.add(makeRing(3.75, 72, lineMat1));
    this.mandala.add(this.mandalaInner);
    this.scene.add(this.mandala);

    // 4. Bulan sabit 3D lembut (kanan atas area hero)
    this.moonGroup = new THREE.Group();
    this.moonGroup.position.set(-4.8, 3.6, -5);
    const moonCanvas = document.createElement('canvas');
    moonCanvas.width = 96; moonCanvas.height = 96;
    const mc = moonCanvas.getContext('2d');
    const grd = mc.createRadialGradient(48, 48, 4, 48, 48, 45);
    grd.addColorStop(0, 'rgba(255, 224, 150, 0.45)');
    grd.addColorStop(0.5, 'rgba(255, 210, 120, 0.12)');
    grd.addColorStop(1, 'rgba(255, 210, 120, 0)');
    mc.fillStyle = grd; mc.fillRect(0, 0, 96, 96);
    // sabit
    mc.save();
    mc.beginPath(); mc.arc(48, 48, 19.5, 0, Math.PI * 2); mc.fillStyle = '#fff3cf'; mc.fill();
    mc.globalCompositeOperation = 'destination-out';
    mc.beginPath(); mc.arc(55, 44, 17, 0, Math.PI * 2); mc.fill();
    mc.restore();
    this.moonMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(moonCanvas), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const moonSprite = new THREE.Sprite(this.moonMat);
    moonSprite.scale.set(4.2, 4.2, 1);
    this.moonGroup.add(moonSprite);
    this.scene.add(this.moonGroup);

    // 5. Partikel cahaya melayang (Nur motes)
    const moteCount = this.quality === 'high' ? 45 : 22;
    const motePos = new Float32Array(moteCount * 3);
    const moteVel = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 24;
      motePos[i * 3 + 1] = (Math.random() - 0.5) * 14;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 8;
      moteVel[i * 3] = (Math.random() - 0.5) * 0.008;
      moteVel[i * 3 + 1] = 0.006 + Math.random() * 0.012;
      moteVel[i * 3 + 2] = (Math.random() - 0.5) * 0.004;
    }
    this.moteVel = moteVel;
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteTex = (() => {
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      const g = c.getContext('2d');
      const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      r.addColorStop(0, 'rgba(255,244,210,1)');
      r.addColorStop(0.35, 'rgba(126,240,207,0.55)');
      r.addColorStop(1, 'rgba(126,240,207,0)');
      g.fillStyle = r; g.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    })();
    this.moteMat = new THREE.PointsMaterial({
      size: 0.42, map: moteTex, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.motes = new THREE.Points(moteGeo, this.moteMat);
    this.scene.add(this.motes);

    // 6. Gelombang cahaya 3D bawah (ribbon mesh subtle)
    const ribGeo = new THREE.PlaneGeometry(34, 10, 24, 8);
    this.ribBase = Float32Array.from(ribGeo.attributes.position.array);
    this.ribMat = new THREE.MeshBasicMaterial({
      color: 0x7ef0cf, wireframe: true, transparent: true, opacity: 0.055,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.ribbon = new THREE.Mesh(ribGeo, this.ribMat);
    this.ribbon.rotation.x = -Math.PI * 0.36;
    this.ribbon.position.set(0, -5.6, -3);
    this.scene.add(this.ribbon);

    // Events
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => {
      this.targetMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.targetMouse.y = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });

    this._loop(0);
  }

  setPeriod(period) {
    if (!PALETTES[period] || this.period === period) return;
    this.period = period;
    this.dst = PALETTES[period];
    this.dstColors.top.set(this.dst.top);
    this.dstColors.mid.set(this.dst.mid);
    this.dstColors.bot.set(this.dst.bot);
    this.dstColors.a1.set(this.dst.a1);
    this.dstColors.a2.set(this.dst.a2);
  }

  setOptions({ fps, quality }) {
    if (fps) this.fps = fps;
    if (quality && quality !== this.quality) {
      this.quality = quality;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      this.renderer.setPixelRatio(quality === 'high' ? dpr : 0.75);
      this.starMat.uniforms.uRatio.value = this.renderer.getPixelRatio();
      this.renderOnce();
    }
  }

  setPaused(p) {
    this.paused = !!p;
    document.body.classList.toggle('paused', this.paused);
  }

  renderOnce() {
    if (!this.renderer || !this.scene || !this.camera) return;
    if (this.sky) this.sky.visible = this.photoUniforms.uAlpha.value < 0.999;
    this.renderer.render(this.scene, this.camera);
  }

  setBackground({ url = '', dim = 0.32, particles = true } = {}) {
    this.photoUniforms.uDim.value = Math.max(0, Math.min(0.75, Number(dim) || 0));
    this._showParticles = particles !== false;
    const photoMode = !!url;
    this.mandala.visible = !photoMode;
    this.moonGroup.visible = !photoMode;
    this.ribbon.visible = !photoMode;
    this.stars.visible = this._showParticles;
    this.motes.visible = this._showParticles;

    if (!photoMode) {
      this._photoUrl = '';
      this.photoTargetAlpha = 0;
      if (this.sky) this.sky.visible = true;
      if (this.paused) {
        this.photoUniforms.uAlpha.value = 0;
        this.renderOnce();
      }
      return;
    }
    if (url === this._photoUrl) {
      this.photoTargetAlpha = 1;
      this.renderOnce();
      return;
    }
    this._photoUrl = url;
    this._texLoader.load(url, (tex) => {
      if (this._photoUrl !== url) { tex.dispose(); return; }
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      const oldA = this.photoUniforms.uTexA.value;
      const oldB = this.photoUniforms.uTexB.value;
      if (oldA && oldA !== this._dummyTex && oldA !== oldB) oldA.dispose();
      this.photoUniforms.uTexA.value = oldB;
      this.photoUniforms.uSizeA.value.copy(this.photoUniforms.uSizeB.value);
      this.photoUniforms.uTexB.value = tex;
      const img = tex.image;
      this.photoUniforms.uSizeB.value.set(img?.width || 16, img?.height || 9);
      this.photoMix = oldB === this._dummyTex ? 1 : 0;
      this.photoUniforms.uMix.value = this.photoMix;
      this.photoTargetAlpha = 1;
      if (this.paused) {
        this.photoMix = 1;
        this.photoUniforms.uMix.value = 1;
        this.photoUniforms.uAlpha.value = 1;
        this.renderOnce();
      }
    }, undefined, () => {
      this.photoTargetAlpha = 0;
      if (this.sky) this.sky.visible = true;
    });
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.photoUniforms.uScreen.value.set(w, h);
    this.renderOnce();
  }

  _loop(now) {
    this.raf = requestAnimationFrame((t) => this._loop(t));
    if (this.paused) return;
    const minDelta = 1000 / Math.max(10, Math.min(60, this.fps || 30));
    const dtMs = now - this.lastFrame;
    if (dtMs < minDelta - 1) return;
    this.lastFrame = now;
    const dt = Math.min(dtMs / 1000, 0.1);
    this.elapsed += dt;
    const t = this.elapsed;

    // Transisi warna halus sesuai waktu shalat (tanpa alokasi objek baru)
    const lerp = Math.min(1, dt * 1.2);
    this.cur.top.lerp(this.dstColors.top, lerp);
    this.cur.mid.lerp(this.dstColors.mid, lerp);
    this.cur.bot.lerp(this.dstColors.bot, lerp);
    this.cur.a1.lerp(this.dstColors.a1, lerp);
    this.cur.a2.lerp(this.dstColors.a2, lerp);
    this.cur.star += (this.dst.star - this.cur.star) * lerp;
    this.cur.moon += (this.dst.moon - this.cur.moon) * lerp;

    this.mouse.lerp(this.targetMouse, Math.min(1, dt * 3));

    // Transisi halus crossfade & alpha foto background
    const curAlpha = this.photoUniforms.uAlpha.value;
    if (Math.abs(curAlpha - this.photoTargetAlpha) > 0.001) {
      this.photoUniforms.uAlpha.value = curAlpha + (this.photoTargetAlpha - curAlpha) * Math.min(1, dt * 2.4);
    } else if (curAlpha !== this.photoTargetAlpha) {
      this.photoUniforms.uAlpha.value = this.photoTargetAlpha;
    }
    if (this.photoMix < 1) {
      this.photoMix = Math.min(1, this.photoMix + dt * 1.1);
      this.photoUniforms.uMix.value = this.photoMix;
    }
    this.photoUniforms.uMouse.value.copy(this.mouse);
    this.photoUniforms.uTime.value = t;

    // Matikan shader aurora penuh ketika foto background sudah opaque 100% (hemat GPU signifikan)
    const skyNeeded = this.photoUniforms.uAlpha.value < 0.999;
    if (this.sky) this.sky.visible = skyNeeded;
    if (skyNeeded) {
      this.skyUniforms.uTime.value = t;
      this.skyUniforms.uTop.value.copy(this.cur.top);
      this.skyUniforms.uMid.value.copy(this.cur.mid);
      this.skyUniforms.uBot.value.copy(this.cur.bot);
      this.skyUniforms.uA1.value.copy(this.cur.a1);
      this.skyUniforms.uA2.value.copy(this.cur.a2);
      this.skyUniforms.uMouse.value.copy(this.mouse);
    }

    if (this.stars.visible) {
      this.starMat.uniforms.uTime.value = t;
      this.starMat.uniforms.uOpacity.value = this.photoTargetAlpha > 0.5 ? 0.45 : this.cur.star;
      this.stars.rotation.z = t * 0.004;
    }

    if (this.mandala.visible) {
      this.mandalaOuter.rotation.z = t * 0.035;
      this.mandalaInner.rotation.z = -t * 0.05;
      this.mandala.position.x = -0.6 + this.mouse.x * 0.35;
      this.mandala.position.y = 0.6 + this.mouse.y * 0.25 + Math.sin(t * 0.4) * 0.15;
    }

    if (this.moonGroup.visible) {
      this.moonMat.opacity = this.cur.moon * 0.92;
      this.moonGroup.position.y = 3.6 + Math.sin(t * 0.35) * 0.18 + this.mouse.y * 0.2;
      this.moonGroup.position.x = -4.8 + this.mouse.x * 0.22;
    }

    // Gerak partikel nur (hanya hitung & upload ke GPU bila aktif)
    if (this.motes.visible) {
      const pos = this.motes.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] += this.moteVel[i] + Math.sin(t * 0.5 + i) * 0.002;
        pos[i + 1] += this.moteVel[i + 1];
        pos[i + 2] += this.moteVel[i + 2];
        if (pos[i + 1] > 8) { pos[i + 1] = -8; pos[i] = (Math.random() - 0.5) * 24; }
      }
      this.motes.geometry.attributes.position.needsUpdate = true;
    }

    // Gelombang ribbon bawah (hanya hitung & upload ke GPU bila aktif)
    if (this.ribbon.visible) {
      const rp = this.ribbon.geometry.attributes.position.array;
      for (let i = 0; i < rp.length; i += 3) {
        const bx = this.ribBase[i], by = this.ribBase[i + 1];
        rp[i + 2] = Math.sin(bx * 0.32 + t * 0.6) * 0.55 + Math.cos(by * 0.45 + t * 0.45) * 0.4;
      }
      this.ribbon.geometry.attributes.position.needsUpdate = true;
      this.ribMat.color.copy(this.cur.a1);
    }

    // Kamera paralaks halus
    this.camera.position.x = this.mouse.x * 0.45;
    this.camera.position.y = this.mouse.y * 0.3;
    this.camera.lookAt(0, 0, -2);

    this.renderer.render(this.scene, this.camera);
  }
}

/**
 * Renderer ikon gaya macOS Sonoma / Sequoia (squircle glossy, kedalaman lembut,
 * serta ikon vektor khusus untuk aplikasi & folder populer).
 */

const MAC_SVGS = {
  finder: `<svg viewBox="0 0 120 120">
    <defs>
      <linearGradient id="fbg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#60c2ff"/><stop offset="100%" stop-color="#1c74f6"/></linearGradient>
      <linearGradient id="fbg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8fbff"/><stop offset="100%" stop-color="#d8e3f5"/></linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#fbg1)"/>
    <path d="M62 0H120V120H54C56 96 60 76 66 64H52C54 44 59 18 62 0Z" fill="url(#fbg2)"/>
    <path d="M62 0C59 18 54 44 52 64H66C60 76 56 96 54 120" fill="none" stroke="rgba(16,40,90,.18)" stroke-width="2.5"/>
    <rect x="34" y="36" width="7.5" height="18" rx="3.75" fill="#172748"/>
    <rect x="78" y="36" width="7.5" height="18" rx="3.75" fill="#172748"/>
    <path d="M32 76C44 92 76 92 88 76" fill="none" stroke="#172748" stroke-width="6.5" stroke-linecap="round"/>
  </svg>`,

  folder: `<svg viewBox="0 0 120 120">
    <defs>
      <linearGradient id="flBack" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6ccbff"/><stop offset="100%" stop-color="#2b8be8"/></linearGradient>
      <linearGradient id="flFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8ad9ff"/><stop offset="45%" stop-color="#56b8ff"/><stop offset="100%" stop-color="#2989ea"/></linearGradient>
    </defs>
    <path d="M12 31C12 24.4 17.4 19 24 19H46C50.4 19 54 21.5 56.5 25L60 30H96C102.6 30 108 35.4 108 42V93C108 99.6 102.6 105 96 105H24C17.4 105 12 99.6 12 93V31Z" fill="url(#flBack)"/>
    <rect x="12" y="38" width="96" height="67" rx="12" fill="url(#flFront)"/>
    <rect x="12" y="38" width="96" height="3" rx="1.5" fill="rgba(255,255,255,.45)"/>
    <rect x="12" y="96" width="96" height="9" rx="4.5" fill="rgba(0,45,110,.12)"/>
  </svg>`,

  'folder-app': `<svg viewBox="0 0 120 120">
    <defs>
      <linearGradient id="faBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#53c7ff"/><stop offset="100%" stop-color="#1966e6"/></linearGradient>
      <linearGradient id="faF" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#d7ecff"/></linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#faBg)"/>
    <path d="M24 38C24 33 28 29 33 29H49L56 37H87C92 37 96 41 96 46V82C96 87 92 91 87 91H33C28 91 24 87 24 82V38Z" fill="url(#faF)"/>
    <rect x="24" y="45" width="72" height="46" rx="9" fill="#ffffff" fill-opacity=".86"/>
  </svg>`,

  settings: `<svg viewBox="0 0 120 120">
    <defs>
      <linearGradient id="sgBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#cfd5df"/><stop offset="100%" stop-color="#7c8594"/></linearGradient>
      <linearGradient id="sgIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4d5563"/><stop offset="100%" stop-color="#272c36"/></linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#sgBg)"/>
    <g transform="translate(60 60)">
      <g fill="url(#sgIn)">
        <rect x="-7" y="-44" width="14" height="88" rx="5"/>
        <rect x="-7" y="-44" width="14" height="88" rx="5" transform="rotate(30)"/>
        <rect x="-7" y="-44" width="14" height="88" rx="5" transform="rotate(60)"/>
        <rect x="-7" y="-44" width="14" height="88" rx="5" transform="rotate(90)"/>
        <rect x="-7" y="-44" width="14" height="88" rx="5" transform="rotate(120)"/>
        <rect x="-7" y="-44" width="14" height="88" rx="5" transform="rotate(150)"/>
      </g>
      <circle r="33" fill="url(#sgIn)"/>
      <circle r="24" fill="#d9dfe8"/>
      <circle r="14" fill="url(#sgIn)"/>
      <circle r="7" fill="#b7c0ce"/>
    </g>
  </svg>`,

  trash: `<svg viewBox="0 0 120 120">
    <defs>
      <linearGradient id="trBody" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#dfe5ee"/><stop offset="50%" stop-color="#f7f9fc"/><stop offset="100%" stop-color="#b7c2d2"/></linearGradient>
      <linearGradient id="trRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#a6b2c4"/></linearGradient>
    </defs>
    <path d="M26 30L35 98C36 104 42 108 60 108C78 108 84 104 85 98L94 30Z" fill="url(#trBody)" stroke="rgba(255,255,255,.55)" stroke-width="2"/>
    <ellipse cx="60" cy="30" rx="34" ry="9" fill="url(#trRim)"/>
    <ellipse cx="60" cy="30" rx="28" ry="6" fill="#6f7a8c" fill-opacity=".45"/>
    <path d="M40 44L44 96M52 45L54 98M68 45L66 98M80 44L76 96" stroke="rgba(90,104,126,.35)" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  terminal: `<svg viewBox="0 0 120 120">
    <defs><linearGradient id="tmBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#353944"/><stop offset="100%" stop-color="#15171e"/></linearGradient></defs>
    <rect width="120" height="120" fill="url(#tmBg)"/>
    <path d="M26 42L48 58L26 74" fill="none" stroke="#7ef0cf" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="54" y="68" width="34" height="8" rx="4" fill="#e8eefc"/>
  </svg>`,

  notes: `<svg viewBox="0 0 120 120">
    <defs><linearGradient id="ntTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffd94a"/><stop offset="100%" stop-color="#f5b31a"/></linearGradient></defs>
    <rect width="120" height="120" fill="#fbfbfd"/>
    <rect width="120" height="36" fill="url(#ntTop)"/>
    <line x1="0" y1="38" x2="120" y2="38" stroke="#e2e5ec" stroke-width="2" stroke-dasharray="5 5"/>
    <rect x="18" y="54" width="84" height="6" rx="3" fill="#d3d8e3"/>
    <rect x="18" y="72" width="84" height="6" rx="3" fill="#d3d8e3"/>
    <rect x="18" y="90" width="58" height="6" rx="3" fill="#d3d8e3"/>
  </svg>`,

  vscode: `<svg viewBox="0 0 120 120">
    <defs><linearGradient id="vsBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e2438"/><stop offset="100%" stop-color="#0d1222"/></linearGradient></defs>
    <rect width="120" height="120" fill="url(#vsBg)"/>
    <path d="M84 22L42 60L84 98L98 91V29L84 22Z" fill="#007acc"/>
    <path d="M84 22L28 73L22 68V52L84 98L98 91V29L84 22Z" fill="#1f9cf0" fill-opacity=".88"/>
    <path d="M84 22L98 29V91L84 98V22Z" fill="#3cc4ff"/>
  </svg>`,

  chrome: `<svg viewBox="0 0 120 120">
    <rect width="120" height="120" fill="#f7f9fc"/>
    <g transform="translate(60 60)">
      <path d="M0-44A44 44 0 0 1 38-22H0Z" fill="#ea4335"/>
      <path d="M38-22A44 44 0 0 1 0 44L19 11Z" fill="#fbbc05"/>
      <path d="M0 44A44 44 0 0 1 -38-22L-19 11Z" fill="#34a853"/>
      <path d="M-38-22A44 44 0 0 1 0-44L0 0Z" fill="#ea4335"/>
      <circle r="21" fill="#ffffff"/>
      <circle r="16" fill="#4285f4"/>
    </g>
  </svg>`,

  edge: `<svg viewBox="0 0 120 120">
    <defs>
      <linearGradient id="ed1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#43e97b"/><stop offset="50%" stop-color="#19b5fe"/><stop offset="100%" stop-color="#0b4fd6"/></linearGradient>
    </defs>
    <rect width="120" height="120" fill="#f5f8fd"/>
    <circle cx="60" cy="60" r="40" fill="url(#ed1)"/>
    <circle cx="66" cy="66" r="18" fill="#f5f8fd"/>
    <path d="M40 76C54 88 82 86 92 70C80 76 62 76 54 64C49 56 54 46 64 46C74 46 84 54 96 58C96 36 78 20 58 20C36 20 20 38 20 60C20 72 28 84 40 76Z" fill="url(#ed1)"/>
  </svg>`,

  whatsapp: `<svg viewBox="0 0 120 120">
    <defs><linearGradient id="waBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#60f089"/><stop offset="100%" stop-color="#1cb854"/></linearGradient></defs>
    <rect width="120" height="120" fill="url(#waBg)"/>
    <path d="M60 25C40.7 25 25 40.3 25 59.2C25 66.2 27.1 72.7 30.8 78.1L26 95L43.5 90.4C48.6 93.2 54.1 94.6 60 94.6C79.3 94.6 95 79.3 95 60.4C95 40.3 79.3 25 60 25Z" fill="none" stroke="#fff" stroke-width="6.5" stroke-linejoin="round"/>
    <path d="M49 46C47 46 44 48 44 52C44 57 48 64 54 70C60 76 67 79 72 79C76 79 78 76 78 74L75 68L69 70C66 71 61 67 58 64C55 61 52 56 53 53L55 48L49 46Z" fill="#fff"/>
  </svg>`,

  spotify: `<svg viewBox="0 0 120 120">
    <defs><linearGradient id="spBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2bd868"/><stop offset="100%" stop-color="#129942"/></linearGradient></defs>
    <rect width="120" height="120" fill="url(#spBg)"/>
    <path d="M30 46C52 40 74 42 92 52" fill="none" stroke="#101814" stroke-width="8.5" stroke-linecap="round"/>
    <path d="M35 63C53 58 72 60 86 68" fill="none" stroke="#101814" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M40 79C54 76 68 77 80 83" fill="none" stroke="#101814" stroke-width="6.5" stroke-linecap="round"/>
  </svg>`,

  discord: `<svg viewBox="0 0 120 120">
    <defs><linearGradient id="dcBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7684ff"/><stop offset="100%" stop-color="#4e5bd4"/></linearGradient></defs>
    <rect width="120" height="120" fill="url(#dcBg)"/>
    <path d="M84 40C78 37 72 35 66 34L64 38C58 37 52 37 46 38L44 34C38 35 32 37 26 40C18 53 16 66 18 79C25 84 32 87 39 89L43 83C40 82 37 80 34 78L36 76C48 82 62 82 74 76L76 78C73 80 70 82 67 83L71 89C78 87 85 84 92 79C94 64 91 51 84 40Z" fill="#fff" transform="translate(5 0)"/>
    <circle cx="48" cy="63" r="6" fill="#5865f2"/>
    <circle cx="72" cy="63" r="6" fill="#5865f2"/>
  </svg>`,

  telegram: `<svg viewBox="0 0 120 120">
    <defs><linearGradient id="tgBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#48c2ff"/><stop offset="100%" stop-color="#1988e6"/></linearGradient></defs>
    <rect width="120" height="120" fill="url(#tgBg)"/>
    <path d="M90 34L28 58C24 60 24 64 28 65L44 70L80 46L52 74L51 89C53 89 55 88 57 86L65 78L80 89C83 91 86 90 87 86L95 40C96 36 93 33 90 34Z" fill="#fff"/>
  </svg>`,

  prayer: `<svg viewBox="0 0 120 120">
    <defs><linearGradient id="prBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e3c72"/><stop offset="100%" stop-color="#0d1836"/></linearGradient></defs>
    <rect width="120" height="120" fill="url(#prBg)"/>
    <path d="M68 26A34 34 0 1 0 92 78A28 28 0 0 1 68 26Z" fill="#ffd27a"/>
    <path d="M84 34L86.8 41.2L94 44L86.8 46.8L84 54L81.2 46.8L74 44L81.2 41.2Z" fill="#7ef0cf"/>
  </svg>`,
};

const EXT_GRADIENTS = {
  '.pdf': ['#ff5f6d', '#c92a42', 'PDF'],
  '.doc': ['#4e8cff', '#1f54c9', 'DOC'],
  '.docx': ['#4e8cff', '#1f54c9', 'DOC'],
  '.xls': ['#35d07f', '#128a4e', 'XLS'],
  '.xlsx': ['#35d07f', '#128a4e', 'XLS'],
  '.ppt': ['#ff8d4d', '#d4481e', 'PPT'],
  '.pptx': ['#ff8d4d', '#d4481e', 'PPT'],
  '.zip': ['#a78bfa', '#6d28d9', 'ZIP'],
  '.rar': ['#a78bfa', '#6d28d9', 'RAR'],
  '.mp3': ['#f472b6', '#be185d', 'MP3'],
  '.mp4': ['#fb7185', '#be123c', 'MP4'],
  '.png': ['#38bdf8', '#0284c7', 'IMG'],
  '.jpg': ['#38bdf8', '#0284c7', 'IMG'],
  '.txt': ['#94a3b8', '#475569', 'TXT'],
};

const BARE_KINDS = new Set(['folder', 'trash']);

/**
 * Menghasilkan HTML tile ikon bergaya macOS Sonoma.
 */
export function renderMacIcon(item) {
  const kind = item.kind;
  if (kind && MAC_SVGS[kind]) {
    if (BARE_KINDS.has(kind)) {
      return `<div class="mi-plain">${MAC_SVGS[kind]}</div>`;
    }
    return `<div class="mi">${MAC_SVGS[kind]}</div>`;
  }

  // File dengan ekstensi dokumen umum tanpa ikon kustom
  if (item.icon) {
    return `<div class="mi mi-native"><img src="${item.icon}" alt="" draggable="false" /></div>`;
  }

  const ext = (item.ext || '').toLowerCase();
  const [c1, c2, badge] = EXT_GRADIENTS[ext] || ['#64748b', '#334155', (ext.replace('.', '').toUpperCase().slice(0, 4) || 'APP')];
  return `<div class="mi" style="background:linear-gradient(160deg,${c1},${c2})">
    <svg viewBox="0 0 120 120">
      <rect x="24" y="18" width="72" height="84" rx="12" fill="rgba(255,255,255,.18)"/>
      <text x="60" y="70" text-anchor="middle" fill="#fff" font-size="24" font-weight="800" font-family="Segoe UI, sans-serif">${badge}</text>
    </svg>
  </div>`;
}

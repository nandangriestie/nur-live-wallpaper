# Nur Live Wallpaper (Windows 11 & macOS)

Live wallpaper interaktif **lintas platform (Windows 11 & macOS)** berbasis **Electron + Three.js**, dilengkapi latar **Masjid Nabawi & Masjidil Haram**, jadwal shalat akurat (standar Kemenag RI), kalender Hijriah & Masehi, **Hitung Mundur 1 Ramadhan**, **Pengingat 10 Malam Terakhir (Lailatul Qadar)** & **Checklist Kegiatan Ramadhan**, font Mushaf **Amiri Quran** (sumber Quran.com API v4 & Terjemah Kemenag RI), pengingat shalat Duha, kunci layar otomatis 15 menit saat adzan, jadwal kerja dengan reminder, daftar tugas otomatis hilang setelah lewat tanggal, catatan kerja, serta ikon desktop bergaya macOS.

---

## Fitur Utama

- **Lintas Platform (Windows 11 & macOS)**:
  - **Windows 11**: Ditanam ke lapisan desktop (`SHELLDLL_DefView`) via Win32 FFI (`koffi`), menyembunyikan ikon bawaan Windows (otomatis pulih saat keluar), dan memblokir keyboard selama 15 menit kunci shalat.
  - **macOS (Apple Silicon & Intel)**: Menggunakan jendela desktop native (`type: 'desktop'` / `kCGDesktopWindowLevel`), mendukung `~/Desktop` & bundle `.app`, ikon tray di menu bar, serta macOS Kiosk Presentation Mode saat kunci shalat 15 menit.
- **Background Masjid Nabawi, Masjidil Haram & Three.js**:
  - Pilihan background **Masjid Nabawi**, **Masjidil Haram**, **Bergantian Otomatis**, **Aurora 3D**, atau **Gambar Sendiri (JPG/PNG/WebP)** lengkap dengan paralaks mouse, efek partikel cahaya 3D, dan pengatur kegelapan latar.
- **Font Al-Qur'an Mushaf (`Amiri Quran`) & Sumber Terpercaya**:
  - Ayat ditampilkan dengan font mushaf standar **Amiri Quran** (offline), teks **Rasm Uthmani**, dan terjemahan resmi **Kementerian Agama RI** dari **Quran.com API v4**.
- **Ramadhan Hub, Hitung Mundur 1 Ramadhan & 10 Malam Terakhir**:
  - Hitung mundur live (**Hari · Jam · Menit · Detik**) menuju **1 Ramadhan**.
  - Pengingat otomatis selama Ramadhan: **Sahur**, **Tilawah harian**, **Persiapan Berbuka**, **Tarawih & Witir**, serta pengingat khusus **10 Malam Terakhir (Malam Ganjil Lailatul Qadar & Qiyamul Lail 02:30)**.
  - Checklist ibadah harian Ramadhan + dukungan tambah kegiatan Ramadhan kustom.
- **Jadwal Shalat, Adzan, Duha & Kunci Layar 15 Menit**:
  - Perhitungan waktu shalat offline standar Kemenag RI sesuai wilayah/kota, pilihan file adzan MP3/WAV (senyap secara default bila belum memilih audio), reminder Duha, dan kunci layar otomatis 15 menit saat adzan.
- **Produktivitas Kerja**:
  - **Jadwal Kerja** (dengan pengulangan & reminder), **Harus Dikerjakan** (otomatis terhapus setelah melewati batas tanggal), dan **Catatan Kerja** warna-warni bergaya kaca.

---

## Persyaratan Sistem

- **Windows 11** (64-bit) **atau** **macOS 12 Monterey atau lebih baru** (Apple Silicon M1/M2/M3/M4 maupun Intel)
- **Node.js** versi 18 atau lebih baru ([Download Node.js](https://nodejs.org/))
- **Git** ([Download Git](https://git-scm.com/))

---

## Tata Cara Instalasi di Windows 11

### 1. Clone Repository

Buka **PowerShell** atau **Terminal**, lalu jalankan:

```powershell
git clone https://github.com/nandangriestie/nur-live-wallpaper.git
cd nur-live-wallpaper
```

### 2. Install Dependensi

```powershell
npm install
```

> **Catatan khusus pengguna npm versi 11/12+ di Windows:**  
> Jika muncul peringatan `install scripts blocked` untuk `electron` atau `koffi`, jalankan:
> ```powershell
> npm install-scripts approve electron koffi
> npm rebuild electron koffi
> ```
> Jika `node_modules\electron\dist\electron.exe` belum terbentuk, jalankan:
> ```powershell
> node node_modules/electron/install.js
> ```

### 3. Jalankan Aplikasi (Windows)

- **Cara cepat**: Klik ganda file `Jalankan-Nur.bat`.
- **Lewat PowerShell/Terminal**:
  ```powershell
  npm start
  ```

---

## Tata Cara Instalasi di macOS (MacBook / iMac)

### 1. Siapkan Node.js & Git

Pastikan Node.js sudah terpasang (bisa lewat [nodejs.org](https://nodejs.org/) atau Homebrew):

```bash
brew install node git
```

### 2. Clone Repository & Install Dependensi

Buka **Terminal**, lalu jalankan:

```bash
git clone https://github.com/nandangriestie/nur-live-wallpaper.git
cd nur-live-wallpaper
npm install
```

> **Catatan pengguna npm v11/12+ di macOS:**  
> Jika script install `electron` diblokir oleh npm, jalankan:
> ```bash
> npm install-scripts approve electron
> node node_modules/electron/install.js
> ```

### 3. Jalankan Aplikasi (macOS)

- **Lewat Terminal**:
  ```bash
  npm start
  ```
- **Cara cepat (klik ganda)**: Beri izin eksekusi sekali saja pada file launcher, lalu klik ganda `Jalankan-Nur.command`:
  ```bash
  chmod +x Jalankan-Nur.command
  ```

### 4. Tips Khusus macOS

- **Notifikasi**: Saat pertama kali berjalan, klik **Allow** jika macOS meminta izin notifikasi (*System Settings → Notifications → Electron / Nur Live Wallpaper*).
- **Menyembunyikan Ikon Desktop Asli macOS (Opsional)**: Karena ikon desktop sudah tampil di live wallpaper, jika ingin menyembunyikan ikon asli Finder di desktop macOS, jalankan di Terminal:
  ```bash
  defaults write com.apple.finder CreateDesktop false && killall Finder
  ```
  Untuk memunculkannya kembali kapan saja:
  ```bash
  defaults delete com.apple.finder CreateDesktop && killall Finder
  ```
- **Build Installer `.dmg` (Opsional)**:
  ```bash
  npm run dist:mac
  ```

---

## Uji Coba Layar Kunci Shalat (Windows & macOS)

Untuk mencoba layar kunci shalat selama 20 detik tanpa menunggu waktu adzan:

```bash
npm run test-lock
```

Atau dari dalam aplikasi: **Pengaturan → Kunci Shalat → Uji Kunci (20 dtk)** / klik kanan **ikon bulan sabit di System Tray / Menu Bar**.

---

## Konfigurasi Awal yang Disarankan

1. **Wilayah / Kota**: Buka **Pengaturan → Shalat & Lokasi** → klik **Deteksi Otomatis** atau pilih kota Anda.
2. **Audio Adzan (MP3/WAV)**: Buka **Pengaturan → Adzan & Duha → Pilih MP3/WAV**.
3. **Background Wallpaper**: Buka **Pengaturan → Tampilan & Sistem** (atau klik kanan area kosong wallpaper) untuk memilih **Masjid Nabawi**, **Masjidil Haram**, **Bergantian**, **Aurora 3D**, atau gambar sendiri.
4. **Pengingat Ramadhan**: Klik **Ramadhan** di menu bar atas atau pil hitung mundur Ramadhan untuk membuka **Ramadhan Hub** (*Hitung Mundur*, *Kegiatan Ramadhan*, dan *10 Malam Terakhir*).

---

## Struktur Proyek

```text
nur-live-wallpaper/
├── main.js                   # Proses utama Electron, scheduler shalat & Ramadhan, lock screen, tray
├── preload.js                # Bridge IPC aman (contextIsolation)
├── Jalankan-Nur.bat          # Launcher klik ganda untuk Windows 11
├── Jalankan-Nur.command      # Launcher klik ganda untuk macOS
├── assets/
│   ├── fonts/                # Font Mushaf Amiri Quran (offline)
│   └── wallpapers/           # Gambar HD Masjid Nabawi & Masjidil Haram
├── src/main/
│   ├── platform.js           # Adaptor lintas platform (Windows 11 & macOS)
│   ├── win32.js              # Integrasi Win32 via koffi (khusus Windows)
│   ├── desktopIcons.js       # Pembaca ikon desktop lintas platform (Windows & macOS)
│   ├── icons.ps1             # Ekstraktor ikon resolusi tinggi (khusus Windows)
│   ├── prayer.js             # Perhitungan waktu shalat astronomis (Kemenag RI)
│   ├── hijri.js              # Kalender Hijriah & kalkulasi Ramadhan (main process)
│   ├── store.js              # Penyimpanan JSON lokal
│   └── png.js                # Generator ikon tray bulan sabit
└── renderer/
    ├── index.html            # Halaman utama live wallpaper
    ├── lock.html             # Layar kunci 15 menit saat waktu shalat
    ├── css/                  # Gaya glassmorphism, font Amiri Quran & lock screen
    └── js/                   # Scene Three.js, Hijriah & Ramadhan, ayat Quran.com, ikon macOS, modal, UI
```

---

## Lisensi

MIT License

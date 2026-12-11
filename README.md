# Nur Live Wallpaper (Windows 11)

Live wallpaper interaktif untuk **Windows 11** berbasis **Electron + Three.js + Win32 FFI**, dilengkapi jadwal shalat akurat (standar Kemenag RI), kalender Hijriah & Masehi, pengingat shalat Duha, kunci layar otomatis 15 menit saat adzan, jadwal pekerjaan dengan reminder, daftar tugas otomatis hilang setelah lewat tanggal, catatan kerja, serta ikon desktop bergaya macOS.

---

## Fitur Utama

- **Background Masjid Nabawi, Masjidil Haram & Three.js**:
  - Pilihan background **Masjid Nabawi**, **Masjidil Haram**, **Bergantian Otomatis**, **Aurora 3D**, atau **Gambar Sendiri (JPG/PNG/WebP)**.
  - Dilengkapi efek paralaks mouse halus, partikel cahaya & bintang 3D (*Three.js*), serta pengaturan tingkat kegelapan latar.
- **Ikon Desktop ala macOS Terbaru**:
  - Wallpaper ditanam langsung ke lapisan desktop Windows (`SHELLDLL_DefView`) dan memindahkan ikon desktop ke wallpaper dalam bentuk *squircle* bergaya macOS Sonoma/Sequoia (bisa klik ganda untuk membuka, drag & snap-to-grid, dan klik kanan).
  - Ikon desktop Windows bawaan otomatis dipulihkan saat aplikasi ditutup.
- **Jadwal Shalat Wilayah Sekitar, Adzan & Reminder Duha**:
  - Perhitungan waktu shalat offline (Kemenag RI: Subuh 20°, Isya 18°, ihtiyat) dengan deteksi lokasi otomatis, daftar kota Indonesia/dunia, maupun koordinat manual.
  - Pilihan file suara adzan (MP3/WAV) untuk adzan utama & Subuh (senyap secara default jika belum memilih file adzan).
  - Pengingat otomatis saat masuk waktu **Shalat Duha** beserta indikator durasinya.
- **Kunci Layar 15 Menit Saat Adzan**:
  - Saat waktu shalat tiba, layar terkunci penuh di semua monitor selama **15 menit** (durasi dapat diatur) dan input keyboard diblokir agar dapat fokus beribadah, lalu otomatis kembali normal.
  - Tersedia opsi darurat (*tahan tombol 5 detik*) yang dapat diaktifkan/dinonaktifkan di Pengaturan.
- **Kalender Hijriah & Masehi**:
  - Menampilkan tanggal Masehi & Hijriah (Latin + Arab), hari besar Islam, puasa Ayyamul Bidh, koreksi ±2 hari, dan penanda tanggal yang memiliki jadwal kerja.
- **Produktivitas Kerja**:
  - **Jadwal Kerja**: Atur tanggal, jam mulai/selesai, pengulangan (*sekali, harian, hari kerja, mingguan, bulanan*), warna penanda, lokasi, dan reminder.
  - **Harus Dikerjakan (To-Do)**: Dilengkapi batas tanggal; tugas yang melewati tanggalnya **otomatis terhapus** saat pergantian hari.
  - **Catatan Kerja**: Kartu catatan warna-warni bergaya kaca dengan fitur sematkan (*pin*).
- **Ringan di RAM**:
  - Dioptimasi dengan pemangkasan *working set* otomatis dan jeda animasi saat tertutup aplikasi layar penuh/maximized.

---

## Persyaratan Sistem

- **Windows 11** (64-bit)
- **Node.js** versi 18 atau lebih baru ([Download Node.js](https://nodejs.org/))
- **Git** ([Download Git](https://git-scm.com/))

---

## Tata Cara Instalasi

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

> **Catatan khusus untuk pengguna npm versi 11/12+:**  
> Jika muncul peringatan `install scripts blocked` untuk `electron` atau `koffi`, jalankan perintah berikut agar binary Electron dan modul native `koffi` terpasang:
> ```powershell
> npm install-scripts approve electron koffi
> npm rebuild electron koffi
> ```
> Jika `node_modules\electron\dist\electron.exe` belum terbentuk, jalankan:
> ```powershell
> node node_modules/electron/install.js
> ```

### 3. Jalankan Aplikasi

Anda bisa menjalankan dengan salah satu cara berikut:

- **Cara cepat**: Klik ganda file `Jalankan-Nur.bat` di folder proyek.
- **Melalui Terminal**:
  ```powershell
  npm start
  ```

### 4. (Opsional) Uji Coba Layar Kunci Shalat

Untuk mencoba tampilan kunci layar shalat selama 20 detik tanpa menunggu waktu adzan:

```powershell
npm run test-lock
```

Atau melalui menu di dalam aplikasi: **Pengaturan → Kunci Shalat → Uji Kunci (20 dtk)**, atau klik kanan **ikon bulan sabit di System Tray** (pojok kanan bawah taskbar).

---

## Konfigurasi Awal yang Disarankan

1. **Atur Wilayah / Kota**: Klik **Pengaturan → Shalat & Lokasi** lalu klik **Deteksi Otomatis** atau pilih kota Anda.
2. **Pasang Audio Adzan (MP3/WAV)**: Klik **Pengaturan → Adzan & Duha → Pilih MP3/WAV** untuk adzan utama dan adzan Subuh.
3. **Ganti Background Wallpaper**: Klik **Pengaturan → Tampilan & Sistem** (atau klik kanan area kosong wallpaper / ikon Tray) untuk memilih **Masjid Nabawi**, **Masjidil Haram**, **Bergantian**, **Aurora 3D**, atau gambar Anda sendiri.
4. **Autostart Windows**: Aktifkan opsi **Jalankan Otomatis Saat Windows Menyala** di **Pengaturan → Tampilan & Sistem**.

---

## Struktur Proyek

```text
nur-live-wallpaper/
├── main.js                   # Proses utama Electron, scheduler shalat, lock screen, tray
├── preload.js                # Bridge IPC aman (contextIsolation)
├── Jalankan-Nur.bat          # Shortcut klik ganda untuk menjalankan aplikasi
├── assets/
│   └── wallpapers/           # Gambar HD Masjid Nabawi & Masjidil Haram
├── src/main/
│   ├── prayer.js             # Perhitungan waktu shalat astronomis (Kemenag RI)
│   ├── store.js              # Penyimpanan JSON lokal (jadwal, tugas, catatan, pengaturan)
│   ├── win32.js              # Integrasi Win32 via koffi (embed desktop, fokus input, blok keyboard)
│   ├── desktopIcons.js       # Pembaca & pemantau ikon desktop Windows
│   ├── icons.ps1             # Ekstraktor ikon resolusi tinggi Windows
│   └── png.js                # Generator ikon tray bulan sabit
└── renderer/
    ├── index.html            # Halaman utama live wallpaper
    ├── lock.html             # Layar kunci 15 menit saat waktu shalat
    ├── css/                  # Gaya glassmorphism & lock screen
    └── js/                   # Scene Three.js, kalender Hijriah, ikon macOS, modal, kontroler UI
```

---

## Lisensi

MIT License

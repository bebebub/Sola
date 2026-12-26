# SOLA — Couple Finance (Prototype v0.1)

SOLA adalah aplikasi PWA keuangan bersama untuk dua anggota keluarga. Antarmuka memakai Bahasa Indonesia, palet Sky Blue, mode terang/gelap, foto profil, transaksi, kantong uang, tabungan, kalender, cicilan, laporan, dan riwayat aktivitas.

## Menjalankan di komputer

Prasyarat: Node.js 20+ dan npm.

```bash
npm install
npm run assets:sync
npm run dev
```

Buka alamat lokal yang ditampilkan Vite.

## Build

```bash
npm run build
npm run preview
```

## Sinkronisasi logo

SOLA memakai ikon merek dari Simple Icons CDN sebagai sumber awal. Jalankan:

```bash
npm run assets:sync
```

Script akan mencoba mengambil SVG untuk bank, e-wallet, marketplace, layanan harian, dan penyedia cicilan ke `public/assets/brands/`. Jika logo tidak tersedia, komponen otomatis menampilkan logo pengganti berbasis inisial.

Sumber: https://github.com/simple-icons/simple-icons dan https://cdn.simpleicons.org/

Catatan penting:
- Tidak semua brand Indonesia tersedia dalam katalog.
- Logo pihak ketiga adalah merek dagang pemilik masing-masing. Periksa panduan dan izin penggunaan sebelum peluncuran publik/komersial.
- Jangan mengubah bentuk logo. Ukuran tampilan diseragamkan di dalam wadah, bukan dengan meregangkan logo.

## Deploy ke Vercel

1. Buat repository GitHub dan unggah seluruh isi folder ini.
2. Di Vercel pilih **Add New → Project**, lalu impor repository.
3. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
4. Deploy.

## Status prototype

Saat ini aplikasi menyimpan data contoh di `localStorage` browser. Login, sinkronisasi dua perangkat, penyimpanan foto permanen, pengingat cicilan, dan keamanan multi-akun belum aktif. Jangan gunakan data keuangan asli pada versi ini.

Untuk versi produksi, hubungkan Supabase Auth, PostgreSQL, Storage, Realtime, dan RLS. Contoh pondasi SQL tersedia di `supabase/migrations/`.

## Struktur

- `src/App.tsx` — halaman dan interaksi prototype.
- `src/styles.css` — sistem desain responsif Sky Blue.
- `scripts/sync-brand-assets.mjs` — pengambilan aset SVG.
- `supabase/migrations/` — skema awal database.


## UI update (v0.2)
- Dedicated menu Kalender has been removed.
- Kalender keluarga is now embedded in the Ringkasan dashboard alongside recent transactions and shared savings goals.
- Refreshed SOLA visual identity with a more expressive sky-blue palette, editorial hierarchy, softer surfaces, and subtle motion.


## SOLA Adventure (prototype enhancement)
- Dashboard now includes three interactive journey cards: Anggaran, Tabungan, and Cicilan.
- Each card has a start/finish trail, four progress checkpoints, character expression, animated walking/idle motion, and a shortcut to its related module.
- Character assets are stored in `public/assets/characters/` for Papa Rio and Mamah Dela, with eight individual PNG frames per character and a 4x2 sprite sheet.
- Current budget and installment figures are illustrative prototype values; connect them to persisted budget and installment records before production.
- The character frame assets are generated illustrations, not a production Lottie rig. Walking is currently a lightweight two-frame CSS/React loop.


See `README-SOLA-Adventure-v0.5.md` for the latest Adventure UI, animation, and asset update.

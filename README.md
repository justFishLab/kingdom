# Regnant — simulasi kerajaan

Proyek diekstrak dari ZIP di repositori: game strategi berbasis giliran bulanan, berbahasa Indonesia. Mesin game berjalan di Web Worker (fallback ke main thread); UI memakai Next.js/React, Zustand, dan IndexedDB untuk cadangan lokal browser. Save server berisi satu state dunia JSON per permainan.

## Jalankan di workspace

Memerlukan Node.js 22 dan npm.

```sh
npm ci
npm run dev -- --hostname 0.0.0.0
```

Buka preview port 3000, buat kerajaan, dan lanjutkan permainan. Pemeriksaan tersedia melalui:

```sh
npm run lint && npm run typecheck && npm run build
npm run test:smoke && npm run test:engine
# Dengan server berjalan di port 3000:
npm run test:api
npm run test:browser
```

Tes browser menggunakan Chromium headless yang disediakan paket npm `@sparticuz/chromium` dan Playwright; dependensi sistem NSS/NSPR harus tersedia. Di workspace ini pustaka dibangun dari sumber Mozilla dan disimpan di `data/browser-libs` (tidak masuk Git). Pada mesin Debian lain instal paket sistem `libnss3` dan `libnspr4`, atau sediakan library di direktori itu. Pilih Chromium sistem dengan `CHROMIUM_PATH=/path/ke/chromium`, dan server lain dengan `TEST_URL=http://...`. `CAPTURE_VISUAL=1 npm run test:browser` menyimpan screenshot di `data/visual-test`. Tes API/browser membuat dunia uji baru dan tidak menghapus dunia yang sudah ada. Lihat `docs/HASIL_PENGUJIAN.md` untuk cakupan dan keterbatasan.

Database menggunakan PostgreSQL tertanam melalui PGlite, otomatis dibuat di `data/regnant` (dapat diganti dengan `PGLITE_DIR`). Tidak perlu server PostgreSQL atau `DATABASE_URL`. Direktori `data/` diabaikan Git; backup direktori tersebut ketika server berhenti jika ingin menjaga simpanan. Gunakan hanya satu proses aplikasi per direktori database. Jangan gunakan penyimpanan lokal ini untuk deployment multi-instance/serverless.

## Struktur dan gaya

- `src/game/`: dunia, aksi, simulasi giliran, AI, perhitungan, kejadian, dan berbagai subsistem.
- `src/engine/`: API mesin, validasi, dan worker.
- `src/views/`, `src/components/`: layar dan komponen permainan; routing permainan menggunakan hash.
- `src/app/api/game/`, `src/db/`: API create/load/save/info dan database PGlite.
- `src/lib/game-store.ts`: state client, autosave, dan cadangan IndexedDB.
- `scripts/`: generator tekstur/sprite dan smoke test.

Tampilan bawaan bernuansa fantasi abad pertengahan: warna emas/amber, panel kulit/batu, tipografi dekoratif dan potret karakter. ZIP tidak menyertakan ilustrasi asli yang dirujuk halaman. Gambar kastil baru dibuat sebagai pengganti; header lain dan adegan memakai tekstur, bukan ilustrasi asli. Tekstur dan sprite dapat dibuat ulang dengan `npm run assets`.

## Kondisi dan prioritas selanjutnya

1. **Keamanan:** API belum punya autentikasi/otorisasi, pembatasan laju, atau isolasi pemain; siapa pun yang memiliki ID dapat membaca/menimpa save. Jangan membuka aplikasi ini untuk publik sebelum diamankan. Validasi save juga masih dangkal.
2. **Keandalan save:** tambahkan revisi/optimistic locking, serialisasi autosave, backup/export, migrasi versi yang diuji, dan tangani konflik IndexedDB vs server. Perhatikan pembuatan dunia baru dapat menghapus save lama melalui `oldId`.
3. **Pengujian:** perluas tes deterministik dan end-to-end ke semua cabang kejadian, skenario jangka panjang, keyboard, aksesibilitas, dan browser selain Chromium.
4. **Kualitas UI:** pulihkan ilustrasi asli jika tersedia, tingkatkan kontras/ukuran teks dan onboarding, serta audit responsivitas dan performa untuk dunia besar.
5. **Teknis:** pantau audit dependensi secara berkala dan gunakan PostgreSQL terkelola dengan migrasi formal bila diperlukan multi-user/deployment.

Smoke test bukan pengganti pengujian seluruh cabang simulasi. Gambar pengganti tidak merepresentasikan semua adegan yang semula direncanakan.

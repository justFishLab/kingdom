# Hasil pengujian Regnant

Pengujian workspace, 5 Desember 2026. Chromium 158 headless, Node 22; masing-masing viewport desktop 1280×800 dan mobile 390×844. Screenshot diperiksa secara visual untuk **viewport awal** tiap layar, bukan seluruh isi halaman panjang. Beberapa layar awal tidak berisi kejadian karena dunia baru. Screenshot bersifat lokal di `data/` dan tidak masuk Git.

## Lulus

- Semua 21 menu utama dimuat pada desktop dan mobile tanpa error JavaScript, kegagalan HTTP, atau overflow dokumen pada viewport uji. Menu dan tombol zoom mobile diuji.
- Alur browser: buat permainan, bangun ladang, beli pangan, rekrut milisi, pasang aturan, akhiri giliran, lihat laporan, simpan otomatis dan muat ulang. Nilai dicek terhadap state server.
- Interaksi NPC dan adegan, misi intelijen, pendirian guild pedagang, hadiah diplomasi, ramalan 60 simulasi, drag peta/kota, zoom tombol dan roda mouse, serta input simulator pertempuran diuji. Hasil ramalan tidak mengubah save.
- Fallback tanpa Web Worker diuji: giliran, laporan dan save berjalan pada main thread.
- API: health, create/load/save/info, ID/JSON tidak valid, batas ukuran UTF-8, dan input budaya tidak valid.
- Engine: biaya pembangunan, rekrut/bubar, transaksi, penolakan input ilegal, rumus, ramalan deterministik, pemicu dan jeda aturan, suksesi pewaris, deklarasi perang dan batas serangan, isolasi snapshot fallback; delapan seed × hingga 24 giliran deterministik dengan pemeriksaan angka finite.
- `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:smoke`, `npm run test:engine`, `npm run test:api`, dan `npm run test:browser`. `npm audit` melaporkan 0 kerentanan setelah dependensi PostgreSQL/Drizzle Kit lama yang tidak dipakai dihapus.

## Perbaikan dari pengujian

Overflow grid militer di mobile; tombol zoom yang sebelumnya tersembunyi di mobile; ikon plus/minus; drag dan zoom peta/kota, termasuk pencegahan scroll roda mouse; input simulator pertempuran yang kehilangan fokus; isolasi state fallback main thread; beberapa aksi/kondisi ilegal yang dapat menyebabkan error atau merusak state; validasi culture dan ukuran save dalam byte; serta temuan lint React/Next.

## Batas dan risiko yang masih ada

- Pengujian tersebut tidak membuktikan seluruh kombinasi aksi, hasil acak, peristiwa, kemenangan/kekalahan, cabang dialog, skenario perang, atau keseimbangan permainan. Aksesibilitas menyeluruh, pembaca layar, keyboard, browser non-Chromium, ukuran layar lain, dan regresi visual otomatis berbasis baseline belum diaudit.
- Header mobile yang berisi banyak informasi tetap cukup tinggi; tabel lebar seperti pasar/militer memerlukan scroll horizontal di dalam panel. Perlu uji pengguna dan perbaikan hierarki informasi.
- Ilustrasi asli tidak disertakan dalam arsip; gambar kastil dan tekstur adalah pengganti, bukan rekonstruksi seluruh adegan.
- API belum memiliki autentikasi/otorisasi; jangan dipublikasikan apa adanya. Validasi struktur state server masih dangkal. Autosave multi-tab/penulisan bersamaan dan konflik salinan IndexedDB belum terlindungi dengan revisi/locking; siapkan backup/export dan migrasi sebelum penggunaan serius.
- Chromium paket npm dan pustaka browser sistem harus tersedia saat menjalankan ulang tes. Dunia uji otomatis disimpan sebagai record terpisah di database lokal.

# Plan 01: MVP Free Tool Rekap Chat WA (`BantuUsaha.dev`)

Status: berjalan  
Tujuan: Membangun web app 100% client-side untuk mengubah copy-paste chat order WhatsApp UMKM Indonesia menjadi tabel editable, Nota/Invoice PDF, rekap Excel/CSV aman, dan teks konfirmasi WA secara bertahap dengan quality gate di setiap fase.

---

## Fase 1: Setup Proyek & Quality Gate Dasar
- **Tujuan:** Menyiapkan fondasi repo yang ringan, TypeScript strict, Tailwind CSS, Vitest, dan skrip pengecekan otomatis sebelum menulis fitur apa pun.
- **Tugas:**
  - [x] Inisialisasi proyek Vite + React + TypeScript (`strict: true`) + Tailwind CSS.
  - [x] Buat struktur folder sesuai `AGENTS.md`: `docs/`, `plan/`, `src/parser/`, `src/exporters/`, `src/components/`, `tests/`, `scripts/`.
  - [x] Pindahkan `AGENTS.md` ke root, `spec-rekap-chat-wa.md` ke `docs/`, dan file plan ini ke `plan/01-mvp-rekap-wa.md`.
  - [x] Konfigurasi `vitest` + satu smoke test awal di `tests/smoke.test.ts`.
  - [x] Buat skrip `npm run check` di `package.json` dan `scripts/check.bat` yang menjalankan berurutan: `npx vitest run`, `npx tsc --noEmit`, dan `npm run build`.
- **File terdampak:** `package.json`, `tsconfig.json`, `vite.config.ts`, `scripts/check.bat`, `tests/smoke.test.ts`.
- **Kriteria selesai:** `npm run check` / `scripts/check.bat` lulus tanpa error atau warning TypeScript.
- **Verifikasi:** Jalankan `scripts/check.bat` dan pastikan exit code `0`.

---

## Fase 2: Core Parser Murni & 15 Unit Test Vitest
- **Tujuan:** Menyelesaikan seluruh logika parsing chat WA Indonesia sebagai pure functions deterministik di `src/parser/` sebelum menyentuh UI.
- **Tugas:**
  - [x] Definisikan seluruh tipe data (`StoreProfile`, `OrderItem`, `ParsedOrder`) di `src/parser/types.ts`.
  - [x] Implementasikan `src/parser/price.ts` untuk normalisasi harga Indonesia (`rb`, `ribu`, `k`, `jt`, `Rp 25.000,-`, desimal `12,5rb`/`12.5k`) sambil mengabaikan satuan ukuran (`kg`, `km`, `ml`, `gr`, `4R`).
  - [x] Implementasikan `src/parser/preprocess.ts` untuk pembersihan timestamp WA Web/Android, ekstraksi fallback pengirim, dan pemecahan mode batch (`---` / `===` / header `Nama:` berulang).
  - [x] Implementasikan `src/parser/parseOrder.ts` sesuai pipeline 5 tahap: masking nomor HP lebih dulu, ekstraksi metadata berlabel, deteksi baris item & inline koma, disambiguasi `@unitPrice` vs `=subtotal`, proteksi angka ukuran produk & nomor rumah/kode pos, serta kalkulasi total & array `warnings`.
  - [x] Tulis seluruh 15 test case wajib (sesuai bagian 6 `docs/spec-rekap-chat-wa.md`) di `tests/parser.test.ts`.
- **File terdampak:** `src/parser/types.ts`, `src/parser/price.ts`, `src/parser/preprocess.ts`, `src/parser/parseOrder.ts`, `src/parser/index.ts`, `tests/parser.test.ts`.
- **Kriteria selesai:** Seluruh 15+ test case parser lulus 100%, tidak ada impor DOM/`localStorage` di `src/parser/`, dan nol `any` di TypeScript.
- **Verifikasi:** Jalankan `npx vitest run tests/parser.test.ts` lalu `scripts/check.bat`.

---

## Fase 3: UI Input Chat WA, Tabel Editable & Profil Toko
- **Tujuan:** Menghubungkan parser ke antarmuka 1 halaman yang simpel, cepat dipakai admin non-teknis, dan menyimpan profil toko secara lokal.
- **Tugas:**
  - [x] Buat layout utama `src/App.tsx` dengan nuansa brand `BantuUsaha.dev` (navy `#0B192C` + cyan `#38BDF8` + kartu bersih) dan badge privasi *"100% Privat — Data tidak dikirim ke server"*.
  - [x] Buat `src/components/ChatInputPanel.tsx`: textarea paste chat WA, toggle mode **Single / Batch**, tombol **"Coba Data Contoh"** (dengan 2–3 preset chat UMKM realistis), dan tombol **"Bersihkan"**.
  - [x] Buat `src/components/OrderTable.tsx`: tampilkan hasil parsing per order, sorot kuning baris dengan `confidence: 'low'` atau `unitPrice === 0`, dukung edit langsung (nama, HP, alamat, nama item, qty, harga satuan, ongkir, diskon, DP), tambah/hapus baris item, dan hitung ulang subtotal/grand total secara instan.
  - [x] Buat `src/components/StoreProfileForm.tsx`: panel lipat untuk nama toko, no. WA, alamat, dan info transfer (tersimpan otomatis di `localStorage` via helper tipis).
- **File terdampak:** `src/App.tsx`, `src/components/ChatInputPanel.tsx`, `src/components/OrderTable.tsx`, `src/components/StoreProfileForm.tsx`, `src/utils/storage.ts`.
- **Kriteria selesai:** Pengunjung dapat klik "Coba Data Contoh", melihat hasil parsing di tabel, mengedit qty/harga dengan total terhitung otomatis, dan profil toko tetap tersimpan setelah reload halaman.
- **Verifikasi:** Jalankan `scripts/check.bat` + uji manual di browser desktop & tampilan mobile (`375px`).

---

## Fase 4: Exporter (PDF, Excel/CSV Aman, & Salin Ringkasan WA)
- **Tujuan:** Menghasilkan 3 output siap pakai UMKM dengan proteksi keamanan formula injection dan unit test untuk modul exporter.
- **Tugas:**
  - [x] Implementasikan `src/exporters/sanitize.ts` untuk sanitasi CSV/Excel formula injection (prefix `'` untuk sel teks berawalan `=`, `+`, `-`, `@`, `\t`, atau `\r`) dan formatter Rupiah (`Intl.NumberFormat('id-ID')`).
  - [x] Implementasikan `src/exporters/exportSpreadsheet.ts` untuk download `.xlsx` dan `.csv` dengan kolom nominal bertipe numerik murni agar siap `=SUM(...)` di Excel.
  - [x] Implementasikan `src/exporters/formatWaSummary.ts` untuk menghasilkan teks balasan konfirmasi order rapi (item, subtotal, ongkir, diskon, total, DP/sisa bayar, info transfer toko) + tombol salin 1 klik.
  - [x] Implementasikan `src/exporters/exportPdf.ts` (atau komponen nota print-ready + `jspdf`) untuk download Nota/Invoice PDF rapi dengan nomor invoice, detail toko, tabel item, total, dan footer sopan *"Dibuat gratis dengan BantuUsaha.dev"*.
  - [x] Tulis unit test untuk sanitasi formula injection, format teks WA, dan struktur baris spreadsheet di `tests/exporters.test.ts`.
- **File terdampak:** `src/exporters/sanitize.ts`, `src/exporters/exportSpreadsheet.ts`, `src/exporters/formatWaSummary.ts`, `src/exporters/exportPdf.ts`, `tests/exporters.test.ts`, `docs/YYYY-MM-DD-dependencies.md` (catat alasan library PDF/XLSX).
- **Kriteria selesai:** Ketiga tombol export (PDF, Excel/CSV, Salin WA) bekerja mulus untuk single maupun batch order, dan seluruh test sanitasi lulus.
- **Verifikasi:** Jalankan `scripts/check.bat`, buka file `.xlsx`/`.csv` hasil export di Excel/Sheets untuk pastikan rumus `=SUM(...)` jalan & input `=cmd|...` aman, serta cek tampilan PDF hasil download.

---

## Fase 5: Polish UX, Soft CTA & Deploy Vercel
- **Tujuan:** Memastikan aplikasi siap dibagikan ke grup Facebook UMKM, TDA Bogor, dan bio IG `@bantuusaha.dev`.
- **Tugas:**
  - [ ] Tambahkan banner CTA halus di bagian bawah halaman yang mengarah ke `https://bantuusahadev.vercel.app` (konsultasi dashboard/otomasi custom tanpa biaya bulanan).
  - [ ] Audit responsivitas mobile (tombol tidak bertumpuk, tabel bisa di-scroll horizontal dengan rapi, tidak ada overflow).
  - [ ] Cek tab Network browser: pastikan **0 request** yang mengirim isi chat/order ke server eksternal.
  - [ ] Tulis `README.md` singkat (tujuan tool, screenshot/fitur, cara menjalankan lokal & test).
  - [ ] Deploy statis ke Vercel dan tambahkan link dari landing page `bantuusahadev.vercel.app`.
- **File terdampak:** `src/App.tsx`, `README.md`, `index.html` (meta title & description SEO).
- **Kriteria selesai:** Aplikasi live di URL publik Vercel, `scripts/check.bat` hijau 100%, dan seluruh alur utama berjalan mulus di HP maupun desktop.
- **Verifikasi:** Jalankan `scripts/check.bat`, buka URL live Vercel di HP & desktop, dan uji 1 siklus penuh (paste chat → edit → export PDF/Excel/WA).

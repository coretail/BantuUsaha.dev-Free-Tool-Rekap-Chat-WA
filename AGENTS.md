# AGENTS.md

Free Tool Rekap Chat WA (`BantuUsaha.dev`): web app 100% client-side untuk mengubah copy-paste chat order WhatsApp UMKM Indonesia menjadi tabel editable, Nota/Invoice PDF, rekap Excel/CSV, dan teks konfirmasi WA. Detail aturan parser ada di `docs/spec-rekap-chat-wa.md`.

## Lokasi File

Root: `<repo-root>` (contoh: `F:\bantuusaha-rekap-wa`)

| Jenis | Lokasi |
| --- | --- |
| Spesifikasi & catatan singkat | `docs/` (termasuk `docs/spec-rekap-chat-wa.md`) |
| Plan implementasi | `plan/` |
| Source utama (React + Vite + TS) | `src/` |
| Modul parser murni (tanpa UI) | `src/parser/` |
| Exporter (PDF, XLSX/CSV, teks WA) | `src/exporters/` |
| Komponen UI | `src/components/` |
| Utilitas tipis (localStorage, format, kalkulasi) | `src/utils/` |
| Unit test (Vitest) | `tests/` |
| Skrip pengecekan | `scripts/check.bat` (atau `npm run check`) |

- Jangan menyimpan file di luar struktur di atas.
- Struktur folder baru wajib ditambahkan ke tabel ini.

## Tech Stack

React + Vite + TypeScript (strict) + Tailwind CSS, 100% client-side (deploy statis di Vercel). Penyimpanan profil toko memakai `localStorage`. Export memakai library ringan client-side (misalnya `jspdf` / print stylesheet untuk PDF dan `xlsx` untuk Excel). Pengecekan kualitas: `vitest`, `tsc --noEmit`, dan `vite build`.

## Prinsip Ringkas (Wajib Dipatuhi)

Ini adalah **proyek singkat (MVP lead magnet)** — jaga agar tetap kecil, cepat selesai, dan mudah dirawat:

- **Fokus hanya pada 3 alur inti:** (1) paste chat WA / coba contoh, (2) koreksi cepat di tabel editable, (3) export Nota PDF, Excel/CSV, atau salin ringkasan WA.
- **Dilarang over-engineering:** jangan menambah backend, database, autentikasi/login, API AI/LLM, state manager berat (Redux/Zustand), atau abstraksi berlapis yang tidak perlu. Cukup React state + `localStorage`.
- **Dilarang feature creep:** jangan menambah fitur di luar permintaan (seperti CRM, manajemen stok, multi-bahasa, theme switcher, atau analitik rumit) tanpa diminta eksplisit.
- **Dependensi seminimal mungkin:** jangan install package baru jika bisa diselesaikan dengan fungsi TypeScript sederhana atau Web API bawaan browser. Catat alasan setiap penambahan dependency baru.
- **Kode ringkas & langsung:** buat komponen dan fungsi seperlunya saja; hindari file boilerplate kosong atau konfigurasi berlebihan.

## Catatan & Plan

- Karena skala proyek kecil, cukup buat catatan (`docs/YYYY-MM-DD-topik.md`) hanya untuk keputusan teknis penting atau penambahan dependency.
- Plan (`plan/NN-nama-singkat.md`) dibagi menjadi fase-fase kecil yang masing-masing bisa diuji sendiri (contoh: Fase 1 Parser & Test → Fase 2 Tabel Editable → Fase 3 Export PDF/Excel/WA → Fase 4 Polish & Deploy).
- Fase berikutnya baru dimulai setelah kriteria selesai fase sebelumnya lulus. Segera centang tugas yang sudah selesai.

Template singkat:

```md
# <Judul Plan>
Status: draft | berjalan | selesai
Tujuan: <1-2 kalimat>

## Fase N: <Nama>
- Tujuan: <hasil akhir fase>
- Tugas:
  - [ ] <tugas konkret>
- File terdampak: <path>
- Kriteria selesai: <hasil yang bisa dicek>
- Verifikasi: <command test / uji manual>
```

## Aturan Kode

- **100% Client-Side & Privat:** tidak boleh ada request jaringan yang mengirim data chat/order pengguna ke server luar.
- **Parser deterministik & murni:** seluruh logika parsing berada di `src/parser/` sebagai pure functions (tanpa DOM/`localStorage`) agar 100% dapat diuji dengan Vitest.
- **Tandai ambigu, jangan menebak diam-diam:** baris/item yang tidak yakin (misal harga tidak terdeteksi) tetap ditampilkan dengan `confidence: 'low'` atau `warnings` agar mudah diedit admin.
- **Proteksi false positive:** nomor HP (`08xx`/`+62`), kode pos, dan angka ukuran produk (`250ml`, `500gr`, `1L`, `4R`) wajib diamankan agar tidak salah terbaca sebagai kuantitas atau harga.
- **Anti CSV/Excel Formula Injection:** setiap sel teks yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r` wajib diprefix apostrof (`'`) saat export CSV/XLSX. Kolom nominal tetap disimpan sebagai angka murni.
- **TypeScript strict:** tanpa `any` kecuali benar-benar terpaksa dengan komentar alasan singkat.
- **Visual konsisten `BantuUsaha.dev`:** nuansa navy (`#0B192C`) + cyan (`#38BDF8`) + permukaan bersih yang mudah dipakai staf non-teknis di desktop maupun HP.
- Tidak ada secret atau kredensial di dalam kode.

## Pengecekan Sebelum Commit/Push

Jalankan `npm run check` (atau `scripts/check.bat`) sebelum commit/push. Urutan wajib lulus:

1. `npx vitest run` (seluruh test case parser & exporter lulus)
2. `npx tsc --noEmit`
3. `npm run build`

Jika ada yang gagal, perbaiki dulu sebelum selesai atau push.

## Cara Kerja

1. Baca `AGENTS.md`, `docs/spec-rekap-chat-wa.md`, dan plan aktif sebelum mulai.
2. Kerjakan hanya fase atau permintaan yang sedang aktif; tetap ringkas dan jangan melebar ke fitur lain.
3. Hindari perubahan di luar ruang lingkup tugas.
4. Jalankan pengecekan (`vitest`, `tsc`, `build`); lanjut hanya jika semua lulus.
5. Setelah selesai: centang plan, lalu ringkas hasil dalam 1–3 kalimat.
6. Komunikasi dalam Bahasa Indonesia; kode, nama file, dan identifier dalam Bahasa Inggris.

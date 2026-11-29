# Rekap Chat WA — BantuUsaha.dev

Web app **100% client-side** gratis untuk UMKM Indonesia: ubah copy-paste chat order WhatsApp (rapi maupun santai) menjadi tabel editable, Nota/Invoice PDF, rekap Excel (`.xlsx`) & CSV aman, serta teks konfirmasi balasan WhatsApp dalam hitungan detik.

## Fitur Utama

1. **Paste Chat WA (Single & Batch)**
   - Mendukung format form WA rapi, chat santai 1 paragraf, hingga copy-paste langsung dari WhatsApp Web/Android lengkap dengan timestamp.
   - Mode **Batch** memecah banyak order sekaligus lewat pemisah `---` atau header `Nama:` berulang.
   - Dilengkapi tombol **Coba Data Contoh** (3 preset UMKM siap uji).
2. **Tabel Editable & Proteksi False Positive**
   - Nomor HP (`08xx`/`+62`), ukuran produk (`250ml`, `500gr`, `1L`, `4R`), serta nomor rumah/kode pos tidak salah terbaca sebagai harga atau kuantitas.
   - Item tanpa harga atau ambigu otomatis disorot kuning agar admin mudah koreksi 1 klik, dengan kalkulasi subtotal, ongkir, diskon, DP, dan sisa bayar secara instan.
3. **Export Lengkap & Aman**
   - **Nota/Invoice PDF (`.pdf`)**: layout A4 bersih dengan detail toko, tabel item, info rekening, dan total bayar.
   - **Excel (`.xlsx`) & CSV (`.csv`)**: kolom nominal bertipe numerik murni untuk `=SUM(...)`, dilengkapi sanitasi anti CSV/Excel formula injection (prefix `'` untuk sel teks berawalan `=`, `+`, `-`, `@`, `\t`, `\r`).
   - **Salin Ringkasan WA**: pratinjau dan salin 1 klik balasan konfirmasi order untuk dikirim balik ke pembeli.
4. **100% Privat di Browser**
   - Tidak ada backend, tidak ada login, dan **0 request** pengiriman data chat/order ke server eksternal. Profil toko disimpan lokal di `localStorage`.

## Tech Stack

- **Frontend:** React, Vite, TypeScript (`strict`), Tailwind CSS
- **Export Client-Side:** `jspdf`, `jspdf-autotable`, `write-excel-file`
- **Testing:** Vitest

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

## Quality Gate (Test, Typecheck, Build)

Jalankan sebelum commit/push:

```bash
npm run check
# atau di Windows:
scripts\check.bat
```

Perintah di atas menjalankan berurutan:
1. `npx vitest run` (`tests/smoke.test.ts`, `tests/parser.test.ts`, `tests/exporters.test.ts`)
2. `npx tsc --noEmit`
3. `npm run build`

## Deploy Statis ke Vercel

Proyek ini 100% statis dan siap di-deploy ke Vercel:
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

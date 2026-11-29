# Catatan Penambahan Dependensi — Fase 4 (Exporters)

Tanggal: 2026-11-29  
Konteks: Implementasi export Nota PDF dan rekap Excel `.xlsx` 100% client-side.

| Package | Versi | Tujuan | Alasan Pemilihan |
| --- | --- | --- | --- |
| `jspdf` | `^4.2.1` | Pembuatan file Nota/Invoice PDF langsung di browser | Ringan, tidak perlu backend/Chromium headless, menghasilkan file `.pdf` siap kirim lewat WhatsApp. |
| `jspdf-autotable` | `^5.0.9` | Tabel item pada Nota/Invoice PDF | Menghindari perhitungan posisi baris & pagination manual pada daftar item yang panjang. |
| `write-excel-file` | `^4.1.1` | Export rekap multi-sheet `.xlsx` di browser | Dipilih dibanding `xlsx` (`0.18.5`) karena bebas kerentanan keamanan yang diketahui, mendukung TypeScript secara native, serta menjaga tipe sel numerik murni (`type: Number`) untuk rumus `=SUM(...)`. |

Catatan tambahan:
- Export **CSV (`.csv`)** dan **Salin Ringkasan WA** diimplementasikan memakai pure TypeScript dan Web API bawaan browser (`Blob`, `navigator.clipboard`) tanpa package tambahan.
- Seluruh library di atas di-import secara dinamis (`import(...)`) hanya saat tombol export diklik agar ukuran bundle awal tetap ringan.

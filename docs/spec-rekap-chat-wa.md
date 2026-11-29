# Spesifikasi Teknis & Daftar Pola Parser — Free Tool Rekap Chat WA (`BantuUsaha.dev`)

Dokumen ini berisi spesifikasi MVP dan aturan parsing rule-based untuk tool gratis **Rekap Chat WA → Invoice PDF & Excel** (100% client-side, tanpa backend/API AI berbayar).

---

## 1. Tujuan & Batasan MVP

- **Target Pengguna:** Admin & owner UMKM Indonesia (F&B, hampers, konveksi, toko online, jasa lokal) yang menerima order lewat WhatsApp.
- **Arsitektur:** Single-Page App (React + TypeScript + Vite), deploy statis gratis di Vercel (`/rekap-wa` atau subdomain `tools.bantuusahadev.vercel.app`).
- **Privasi:** 100% proses parsing, penyimpanan profil toko (`localStorage`), dan pembuatan PDF/Excel berjalan di browser pengguna—tidak ada data order yang dikirim ke server.
- **Prinsip Utama Parser:** Lebih baik menandai baris ambigu (`needsReview: true`) agar admin koreksi 1 klik di tabel daripada menebak diam-diam dan menghasilkan total salah.

---

## 2. TypeScript Data Schema

```ts
export interface StoreProfile {
  storeName: string;
  phone: string;
  address?: string;
  paymentInfo?: string; // misal: "BCA 1234567890 a.n. Nama Toko"
  logoDataUrl?: string; // opsional, base64 kecil di localStorage
}

export interface OrderItem {
  id: string;
  name: string;
  qty: number;
  unit?: string;         // pcs, box, porsi, kg, pack
  unitPrice: number;     // 0 jika belum terdeteksi
  subtotal: number;      // qty * unitPrice
  rawLine: string;       // baris asli untuk audit/debug
  confidence: 'high' | 'medium' | 'low';
}

export interface ParsedOrder {
  id: string;
  invoiceNumber: string; // misal: INV-20261129-001
  orderDate: string;     // YYYY-MM-DD
  customerName: string;
  customerPhone: string; // dinormalisasi ke 08xx atau +628xx
  customerAddress: string;
  items: OrderItem[];
  shippingFee: number;
  discountAmount: number;
  discountPercent?: number;
  paidAmount: number;    // jika ada DP / lunas
  paymentMethod?: string; // TF BCA, QRIS, COD, dll.
  notes: string;
  grandTotal: number;
  warnings: string[];    // daftar baris/field yang perlu dicek admin
}
```

---

## 3. Daftar Pola Chat WA Indonesia yang Harus Didukung

### A. Pembersihan Header Copy-Paste WhatsApp
Admin sering langsung blok & copy beberapa pesan sekaligus dari WhatsApp Web/HP. Parser wajib membersihkan prefix timestamp sebelum ekstraksi:

| Gaya Copy-Paste WA | Contoh Input | Hasil Bersih |
| :--- | :--- | :--- |
| WA Web / Desktop | `[14.22, 29/11/2026] Budi: Kak pesan 2x Ayam Bakar` | `Kak pesan 2x Ayam Bakar` (pengirim `Budi` disimpan sebagai kandidat `customerName`) |
| WA Export Android | `29/11/26 14.22 - +62 812-3456-7890: Nama: Sari` | `Nama: Sari` (nomor disimpan sebagai kandidat `customerPhone`) |
| Multi-Order Batch | Beberapa blok dipisah baris kosong ganda atau pemisah `---` / `===` | Dipecah menjadi beberapa `ParsedOrder` terpisah |

### B. Pola Identitas Pembeli (Metadata)
Parser mendeteksi label *case-insensitive* dengan pemisah `:`, `=`, atau `-`:

| Field | Kata Kunci / Alias | Contoh Input |
| :--- | :--- | :--- |
| **Nama** | `nama`, `a/n`, `an`, `atas nama`, `pemesan`, `penerima`, `kak`, `atasnama` | `a/n Budi Santoso` → `Budi Santoso` |
| **No. HP** | `hp`, `no hp`, `wa`, `no wa`, `telp`, `tlp`, atau deteksi pola nomor mandiri | `+62 812-3456-7890` / `0812 3456 7890` → `081234567890` |
| **Alamat** | `alamat`, `kirim ke`, `tujuan`, `lokasi`, `almt` | `Alamat: Jl. Melati No. 5, Cibubur` |
| **Catatan** | `catatan`, `note`, `notes`, `ket`, `keterangan`, `request`, `req` | `Req: sambal dipisah, jangan pedas` |

### C. Pola Penulisan Harga Indonesia (Price Normalizer)
Ini bagian paling krusial karena penulisan harga di chat WA sangat beragam:

| Pola Harga | Contoh Input | Nilai Numerik | Catatan Normalisasi |
| :--- | :--- | ---: | :--- |
| Singkatan `rb` / `ribu` | `25rb`, `25 rb`, `25ribu`, `25.5rb`, `25,5rb` | `25000`, `25500` | Kalikan `1000`; koma/titik desimal di depan `rb` diperlakukan sebagai desimal |
| Singkatan `k` | `25k`, `25K`, `12.5k`, `@15k` | `25000`, `12500`, `15000` | Kalikan `1000` (abaikan `kg`, `km`, `kaleng`) |
| Singkatan `jt` / `juta` | `1.5jt`, `2 juta` | `1500000`, `2000000` | Kalikan `1000000` |
| Format Rupiah standar | `Rp25.000`, `Rp 25.000,-`, `IDR 25,000` | `25000` | Hapus `Rp`/`IDR`/`,-` dan pemisah ribuan `.` atau `,` |
| Angka polos >= 1.000 | `@25000`, `25.000`, `150000` | `25000`, `150000` | Hanya ambil jika bukan nomor HP, kode pos (5 digit setelah alamat), atau ukuran volume (`250ml`, `500gr`) |

### D. Pola Item, Kuantitas & Harga Satuan vs. Harga Total
Parser harus membedakan **harga satuan** (`@25rb`) vs **total baris** (`= 50rb`):

| Pola Baris Item | Contoh Input | Qty | Item | Unit Price | Subtotal |
| :--- | :--- | ---: | :--- | ---: | ---: |
| Qty di depan (`Nx`) | `2x Ayam Bakar @25rb` | 2 | Ayam Bakar | 25.000 | 50.000 |
| Qty di depan + satuan | `3 box Brownies Panggang 45k` | 3 | Brownies Panggang | 45.000 | 135.000 |
| Bullet / nomor urut | `1. Nasi Goreng Spesial x2 @20.000` | 2 | Nasi Goreng Spesial | 20.000 | 40.000 |
| Qty di belakang (`xN`) | `Es Teh Manis x3 = 15rb` | 3 | Es Teh Manis | 5.000 | 15.000 |
| Harga total eksplisit | `2 pcs Kaos Polos total 120rb` | 2 | Kaos Polos | 60.000 | 120.000 |
| Tanpa harga | `- 2x Kopi Susu Gula Aren` | 2 | Kopi Susu Gula Aren | `0` *(warning)* | `0` |
| Tanpa qty | `Kue Nastar 500gr @85rb` | 1 | Kue Nastar 500gr | 85.000 | 85.000 |
| Inline dipisah koma | `pesan ayam bakar 2 @25rb, es teh 3 @5rb` | 2 & 3 | Ayam Bakar & Es Teh | 25.000 & 5.000 | 65.000 |

### E. Pola Ongkir, Diskon & Pembayaran

| Kategori | Kata Kunci | Contoh Input | Efek ke Kalkulasi |
| :--- | :--- | :--- | :--- |
| **Ongkir** | `ongkir`, `ongkos kirim`, `kurir`, `gosend`, `grab`, `jne`, `jnt`, `sicepat`, `delivery` | `Ongkir 12rb` | Tambah ke `shippingFee` |
| **Diskon Nominal** | `diskon`, `disc`, `potongan`, `voucher`, `promo` | `Diskon 10rb` | Kurangi `discountAmount` |
| **Diskon Persen** | `diskon 10%`, `disc 15%` | `Disc 10%` | Hitung dari total subtotal item |
| **DP / Pelunasan** | `dp`, `uang muka`, `transfer`, `tf`, `cod`, `qris`, `lunas` | `DP 50rb TF BCA` | Simpan `paidAmount` & `paymentMethod`, tampilkan **Sisa Bayar** di invoice |

---

## 4. Pipeline Parsing (5 Tahap Deterministik)

1. **Pre-Processing & Splitting**
   - Normalisasi line ending (`\r\n` → `\n`), hapus karakter zero-width/emoji dekoratif berlebih.
   - Bersihkan timestamp WA (`[HH.MM, DD/MM/YYYY] Nama:`) dan simpan nama/nomor pengirim sebagai fallback metadata.
   - Pecah input menjadi beberapa blok order jika pengguna mengaktifkan mode **Batch / Multi-Order** (berdasarkan pemisah `---` atau kemunculan ulang header `Nama:`).
2. **Metadata Extraction (Pass 1)**
   - Ekstrak `customerPhone` terlebih dahulu (regex `(?:\+62|62|0)8[1-9][0-9\-\s]{7,12}`) lalu **hapus/masking** dari baris agar tidak pernah salah terbaca sebagai harga!
   - Ekstrak `customerName`, `customerAddress`, `notes`, `shippingFee`, `discount`, dan `paymentMethod` dari baris berlabel.
3. **Item Line Detection & Tokenization (Pass 2)**
   - Untuk baris sisa (atau setelah label `Pesanan:` / `Order:`), pecah berdasarkan baris baru; jika hanya 1 baris panjang berisi koma/titik koma, pecah menjadi sub-item.
   - Buang kata pembuka basa-basi (*"kak"*, *"min"*, *"halo"*, *"mau pesan"*, *"order ya"*, *"tolong"*).
4. **Quantity & Price Disambiguation (Pass 3)**
   - Lindungi angka yang menempel pada satuan ukuran produk (`250ml`, `500gr`, `1L`, `100g`, `4R`, `5R`, `30cm`, `No. 5`) sebelum mencari `qty` dan `price`.
   - Jika ada tanda `@` sebelum harga → pasti `unitPrice`.
   - Jika ada tanda `=` atau kata `total` / `jadi` sebelum harga → itu `subtotal`, maka `unitPrice = subtotal / qty`.
   - Jika tidak ada `@` maupun `=` dan `qty > 1` → default anggap sebagai `unitPrice` (paling umum di chat UMKM) namun set `confidence: 'medium'` + tooltip info.
5. **Validation & Totals (Pass 4)**
   - Hitung `subtotal = qty * unitPrice` dan `grandTotal = sum(subtotal) + shippingFee - discountAmount`.
   - Isi array `warnings` jika: `items.length === 0`, ada item dengan `unitPrice === 0`, atau `customerName` kosong.

---

## 5. Edge Cases & Keamanan Export

- **Proteksi Angka Produk (False Positive):** `"Kopi Susu 250ml 2x @18rb"` → `250ml` wajib tetap jadi bagian nama produk, bukan qty `250` atau harga `250`.
- **Proteksi Nomor Rumah / Kode Pos:** `"Jl. Mawar No 12, Bogor 16820"` → angka `12` dan `16820` tidak boleh masuk item/harga karena berada di baris `Alamat`.
- **Keamanan Export CSV / Excel (Formula Injection):** Setiap sel teks (`customerName`, `item.name`, `notes`) yang diawali karakter `=`, `+`, `-`, `@`, `\t`, atau `\r` wajib diprefix apostrof (`'`) saat export CSV/XLSX agar tidak dieksekusi sebagai rumus berbahaya di Excel.
- **Format Rupiah Konsisten:** Seluruh angka di PDF & ringkasan WA diformat `Rp 25.000` (`Intl.NumberFormat('id-ID')`), sementara di Excel/CSV kolom angka disimpan sebagai **tipe numerik murni** agar admin bisa langsung pakai `=SUM(...)`.

---

## 6. Daftar Test Case Wajib (Vitest)

1. Form WA rapi standar (`Nama`, `HP`, `Alamat`, `Pesanan` multi-baris, `Ongkir`).
2. Chat santai 1 paragraf tanpa enter (`Kak pesan ayam bakar 2 @25rb, es teh 3 @5k a/n Budi 0812-3456-7890`).
3. Format copy-paste WA Web lengkap dengan `[14.20, 29/11/2026] Nama:`.
4. Variasi harga desimal (`12.5k`, `12,5rb`, `Rp 12.500,-`).
5. Perbedaan harga satuan (`@20rb`) vs harga total baris (`= 60rb` untuk `3x`).
6. Produk mengandung angka ukuran (`Nastar 500gr 2 toples @85rb`, `Kopi 1L x2 65k`).
7. Item tanpa harga (harus tetap masuk tabel dengan `unitPrice: 0` dan memunculkan `warning`).
8. Item tanpa qty eksplisit (default `qty: 1`).
9. Diskon nominal (`Diskon 10rb`) dan diskon persen (`Disc 10%`).
10. Pembayaran DP (`DP 50rb TF BCA`) menghasilkan sisa bayar yang akurat.
11. Nomor HP berbagai format (`+62 812...`, `62812...`, `0812-...`) tidak bocor ke parser harga.
12. Batch input 3 order sekaligus dipisah `---` menghasilkan 3 `ParsedOrder` terpisah.
13. Input kosong / hanya sapaan (*"Halo kak masih buka?"*) menghasilkan 0 item + pesan ramah tanpa crash.
14. Input berbahaya (`=cmd|' /C calc'!A0` di nama/catatan) tersanitasi saat export CSV/Excel.
15. Baris typo / angka aneh tetap tertangkap dengan `confidence: 'low'` sehingga mudah diedit admin di UI.

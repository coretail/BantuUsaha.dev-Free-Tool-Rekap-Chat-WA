import { describe, expect, it } from 'vitest';
import {
  extractPriceMatches,
  parseIndonesianPrice,
  parseOrder,
  parseOrders,
} from '../src/parser';

describe('Parser Chat WA UMKM Indonesia', () => {
  it('1. parses standard neat WA order form (Nama, HP, Alamat, Pesanan, Ongkir)', () => {
    const input = `
Nama: Sari Dewi
HP: 0812-3456-7890
Alamat: Jl. Melati No. 5, Cibubur, Bogor 16820
Pesanan:
- 2x Ayam Bakar @25rb
- 3 box Brownies Panggang 45k
Ongkir: 12rb
Catatan: sambal dipisah, jangan pedas
    `;

    const order = parseOrder(input, { orderDate: '2026-11-29' });

    expect(order.invoiceNumber).toBe('INV-20261129-001');
    expect(order.customerName).toBe('Sari Dewi');
    expect(order.customerPhone).toBe('081234567890');
    expect(order.customerAddress).toBe('Jl. Melati No. 5, Cibubur, Bogor 16820');
    expect(order.notes).toBe('sambal dipisah, jangan pedas');
    expect(order.shippingFee).toBe(12_000);
    expect(order.items).toHaveLength(2);

    expect(order.items[0]).toMatchObject({
      name: 'Ayam Bakar',
      qty: 2,
      unitPrice: 25_000,
      subtotal: 50_000,
      confidence: 'high',
    });
    expect(order.items[1]).toMatchObject({
      name: 'Brownies Panggang',
      qty: 3,
      unit: 'box',
      unitPrice: 45_000,
      subtotal: 135_000,
      confidence: 'medium',
    });
    expect(order.grandTotal).toBe(197_000);
    expect(order.warnings).toHaveLength(0);
  });

  it('2. parses casual 1-paragraph chat without newlines', () => {
    const input =
      'Kak pesan ayam bakar 2 @25rb, es teh 3 @5k a/n Budi 0812-3456-7890';

    const order = parseOrder(input);

    expect(order.customerName).toBe('Budi');
    expect(order.customerPhone).toBe('081234567890');
    expect(order.items).toHaveLength(2);
    expect(order.items[0]).toMatchObject({
      name: 'ayam bakar',
      qty: 2,
      unitPrice: 25_000,
      subtotal: 50_000,
    });
    expect(order.items[1]).toMatchObject({
      name: 'es teh',
      qty: 3,
      unitPrice: 5_000,
      subtotal: 15_000,
    });
    expect(order.grandTotal).toBe(65_000);
  });

  it('3. cleans WA Web & WA Export Android timestamps and captures fallback sender metadata', () => {
    const waWebInput = `
[14.20, 29/11/2026] Budi Santoso: Kak pesan 2x Ayam Bakar @25rb
[14.21, 29/11/2026] Budi Santoso: Alamat: Jl. Sudirman No 10
    `;
    const webOrder = parseOrder(waWebInput);
    expect(webOrder.customerName).toBe('Budi Santoso');
    expect(webOrder.customerAddress).toBe('Jl. Sudirman No 10');
    expect(webOrder.items).toHaveLength(1);
    expect(webOrder.items[0]).toMatchObject({
      name: 'Ayam Bakar',
      qty: 2,
      unitPrice: 25_000,
    });

    const androidInput = `
29/11/26 14.22 - +62 812-3456-7890: Nama: Sari
29/11/26 14.22 - +62 812-3456-7890: 1. Nasi Goreng Spesial x2 @20.000
    `;
    const androidOrder = parseOrder(androidInput);
    expect(androidOrder.customerName).toBe('Sari');
    expect(androidOrder.customerPhone).toBe('081234567890');
    expect(androidOrder.items[0]).toMatchObject({
      name: 'Nasi Goreng Spesial',
      qty: 2,
      unitPrice: 20_000,
      subtotal: 40_000,
    });
  });

  it('4. normalizes Indonesian decimal, suffix, and currency price formats while ignoring size units', () => {
    expect(parseIndonesianPrice('12.5k')).toBe(12_500);
    expect(parseIndonesianPrice('12,5rb')).toBe(12_500);
    expect(parseIndonesianPrice('25.5rb')).toBe(25_500);
    expect(parseIndonesianPrice('Rp 12.500,-')).toBe(12_500);
    expect(parseIndonesianPrice('IDR 25,000')).toBe(25_000);
    expect(parseIndonesianPrice('1.5jt')).toBe(1_500_000);
    expect(parseIndonesianPrice('2 juta')).toBe(2_000_000);

    expect(parseIndonesianPrice('2kg')).toBeNull();
    expect(parseIndonesianPrice('5km')).toBeNull();
    expect(parseIndonesianPrice('250ml')).toBeNull();
    expect(parseIndonesianPrice('500gr')).toBeNull();
    expect(parseIndonesianPrice('4R')).toBeNull();
    expect(parseIndonesianPrice('2 kaleng')).toBeNull();

    const matches = extractPriceMatches(
      'Beli 2kg Beras 250ml sirup 5km @12,5rb + 12.5k = Rp 12.500,-',
    );
    expect(matches.map((m) => m.value)).toEqual([12_500, 12_500, 12_500]);
  });

  it('5. disambiguates unit price (@20rb) vs line total (= 60rb or total 120rb)', () => {
    const input = `
Nama: Rina
1. Ayam Geprek 3x @20rb
2. Es Teh Manis x3 = 15rb
3. 2 pcs Kaos Polos total 120rb
    `;

    const order = parseOrder(input);
    expect(order.items).toHaveLength(3);

    expect(order.items[0]).toMatchObject({
      name: 'Ayam Geprek',
      qty: 3,
      unitPrice: 20_000,
      subtotal: 60_000,
      confidence: 'high',
    });
    expect(order.items[1]).toMatchObject({
      name: 'Es Teh Manis',
      qty: 3,
      unitPrice: 5_000,
      subtotal: 15_000,
      confidence: 'high',
    });
    expect(order.items[2]).toMatchObject({
      name: 'Kaos Polos',
      qty: 2,
      unit: 'pcs',
      unitPrice: 60_000,
      subtotal: 120_000,
      confidence: 'high',
    });
    expect(order.grandTotal).toBe(195_000);
  });

  it('6. protects product size/measurement numbers from leaking into qty or price', () => {
    const input = `
Nama: Dimas
Nastar 500gr 2 toples @85rb
Kopi 1L x2 65k
Kopi Susu 250ml 2x @18rb
Cetak Foto 4R 5 lbr @3rb
    `;

    const order = parseOrder(input);
    expect(order.items).toHaveLength(4);

    expect(order.items[0]).toMatchObject({
      name: 'Nastar 500gr',
      qty: 2,
      unit: 'toples',
      unitPrice: 85_000,
      subtotal: 170_000,
    });
    expect(order.items[1]).toMatchObject({
      name: 'Kopi 1L',
      qty: 2,
      unitPrice: 65_000,
      subtotal: 130_000,
      confidence: 'medium',
    });
    expect(order.items[2]).toMatchObject({
      name: 'Kopi Susu 250ml',
      qty: 2,
      unitPrice: 18_000,
      subtotal: 36_000,
    });
    expect(order.items[3]).toMatchObject({
      name: 'Cetak Foto 4R',
      qty: 5,
      unit: 'lbr',
      unitPrice: 3_000,
      subtotal: 15_000,
    });
  });

  it('7. keeps items without price at unitPrice 0 and emits a warning', () => {
    const input = `
Nama: Tari
- 2x Kopi Susu Gula Aren
    `;

    const order = parseOrder(input);
    expect(order.items).toHaveLength(1);
    expect(order.items[0]).toMatchObject({
      name: 'Kopi Susu Gula Aren',
      qty: 2,
      unitPrice: 0,
      subtotal: 0,
      confidence: 'low',
    });
    expect(order.grandTotal).toBe(0);
    expect(order.warnings.length).toBeGreaterThan(0);
    expect(order.warnings.some((w) => w.includes('Kopi Susu Gula Aren'))).toBe(
      true,
    );
  });

  it('8. defaults qty to 1 when quantity is not specified', () => {
    const input = `
Nama: Hendra
Kue Nastar 500gr @85rb
    `;

    const order = parseOrder(input);
    expect(order.items).toHaveLength(1);
    expect(order.items[0]).toMatchObject({
      name: 'Kue Nastar 500gr',
      qty: 1,
      unitPrice: 85_000,
      subtotal: 85_000,
      confidence: 'high',
    });
  });

  it('9. applies nominal discounts and percentage discounts accurately', () => {
    const nominalOrder = parseOrder(`
Nama: Lina
2x Paket Hampers @100rb
Diskon 10rb
Ongkir 15rb
    `);
    expect(nominalOrder.discountAmount).toBe(10_000);
    expect(nominalOrder.grandTotal).toBe(205_000);

    const percentOrder = parseOrder(`
Nama: Eko
2x Paket Hampers @100rb
Disc 10%
Ongkir 15rb
    `);
    expect(percentOrder.discountPercent).toBe(10);
    expect(percentOrder.discountAmount).toBe(20_000);
    expect(percentOrder.grandTotal).toBe(195_000);
  });

  it('10. extracts DP payment and method for accurate remaining balance', () => {
    const order = parseOrder(`
Nama: Maya
2x Kue Tart @150rb
Ongkir 20rb
DP 50rb TF BCA
    `);

    expect(order.grandTotal).toBe(320_000);
    expect(order.paidAmount).toBe(50_000);
    expect(order.paymentMethod).toBe('TF BCA');
    expect(order.grandTotal - order.paidAmount).toBe(270_000);
  });

  it('11. normalizes various Indonesian phone formats without leaking digits into price', () => {
    const formats = [
      'Nama: A\nHP: +62 812-3456-7890\n1x Roti @15rb',
      'Nama: B\nWA: 6281234567890\n1x Roti @15rb',
      'Nama: C\n1x Roti @15rb 0812-3456-7890',
    ];

    for (const sample of formats) {
      const order = parseOrder(sample);
      expect(order.customerPhone).toBe('081234567890');
      expect(order.items).toHaveLength(1);
      expect(order.items[0].unitPrice).toBe(15_000);
      expect(order.grandTotal).toBe(15_000);
    }
  });

  it('12. splits batch input of 3 orders separated by --- or repeated Nama headers', () => {
    const batchDash = `
Nama: Order Satu
1x Bakso @15rb
---
Nama: Order Dua
2x Mie Ayam @12rb
---
Nama: Order Tiga
3x Es Jeruk @5rb
    `;

    const orders = parseOrders(batchDash, {
      mode: 'batch',
      orderDate: '2026-11-29',
    });
    expect(orders).toHaveLength(3);
    expect(orders.map((o) => o.invoiceNumber)).toEqual([
      'INV-20261129-001',
      'INV-20261129-002',
      'INV-20261129-003',
    ]);
    expect(orders.map((o) => o.customerName)).toEqual([
      'Order Satu',
      'Order Dua',
      'Order Tiga',
    ]);
    expect(orders.map((o) => o.grandTotal)).toEqual([15_000, 24_000, 15_000]);

    const batchRepeatedName = `
Nama: Andi
1x Kopi @18rb

Nama: Sinta
2x Teh @5rb
    `;
    const splitByName = parseOrders(batchRepeatedName, { mode: 'batch' });
    expect(splitByName).toHaveLength(2);
    expect(splitByName[0].customerName).toBe('Andi');
    expect(splitByName[1].customerName).toBe('Sinta');
  });

  it('13. handles empty input and greeting-only messages safely without crashing', () => {
    const emptyOrder = parseOrder('');
    expect(emptyOrder.items).toHaveLength(0);
    expect(emptyOrder.grandTotal).toBe(0);
    expect(emptyOrder.warnings.length).toBeGreaterThan(0);

    const greetingOrder = parseOrder('Halo kak masih buka?');
    expect(greetingOrder.items).toHaveLength(0);
    expect(greetingOrder.grandTotal).toBe(0);
    expect(greetingOrder.warnings.length).toBeGreaterThan(0);
  });

  it('14. preserves dangerous formula-like strings safely in metadata fields without executing or misparsing', () => {
    const order = parseOrder(`
Nama: =cmd|' /C calc'!A0
HP: 081234567890
Catatan: +1+1
1x Brownies @45rb
    `);

    expect(order.customerName).toBe("=cmd|' /C calc'!A0");
    expect(order.notes).toBe('+1+1');
    expect(order.items).toHaveLength(1);
    expect(order.grandTotal).toBe(45_000);
  });

  it('15. flags typo or ambiguous weird-number lines with low confidence and warning', () => {
    const order = parseOrder(`
Nama: Rudi
Ayam Geprek 2x 25r
Sate 3x @abc
Bakso 3x = 10rb
    `);

    expect(order.items).toHaveLength(3);
    expect(order.items[0].confidence).toBe('low');
    expect(order.items[0].unitPrice).toBe(0);
    expect(order.items[1].confidence).toBe('low');
    expect(order.items[1].unitPrice).toBe(0);
    expect(order.items[2].confidence).toBe('low');
    expect(order.warnings.length).toBeGreaterThanOrEqual(3);
  });
});

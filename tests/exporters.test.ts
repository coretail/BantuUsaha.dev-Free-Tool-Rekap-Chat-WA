import { describe, expect, it } from 'vitest';
import {
  buildCsvContent,
  buildPdfInvoiceFileName,
  buildSpreadsheetRows,
  buildSummaryRows,
  buildXlsxSheetData,
  escapeCsvCell,
  formatBatchWaSummary,
  formatOrderWaSummary,
  formatRupiah,
  sanitizeSpreadsheetText,
} from '../src/exporters';
import type { ParsedOrder, StoreProfile } from '../src/parser';

const SAMPLE_STORE: StoreProfile = {
  storeName: 'Dapur Bu Sari',
  phone: '0812-3456-7890',
  address: 'Jl. Pajajaran No. 12, Bogor',
  paymentInfo: 'BCA 1234567890 a.n. Sari Dewi',
};

function makeSampleOrder(overrides: Partial<ParsedOrder> = {}): ParsedOrder {
  return {
    id: 'order-1',
    invoiceNumber: 'INV-20261129-001',
    orderDate: '2026-11-29',
    customerName: 'Budi Santoso',
    customerPhone: '081234567890',
    customerAddress: 'Jl. Melati No. 5, Bogor',
    items: [
      {
        id: 'item-1',
        name: 'Ayam Bakar',
        qty: 2,
        unit: 'porsi',
        unitPrice: 25_000,
        subtotal: 50_000,
        rawLine: '2x Ayam Bakar @25rb',
        confidence: 'high',
      },
      {
        id: 'item-2',
        name: 'Es Teh Manis',
        qty: 3,
        unit: 'gelas',
        unitPrice: 5_000,
        subtotal: 15_000,
        rawLine: '3x Es Teh Manis @5rb',
        confidence: 'high',
      },
    ],
    shippingFee: 12_000,
    discountAmount: 5_000,
    paidAmount: 50_000,
    paymentMethod: 'TF BCA',
    notes: 'Sambal dipisah',
    grandTotal: 72_000,
    warnings: [],
    ...overrides,
  };
}

describe('Exporters & Formula Injection Protection', () => {
  it('sanitizes dangerous formula prefixes in spreadsheet text cells', () => {
    expect(sanitizeSpreadsheetText("=cmd|' /C calc'!A0")).toBe(
      "'=cmd|' /C calc'!A0",
    );
    expect(sanitizeSpreadsheetText('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetText('-2+3')).toBe("'-2+3");
    expect(sanitizeSpreadsheetText('@SUM(1+1)')).toBe("'@SUM(1+1)");
    expect(sanitizeSpreadsheetText('\t=HYPERLINK()')).toBe("'\t=HYPERLINK()");
    expect(sanitizeSpreadsheetText('\r=1+1')).toBe("'\r=1+1");
    expect(sanitizeSpreadsheetText('Budi Santoso')).toBe('Budi Santoso');
    expect(sanitizeSpreadsheetText('')).toBe('');
  });

  it('escapes CSV cells per RFC 4180 while keeping numbers unquoted', () => {
    expect(escapeCsvCell(25000)).toBe('25000');
    expect(escapeCsvCell(0)).toBe('0');
    expect(escapeCsvCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
    expect(escapeCsvCell('Jl. Melati, Bogor')).toBe('"Jl. Melati, Bogor"');
    expect(escapeCsvCell('Catatan "Pedas"')).toBe('"Catatan ""Pedas"""');
    expect(escapeCsvCell('Baris 1\nBaris 2')).toBe('"Baris 1\nBaris 2"');
  });

  it('formats Rupiah consistently with id-ID locale', () => {
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(25_000)).toBe('Rp 25.000');
    expect(formatRupiah(1_500_000)).toBe('Rp 1.500.000');
  });

  it('keeps spreadsheet numeric columns as pure numbers and avoids double-counting multi-item orders', () => {
    const order = makeSampleOrder();
    const rows = buildSpreadsheetRows([order]);

    expect(rows).toHaveLength(2);
    // Order-level totals only on first row so =SUM(...) is exact
    expect(rows[0].shippingFee).toBe(12_000);
    expect(rows[0].discountAmount).toBe(5_000);
    expect(rows[0].grandTotal).toBe(72_000);
    expect(rows[0].paidAmount).toBe(50_000);
    expect(rows[0].remainingBalance).toBe(22_000);

    expect(rows[1].shippingFee).toBe(0);
    expect(rows[1].discountAmount).toBe(0);
    expect(rows[1].grandTotal).toBe(0);
    expect(rows[1].paidAmount).toBe(0);
    expect(rows[1].remainingBalance).toBe(0);

    const sumGrandTotal = rows.reduce((sum, r) => sum + r.grandTotal, 0);
    const sumItemSubtotal = rows.reduce((sum, r) => sum + r.itemSubtotal, 0);
    expect(sumGrandTotal).toBe(72_000);
    expect(sumItemSubtotal).toBe(65_000);

    const summary = buildSummaryRows([order]);
    expect(summary).toHaveLength(1);
    expect(summary[0]).toMatchObject({
      totalItems: 5,
      itemsSubtotal: 65_000,
      shippingFee: 12_000,
      discountAmount: 5_000,
      grandTotal: 72_000,
      paidAmount: 50_000,
      remainingBalance: 22_000,
    });
  });

  it('protects CSV and XLSX workbook cells from formula injection while preserving Number cell types', () => {
    const maliciousOrder = makeSampleOrder({
      customerName: "=cmd|' /C calc'!A0",
      notes: '+SUM(A1:A2)',
      items: [
        {
          id: 'item-1',
          name: '@evil',
          qty: 2,
          unitPrice: 15_000,
          subtotal: 30_000,
          rawLine: '@evil',
          confidence: 'high',
        },
      ],
      shippingFee: 0,
      discountAmount: 0,
      paidAmount: 0,
      grandTotal: 30_000,
    });

    const csv = buildCsvContent([maliciousOrder]);
    expect(csv).toContain("'=cmd|' /C calc'!A0");
    expect(csv).toContain("'+SUM(A1:A2)");
    expect(csv).toContain("'@evil");
    // Numeric columns remain bare numbers in CSV
    expect(csv).toContain(',2,,15000,30000,0,0,30000,0,30000,');

    const xlsxPayload = buildXlsxSheetData([maliciousOrder]);
    // Header + 1 body row
    expect(xlsxPayload.detailSheetData).toHaveLength(2);
    expect(xlsxPayload.summarySheetData).toHaveLength(2);

    const detailBody = xlsxPayload.detailSheetData[1];
    expect(detailBody[2]).toMatchObject({
      value: "'=cmd|' /C calc'!A0",
      type: String,
    });
    expect(detailBody[5]).toMatchObject({ value: "'@evil", type: String });
    expect(detailBody[6]).toMatchObject({ value: 2, type: Number });
    expect(detailBody[8]).toMatchObject({ value: 15_000, type: Number });
    expect(detailBody[12]).toMatchObject({ value: 30_000, type: Number });
  });

  it('formats single and batch WhatsApp confirmation messages accurately', () => {
    const dpOrder = makeSampleOrder();
    const waText = formatOrderWaSummary(dpOrder, SAMPLE_STORE);

    expect(waText).toContain('*KONFIRMASI PESANAN — Dapur Bu Sari*');
    expect(waText).toContain('INV-20261129-001');
    expect(waText).toContain('1. Ayam Bakar (2 porsi x Rp 25.000) = Rp 50.000');
    expect(waText).toContain('Ongkir: Rp 12.000');
    expect(waText).toContain('Diskon: -Rp 5.000');
    expect(waText).toContain('*Total Bayar: Rp 72.000*');
    expect(waText).toContain('DP / Dibayar: Rp 50.000 (TF BCA)');
    expect(waText).toContain('*Sisa Bayar: Rp 22.000*');
    expect(waText).toContain('Info Transfer: BCA 1234567890 a.n. Sari Dewi');

    const paidOrder = makeSampleOrder({
      id: 'order-2',
      invoiceNumber: 'INV-20261129-002',
      paidAmount: 72_000,
    });
    expect(formatOrderWaSummary(paidOrder)).toContain('*Status: LUNAS*');

    const unpricedOrder = makeSampleOrder({
      items: [
        {
          id: 'item-x',
          name: 'Kopi Susu',
          qty: 2,
          unitPrice: 0,
          subtotal: 0,
          rawLine: '2x Kopi Susu',
          confidence: 'low',
        },
      ],
      grandTotal: 0,
      paidAmount: 0,
    });
    expect(formatOrderWaSummary(unpricedOrder)).toContain(
      '1. Kopi Susu (2) — harga menyusul',
    );

    const batchText = formatBatchWaSummary([dpOrder, paidOrder], SAMPLE_STORE);
    expect(batchText).toContain('*Rekap 2 Pesanan (Total: Rp 144.000)*');
    expect(batchText).toContain('INV-20261129-001');
    expect(batchText).toContain('INV-20261129-002');
  });

  it('builds safe PDF filenames for single and batch orders', () => {
    expect(buildPdfInvoiceFileName([makeSampleOrder()])).toBe(
      'INV-20261129-001.pdf',
    );
    expect(
      buildPdfInvoiceFileName([
        makeSampleOrder(),
        makeSampleOrder({ id: 'order-2', invoiceNumber: 'INV-20261129-002' }),
      ]),
    ).toBe('rekap-invoice-20261129.pdf');
  });
});

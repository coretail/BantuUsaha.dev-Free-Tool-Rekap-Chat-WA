import type {
  CellObject,
  Row,
  SheetData,
} from 'write-excel-file/browser';
import type { ParsedOrder } from '../parser';
import { escapeCsvCell, sanitizeSpreadsheetText } from './sanitize';

export interface SpreadsheetDetailRow {
  invoiceNumber: string;
  orderDate: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  itemName: string;
  qty: number;
  unit: string;
  unitPrice: number;
  itemSubtotal: number;
  shippingFee: number;
  discountAmount: number;
  grandTotal: number;
  paidAmount: number;
  remainingBalance: number;
  paymentMethod: string;
  notes: string;
}

export interface SpreadsheetSummaryRow {
  invoiceNumber: string;
  orderDate: string;
  customerName: string;
  customerPhone: string;
  totalItems: number;
  itemsSubtotal: number;
  shippingFee: number;
  discountAmount: number;
  grandTotal: number;
  paidAmount: number;
  remainingBalance: number;
  paymentMethod: string;
  notes: string;
}

const DETAIL_HEADERS = [
  'No. Invoice',
  'Tanggal',
  'Nama Pembeli',
  'No. HP',
  'Alamat',
  'Nama Item',
  'Qty',
  'Satuan',
  'Harga Satuan',
  'Subtotal Item',
  'Ongkir',
  'Diskon',
  'Grand Total',
  'DP / Dibayar',
  'Sisa Bayar',
  'Metode Bayar',
  'Catatan',
] as const;

const SUMMARY_HEADERS = [
  'No. Invoice',
  'Tanggal',
  'Nama Pembeli',
  'No. HP',
  'Jumlah Item',
  'Subtotal Item',
  'Ongkir',
  'Diskon',
  'Grand Total',
  'DP / Dibayar',
  'Sisa Bayar',
  'Metode Bayar',
  'Catatan',
] as const;

function toSafeNumber(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function getBatchDateStamp(orders: ParsedOrder[]): string {
  const firstDate = orders[0]?.orderDate ?? '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(firstDate)) {
    return firstDate.replace(/-/g, '');
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Builds item-level rows with order-level amounts placed only on the first row
 * of each order so `=SUM(...)` across any numeric column never double-counts.
 */
export function buildSpreadsheetRows(
  orders: ParsedOrder[],
): SpreadsheetDetailRow[] {
  const rows: SpreadsheetDetailRow[] = [];

  for (const order of orders) {
    const remainingBalance = Math.max(0, order.grandTotal - order.paidAmount);
    const items =
      order.items.length > 0
        ? order.items
        : [
            {
              id: `${order.id}-empty`,
              name: '',
              qty: 0,
              unit: '',
              unitPrice: 0,
              subtotal: 0,
              rawLine: '',
              confidence: 'low' as const,
            },
          ];

    items.forEach((item, idx) => {
      const isFirstRow = idx === 0;
      rows.push({
        invoiceNumber: sanitizeSpreadsheetText(order.invoiceNumber),
        orderDate: sanitizeSpreadsheetText(order.orderDate),
        customerName: sanitizeSpreadsheetText(order.customerName),
        customerPhone: sanitizeSpreadsheetText(order.customerPhone),
        customerAddress: sanitizeSpreadsheetText(order.customerAddress),
        itemName: sanitizeSpreadsheetText(item.name),
        qty: toSafeNumber(item.qty),
        unit: sanitizeSpreadsheetText(item.unit ?? ''),
        unitPrice: toSafeNumber(item.unitPrice),
        itemSubtotal: toSafeNumber(item.subtotal),
        shippingFee: isFirstRow ? toSafeNumber(order.shippingFee) : 0,
        discountAmount: isFirstRow ? toSafeNumber(order.discountAmount) : 0,
        grandTotal: isFirstRow ? toSafeNumber(order.grandTotal) : 0,
        paidAmount: isFirstRow ? toSafeNumber(order.paidAmount) : 0,
        remainingBalance: isFirstRow ? toSafeNumber(remainingBalance) : 0,
        paymentMethod: sanitizeSpreadsheetText(order.paymentMethod ?? ''),
        notes: sanitizeSpreadsheetText(order.notes),
      });
    });
  }

  return rows;
}

/**
 * Builds one summary row per order with pure numeric columns for `=SUM(...)`.
 */
export function buildSummaryRows(
  orders: ParsedOrder[],
): SpreadsheetSummaryRow[] {
  return orders.map((order) => {
    const itemsSubtotal = order.items.reduce(
      (sum, item) => sum + toSafeNumber(item.subtotal),
      0,
    );
    const remainingBalance = Math.max(0, order.grandTotal - order.paidAmount);
    return {
      invoiceNumber: sanitizeSpreadsheetText(order.invoiceNumber),
      orderDate: sanitizeSpreadsheetText(order.orderDate),
      customerName: sanitizeSpreadsheetText(order.customerName),
      customerPhone: sanitizeSpreadsheetText(order.customerPhone),
      totalItems: order.items.reduce((sum, item) => sum + toSafeNumber(item.qty), 0),
      itemsSubtotal,
      shippingFee: toSafeNumber(order.shippingFee),
      discountAmount: toSafeNumber(order.discountAmount),
      grandTotal: toSafeNumber(order.grandTotal),
      paidAmount: toSafeNumber(order.paidAmount),
      remainingBalance: toSafeNumber(remainingBalance),
      paymentMethod: sanitizeSpreadsheetText(order.paymentMethod ?? ''),
      notes: sanitizeSpreadsheetText(order.notes),
    };
  });
}

/**
 * Builds RFC-4180 CSV content with formula-injection protection and pure numeric columns.
 */
export function buildCsvContent(orders: ParsedOrder[]): string {
  const detailRows = buildSpreadsheetRows(orders);
  const headerLine = DETAIL_HEADERS.map((h) => escapeCsvCell(h)).join(',');
  const dataLines = detailRows.map((row) =>
    [
      row.invoiceNumber,
      row.orderDate,
      row.customerName,
      row.customerPhone,
      row.customerAddress,
      row.itemName,
      row.qty,
      row.unit,
      row.unitPrice,
      row.itemSubtotal,
      row.shippingFee,
      row.discountAmount,
      row.grandTotal,
      row.paidAmount,
      row.remainingBalance,
      row.paymentMethod,
      row.notes,
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );

  return [headerLine, ...dataLines].join('\r\n');
}

function headerCell(label: string): CellObject {
  return {
    value: label,
    type: String,
    fontWeight: 'bold',
    backgroundColor: '#0B192C',
    textColor: '#FFFFFF',
  };
}

function textCell(value: string): CellObject {
  return {
    value,
    type: String,
  };
}

function numberCell(value: number): CellObject {
  return {
    value,
    type: Number,
    format: '#,##0',
  };
}

export interface SpreadsheetColumn {
  width?: number;
}

export interface XlsxWorkbookPayload {
  detailSheetData: SheetData;
  summarySheetData: SheetData;
  detailColumns: SpreadsheetColumn[];
  summaryColumns: SpreadsheetColumn[];
}

/**
 * Builds typed multi-sheet cell matrices for `write-excel-file`.
 */
export function buildXlsxSheetData(orders: ParsedOrder[]): XlsxWorkbookPayload {
  const detailRows = buildSpreadsheetRows(orders);
  const summaryRows = buildSummaryRows(orders);

  const detailHeaderRow: Row = DETAIL_HEADERS.map(headerCell);
  const detailBodyRows: Row[] = detailRows.map((row) => [
    textCell(row.invoiceNumber),
    textCell(row.orderDate),
    textCell(row.customerName),
    textCell(row.customerPhone),
    textCell(row.customerAddress),
    textCell(row.itemName),
    numberCell(row.qty),
    textCell(row.unit),
    numberCell(row.unitPrice),
    numberCell(row.itemSubtotal),
    numberCell(row.shippingFee),
    numberCell(row.discountAmount),
    numberCell(row.grandTotal),
    numberCell(row.paidAmount),
    numberCell(row.remainingBalance),
    textCell(row.paymentMethod),
    textCell(row.notes),
  ]);

  const summaryHeaderRow: Row = SUMMARY_HEADERS.map(headerCell);
  const summaryBodyRows: Row[] = summaryRows.map((row) => [
    textCell(row.invoiceNumber),
    textCell(row.orderDate),
    textCell(row.customerName),
    textCell(row.customerPhone),
    numberCell(row.totalItems),
    numberCell(row.itemsSubtotal),
    numberCell(row.shippingFee),
    numberCell(row.discountAmount),
    numberCell(row.grandTotal),
    numberCell(row.paidAmount),
    numberCell(row.remainingBalance),
    textCell(row.paymentMethod),
    textCell(row.notes),
  ]);

  return {
    detailSheetData: [detailHeaderRow, ...detailBodyRows],
    summarySheetData: [summaryHeaderRow, ...summaryBodyRows],
    detailColumns: [
      { width: 20 },
      { width: 13 },
      { width: 22 },
      { width: 16 },
      { width: 28 },
      { width: 26 },
      { width: 8 },
      { width: 10 },
      { width: 15 },
      { width: 15 },
      { width: 13 },
      { width: 13 },
      { width: 15 },
      { width: 15 },
      { width: 15 },
      { width: 14 },
      { width: 28 },
    ],
    summaryColumns: [
      { width: 20 },
      { width: 13 },
      { width: 22 },
      { width: 16 },
      { width: 12 },
      { width: 15 },
      { width: 13 },
      { width: 13 },
      { width: 15 },
      { width: 15 },
      { width: 15 },
      { width: 14 },
      { width: 28 },
    ],
  };
}

/**
 * Triggers a client-side CSV download with UTF-8 BOM for Excel Indonesia compatibility.
 */
export function downloadCsv(orders: ParsedOrder[], filename?: string): void {
  const csv = buildCsvContent(orders);
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename ?? `rekap-order-${getBatchDateStamp(orders)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Dynamically loads `write-excel-file/browser` and downloads a 2-sheet `.xlsx` workbook.
 */
export async function downloadXlsx(
  orders: ParsedOrder[],
  filename?: string,
): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const {
    detailSheetData,
    summarySheetData,
    detailColumns,
    summaryColumns,
  } = buildXlsxSheetData(orders);

  const resolvedFilename =
    filename ?? `rekap-order-${getBatchDateStamp(orders)}.xlsx`;

  await writeXlsxFile([
    {
      sheet: 'Detail Item',
      data: detailSheetData,
      columns: detailColumns,
    },
    {
      sheet: 'Ringkasan Order',
      data: summarySheetData,
      columns: summaryColumns,
    },
  ]).toFile(resolvedFilename);
}

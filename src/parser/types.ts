export interface StoreProfile {
  storeName: string;
  phone: string;
  address?: string;
  paymentInfo?: string;
  logoDataUrl?: string;
}

export type ItemConfidence = 'high' | 'medium' | 'low';

export interface OrderItem {
  id: string;
  name: string;
  qty: number;
  unit?: string;
  unitPrice: number;
  subtotal: number;
  rawLine: string;
  confidence: ItemConfidence;
}

export interface ParsedOrder {
  id: string;
  invoiceNumber: string;
  orderDate: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItem[];
  shippingFee: number;
  discountAmount: number;
  discountPercent?: number;
  paidAmount: number;
  paymentMethod?: string;
  notes: string;
  grandTotal: number;
  warnings: string[];
}

export interface ParseOptions {
  mode?: 'single' | 'batch';
  orderDate?: string;
  invoicePrefix?: string;
}

export interface PreprocessedBlock {
  rawText: string;
  lines: string[];
  fallbackSenderName: string;
  fallbackSenderPhone: string;
}

export interface PriceMatch {
  raw: string;
  value: number;
  index: number;
  endIndex: number;
  kind: 'unit' | 'total' | 'ambiguous';
  hasCurrencyOrSuffix: boolean;
}

import { extractPriceMatches, maskProductSizes } from './price';
import {
  isValidIndonesianPhone,
  normalizePhone,
  PHONE_REGEX,
  preprocessInput,
} from './preprocess';
import type {
  ItemConfidence,
  OrderItem,
  ParsedOrder,
  ParseOptions,
  PreprocessedBlock,
} from './types';

const LABELED_PHONE_REGEX =
  /^(?:no\.?\s*)?(?:hp|wa|whatsapp|telp|tlp|telepon|handphone|kontak|phone)\s*[:=\-]\s*(.+)$/i;

const NAME_LINE_WITH_SEP_REGEX =
  /^(?:nama(?:\s+lengkap|\s+penerima|\s+pemesan)?|atas\s*nama|atasnama|a\/n|an\.?|pemesan|penerima)\s*[:=\-]\s*(.+)$/i;
const NAME_LINE_SPACE_REGEX = /^(?:a\/n|atas\s*nama|atasnama|an\.)\s+(.+)$/i;

const ADDRESS_LINE_REGEX =
  /^(?:alamat(?:\s+lengkap|\s+kirim|\s+pengiriman)?|kirim\s+ke|tujuan|lokasi|almt)\s*[:=\-]\s*(.+)$/i;
const ADDRESS_CONTINUATION_REGEX =
  /^(?:rt|rw|kec|kel|kab|kota|prov|kode\s*pos|patokan)\b/i;

const NOTES_LINE_REGEX =
  /^(?:catatan|note|notes|ket|keterangan|request|req|pesan\s+tambahan)\s*[:=\-]\s*(.+)$/i;

const SHIPPING_LINE_REGEX =
  /^(?:ongkir|ongkos\s+kirim|biaya\s+kirim|kurir|gosend|grab(?:\s*express)?|jne|j&t|jnt|sicepat|anteraja|paxel|delivery|pengiriman)\b(.*)$/i;

const DISCOUNT_LINE_REGEX =
  /^(?:diskon|discount|disc|potongan|voucher|promo)\b(.*)$/i;

const PAYMENT_LINE_REGEX =
  /^(?:dp|uang\s+muka|transfer|tf|cod|qris|lunas|bayar|pembayaran|metode\s+(?:bayar|pembayaran)|payment)\b(.*)$/i;

const PAYMENT_METHOD_REGEX =
  /(?:(?:tf|transfer)\s+(?:bca|bri|bni|mandiri|bsi|btn|cimb|danamon|permata|seabank|jago|[a-z]{2,12})|\b(?:qris|cod|cash|tunai|gopay|ovo|dana|shopeepay|linkaja|bca|bri|bni|mandiri|bsi)\b)/i;

const ORDER_SECTION_HEADER_REGEX =
  /^(?:pesanan|order|orderan|list\s+order|detail\s+order|rincian(?:\s+pesanan)?|item|menu)\s*[:=\-]?\s*(.*)$/i;

const SUMMARY_ECHO_REGEX =
  /^(?:grand\s*total|total(?:\s+(?:bayar|belanja|harga|semua|pesanan))?|subtotal|jumlah|sisa(?:\s+bayar)?)\s*[:=\-]?\s*(?:rp\.?\s*)?[\d.,]+\s*(?:rb|ribu|k|jt|juta)?(?:,-)?\s*$/i;

const INLINE_AN_REGEX =
  /(?:\s|^)(?:a\/n|atas\s*nama|atasnama)\s*[:=\-]?\s*([A-Za-z][A-Za-z\s.'-]{1,40})(?=\s*(?:[,;]|$))/i;

const GREETING_FILLER_REGEX =
  /^(?:halo|hai|hi|hello|assalamualaikum|permisi|selamat\s+(?:pagi|siang|sore|malam)|pagi|siang|sore|malam|kak|min|admin|masih\s+buka|ready|buka\s+gak|buka\s+nggak|terima\s*kasih|makasih|thanks|ok|oke|siap|noted)(?:\s+(?:kak|min|admin|gan|sis|bro|ya|nih|masih\s+buka|buka|ready|dong))*\s*[!.]*$/i;

const UNIT_WORDS =
  'pcs|pc|box|kotak|porsi|bungkus|bks|pack|pak|kg|gr|ons|botol|btl|gelas|cup|buah|bh|unit|set|lusin|kodi|dus|karton|sak|karung|ikat|ekor|potong|ptg|slice|sachet|renteng|strip|tabung|galon|kaleng|klg|biji|butir|paket|pkt|roll|meter|m|pasang|psg|stel|lbr|lembar|toples';

const HAS_QTY_HINT_REGEX = new RegExp(
  `(?:\\d+\\s*[xX×]|[xX×]\\s*\\d+|\\b\\d+\\s+(?:${UNIT_WORDS})\\b)`,
  'i',
);

const LEADING_OPENER_REGEX =
  /^(?:halo|hai|kak|min|admin|permisi|mau|ingin|tolong|pesan|pesen|order|beli|ya|dong|nih|plis|please)\b[\s,:]*/i;

const LEADING_QTY_X_REGEX = /^(\d{1,4})\s*[xX×]\s+/;
const LEADING_QTY_UNIT_REGEX = new RegExp(
  `^(\\d{1,4})\\s+(${UNIT_WORDS})\\b\\s*`,
  'i',
);
const INLINE_X_QTY_REGEX = /(?:^|\s)[xX×]\s*(\d{1,4})(?=\s|$)/;
const INLINE_QTY_X_REGEX = /(?:^|\s)(\d{1,4})\s*[xX×](?=\s|$)/;
const INLINE_QTY_UNIT_REGEX = new RegExp(
  `(?:^|\\s)(\\d{1,4})\\s+(${UNIT_WORDS})\\b`,
  'i',
);
const TRAILING_BARE_QTY_REGEX = /\s+(\d{1,3})$/;
const LEADING_BARE_QTY_REGEX = /^(\d{1,3})\s+(?=[A-Za-z_])/;

const UPPERCASE_PAYMENT_TOKENS = new Set([
  'tf',
  'bca',
  'bri',
  'bni',
  'bsi',
  'btn',
  'cimb',
  'qris',
  'cod',
]);

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizePaymentMethod(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((token) => {
      const lower = token.toLowerCase();
      if (UPPERCASE_PAYMENT_TOKENS.has(lower)) {
        return lower.toUpperCase();
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

interface MutableOrderMetadata {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  shippingFee: number;
  discountAmount: number;
  discountPercent?: number;
  paidAmount: number;
  paymentMethod?: string;
  isPaidFull: boolean;
  notesList: string[];
}

function extractInlinePhones(
  line: string,
  meta: MutableOrderMetadata,
): string {
  const regex = new RegExp(PHONE_REGEX.source, 'g');
  return line
    .replace(regex, (match) => {
      if (!isValidIndonesianPhone(match)) {
        return match;
      }
      if (!meta.customerPhone) {
        meta.customerPhone = normalizePhone(match);
      }
      return ' ';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function tryConsumeMetadataLine(
  line: string,
  meta: MutableOrderMetadata,
  lastField: 'address' | 'other',
): { consumed: boolean; replacement?: string; nextField: 'address' | 'other' } {
  const trimmed = line.trim();
  if (!trimmed) {
    return { consumed: true, nextField: 'other' };
  }

  const nameMatch =
    trimmed.match(NAME_LINE_WITH_SEP_REGEX) ??
    trimmed.match(NAME_LINE_SPACE_REGEX);
  if (nameMatch) {
    const value = nameMatch[1].trim();
    if (value && !meta.customerName) {
      meta.customerName = value;
    }
    return { consumed: true, nextField: 'other' };
  }

  const addressMatch = trimmed.match(ADDRESS_LINE_REGEX);
  if (addressMatch) {
    const value = addressMatch[1].trim();
    if (value) {
      meta.customerAddress = meta.customerAddress
        ? `${meta.customerAddress}, ${value}`
        : value;
    }
    return { consumed: true, nextField: 'address' };
  }

  if (lastField === 'address' && ADDRESS_CONTINUATION_REGEX.test(trimmed)) {
    meta.customerAddress = meta.customerAddress
      ? `${meta.customerAddress}, ${trimmed}`
      : trimmed;
    return { consumed: true, nextField: 'address' };
  }

  const notesMatch = trimmed.match(NOTES_LINE_REGEX);
  if (notesMatch) {
    const value = notesMatch[1].trim();
    if (value) {
      meta.notesList.push(value);
    }
    return { consumed: true, nextField: 'other' };
  }

  const shippingMatch = trimmed.match(SHIPPING_LINE_REGEX);
  if (shippingMatch) {
    const rest = shippingMatch[1].trim();
    if (/^(?:[:=\-]\s*)?(?:gratis|free|0)\b/i.test(rest)) {
      return { consumed: true, nextField: 'other' };
    }
    const prices = extractPriceMatches(trimmed);
    if (prices.length > 0) {
      meta.shippingFee += prices[prices.length - 1].value;
    } else if (rest) {
      const cleanedCourier = rest.replace(/^[:=\-\s]+/, '').trim();
      if (cleanedCourier) {
        meta.notesList.push(`Kurir: ${cleanedCourier}`);
      }
    }
    return { consumed: true, nextField: 'other' };
  }

  const discountMatch = trimmed.match(DISCOUNT_LINE_REGEX);
  if (discountMatch) {
    const pctMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*%/);
    if (pctMatch) {
      const pct = Number.parseFloat(pctMatch[1].replace(',', '.'));
      if (Number.isFinite(pct) && pct > 0) {
        meta.discountPercent = (meta.discountPercent ?? 0) + pct;
      }
    } else {
      const prices = extractPriceMatches(trimmed);
      if (prices.length > 0) {
        meta.discountAmount += prices[prices.length - 1].value;
      }
    }
    return { consumed: true, nextField: 'other' };
  }

  const paymentMatch = trimmed.match(PAYMENT_LINE_REGEX);
  if (paymentMatch) {
    const prices = extractPriceMatches(trimmed);
    if (prices.length > 0) {
      meta.paidAmount += prices[prices.length - 1].value;
    }
    if (/\blunas\b/i.test(trimmed)) {
      meta.isPaidFull = true;
    }
    const methodMatch = trimmed.match(PAYMENT_METHOD_REGEX);
    if (methodMatch) {
      meta.paymentMethod = normalizePaymentMethod(methodMatch[0]);
    }
    return { consumed: true, nextField: 'other' };
  }

  const orderHeaderMatch = trimmed.match(ORDER_SECTION_HEADER_REGEX);
  if (orderHeaderMatch) {
    const rest = orderHeaderMatch[1].trim();
    if (!rest) {
      return { consumed: true, nextField: 'other' };
    }
    return { consumed: false, replacement: rest, nextField: 'other' };
  }

  if (SUMMARY_ECHO_REGEX.test(trimmed)) {
    return { consumed: true, nextField: 'other' };
  }

  return { consumed: false, nextField: 'other' };
}

function isConversationalFiller(line: string): boolean {
  const prices = extractPriceMatches(line);
  if (prices.length > 0) return false;
  if (HAS_QTY_HINT_REGEX.test(line)) return false;

  const trimmed = line.trim();
  if (!trimmed) return true;
  if (trimmed.endsWith('?')) return true;
  return GREETING_FILLER_REGEX.test(trimmed);
}

function stripLeadingFormatting(line: string): string {
  let current = line.trim();
  current = current.replace(/^(?:\d+[.)]\s+|[-*–—>]\s*)/, '').trim();

  let prev = '';
  while (prev !== current) {
    prev = current;
    current = current.replace(LEADING_OPENER_REGEX, '').trim();
  }

  return current;
}

function splitInlineCandidates(line: string): string[] {
  if (!line.includes(';') && !/,\s+/.test(line)) {
    return [line];
  }

  const parts = line
    .split(/\s*;\s*|,\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    return [line];
  }

  const hasMultiplePrices = extractPriceMatches(line).length > 1;
  const qtyCount = parts.filter((p) => HAS_QTY_HINT_REGEX.test(p)).length;

  if (line.includes(';') || hasMultiplePrices || qtyCount > 1) {
    return parts;
  }

  return [line];
}

function parseItemCandidate(
  candidate: string,
  rawLine: string,
  itemId: string,
): OrderItem | null {
  const cleaned = stripLeadingFormatting(candidate);
  if (!cleaned) return null;

  const { masked, restore } = maskProductSizes(cleaned);
  const priceMatches = extractPriceMatches(masked);

  let withoutPrice = masked;
  for (let i = priceMatches.length - 1; i >= 0; i -= 1) {
    const m = priceMatches[i];
    withoutPrice = `${withoutPrice.slice(0, m.index)} ${withoutPrice.slice(m.endIndex)}`;
  }
  withoutPrice = withoutPrice.replace(/\s{2,}/g, ' ').trim();

  let qty = 1;
  let unit: string | undefined;
  let withoutQty = withoutPrice;

  let m: RegExpMatchArray | null = null;
  if ((m = withoutPrice.match(LEADING_QTY_X_REGEX))) {
    qty = Number.parseInt(m[1], 10);
    withoutQty = withoutPrice.slice(m[0].length).trim();
  } else if ((m = withoutPrice.match(LEADING_QTY_UNIT_REGEX))) {
    qty = Number.parseInt(m[1], 10);
    unit = m[2].toLowerCase();
    withoutQty = withoutPrice.slice(m[0].length).trim();
  } else if ((m = withoutPrice.match(INLINE_X_QTY_REGEX))) {
    qty = Number.parseInt(m[1], 10);
    withoutQty = withoutPrice.replace(INLINE_X_QTY_REGEX, ' ').trim();
  } else if ((m = withoutPrice.match(INLINE_QTY_X_REGEX))) {
    qty = Number.parseInt(m[1], 10);
    withoutQty = withoutPrice.replace(INLINE_QTY_X_REGEX, ' ').trim();
  } else if ((m = withoutPrice.match(INLINE_QTY_UNIT_REGEX))) {
    qty = Number.parseInt(m[1], 10);
    unit = m[2].toLowerCase();
    withoutQty = withoutPrice.replace(INLINE_QTY_UNIT_REGEX, ' ').trim();
  } else if ((m = withoutPrice.match(TRAILING_BARE_QTY_REGEX))) {
    qty = Number.parseInt(m[1], 10);
    withoutQty = withoutPrice.slice(0, withoutPrice.length - m[0].length).trim();
  } else if ((m = withoutPrice.match(LEADING_BARE_QTY_REGEX))) {
    qty = Number.parseInt(m[1], 10);
    withoutQty = withoutPrice.slice(m[0].length).trim();
  }

  let unitPrice = 0;
  let subtotal = 0;
  let indivisibleTotal = false;
  let selectedKind: 'unit' | 'total' | 'ambiguous' | 'none' = 'none';

  const unitMatch = priceMatches.find((p) => p.kind === 'unit');
  const totalMatch = priceMatches.find((p) => p.kind === 'total');
  const ambiguousMatch = priceMatches.find((p) => p.kind === 'ambiguous');

  if (unitMatch) {
    selectedKind = 'unit';
    unitPrice = unitMatch.value;
    subtotal = qty * unitPrice;
  } else if (totalMatch) {
    selectedKind = 'total';
    if (qty > 0) {
      unitPrice = Math.round(totalMatch.value / qty);
      indivisibleTotal = totalMatch.value % qty !== 0;
    } else {
      unitPrice = totalMatch.value;
    }
    subtotal = qty * unitPrice;
  } else if (ambiguousMatch) {
    selectedKind = 'ambiguous';
    unitPrice = ambiguousMatch.value;
    subtotal = qty * unitPrice;
  }

  const restoredName = restore(withoutQty)
    .replace(/^[-:,@=\s]+|[-:,@=\s]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!restoredName && unitPrice === 0) {
    return null;
  }

  const hasSuspiciousToken =
    /\b\d+[.,]?\d*(?:r|rbu|k[a-z]+)\b/i.test(withoutQty) ||
    /@[a-zA-Z?]+/.test(withoutQty) ||
    /\?\?+/.test(withoutQty) ||
    /(?<!__SIZE_)\b\d{2,}\b(?!__)/.test(withoutQty);

  let confidence: ItemConfidence = 'high';
  if (
    unitPrice === 0 ||
    qty <= 0 ||
    qty > 500 ||
    indivisibleTotal ||
    restoredName.length < 2 ||
    hasSuspiciousToken
  ) {
    confidence = 'low';
  } else if (selectedKind === 'ambiguous' && qty > 1) {
    confidence = 'medium';
  }

  return {
    id: itemId,
    name: restoredName || cleaned,
    qty,
    ...(unit ? { unit } : {}),
    unitPrice,
    subtotal,
    rawLine,
    confidence,
  };
}

function parseSingleBlock(
  block: PreprocessedBlock,
  orderIndex: number,
  orderDate: string,
  invoicePrefix: string,
): ParsedOrder {
  const dateStamp = orderDate.replace(/-/g, '');
  const seq = String(orderIndex + 1).padStart(3, '0');
  const invoiceNumber = `${invoicePrefix}-${dateStamp}-${seq}`;
  const orderId = `order-${orderIndex + 1}`;

  const meta: MutableOrderMetadata = {
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    shippingFee: 0,
    discountAmount: 0,
    paidAmount: 0,
    isPaidFull: false,
    notesList: [],
  };

  // Pass 1a: Labeled phones & inline phone masking first
  const phoneClearedLines: string[] = [];
  for (const line of block.lines) {
    const labeledPhone = line.match(LABELED_PHONE_REGEX);
    if (labeledPhone) {
      const candidate = labeledPhone[1].trim();
      const phoneMatches = candidate.match(new RegExp(PHONE_REGEX.source, 'g'));
      if (phoneMatches) {
        for (const pm of phoneMatches) {
          if (isValidIndonesianPhone(pm)) {
            meta.customerPhone = normalizePhone(pm);
            break;
          }
        }
      } else if (isValidIndonesianPhone(candidate)) {
        meta.customerPhone = normalizePhone(candidate);
      }
      continue;
    }

    const cleanedLine = extractInlinePhones(line, meta);
    if (cleanedLine) {
      phoneClearedLines.push(cleanedLine);
    }
  }

  if (!meta.customerPhone && block.fallbackSenderPhone) {
    meta.customerPhone = block.fallbackSenderPhone;
  }

  // Pass 1b: Labeled metadata & inline a/n extraction
  const candidateLines: string[] = [];
  let lastField: 'address' | 'other' = 'other';

  for (const line of phoneClearedLines) {
    const result = tryConsumeMetadataLine(line, meta, lastField);
    lastField = result.nextField;
    if (result.consumed) {
      continue;
    }

    let candidate = result.replacement ?? line;
    const inlineAn = candidate.match(INLINE_AN_REGEX);
    if (inlineAn) {
      const extractedName = inlineAn[1].trim();
      if (extractedName && !meta.customerName) {
        meta.customerName = extractedName;
      }
      candidate = candidate
        .replace(INLINE_AN_REGEX, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }

    if (candidate) {
      candidateLines.push(candidate);
    }
  }

  // Pass 2 & 3: Item line detection, inline comma splitting, qty & price disambiguation
  const items: OrderItem[] = [];
  for (const candidateLine of candidateLines) {
    if (isConversationalFiller(candidateLine)) {
      continue;
    }

    const segments = splitInlineCandidates(candidateLine);
    for (const seg of segments) {
      if (isConversationalFiller(seg)) {
        continue;
      }

      const subMeta = tryConsumeMetadataLine(seg, meta, 'other');
      if (subMeta.consumed) {
        continue;
      }

      const item = parseItemCandidate(
        subMeta.replacement ?? seg,
        candidateLine,
        `${orderId}-item-${items.length + 1}`,
      );
      if (item) {
        items.push(item);
      }
    }
  }

  // Pass 4: Fallback name, totals, and warnings
  const customerName = meta.customerName || block.fallbackSenderName;
  const itemsSubtotal = items.reduce((sum, item) => sum + item.subtotal, 0);

  let discountAmount = meta.discountAmount;
  if (meta.discountPercent !== undefined && meta.discountPercent > 0) {
    discountAmount += Math.round((itemsSubtotal * meta.discountPercent) / 100);
  }

  const grandTotal = Math.max(
    0,
    itemsSubtotal + meta.shippingFee - discountAmount,
  );
  const paidAmount =
    meta.isPaidFull && meta.paidAmount === 0 ? grandTotal : meta.paidAmount;

  const warnings: string[] = [];
  if (items.length === 0) {
    warnings.push(
      'Tidak ada item pesanan yang terdeteksi. Silakan periksa teks chat atau tambah item manual.',
    );
  } else {
    for (const item of items) {
      if (item.unitPrice === 0) {
        warnings.push(
          `Harga belum terdeteksi untuk "${item.name}". Mohon isi harga satuan.`,
        );
      } else if (item.confidence === 'low') {
        warnings.push(
          `Baris "${item.rawLine}" perlu dicek ulang oleh admin.`,
        );
      }
    }
  }

  if (!customerName) {
    warnings.push('Nama pembeli belum terdeteksi.');
  }

  return {
    id: orderId,
    invoiceNumber,
    orderDate,
    customerName,
    customerPhone: meta.customerPhone,
    customerAddress: meta.customerAddress,
    items,
    shippingFee: meta.shippingFee,
    discountAmount,
    ...(meta.discountPercent !== undefined
      ? { discountPercent: meta.discountPercent }
      : {}),
    paidAmount,
    ...(meta.paymentMethod ? { paymentMethod: meta.paymentMethod } : {}),
    notes: meta.notesList.join('; '),
    grandTotal,
    warnings,
  };
}

/**
 * Parses raw WhatsApp chat text into one or more structured `ParsedOrder` records.
 */
export function parseOrders(
  rawInput: string,
  options: ParseOptions = {},
): ParsedOrder[] {
  const mode = options.mode ?? 'single';
  const orderDate = options.orderDate ?? formatLocalIsoDate(new Date());
  const invoicePrefix = options.invoicePrefix ?? 'INV';

  const blocks = preprocessInput(rawInput, mode);
  if (blocks.length === 0) {
    const dateStamp = orderDate.replace(/-/g, '');
    return [
      {
        id: 'order-1',
        invoiceNumber: `${invoicePrefix}-${dateStamp}-001`,
        orderDate,
        customerName: '',
        customerPhone: '',
        customerAddress: '',
        items: [],
        shippingFee: 0,
        discountAmount: 0,
        paidAmount: 0,
        notes: '',
        grandTotal: 0,
        warnings: [
          'Input chat masih kosong. Tempel chat pesanan WhatsApp atau klik Coba Data Contoh.',
        ],
      },
    ];
  }

  return blocks.map((block, idx) =>
    parseSingleBlock(block, idx, orderDate, invoicePrefix),
  );
}

/**
 * Parses a single WhatsApp chat order block.
 */
export function parseOrder(
  rawInput: string,
  options: Omit<ParseOptions, 'mode'> = {},
): ParsedOrder {
  return parseOrders(rawInput, { ...options, mode: 'single' })[0];
}

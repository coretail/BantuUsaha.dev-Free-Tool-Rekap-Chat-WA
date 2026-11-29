import type { ParsedOrder, StoreProfile } from '../parser';
import { formatRupiah } from './sanitize';

/**
 * Formats a single order into a clean WhatsApp confirmation reply message.
 */
export function formatOrderWaSummary(
  order: ParsedOrder,
  storeProfile?: StoreProfile,
): string {
  const lines: string[] = [];
  const storeName = storeProfile?.storeName.trim();

  if (storeName) {
    lines.push(`*KONFIRMASI PESANAN — ${storeName}*`);
  } else {
    lines.push('*KONFIRMASI PESANAN*');
  }
  lines.push(`No. Invoice: ${order.invoiceNumber}`);
  lines.push(`Tanggal: ${order.orderDate}`);

  if (order.customerName.trim()) {
    lines.push(`Pembeli: ${order.customerName.trim()}`);
  }
  if (order.customerPhone.trim()) {
    lines.push(`No. HP: ${order.customerPhone.trim()}`);
  }
  if (order.customerAddress.trim()) {
    lines.push(`Alamat: ${order.customerAddress.trim()}`);
  }

  lines.push('');
  lines.push('*Rincian Pesanan:*');
  if (order.items.length === 0) {
    lines.push('- (Belum ada item)');
  } else {
    order.items.forEach((item, idx) => {
      const unitLabel = item.unit?.trim() ? ` ${item.unit.trim()}` : '';
      const nameLabel = item.name.trim() || 'Item';
      if (item.unitPrice === 0) {
        lines.push(
          `${idx + 1}. ${nameLabel} (${item.qty}${unitLabel}) — harga menyusul`,
        );
      } else {
        lines.push(
          `${idx + 1}. ${nameLabel} (${item.qty}${unitLabel} x ${formatRupiah(
            item.unitPrice,
          )}) = ${formatRupiah(item.subtotal)}`,
        );
      }
    });
  }

  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + item.subtotal,
    0,
  );
  lines.push('');
  lines.push(`Subtotal: ${formatRupiah(itemsSubtotal)}`);
  if (order.shippingFee > 0) {
    lines.push(`Ongkir: ${formatRupiah(order.shippingFee)}`);
  }
  if (order.discountAmount > 0) {
    lines.push(`Diskon: -${formatRupiah(order.discountAmount)}`);
  }
  lines.push(`*Total Bayar: ${formatRupiah(order.grandTotal)}*`);

  const remainingBalance = Math.max(0, order.grandTotal - order.paidAmount);
  if (order.paidAmount > 0) {
    const methodSuffix = order.paymentMethod?.trim()
      ? ` (${order.paymentMethod.trim()})`
      : '';
    lines.push(
      `DP / Dibayar: ${formatRupiah(order.paidAmount)}${methodSuffix}`,
    );
    if (order.grandTotal > 0 && remainingBalance === 0) {
      lines.push('*Status: LUNAS*');
    } else {
      lines.push(`*Sisa Bayar: ${formatRupiah(remainingBalance)}*`);
    }
  } else if (order.paymentMethod?.trim()) {
    lines.push(`Metode Bayar: ${order.paymentMethod.trim()}`);
  }

  if (order.notes.trim()) {
    lines.push(`Catatan: ${order.notes.trim()}`);
  }

  const paymentInfo = storeProfile?.paymentInfo?.trim();
  const storePhone = storeProfile?.phone.trim();
  if (paymentInfo || storePhone) {
    lines.push('');
    if (paymentInfo) {
      lines.push(`Info Transfer: ${paymentInfo}`);
    }
    if (storePhone) {
      lines.push(`Kontak Toko: ${storePhone}`);
    }
  }

  lines.push('');
  lines.push('Mohon dicek kembali ya Kak. Terima kasih!');

  return lines.join('\n');
}

/**
 * Formats one or more orders into a WhatsApp confirmation summary block.
 */
export function formatBatchWaSummary(
  orders: ParsedOrder[],
  storeProfile?: StoreProfile,
): string {
  if (orders.length === 0) return '';
  if (orders.length === 1) {
    return formatOrderWaSummary(orders[0], storeProfile);
  }

  const totalAll = orders.reduce((sum, order) => sum + order.grandTotal, 0);
  const header = `*Rekap ${orders.length} Pesanan (Total: ${formatRupiah(
    totalAll,
  )})*`;
  const body = orders
    .map((order) => formatOrderWaSummary(order, storeProfile))
    .join('\n\n--------------------\n\n');

  return `${header}\n\n${body}`;
}

/**
 * Copies text to clipboard using Clipboard API with a textarea fallback.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

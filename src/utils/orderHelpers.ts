import type { OrderItem, ParsedOrder } from '../parser';

function sanitizeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

/**
 * Formats an integer amount into Indonesian Rupiah display string.
 */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${new Intl.NumberFormat('id-ID').format(safe)}`;
}

/**
 * Recalculates item subtotals, grand total, and live warnings for an edited order.
 */
export function recalculateOrder(order: ParsedOrder): ParsedOrder {
  const items = order.items.map((item) => {
    const qty = sanitizeNonNegative(item.qty);
    const unitPrice = sanitizeNonNegative(item.unitPrice);
    return {
      ...item,
      qty,
      unitPrice,
      subtotal: qty * unitPrice,
    };
  });

  const itemsSubtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const shippingFee = sanitizeNonNegative(order.shippingFee);
  const discountAmount = sanitizeNonNegative(order.discountAmount);
  const paidAmount = sanitizeNonNegative(order.paidAmount);
  const grandTotal = Math.max(0, itemsSubtotal + shippingFee - discountAmount);

  const warnings: string[] = [];
  if (items.length === 0) {
    warnings.push(
      'Tidak ada item pesanan. Tambahkan item manual atau periksa teks chat.',
    );
  } else {
    for (const item of items) {
      const label = item.name.trim() || '(Tanpa nama)';
      if (item.unitPrice === 0) {
        warnings.push(
          `Harga belum terdeteksi untuk "${label}". Mohon isi harga satuan.`,
        );
      } else if (item.confidence === 'low') {
        warnings.push(
          `Item "${label}" perlu dicek ulang oleh admin.`,
        );
      }
    }
  }

  if (!order.customerName.trim()) {
    warnings.push('Nama pembeli belum diisi.');
  }

  return {
    ...order,
    items,
    shippingFee,
    discountAmount,
    paidAmount,
    grandTotal,
    warnings,
  };
}

/**
 * Creates a blank manual item row ready for inline editing.
 */
export function createBlankItem(
  orderId: string,
  existingCount: number,
): OrderItem {
  return {
    id: `${orderId}-item-manual-${Date.now()}-${existingCount + 1}`,
    name: '',
    qty: 1,
    unitPrice: 0,
    subtotal: 0,
    rawLine: 'Ditambahkan manual',
    confidence: 'low',
  };
}

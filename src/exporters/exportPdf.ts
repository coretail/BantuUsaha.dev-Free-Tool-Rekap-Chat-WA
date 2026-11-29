import type { ParsedOrder, StoreProfile } from '../parser';
import { formatRupiah } from './sanitize';

function sanitizeFileSegment(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'invoice';
}

/**
 * Builds a safe, descriptive PDF filename for single or batch order invoices.
 */
export function buildPdfInvoiceFileName(orders: ParsedOrder[]): string {
  if (orders.length === 1) {
    return `${sanitizeFileSegment(orders[0].invoiceNumber)}.pdf`;
  }
  const firstDate = orders[0]?.orderDate ?? '';
  const dateStamp = /^\d{4}-\d{2}-\d{2}$/.test(firstDate)
    ? firstDate.replace(/-/g, '')
    : 'batch';
  return `rekap-invoice-${dateStamp}.pdf`;
}

/**
 * Generates and downloads an A4 PDF invoice (1 page per order) using jsPDF & autoTable.
 */
export async function exportOrdersToPdf(
  orders: ParsedOrder[],
  storeProfile?: StoreProfile,
  filename?: string,
): Promise<void> {
  if (orders.length === 0) return;

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  orders.forEach((order, orderIndex) => {
    if (orderIndex > 0) {
      doc.addPage();
    }

    // Header banner (Navy #0B192C)
    doc.setFillColor(11, 25, 44);
    doc.rect(0, 0, pageWidth, 34, 'F');

    const storeTitle = storeProfile?.storeName.trim() || 'Nota Pesanan';
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(storeTitle, marginX, 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    const storeSubtitleParts: string[] = [];
    if (storeProfile?.phone.trim()) {
      storeSubtitleParts.push(`WA: ${storeProfile.phone.trim()}`);
    }
    if (storeProfile?.address?.trim()) {
      storeSubtitleParts.push(storeProfile.address.trim());
    }
    if (storeSubtitleParts.length > 0) {
      const subLines = doc.splitTextToSize(
        storeSubtitleParts.join(' • '),
        105,
      ) as string[];
      doc.text(subLines.slice(0, 2), marginX, 20);
    }

    // Right side invoice title (Cyan #38BDF8)
    doc.setTextColor(56, 189, 248);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('INVOICE / NOTA', pageWidth - marginX, 13, { align: 'right' });

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(order.invoiceNumber, pageWidth - marginX, 20, { align: 'right' });
    doc.text(`Tanggal: ${order.orderDate}`, pageWidth - marginX, 26, {
      align: 'right',
    });

    // Customer block
    let cursorY = 44;
    doc.setTextColor(11, 25, 44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Kepada:', marginX, cursorY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    cursorY += 5.5;
    doc.text(order.customerName.trim() || '-', marginX, cursorY);

    if (order.customerPhone.trim()) {
      cursorY += 5;
      doc.text(`No. HP: ${order.customerPhone.trim()}`, marginX, cursorY);
    }

    if (order.customerAddress.trim()) {
      cursorY += 5;
      const addrLines = doc.splitTextToSize(
        `Alamat: ${order.customerAddress.trim()}`,
        pageWidth - marginX * 2,
      ) as string[];
      doc.text(addrLines, marginX, cursorY);
      cursorY += addrLines.length * 4.5;
    } else {
      cursorY += 4;
    }

    // Items table
    const tableBody =
      order.items.length > 0
        ? order.items.map((item, idx) => {
            const qtyText = item.unit?.trim()
              ? `${item.qty} ${item.unit.trim()}`
              : String(item.qty);
            return [
              String(idx + 1),
              item.name.trim() || '-',
              qtyText,
              item.unitPrice === 0 ? '-' : formatRupiah(item.unitPrice),
              formatRupiah(item.subtotal),
            ];
          })
        : [['1', '(Belum ada item)', '0', '-', formatRupiah(0)]];

    let tableEndY = cursorY + 18;
    autoTable(doc, {
      startY: cursorY + 3,
      margin: { left: marginX, right: marginX, bottom: 22 },
      head: [['No', 'Nama Item', 'Qty', 'Harga Satuan', 'Subtotal']],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [11, 25, 44],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
      },
      bodyStyles: {
        textColor: [15, 23, 42],
        fontSize: 9,
      },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 24, halign: 'center' },
        3: { cellWidth: 34, halign: 'right' },
        4: { cellWidth: 36, halign: 'right' },
      },
      didDrawPage: (data) => {
        if (data.cursor) {
          tableEndY = data.cursor.y;
        }
      },
    });

    let summaryY = tableEndY + 8;
    if (summaryY > pageHeight - 58) {
      doc.addPage();
      summaryY = 20;
    }

    // Left side: Payment info & Notes
    let leftY = summaryY;
    const paymentInfo = storeProfile?.paymentInfo?.trim();
    if (paymentInfo) {
      doc.setFillColor(240, 249, 255);
      doc.setDrawColor(186, 230, 253);
      doc.roundedRect(marginX, leftY - 4, 88, 22, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(11, 25, 44);
      doc.text('Info Pembayaran:', marginX + 3, leftY + 1);

      doc.setFont('helvetica', 'normal');
      const payLines = doc.splitTextToSize(paymentInfo, 82) as string[];
      doc.text(payLines.slice(0, 3), marginX + 3, leftY + 6);
      leftY += 23;
    }

    if (order.notes.trim()) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Catatan:', marginX, leftY + 2);

      doc.setFont('helvetica', 'normal');
      const noteLines = doc.splitTextToSize(order.notes.trim(), 88) as string[];
      doc.text(noteLines.slice(0, 4), marginX, leftY + 7);
    }

    // Right side: Totals summary
    const itemsSubtotal = order.items.reduce(
      (sum, item) => sum + item.subtotal,
      0,
    );
    const labelX = pageWidth - marginX - 58;
    const valX = pageWidth - marginX;
    let rightY = summaryY;

    const drawTotalRow = (
      label: string,
      value: string,
      bold = false,
      color: [number, number, number] = [15, 23, 42],
    ) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(bold ? 10.5 : 9.5);
      doc.setTextColor(color[0], color[1], color[2]);
      doc.text(label, labelX, rightY);
      doc.text(value, valX, rightY, { align: 'right' });
      rightY += bold ? 6.5 : 5.5;
    };

    drawTotalRow('Subtotal Item', formatRupiah(itemsSubtotal));
    if (order.shippingFee > 0) {
      drawTotalRow('Ongkir', formatRupiah(order.shippingFee));
    }
    if (order.discountAmount > 0) {
      drawTotalRow('Diskon', `-${formatRupiah(order.discountAmount)}`);
    }

    doc.setDrawColor(203, 213, 225);
    doc.line(labelX, rightY - 2, valX, rightY - 2);
    rightY += 2;

    drawTotalRow(
      'Grand Total',
      formatRupiah(order.grandTotal),
      true,
      [11, 25, 44],
    );

    const remainingBalance = Math.max(0, order.grandTotal - order.paidAmount);
    if (order.paidAmount > 0) {
      const dpLabel = order.paymentMethod?.trim()
        ? `DP (${order.paymentMethod.trim()})`
        : 'DP / Dibayar';
      drawTotalRow(dpLabel, formatRupiah(order.paidAmount));
      if (order.grandTotal > 0 && remainingBalance === 0) {
        drawTotalRow('Status', 'LUNAS', true, [5, 150, 105]);
      } else {
        drawTotalRow(
          'Sisa Bayar',
          formatRupiah(remainingBalance),
          true,
          [11, 25, 44],
        );
      }
    } else if (order.paymentMethod?.trim()) {
      drawTotalRow('Metode Bayar', order.paymentMethod.trim());
    }
  });

  // Polite footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Dibuat gratis dengan BantuUsaha.dev',
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' },
    );
  }

  doc.save(filename ?? buildPdfInvoiceFileName(orders));
}

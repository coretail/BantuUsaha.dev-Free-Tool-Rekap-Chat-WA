import { useState } from 'react';
import {
  copyTextToClipboard,
  exportOrdersToPdf,
  formatOrderWaSummary,
} from '../exporters';
import type { OrderItem, ParsedOrder, StoreProfile } from '../parser';
import {
  createBlankItem,
  formatRupiah,
  recalculateOrder,
} from '../utils/orderHelpers';

interface OrderTableProps {
  orders: ParsedOrder[];
  storeProfile?: StoreProfile;
  onUpdateOrder: (index: number, updated: ParsedOrder) => void;
}

function parseNonNegativeInt(rawValue: string): number {
  if (!rawValue.trim()) return 0;
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

export function OrderTable({
  orders,
  storeProfile,
  onUpdateOrder,
}: OrderTableProps) {
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [pdfBusyOrderId, setPdfBusyOrderId] = useState<string | null>(null);

  if (orders.length === 0) {
    return (
      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-sm font-semibold text-[#0B192C]">
          Belum ada chat pesanan yang diproses
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Tempel chat WhatsApp di atas atau klik{' '}
          <span className="font-semibold text-[#0B192C]">
            Coba Data Contoh
          </span>{' '}
          untuk melihat hasil tabel editable secara otomatis.
        </p>
      </section>
    );
  }

  const totalBatchAmount = orders.reduce(
    (sum, order) => sum + order.grandTotal,
    0,
  );

  const handleFieldChange = (
    orderIndex: number,
    order: ParsedOrder,
    patch: Partial<ParsedOrder>,
  ) => {
    onUpdateOrder(orderIndex, recalculateOrder({ ...order, ...patch }));
  };

  const handleItemChange = (
    orderIndex: number,
    order: ParsedOrder,
    itemIndex: number,
    patch: Partial<OrderItem>,
  ) => {
    const nextItems = order.items.map((item, idx) => {
      if (idx !== itemIndex) return item;
      const merged: OrderItem = { ...item, ...patch };
      const nextConfidence =
        merged.unitPrice === 0 || merged.qty <= 0
          ? 'low'
          : merged.name.trim().length >= 2
            ? 'high'
            : merged.confidence;
      return {
        ...merged,
        confidence: nextConfidence,
      };
    });
    onUpdateOrder(orderIndex, recalculateOrder({ ...order, items: nextItems }));
  };

  const handleRemoveItem = (
    orderIndex: number,
    order: ParsedOrder,
    itemIndex: number,
  ) => {
    const nextItems = order.items.filter((_, idx) => idx !== itemIndex);
    onUpdateOrder(orderIndex, recalculateOrder({ ...order, items: nextItems }));
  };

  const handleAddItem = (orderIndex: number, order: ParsedOrder) => {
    const blank = createBlankItem(order.id, order.items.length);
    onUpdateOrder(
      orderIndex,
      recalculateOrder({ ...order, items: [...order.items, blank] }),
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#0B192C]">
          2. Periksa & Koreksi Order
        </h2>
        {orders.length > 1 ? (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0B192C]">
            <span>{orders.length} Order Terdeteksi</span>
            <span className="text-slate-400">•</span>
            <span>Total Gabungan: {formatRupiah(totalBatchAmount)}</span>
          </div>
        ) : null}
      </div>

      {orders.map((order, orderIndex) => {
        const itemsSubtotal = order.items.reduce(
          (sum, item) => sum + item.subtotal,
          0,
        );
        const remainingBalance = Math.max(
          0,
          order.grandTotal - order.paidAmount,
        );
        const isFullyPaid =
          order.grandTotal > 0 && order.paidAmount >= order.grandTotal;

        return (
          <article
            key={order.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                {orders.length > 1 ? (
                  <span className="rounded-md bg-[#0B192C] px-2 py-0.5 text-xs font-semibold text-white">
                    Order #{orderIndex + 1} / {orders.length}
                  </span>
                ) : null}
                <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-[#0B192C]">
                  {order.invoiceNumber}
                </span>
                {orders.length > 1 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pdfBusyOrderId === order.id}
                      onClick={async () => {
                        setPdfBusyOrderId(order.id);
                        try {
                          await exportOrdersToPdf([order], storeProfile);
                        } finally {
                          setPdfBusyOrderId(null);
                        }
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0B192C] transition-colors hover:bg-slate-50 disabled:opacity-50"
                    >
                      {pdfBusyOrderId === order.id ? 'PDF...' : 'PDF'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const text = formatOrderWaSummary(order, storeProfile);
                        const ok = await copyTextToClipboard(text);
                        if (ok) {
                          setCopiedOrderId(order.id);
                          window.setTimeout(
                            () =>
                              setCopiedOrderId((cur) =>
                                cur === order.id ? null : cur,
                              ),
                            2000,
                          );
                        }
                      }}
                      className="rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-[#0B192C] transition-colors hover:bg-sky-100"
                    >
                      {copiedOrderId === order.id ? 'Tersalin!' : 'Salin WA'}
                    </button>
                  </div>
                ) : null}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600">
                <span>Tanggal:</span>
                <input
                  type="date"
                  name="orderDate"
                  value={order.orderDate}
                  onChange={(e) =>
                    handleFieldChange(orderIndex, order, {
                      orderDate: e.target.value,
                    })
                  }
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs text-[#0B192C] focus:border-[#38BDF8] focus:outline-none"
                />
              </label>
            </div>

            {order.warnings.length > 0 ? (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                <p className="font-semibold">Perlu dicek admin:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {order.warnings.map((warning, idx) => (
                    <li key={`${order.id}-warn-${idx}`}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Nama Pembeli
                </span>
                <input
                  type="text"
                  name="customerName"
                  value={order.customerName}
                  onChange={(e) =>
                    handleFieldChange(orderIndex, order, {
                      customerName: e.target.value,
                    })
                  }
                  placeholder="Nama pembeli"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  No. HP / WhatsApp
                </span>
                <input
                  type="text"
                  name="customerPhone"
                  value={order.customerPhone}
                  onChange={(e) =>
                    handleFieldChange(orderIndex, order, {
                      customerPhone: e.target.value,
                    })
                  }
                  placeholder="0812..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Alamat Pengiriman
                </span>
                <input
                  type="text"
                  name="customerAddress"
                  value={order.customerAddress}
                  onChange={(e) =>
                    handleFieldChange(orderIndex, order, {
                      customerAddress: e.target.value,
                    })
                  }
                  placeholder="Alamat tujuan"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Catatan
                </span>
                <input
                  type="text"
                  name="notes"
                  value={order.notes}
                  onChange={(e) =>
                    handleFieldChange(orderIndex, order, {
                      notes: e.target.value,
                    })
                  }
                  placeholder="Catatan tambahan (opsional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                />
              </label>
            </div>

            <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-3 py-2">Nama Item</th>
                    <th className="w-20 px-2 py-2">Qty</th>
                    <th className="w-24 px-2 py-2">Satuan</th>
                    <th className="w-36 px-2 py-2">Harga Satuan</th>
                    <th className="w-32 px-3 py-2 text-right">Subtotal</th>
                    <th className="w-16 px-2 py-2 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-4 text-center text-xs text-slate-500"
                      >
                        Belum ada item. Klik "+ Tambah Item" di bawah.
                      </td>
                    </tr>
                  ) : (
                    order.items.map((item, itemIndex) => {
                      const needsReview =
                        item.confidence === 'low' || item.unitPrice === 0;
                      return (
                        <tr
                          key={item.id}
                          className={
                            needsReview
                              ? 'bg-amber-50/90'
                              : 'bg-white hover:bg-slate-50/60'
                          }
                        >
                          <td className="px-2 py-2">
                            <div className="flex items-center gap-1.5">
                              {needsReview ? (
                                <span
                                  title={item.rawLine}
                                  className="shrink-0 rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900"
                                >
                                  Cek
                                </span>
                              ) : null}
                              <input
                                type="text"
                                name="itemName"
                                aria-label="Nama item"
                                value={item.name}
                                onChange={(e) =>
                                  handleItemChange(
                                    orderIndex,
                                    order,
                                    itemIndex,
                                    { name: e.target.value },
                                  )
                                }
                                placeholder="Nama produk"
                                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none"
                              />
                            </div>
                          </td>

                          <td className="px-2 py-2">
                            <input
                              type="number"
                              name="itemQty"
                              min={0}
                              step={1}
                              aria-label="Qty"
                              value={item.qty || ''}
                              placeholder="0"
                              onChange={(e) =>
                                handleItemChange(orderIndex, order, itemIndex, {
                                  qty: parseNonNegativeInt(e.target.value),
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none"
                            />
                          </td>

                          <td className="px-2 py-2">
                            <input
                              type="text"
                              name="itemUnit"
                              aria-label="Satuan"
                              value={item.unit ?? ''}
                              onChange={(e) =>
                                handleItemChange(orderIndex, order, itemIndex, {
                                  unit: e.target.value,
                                })
                              }
                              placeholder="pcs"
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none"
                            />
                          </td>

                          <td className="px-2 py-2">
                            <input
                              type="number"
                              name="itemUnitPrice"
                              min={0}
                              step={500}
                              aria-label="Harga satuan"
                              value={item.unitPrice || ''}
                              placeholder="0"
                              onChange={(e) =>
                                handleItemChange(orderIndex, order, itemIndex, {
                                  unitPrice: parseNonNegativeInt(
                                    e.target.value,
                                  ),
                                })
                              }
                              className={`w-full rounded border bg-white px-2 py-1 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none ${
                                item.unitPrice === 0
                                  ? 'border-amber-400 ring-1 ring-amber-300'
                                  : 'border-slate-300'
                              }`}
                            />
                          </td>

                          <td className="px-3 py-2 text-right font-semibold text-[#0B192C]">
                            {formatRupiah(item.subtotal)}
                          </td>

                          <td className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveItem(orderIndex, order, itemIndex)
                              }
                              className="rounded px-2 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleAddItem(orderIndex, order)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] transition-colors hover:bg-slate-50"
              >
                + Tambah Item
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Ongkir (Rp)
                  </span>
                  <input
                    type="number"
                    name="shippingFee"
                    min={0}
                    step={1000}
                    value={order.shippingFee || ''}
                    placeholder="0"
                    onChange={(e) =>
                      handleFieldChange(orderIndex, order, {
                        shippingFee: parseNonNegativeInt(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Diskon (Rp)
                  </span>
                  <input
                    type="number"
                    name="discountAmount"
                    min={0}
                    step={1000}
                    value={order.discountAmount || ''}
                    placeholder="0"
                    onChange={(e) =>
                      handleFieldChange(orderIndex, order, {
                        discountAmount: parseNonNegativeInt(e.target.value),
                        discountPercent: undefined,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    DP / Sudah Bayar (Rp)
                  </span>
                  <input
                    type="number"
                    name="paidAmount"
                    min={0}
                    step={1000}
                    value={order.paidAmount || ''}
                    placeholder="0"
                    onChange={(e) =>
                      handleFieldChange(orderIndex, order, {
                        paidAmount: parseNonNegativeInt(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Metode Bayar
                  </span>
                  <input
                    type="text"
                    name="paymentMethod"
                    value={order.paymentMethod ?? ''}
                    onChange={(e) =>
                      handleFieldChange(orderIndex, order, {
                        paymentMethod: e.target.value,
                      })
                    }
                    placeholder="TF BCA / QRIS / COD"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-[#0B192C] focus:border-[#38BDF8] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-col justify-between rounded-lg bg-slate-50 p-3.5 text-sm">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Subtotal Item</span>
                    <span>{formatRupiah(itemsSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Ongkir</span>
                    <span>{formatRupiah(order.shippingFee)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Diskon</span>
                    <span>-{formatRupiah(order.discountAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#0B192C]">
                    <span>Grand Total</span>
                    <span>{formatRupiah(order.grandTotal)}</span>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-xs">
                  <span className="font-medium text-slate-600">
                    Sisa Bayar
                  </span>
                  {isFullyPaid ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                      Lunas
                    </span>
                  ) : (
                    <span className="font-bold text-[#0B192C]">
                      {formatRupiah(remainingBalance)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

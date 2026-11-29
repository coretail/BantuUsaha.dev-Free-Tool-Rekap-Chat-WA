import { useState } from 'react';
import {
  copyTextToClipboard,
  downloadCsv,
  downloadXlsx,
  exportOrdersToPdf,
  formatBatchWaSummary,
} from '../exporters';
import type { ParsedOrder, StoreProfile } from '../parser';

interface ExportBarProps {
  orders: ParsedOrder[];
  storeProfile: StoreProfile;
}

export function ExportBar({ orders, storeProfile }: ExportBarProps) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [xlsxBusy, setXlsxBusy] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [showWaPreview, setShowWaPreview] = useState(false);
  const [exportError, setExportError] = useState('');

  if (orders.length === 0) {
    return null;
  }

  const isBatch = orders.length > 1;
  const waText = formatBatchWaSummary(orders, storeProfile);

  const handleDownloadPdf = async () => {
    setExportError('');
    setPdfBusy(true);
    try {
      await exportOrdersToPdf(orders, storeProfile);
    } catch {
      setExportError('Gagal membuat file PDF. Silakan coba lagi.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadXlsx = async () => {
    setExportError('');
    setXlsxBusy(true);
    try {
      await downloadXlsx(orders);
    } catch {
      setExportError('Gagal membuat file Excel (.xlsx). Silakan coba lagi.');
    } finally {
      setXlsxBusy(false);
    }
  };

  const handleDownloadCsv = () => {
    setExportError('');
    try {
      downloadCsv(orders);
    } catch {
      setExportError('Gagal membuat file CSV. Silakan coba lagi.');
    }
  };

  const handleCopyWa = async () => {
    setExportError('');
    const ok = await copyTextToClipboard(waText);
    if (ok) {
      setCopiedWa(true);
      window.setTimeout(() => setCopiedWa(false), 2000);
    } else {
      setExportError(
        'Browser memblokir salin otomatis. Buka Pratinjau Teks WA lalu salin manual.',
      );
      setShowWaPreview(true);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#0B192C]">
            3. Export & Bagikan
          </h2>
          <p className="text-xs text-slate-500">
            Semua file dibuat langsung di browser Anda (aman untuk Excel & siap
            kirim ke pelanggan).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowWaPreview((prev) => !prev)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          {showWaPreview ? 'Tutup Pratinjau Teks WA' : 'Lihat Pratinjau Teks WA'}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => void handleDownloadPdf()}
          disabled={pdfBusy}
          className="flex items-center justify-center gap-2 rounded-lg bg-[#0B192C] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#132947] disabled:cursor-wait disabled:opacity-60"
        >
          <span>
            {pdfBusy
              ? 'Membuat PDF...'
              : isBatch
                ? `Download Semua PDF (${orders.length})`
                : 'Download Nota PDF'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleDownloadXlsx()}
          disabled={xlsxBusy}
          className="flex items-center justify-center gap-2 rounded-lg border border-emerald-600 bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
        >
          <span>{xlsxBusy ? 'Membuat Excel...' : 'Download Excel (.xlsx)'}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B192C] transition-colors hover:bg-slate-50"
        >
          <span>Download CSV (.csv)</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopyWa()}
          className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
            copiedWa
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-sky-300 bg-sky-50 text-[#0B192C] hover:bg-sky-100'
          }`}
        >
          <span>{copiedWa ? 'Tersalin!' : 'Salin Ringkasan WA'}</span>
        </button>
      </div>

      {exportError ? (
        <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {exportError}
        </p>
      ) : null}

      {showWaPreview ? (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Pratinjau Pesan Konfirmasi WhatsApp
            </span>
          </div>
          <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[#0B192C]">
            {waText}
          </pre>
        </div>
      ) : null}
    </section>
  );
}

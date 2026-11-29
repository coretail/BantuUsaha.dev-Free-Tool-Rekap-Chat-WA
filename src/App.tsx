import { useState } from 'react';
import { ChatInputPanel } from './components/ChatInputPanel';
import { ExportBar } from './components/ExportBar';
import { OrderTable } from './components/OrderTable';
import { StoreProfileForm } from './components/StoreProfileForm';
import { parseOrders } from './parser';
import type { ParsedOrder, StoreProfile } from './parser';
import { loadStoreProfile, saveStoreProfile } from './utils/storage';

export default function App() {
  const [storeProfile, setStoreProfile] = useState<StoreProfile>(() =>
    loadStoreProfile(),
  );
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [orders, setOrders] = useState<ParsedOrder[]>([]);

  const handleProfileChange = (next: StoreProfile) => {
    setStoreProfile(next);
    saveStoreProfile(next);
  };

  const handleRawTextChange = (value: string) => {
    setRawText(value);
    if (!value.trim()) {
      setOrders([]);
      return;
    }
    setOrders(parseOrders(value, { mode }));
  };

  const handleModeChange = (nextMode: 'single' | 'batch') => {
    setMode(nextMode);
    if (rawText.trim()) {
      setOrders(parseOrders(rawText, { mode: nextMode }));
    }
  };

  const handleLoadSample = (
    sampleText: string,
    sampleMode: 'single' | 'batch',
  ) => {
    setMode(sampleMode);
    setRawText(sampleText);
    setOrders(parseOrders(sampleText, { mode: sampleMode }));
  };

  const handleClear = () => {
    setRawText('');
    setOrders([]);
  };

  const handleReparse = () => {
    if (!rawText.trim()) {
      setOrders([]);
      return;
    }
    setOrders(parseOrders(rawText, { mode }));
  };

  const handleUpdateOrder = (index: number, updated: ParsedOrder) => {
    setOrders((prev) =>
      prev.map((order, idx) => (idx === index ? updated : order)),
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-[#0B192C]">
      <header className="bg-[#0B192C] text-white shadow-sm">
        <div className="mx-auto max-w-5xl px-4 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  Rekap Chat WA
                </h1>
                <span className="rounded-md bg-[#38BDF8]/15 px-2 py-0.5 text-xs font-semibold text-[#38BDF8]">
                  BantuUsaha.dev
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                Ubah copy-paste chat order WhatsApp jadi tabel rapi, siap koreksi
                cepat.
              </p>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-xs font-medium text-[#38BDF8]">
              <span
                className="h-2 w-2 rounded-full bg-emerald-400"
                aria-hidden="true"
              />
              <span>100% Privat — Data tidak dikirim ke server</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        <StoreProfileForm
          profile={storeProfile}
          onChange={handleProfileChange}
        />

        <ChatInputPanel
          rawText={rawText}
          mode={mode}
          onRawTextChange={handleRawTextChange}
          onModeChange={handleModeChange}
          onLoadSample={handleLoadSample}
          onClear={handleClear}
          onReparse={handleReparse}
        />

        <OrderTable
          orders={orders}
          storeProfile={storeProfile}
          onUpdateOrder={handleUpdateOrder}
        />

        <ExportBar orders={orders} storeProfile={storeProfile} />
      </main>
    </div>
  );
}

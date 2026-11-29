interface SamplePreset {
  id: string;
  label: string;
  mode: 'single' | 'batch';
  text: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'form-rapi',
    label: 'Form WA Rapi',
    mode: 'single',
    text: `Nama: Sari Dewi
HP: 0812-3456-7890
Alamat: Jl. Melati No. 5, Cibubur, Bogor 16820
Pesanan:
- 2x Ayam Bakar Madu @25rb
- 3 box Brownies Panggang 45k
- 2x Es Kopi Susu Gula Aren
Ongkir: 12rb
Catatan: sambal dipisah, jangan pedas`,
  },
  {
    id: 'chat-santai-dp',
    label: 'Chat Santai + DP',
    mode: 'single',
    text: `[14.20, 29/11/2026] Budi Santoso: Kak pesan Nastar 500gr 2 toples @85rb
[14.21, 29/11/2026] Budi Santoso: Tambah Kopi Susu 250ml 2x @18rb
[14.21, 29/11/2026] Budi Santoso: HP 0813-9876-5432, kirim ke Jl. Mawar No. 12, Depok 16411
[14.22, 29/11/2026] Budi Santoso: Disc 10%
[14.22, 29/11/2026] Budi Santoso: Ongkir 15rb
[14.23, 29/11/2026] Budi Santoso: DP 50rb TF BCA`,
  },
  {
    id: 'batch-3',
    label: 'Batch 3 Order',
    mode: 'batch',
    text: `Nama: Ibu Rina
HP: 0812-1111-2222
Alamat: Perum Griya Indah Blok B2
2x Paket Nasi Box @30rb
Ongkir: 10rb
---
Nama: Pak Hendra
WA: +62 856-7777-8888
3x Kopi 1L @65rb
Diskon 15rb
DP 100rb QRIS
---
Kak pesan ayam geprek 2 @22rb, es teh 4 @5k a/n Dinda 0819-3333-4444`,
  },
];

interface ChatInputPanelProps {
  rawText: string;
  mode: 'single' | 'batch';
  onRawTextChange: (value: string) => void;
  onModeChange: (mode: 'single' | 'batch') => void;
  onLoadSample: (sampleText: string, sampleMode: 'single' | 'batch') => void;
  onClear: () => void;
  onReparse: () => void;
}

export function ChatInputPanel({
  rawText,
  mode,
  onRawTextChange,
  onModeChange,
  onLoadSample,
  onClear,
  onReparse,
}: ChatInputPanelProps) {
  const defaultPreset = SAMPLE_PRESETS[0];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#0B192C]">
            1. Tempel Chat Order WhatsApp
          </h2>
          <p className="text-xs text-slate-500">
            Copy-paste langsung dari WhatsApp Web atau HP, format rapi maupun
            chat santai.
          </p>
        </div>

        <div
          className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-100 p-0.5"
          role="group"
          aria-label="Mode parsing"
        >
          <button
            type="button"
            onClick={() => onModeChange('single')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'single'
                ? 'bg-[#0B192C] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Single Order
          </button>
          <button
            type="button"
            onClick={() => onModeChange('batch')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'batch'
                ? 'bg-[#0B192C] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Batch (Banyak)
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onLoadSample(defaultPreset.text, defaultPreset.mode)}
          className="rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#132947]"
        >
          Coba Data Contoh
        </button>

        {SAMPLE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onLoadSample(preset.text, preset.mode)}
            className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-medium text-[#0B192C] transition-colors hover:bg-sky-100"
          >
            {preset.label}
          </button>
        ))}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {rawText.trim() ? (
            <button
              type="button"
              onClick={onReparse}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Proses Ulang
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClear}
            disabled={!rawText}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Bersihkan
          </button>
        </div>
      </div>

      <div className="mt-3">
        <textarea
          name="rawChatInput"
          aria-label="Teks chat order WhatsApp"
          rows={7}
          value={rawText}
          onChange={(e) => onRawTextChange(e.target.value)}
          placeholder={`Contoh:\nNama: Sari Dewi\nHP: 0812-3456-7890\nAlamat: Jl. Melati No. 5, Bogor 16820\n2x Ayam Bakar @25rb\nOngkir 12rb`}
          className="w-full rounded-lg border border-slate-300 bg-slate-50/50 p-3 font-mono text-sm leading-relaxed text-[#0B192C] placeholder:text-slate-400 focus:border-[#38BDF8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
        />
        {mode === 'batch' ? (
          <p className="mt-1.5 text-xs text-slate-500">
            Mode Batch aktif: pisahkan antar order menggunakan baris{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[#0B192C]">
              ---
            </code>{' '}
            atau header{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[#0B192C]">
              Nama:
            </code>{' '}
            yang berulang.
          </p>
        ) : null}
      </div>
    </section>
  );
}

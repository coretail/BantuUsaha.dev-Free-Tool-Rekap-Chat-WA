import { useState } from 'react';
import type { StoreProfile } from '../parser';
import { DEFAULT_STORE_PROFILE } from '../utils/storage';

interface StoreProfileFormProps {
  profile: StoreProfile;
  onChange: (next: StoreProfile) => void;
}

export function StoreProfileForm({ profile, onChange }: StoreProfileFormProps) {
  const [isOpen, setIsOpen] = useState(false);

  const hasProfileData = Boolean(
    profile.storeName.trim() ||
      profile.phone.trim() ||
      (profile.address ?? '').trim() ||
      (profile.paymentInfo ?? '').trim(),
  );

  const updateField = (field: keyof StoreProfile, value: string) => {
    onChange({
      ...profile,
      [field]: value,
    });
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 rounded-xl"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#0B192C]">
              Profil Toko (Tersimpan Lokal)
            </span>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {profile.storeName.trim() || 'Belum diatur'}
            </span>
          </div>
          {!isOpen && profile.phone.trim() ? (
            <p className="mt-0.5 truncate text-xs text-slate-500">
              WA: {profile.phone}
              {profile.paymentInfo?.trim() ? ` • ${profile.paymentInfo}` : ''}
            </p>
          ) : null}
        </div>
        <svg
          className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {isOpen ? (
        <div className="border-t border-slate-200 px-4 py-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                Nama Toko / Usaha
              </span>
              <input
                type="text"
                name="storeName"
                value={profile.storeName}
                onChange={(e) => updateField('storeName', e.target.value)}
                placeholder="Contoh: Dapur Bu Sari"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                No. WA Toko
              </span>
              <input
                type="text"
                name="storePhone"
                value={profile.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="Contoh: 0812-3456-7890"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                Alamat Toko
              </span>
              <input
                type="text"
                name="storeAddress"
                value={profile.address ?? ''}
                onChange={(e) => updateField('address', e.target.value)}
                placeholder="Contoh: Jl. Pajajaran No. 12, Bogor"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-700">
                Info Transfer / Rekening
              </span>
              <input
                type="text"
                name="storePaymentInfo"
                value={profile.paymentInfo ?? ''}
                onChange={(e) => updateField('paymentInfo', e.target.value)}
                placeholder="Contoh: BCA 1234567890 a.n. Sari Dewi"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Tersimpan otomatis di browser (localStorage), tidak dikirim ke
              server.
            </p>
            {hasProfileData ? (
              <button
                type="button"
                onClick={() => onChange({ ...DEFAULT_STORE_PROFILE })}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                Reset Profil
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

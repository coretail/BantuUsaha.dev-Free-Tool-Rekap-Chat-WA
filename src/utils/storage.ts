import type { StoreProfile } from '../parser';

const STORE_PROFILE_STORAGE_KEY = 'bantuusaha_rekap_wa_store_profile_v1';

export const DEFAULT_STORE_PROFILE: StoreProfile = {
  storeName: '',
  phone: '',
  address: '',
  paymentInfo: '',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readOptionalString(record: Record<string, unknown>, key: string): string {
  const val = record[key];
  return typeof val === 'string' ? val : '';
}

/**
 * Loads the store profile from browser localStorage safely without throwing.
 */
export function loadStoreProfile(): StoreProfile {
  try {
    const raw = window.localStorage.getItem(STORE_PROFILE_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_STORE_PROFILE };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return { ...DEFAULT_STORE_PROFILE };
    }
    const logoDataUrl = parsed.logoDataUrl;
    return {
      storeName: readOptionalString(parsed, 'storeName'),
      phone: readOptionalString(parsed, 'phone'),
      address: readOptionalString(parsed, 'address'),
      paymentInfo: readOptionalString(parsed, 'paymentInfo'),
      ...(typeof logoDataUrl === 'string' ? { logoDataUrl } : {}),
    };
  } catch {
    return { ...DEFAULT_STORE_PROFILE };
  }
}

/**
 * Persists the store profile into browser localStorage safely.
 */
export function saveStoreProfile(profile: StoreProfile): void {
  try {
    window.localStorage.setItem(
      STORE_PROFILE_STORAGE_KEY,
      JSON.stringify(profile),
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

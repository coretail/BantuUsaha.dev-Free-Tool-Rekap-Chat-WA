const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Prevents CSV/Excel formula injection by prefixing an apostrophe (`'`)
 * when a text cell begins with `=`, `+`, `-`, `@`, `\t`, or `\r`.
 */
export function sanitizeSpreadsheetText(value: string): string {
  if (!value) return '';
  return FORMULA_PREFIX_REGEX.test(value) ? `'${value}` : value;
}

/**
 * Formats a single CSV cell: numbers remain unquoted raw numbers;
 * strings are formula-sanitized and RFC-4180 quoted when needed.
 */
export function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const safe = sanitizeSpreadsheetText(value);
  if (/[,"\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Formats an integer amount into Indonesian Rupiah display string (`Rp 25.000`).
 */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${new Intl.NumberFormat('id-ID').format(safe)}`;
}

import type { PriceMatch } from './types';

const SIZE_TOKEN_PATTERNS: RegExp[] = [
  /\b\d+(?:[.,]\d+)?\s*(?:ml|gr|gram|ons|mg|cm|mm|km|oz|liter|ltr)\b/gi,
  /\b\d+(?:[.,]\d+)?(?:g|l|m)\b/gi,
  /\b\d+[rR]\b/g,
  /\bNo\.?\s*\d+\b/gi,
  /(?<=[A-Za-z]\s)\d+(?:[.,]\d+)?\s*kg\b/gi,
];

const NON_PRICE_UNIT_PATTERN =
  /\b\d+(?:[.,]\d+)?\s*(?:ml|gr|gram|kg|ons|mg|cm|mm|km|oz|liter|ltr|kaleng|[glm]|[rR])\b/gi;

const REJECT_PRICE_UNIT_REGEX =
  /^\d+(?:[.,]\d+)?\s*(?:ml|gr|gram|kg|ons|mg|cm|mm|km|oz|liter|ltr|kaleng|[glm]|[rR])$/i;

export interface MaskedSizesResult {
  masked: string;
  restore: (value: string) => string;
}

/**
 * Masks product measurements, photo sizes, and house numbers so they are not
 * mistaken for quantities or prices during item parsing.
 */
export function maskProductSizes(text: string): MaskedSizesResult {
  const originals: string[] = [];
  let masked = text;

  for (const pattern of SIZE_TOKEN_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    masked = masked.replace(regex, (match) => {
      const idx = originals.length;
      originals.push(match);
      return `__SIZE_${idx}__`;
    });
  }

  const restore = (value: string): string =>
    value.replace(/__SIZE_(\d+)__/g, (full, idxStr: string) => {
      const idx = Number.parseInt(idxStr, 10);
      return originals[idx] ?? full;
    });

  return { masked, restore };
}

/**
 * Normalizes a single Indonesian price expression into a positive integer Rupiah value.
 */
export function parseIndonesianPrice(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (REJECT_PRICE_UNIT_REGEX.test(trimmed)) return null;

  const jutaMatch = trimmed.match(
    /^(?:(?:rp|idr)\.?\s*)?(\d+(?:[.,]\d{1,3})?)\s*(?:juta|jt)$/i,
  );
  if (jutaMatch) {
    const num = Number.parseFloat(jutaMatch[1].replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.round(num * 1_000_000);
  }

  const ribuMatch = trimmed.match(
    /^(?:(?:rp|idr)\.?\s*)?(\d+(?:[.,]\d{1,3})?)\s*(?:ribu|rb)$/i,
  );
  if (ribuMatch) {
    const num = Number.parseFloat(ribuMatch[1].replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.round(num * 1_000);
  }

  const kMatch = trimmed.match(
    /^(?:(?:rp|idr)\.?\s*)?(\d+(?:[.,]\d{1,3})?)k$/i,
  );
  if (kMatch) {
    const num = Number.parseFloat(kMatch[1].replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.round(num * 1_000);
  }

  const currencyMatch = trimmed.match(
    /^(?:rp|idr)\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d+)(?:,-|[.,]00)?$/i,
  );
  if (currencyMatch) {
    const digits = currencyMatch[1].replace(/[.,]/g, '');
    const value = Number.parseInt(digits, 10);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  const thousandDotMatch = trimmed.match(/^(\d{1,3}(?:\.\d{3})+)(?:,-)?$/);
  if (thousandDotMatch) {
    const value = Number.parseInt(thousandDotMatch[1].replace(/\./g, ''), 10);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  const thousandCommaMatch = trimmed.match(/^(\d{1,3}(?:,\d{3})+)(?:,-)?$/);
  if (thousandCommaMatch) {
    const value = Number.parseInt(thousandCommaMatch[1].replace(/,/g, ''), 10);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  const bareIntMatch = trimmed.match(/^(\d{4,9})$/);
  if (bareIntMatch) {
    const value = Number.parseInt(bareIntMatch[1], 10);
    return Number.isFinite(value) && value >= 1000 ? value : null;
  }

  return null;
}

function blankWithSpaces(input: string, pattern: RegExp): string {
  const regex = new RegExp(pattern.source, pattern.flags);
  return input.replace(regex, (m) => ' '.repeat(m.length));
}

/**
 * Extracts price matches with character offsets aligned to `text`.
 * Product sizes and non-price units (kg, km, ml, gr, 4R, kaleng) are ignored.
 */
export function extractPriceMatches(text: string): PriceMatch[] {
  let scanText = text;
  for (const pattern of SIZE_TOKEN_PATTERNS) {
    scanText = blankWithSpaces(scanText, pattern);
  }
  scanText = blankWithSpaces(scanText, NON_PRICE_UNIT_PATTERN);

  const prefixSource =
    '(@\\s*|=\\s*|\\b(?:total|tot|jadi|jd|subtotal)\\b(?:\\s*[:=])?\\s*)?';
  const bodyAlts = [
    '(?:(?:rp|idr)\\.?\\s*)?\\d+(?:[.,]\\d{1,3})?\\s*(?:juta|jt)\\b',
    '(?:(?:rp|idr)\\.?\\s*)?\\d+(?:[.,]\\d{1,3})?\\s*(?:ribu|rb)\\b',
    '(?:(?:rp|idr)\\.?\\s*)?\\d+(?:[.,]\\d{1,3})?k(?![a-zA-Z])',
    '\\b(?:rp|idr)\\.?\\s*(?:\\d{1,3}(?:[.,]\\d{3})+|\\d+)(?:,-|[.,]00)?(?![a-zA-Z0-9])',
    '\\d{1,3}(?:\\.\\d{3})+(?:,-)?(?![a-zA-Z0-9])',
    '\\d{3,9}(?![a-zA-Z0-9%xX×])',
  ];

  const matchRegex = new RegExp(`${prefixSource}(${bodyAlts.join('|')})`, 'gi');
  const results: PriceMatch[] = [];

  for (const match of scanText.matchAll(matchRegex)) {
    const fullMatch = match[0];
    const prefix = match[1] ?? '';
    const body = match[2];
    const index = match.index ?? 0;

    let kind: PriceMatch['kind'] = 'ambiguous';
    if (prefix.startsWith('@')) {
      kind = 'unit';
    } else if (prefix.length > 0) {
      kind = 'total';
    }

    const hasCurrencyOrSuffix = /(?:rp|idr|jt|juta|rb|ribu|k|\.)/i.test(body);

    let value: number | null = parseIndonesianPrice(body);
    if (value === null && prefix.length > 0 && /^\d{3,9}$/.test(body)) {
      const parsed = Number.parseInt(body, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        value = parsed;
      }
    }

    if (value === null) continue;
    // Bare numbers without prefix or currency/dots must be >= 1000 and not preceded by letters/dots
    if (!prefix && !hasCurrencyOrSuffix) {
      if (value < 1000) continue;
      const charBefore = index > 0 ? scanText[index - 1] : '';
      if (/[a-zA-Z0-9.,]/.test(charBefore)) continue;
    }

    results.push({
      raw: text.slice(index, index + fullMatch.length),
      value,
      index,
      endIndex: index + fullMatch.length,
      kind,
      hasCurrencyOrSuffix,
    });
  }

  return results;
}

import type { PreprocessedBlock } from './types';

export const PHONE_REGEX =
  /(?<!\d)(?:\+62|62|0)[\s.\-]?8[1-9](?:[\s.\-]?\d){7,11}(?!\d)/g;

const PHONE_ONLY_REGEX =
  /^(?:\+62|62|0)[\s.\-]?8[1-9](?:[\s.\-]?\d){7,11}$/;

const GENERIC_SENDER_NAMES = new Set([
  'you',
  'anda',
  'admin',
  'me',
  'saya',
  'aku',
  'owner',
  'toko',
]);

const WA_WEB_HEADER_REGEX =
  /^\[[^\]]*\d{1,2}[.:]\d{2}[^\]]*\]\s*([^:]+?):\s*(.*)$/;

const WA_EXPORT_HEADER_REGEX =
  /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}[,\s]+\d{1,2}[.:]\d{2}(?:[.:]\d{2})?(?:\s*[APap][Mm])?\s*[-–]\s*([^:]+?):\s*(.*)$/;

const EXPLICIT_SEPARATOR_REGEX = /^\s*(?:---+|\*\*\*+|===+|___+)\s*$/m;

const REPEATED_NAME_HEADER_REGEX =
  /^\s*(?:nama(?:\s+lengkap|\s+penerima|\s+pemesan)?|atas\s*nama|atasnama|a\/n|pemesan|penerima)\s*[:=\-]/i;

/**
 * Normalizes an Indonesian mobile phone number to local `08xx` format.
 */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+62')) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('62')) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

/**
 * Checks whether a string normalizes to a valid Indonesian mobile number (10-14 digits starting with 08).
 */
export function isValidIndonesianPhone(raw: string): boolean {
  const normalized = normalizePhone(raw);
  return /^08[1-9]\d{7,11}$/.test(normalized);
}

/**
 * Normalizes line endings, removes zero-width chars and decorative emojis,
 * and standardizes bullet symbols.
 */
export function normalizeRawText(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/^[ \t]*(?:[•▪▫◦]|🔹|🔸|▪️)\s*/gm, '- ')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\uFE0F/g, '');
}

export interface StrippedWaHeader {
  content: string;
  senderName: string;
  senderPhone: string;
  hadHeader: boolean;
}

/**
 * Strips WhatsApp Web/Desktop or Android/iOS export timestamp & sender prefixes from a line.
 */
export function stripWaHeader(line: string): StrippedWaHeader {
  const webMatch = line.match(WA_WEB_HEADER_REGEX);
  const exportMatch = webMatch ? null : line.match(WA_EXPORT_HEADER_REGEX);
  const matched = webMatch ?? exportMatch;

  if (!matched) {
    return {
      content: line,
      senderName: '',
      senderPhone: '',
      hadHeader: false,
    };
  }

  const rawSender = matched[1].trim();
  const content = matched[2].trim();

  if (PHONE_ONLY_REGEX.test(rawSender) && isValidIndonesianPhone(rawSender)) {
    return {
      content,
      senderName: '',
      senderPhone: normalizePhone(rawSender),
      hadHeader: true,
    };
  }

  const senderName = GENERIC_SENDER_NAMES.has(rawSender.toLowerCase())
    ? ''
    : rawSender;

  return {
    content,
    senderName,
    senderPhone: '',
    hadHeader: true,
  };
}

function splitChunkByRepeatedNameHeader(chunk: string): string[] {
  const lines = chunk.split('\n');
  const headerLineIndices: number[] = [];

  lines.forEach((line, idx) => {
    const { content } = stripWaHeader(line.trim());
    if (REPEATED_NAME_HEADER_REGEX.test(content)) {
      headerLineIndices.push(idx);
    }
  });

  if (headerLineIndices.length < 2) {
    return [chunk];
  }

  const segments: string[] = [];
  let start = 0;

  for (let i = 1; i < headerLineIndices.length; i += 1) {
    const splitAt = headerLineIndices[i];
    const segment = lines.slice(start, splitAt).join('\n').trim();
    if (segment) {
      segments.push(segment);
    }
    start = splitAt;
  }

  const tail = lines.slice(start).join('\n').trim();
  if (tail) {
    segments.push(tail);
  }

  return segments;
}

/**
 * Splits normalized text into order blocks based on mode (`single` or `batch`).
 */
export function splitOrderBlocks(
  normalizedText: string,
  mode: 'single' | 'batch',
): string[] {
  const trimmed = normalizedText.trim();
  if (!trimmed) return [];

  if (mode === 'single') {
    return [trimmed];
  }

  const hasExplicitSeparator = EXPLICIT_SEPARATOR_REGEX.test(trimmed);
  const initialChunks = hasExplicitSeparator
    ? trimmed.split(/^\s*(?:---+|\*\*\*+|===+|___+)\s*$/gm)
    : [trimmed];

  const blocks: string[] = [];
  for (const chunk of initialChunks) {
    const cleanChunk = chunk.trim();
    if (!cleanChunk) continue;
    const byName = splitChunkByRepeatedNameHeader(cleanChunk);
    blocks.push(...byName);
  }

  if (blocks.length === 1 && !hasExplicitSeparator) {
    const byDoubleBlank = blocks[0]
      .split(/\n\s*\n\s*\n+/)
      .map((b) => b.trim())
      .filter(Boolean);
    if (byDoubleBlank.length > 1) {
      return byDoubleBlank;
    }
  }

  return blocks.map((b) => b.trim()).filter(Boolean);
}

/**
 * Normalizes raw WA chat input, splits into blocks, and strips WA timestamp headers.
 */
export function preprocessInput(
  rawInput: string,
  mode: 'single' | 'batch' = 'single',
): PreprocessedBlock[] {
  const normalized = normalizeRawText(rawInput);
  const rawBlocks = splitOrderBlocks(normalized, mode);

  return rawBlocks.map((rawText) => {
    const rawLines = rawText.split('\n');
    const lines: string[] = [];
    let fallbackSenderName = '';
    let fallbackSenderPhone = '';

    for (const rawLine of rawLines) {
      const trimmedLine = rawLine.trim();
      if (!trimmedLine) continue;

      const stripped = stripWaHeader(trimmedLine);
      if (stripped.hadHeader) {
        if (!fallbackSenderName && stripped.senderName) {
          fallbackSenderName = stripped.senderName;
        }
        if (!fallbackSenderPhone && stripped.senderPhone) {
          fallbackSenderPhone = stripped.senderPhone;
        }
      }

      const content = stripped.content.trim();
      if (content) {
        lines.push(content);
      }
    }

    return {
      rawText,
      lines,
      fallbackSenderName,
      fallbackSenderPhone,
    };
  });
}

export type DecimalParseResult =
  | { ok: true; value: number | null }
  | { ok: false; error: string };

/**
 * Parses a decimal string accepting either '.' or ',' as the decimal separator.
 * Rejects ambiguous inputs (e.g. "1.234,5", multiple separators, or non-numeric text)
 * instead of silently coercing to 0 or truncating.
 */
export function parseDecimalInput(raw: string, fieldLabel = 'Angka'): DecimalParseResult {
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: true, value: null };

  if (trimmed.includes('.') && trimmed.includes(',')) {
    return {
      ok: false,
      error: `${fieldLabel}: format "${trimmed}" ambigu. Gunakan satu titik atau koma saja (contoh: 12,5 atau 12.5).`,
    };
  }

  const normalized = trimmed.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return {
      ok: false,
      error: `${fieldLabel}: "${trimmed}" bukan angka desimal yang valid.`,
    };
  }

  const num = Number(normalized);
  if (!Number.isFinite(num)) {
    return { ok: false, error: `${fieldLabel}: nilai tidak valid.` };
  }
  return { ok: true, value: num };
}

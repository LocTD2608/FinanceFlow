export interface StkPreset {
  id: string;
  label: string;
  prefix: string;
}

export const STK_PREFIX_PRESETS: readonly StkPreset[] = [
  { id: 'loc_phat', label: 'Lộc phát', prefix: '8888' },
  { id: 'than_tai', label: 'Thần tài', prefix: '7979' },
  { id: 'tu_quy_9', label: 'Tứ quý 9', prefix: '9999' },
];

export const stripStkDigits = (raw?: string): string => String(raw || '').replace(/\D/g, '');

export const formatStk10 = (rawDigits: string): string => {
  const digits = stripStkDigits(rawDigits).slice(0, 10);
  if (digits.length <= 4) return digits;
  if (digits.length <= 8) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8)}`;
};

const randomDigit = (rng: () => number): string => {
  const v = Math.floor(rng() * 10);
  return String(Math.max(0, Math.min(9, v)));
};

export const generateStkWithPrefix = (
  prefix: string,
  previousStk?: string,
  rng: () => number = Math.random
): string => {
  const cleanPrefix = stripStkDigits(prefix).slice(0, 4).padEnd(4, '8');
  const prevDigits = stripStkDigits(previousStk);
  const tailLen = 10 - cleanPrefix.length;

  let candidate = '';
  for (let attempt = 0; attempt < 10; attempt++) {
    let tail = '';
    for (let i = 0; i < tailLen; i++) {
      tail += randomDigit(rng);
    }
    candidate = `${cleanPrefix}${tail}`;
    if (candidate !== prevDigits) break;
  }

  return formatStk10(candidate);
};

export const generateRandomStk = (
  previousStk?: string,
  rng: () => number = Math.random
): string => {
  const prevDigits = stripStkDigits(previousStk);
  let candidate = '';
  for (let attempt = 0; attempt < 10; attempt++) {
    const first = String(Math.max(1, Math.min(9, 1 + Math.floor(rng() * 9))));
    let rest = '';
    for (let i = 0; i < 9; i++) {
      rest += randomDigit(rng);
    }
    candidate = `${first}${rest}`;
    if (candidate !== prevDigits) break;
  }
  return formatStk10(candidate);
};

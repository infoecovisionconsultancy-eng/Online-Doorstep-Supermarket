export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  valid: boolean;
  checks: {
    minLength: boolean;
    uppercase: boolean;
    lowercase: boolean;
    digit: boolean;
    symbol: boolean;
    notCommon: boolean;
  };
  errors: string[];
}

const COMMON_WEAK_SUBSTRINGS = [
  'password',
  'admin123',
  'qwerty',
  '123456',
  'letmein',
  'doorstep123',
  'supermarket',
  'welcome1',
  'pass123',
  'staff123',
];

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const value = typeof password === 'string' ? password : '';
  const lower = value.toLowerCase();
  const minLength = value.length >= 12;
  const uppercase = /[A-Z]/.test(value);
  const lowercase = /[a-z]/.test(value);
  const digit = /[0-9]/.test(value);
  const symbol = /[^A-Za-z0-9\s]/.test(value);
  const hasRepeatingRun = /(.)\1{3,}/.test(value);
  const notCommon =
    value.length > 0 &&
    !COMMON_WEAK_SUBSTRINGS.some((sub) => lower.includes(sub)) &&
    !hasRepeatingRun;

  const errors: string[] = [];
  if (!minLength) errors.push('Use at least 12 characters.');
  if (!uppercase) errors.push('Add at least one uppercase letter (A–Z).');
  if (!lowercase) errors.push('Add at least one lowercase letter (a–z).');
  if (!digit) errors.push('Add at least one number (0–9).');
  if (!symbol) errors.push('Add at least one special symbol (e.g. !@#$%^&*).');
  if (!notCommon) errors.push('Avoid common words, sequences, or 4+ repeated characters.');

  const passedCount = [minLength, uppercase, lowercase, digit, symbol].filter(Boolean).length;
  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (!notCommon || value.length < 8) {
    score = value.length === 0 ? 0 : 1;
  } else if (passedCount <= 2) {
    score = 1;
  } else if (passedCount === 3 || passedCount === 4) {
    score = 2;
  } else if (value.length >= 16) {
    score = 4;
  } else {
    score = 3;
  }

  const labelMap: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthResult['label']> = {
    0: 'Too weak',
    1: 'Weak',
    2: 'Fair',
    3: 'Strong',
    4: 'Very strong',
  };

  return {
    score,
    label: labelMap[score],
    valid: errors.length === 0,
    checks: { minLength, uppercase, lowercase, digit, symbol, notCommon },
    errors,
  };
}

const UPPER_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER_CHARS = 'abcdefghijkmnopqrstuvwxyz';
const DIGIT_CHARS = '23456789';
const SYMBOL_CHARS = '!@#$%^&*()-_=+[]{}';
const ALL_CHARS = UPPER_CHARS + LOWER_CHARS + DIGIT_CHARS + SYMBOL_CHARS;

function secureRandomIndex(max: number): number {
  const arr = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / max) * max;
  let n = 0;
  do {
    globalThis.crypto.getRandomValues(arr);
    n = arr[0];
  } while (n >= limit);
  return n % max;
}

/** Generates a cryptographically strong password guaranteeing all required character classes. */
export function generateStrongPassword(length = 18): string {
  const targetLen = Math.max(14, Math.min(32, Math.floor(length)));
  const chars: string[] = [
    UPPER_CHARS[secureRandomIndex(UPPER_CHARS.length)],
    LOWER_CHARS[secureRandomIndex(LOWER_CHARS.length)],
    DIGIT_CHARS[secureRandomIndex(DIGIT_CHARS.length)],
    SYMBOL_CHARS[secureRandomIndex(SYMBOL_CHARS.length)],
  ];
  while (chars.length < targetLen) {
    chars.push(ALL_CHARS[secureRandomIndex(ALL_CHARS.length)]);
  }
  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

/**
 * Escapes CSV cell values and neutralizes spreadsheet formula injection
 * (=, +, -, @, tab, CR) so exported CSVs open safely in Excel / Sheets.
 */
export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function maskEmail(email: string): string {
  const trimmed = String(email || '').trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return '***';
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const clean = String(phone || '').replace(/\s+/g, '');
  if (clean.length < 6) return '***';
  return `${clean.slice(0, 4)}***${clean.slice(-3)}`;
}

export function maskAddress(address: string): string {
  const trimmed = String(address || '').trim();
  if (!trimmed) return 'Hidden for privacy';
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[parts.length - 1]} (full street hidden)`;
  }
  return `${trimmed.slice(0, Math.min(8, trimmed.length))}… (hidden for privacy)`;
}

export function formatLockoutRemaining(lockedUntilIso: string | null | undefined, nowMs = Date.now()): string | null {
  if (!lockedUntilIso) return null;
  const target = new Date(lockedUntilIso).getTime();
  if (!Number.isFinite(target) || target <= nowMs) return null;
  const secs = Math.ceil((target - nowMs) / 1000);
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  if (mins > 0) return `${mins}m ${rem}s`;
  return `${rem}s`;
}

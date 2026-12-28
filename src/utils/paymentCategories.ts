import { DEFAULT_EXPENSE_CATEGORIES } from '../constants/seedData';
import { COLORS } from '../constants/theme';
import type { BudgetItem, ExpenseCategoryOption, IconKey } from '../types/finance';

export interface PaymentCategoryOption {
  key: string;
  id?: string;
  name: string;
  color: string;
  iconKey: IconKey;
  hasBudget: boolean;
  isDefault: boolean;
  isTransferShortcut?: boolean;
}

const SYNTHETIC_ID_PREFIXES = ['def-', 'cat-default-', 'cat-transfer', 'brk-'];

/**
 * Returns true when the given category ID looks like a real backend ID
 * rather than a client-side placeholder/seed identifier.
 */
export function isValidBackendCategoryId(id?: string | null): id is string {
  if (!id || typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed) return false;
  if (SYNTHETIC_ID_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) {
    return false;
  }
  if (/^b\d+$/.test(trimmed)) return false;
  return true;
}

/**
 * Normalizes Vietnamese expense category names and legacy aliases to a
 * single canonical lowercase key so Budget and Payment screens match.
 */
export function normalizePaymentCategoryName(name: string): string {
  const lower = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  if (!lower) return '';
  if (lower === 'di chuyển' || lower === 'đi lại') return 'đi lại';
  if (lower === 'hóa đơn' || lower === 'hóa đơn & tiện ích') {
    return 'hóa đơn & tiện ích';
  }
  if (lower === 'ăn uống' || lower === 'ăn uống & cà phê') return 'ăn uống';
  if (lower === 'sức khỏe' || lower === 'sức khỏe & y tế') return 'sức khỏe';
  if (lower === 'khác' || lower === 'khác (chi tiêu)' || lower.startsWith('khác ')) {
    return 'khác';
  }
  return lower;
}

/**
 * Builds the single source of truth list of selectable expense categories
 * across Cashbook, QR Payment, and P2P Transfer screens.
 */
export function buildPaymentCategoryOptions(
  expenseCategories: ExpenseCategoryOption[],
  budgets: BudgetItem[],
  opts?: { includeTransferShortcut?: boolean }
): PaymentCategoryOption[] {
  const baseCategories =
    expenseCategories && expenseCategories.length > 0
      ? expenseCategories
      : DEFAULT_EXPENSE_CATEGORIES;

  const budgetByKey = new Map<string, BudgetItem>();
  (budgets || []).forEach((b) => {
    const key = normalizePaymentCategoryName(b.name);
    if (!key) return;
    const prev = budgetByKey.get(key);
    if (!prev || (b.limit || 0) > (prev.limit || 0)) {
      budgetByKey.set(key, b);
    }
  });

  const merged = new Map<string, PaymentCategoryOption & { budgetLimit: number }>();

  const upsert = (entry: {
    id?: string | null;
    name: string;
    color?: string;
    iconKey?: IconKey;
    hasBudget: boolean;
    budgetLimit: number;
    isDefault: boolean;
  }) => {
    const cleanName = String(entry.name || '').trim();
    const key = normalizePaymentCategoryName(cleanName);
    if (!key || key === 'chuyển khoản') return;

    const validId = isValidBackendCategoryId(entry.id) ? entry.id.trim() : undefined;
    const prev = merged.get(key);
    if (!prev) {
      merged.set(key, {
        key,
        id: validId,
        name: cleanName,
        color: entry.color || COLORS.plumAccent,
        iconKey: entry.iconKey || 'tag',
        hasBudget: entry.hasBudget,
        budgetLimit: entry.budgetLimit,
        isDefault: entry.isDefault,
      });
      return;
    }

    merged.set(key, {
      ...prev,
      id: prev.id || validId,
      // Prefer custom/active budget naming when available, keep canonical clean label
      name: prev.hasBudget ? prev.name : cleanName,
      color: prev.color || entry.color || COLORS.plumAccent,
      iconKey: prev.iconKey || entry.iconKey || 'tag',
      hasBudget: prev.hasBudget || entry.hasBudget,
      budgetLimit: Math.max(prev.budgetLimit, entry.budgetLimit),
      isDefault: prev.isDefault || entry.isDefault,
    });
  };

  // Seed with all active budgets (limit > 0) or real backend-backed budget items
  (budgets || []).forEach((b) => {
    const hasBudget = Number(b.limit || 0) > 0;
    const hasRealId = isValidBackendCategoryId(b.backendId);
    if (!hasBudget && !hasRealId) return;
    upsert({
      id: b.backendId || b.id,
      name: b.name,
      color: b.color,
      iconKey: b.iconKey,
      hasBudget,
      budgetLimit: Number(b.limit || 0),
      isDefault: !!b.isDefault,
    });
  });

  // Merge all default and custom expense categories
  baseCategories.forEach((cat) => {
    const key = normalizePaymentCategoryName(cat.name);
    const matchingBudget = key ? budgetByKey.get(key) : undefined;
    const budgetLimit = Number(matchingBudget?.limit || 0);
    upsert({
      id: cat.backendId || cat.id,
      name: cat.name,
      color: cat.color,
      iconKey: cat.iconKey,
      hasBudget: budgetLimit > 0,
      budgetLimit,
      isDefault: !!cat.isDefault,
    });
  });

  const allEntries = Array.from(merged.values());
  const otherEntry = allEntries.find((e) => e.key === 'khác');
  const budgeted = allEntries
    .filter((e) => e.key !== 'khác' && e.hasBudget)
    .sort((a, b) => b.budgetLimit - a.budgetLimit);
  const nonBudgeted = allEntries.filter((e) => e.key !== 'khác' && !e.hasBudget);

  const stripMeta = ({ budgetLimit: _ignored, ...rest }: PaymentCategoryOption & { budgetLimit: number }): PaymentCategoryOption => rest;

  const result: PaymentCategoryOption[] = [];

  if (opts?.includeTransferShortcut) {
    result.push({
      key: 'chuyển khoản',
      id: undefined,
      name: 'Chuyển khoản',
      color: COLORS.plumAccent,
      iconKey: 'send',
      hasBudget: false,
      isDefault: true,
      isTransferShortcut: true,
    });
  }

  budgeted.forEach((item) => result.push(stripMeta(item)));
  nonBudgeted.forEach((item) => result.push(stripMeta(item)));

  if (otherEntry) {
    result.push({
      ...stripMeta(otherEntry),
      name: 'Khác',
    });
  } else {
    result.push({
      key: 'khác',
      id: undefined,
      name: 'Khác',
      color: COLORS.textMuted,
      iconKey: 'more',
      hasBudget: false,
      isDefault: true,
    });
  }

  return result;
}

/**
 * Resolves a real backend categoryId directly from store caches
 * (explicit id -> exact name match -> canonical alias match), avoiding
 * an extra GET /api/categories round-trip on the payment critical path.
 */
export function resolveCachedCategoryId(
  categoryName: string,
  explicitCategoryId: string | null | undefined,
  expenseCategories: ExpenseCategoryOption[],
  budgets: BudgetItem[]
): string | undefined {
  if (isValidBackendCategoryId(explicitCategoryId)) {
    return explicitCategoryId.trim();
  }

  const exactTarget = String(categoryName || '').trim().toLowerCase();
  const canonicalTarget = normalizePaymentCategoryName(categoryName);
  if (!exactTarget && !canonicalTarget) return undefined;

  const catList = expenseCategories || [];
  const budgetList = budgets || [];

  // 1. Exact lowercase name match in budgets, then expenseCategories
  const exactBudget = budgetList.find(
    (b) => b.name.trim().toLowerCase() === exactTarget && isValidBackendCategoryId(b.backendId)
  );
  if (exactBudget && isValidBackendCategoryId(exactBudget.backendId)) {
    return exactBudget.backendId.trim();
  }

  const exactCat = catList.find(
    (c) =>
      c.name.trim().toLowerCase() === exactTarget &&
      isValidBackendCategoryId(c.backendId || c.id)
  );
  if (exactCat) {
    const candidate = exactCat.backendId || exactCat.id;
    if (isValidBackendCategoryId(candidate)) return candidate.trim();
  }

  // 2. Canonical alias match in budgets, then expenseCategories
  const aliasBudget = budgetList.find(
    (b) =>
      normalizePaymentCategoryName(b.name) === canonicalTarget &&
      isValidBackendCategoryId(b.backendId)
  );
  if (aliasBudget && isValidBackendCategoryId(aliasBudget.backendId)) {
    return aliasBudget.backendId.trim();
  }

  const aliasCat = catList.find(
    (c) =>
      normalizePaymentCategoryName(c.name) === canonicalTarget &&
      isValidBackendCategoryId(c.backendId || c.id)
  );
  if (aliasCat) {
    const candidate = aliasCat.backendId || aliasCat.id;
    if (isValidBackendCategoryId(candidate)) return candidate.trim();
  }

  return undefined;
}

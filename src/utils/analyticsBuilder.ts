import { fmtVND } from '../constants/theme';
import type {
  AnalyticsPeriod,
  BudgetItem,
  IconKey,
  PeriodAnalyticsMeta,
  PeriodExpenseItem,
  TransactionItem,
} from '../types/finance';

export interface BudgetMonthOption {
  id: string; // YYYY-MM
  label: string; // Tháng 12
  shortLabel: string; // T12
}

export const getCurrentMonthId = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

export const getRecentBudgetMonths = (
  now: Date = new Date(),
  count = 3
): BudgetMonthOption[] => {
  const result: BudgetMonthOption[] = [];
  for (let offset = 0; offset < count; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const m = d.getMonth() + 1;
    const yyyy = d.getFullYear();
    result.push({
      id: `${yyyy}-${String(m).padStart(2, '0')}`,
      label: `Tháng ${m}`,
      shortLabel: `T${m}`,
    });
  }
  return result;
};

export const getDynamicTxDatePresets = (now: Date = new Date(), monthCount = 12): string[] => {
  const months: string[] = [];
  for (let i = 0; i < Math.max(2, monthCount); i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`Tháng ${d.getMonth() + 1}/${d.getFullYear()}`);
  }
  return [...months, '7 ngày gần nhất', 'Tất cả'];
};

export const formatShortDayMonth = (d: Date): string =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

const parseTxTimestamp = (tx: TransactionItem, fallbackNow: Date): number => {
  if (tx.rawDate) {
    const t = new Date(tx.rawDate).getTime();
    if (Number.isFinite(t)) return t;
  }
  if (tx.group === 'Hôm nay') return fallbackNow.getTime();
  if (tx.group === 'Hôm qua') return fallbackNow.getTime() - 24 * 3600 * 1000;
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(tx.group || '');
  if (m) {
    const day = parseInt(m[1], 10);
    const month = parseInt(m[2], 10) - 1;
    const year = m[3] ? parseInt(m[3], 10) : fallbackNow.getFullYear();
    return new Date(year, month, day, 12, 0, 0).getTime();
  }
  return fallbackNow.getTime();
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

interface BucketWindow {
  label: string;
  startMs: number;
  endMs: number;
}

const buildBuckets = (
  period: AnalyticsPeriod,
  now: Date,
  earliestMs: number
): { label: string; multiplier: number; buckets: BucketWindow[]; windowStartMs: number } => {
  const endMs = now.getTime();
  const DAY = 24 * 3600 * 1000;

  if (period === '24H') {
    const slotMs = 4 * 3600 * 1000;
    const start = endMs - 24 * 3600 * 1000;
    const buckets: BucketWindow[] = Array.from({ length: 6 }, (_, i) => {
      const s = start + i * slotMs;
      const e = s + slotMs;
      const d = new Date(e);
      return {
        label: `${String(d.getHours()).padStart(2, '0')}h`,
        startMs: s,
        endMs: e,
      };
    });
    return { label: '24 giờ qua', multiplier: 1 / 30, buckets, windowStartMs: start };
  }

  if (period === '1W') {
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
    const start = todayEnd - 7 * DAY + 1;
    const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const buckets: BucketWindow[] = Array.from({ length: 7 }, (_, i) => {
      const s = start + i * DAY;
      const e = s + DAY - 1;
      const d = new Date(s);
      return { label: dayNames[d.getDay()], startMs: s, endMs: e };
    });
    return { label: '7 ngày qua', multiplier: 7 / 30, buckets, windowStartMs: start };
  }

  if (period === '1M') {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
    const span = (monthEnd - monthStart + 1) / 4;
    const buckets: BucketWindow[] = Array.from({ length: 4 }, (_, i) => ({
      label: `Tuần ${i + 1}`,
      startMs: monthStart + i * span,
      endMs: monthStart + (i + 1) * span - 1,
    }));
    return {
      label: `Tháng ${now.getMonth() + 1}`,
      multiplier: 1,
      buckets,
      windowStartMs: monthStart,
    };
  }

  if (period === '3M') {
    const buckets: BucketWindow[] = [];
    for (let i = 2; i >= 0; i--) {
      const s = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0).getTime();
      const e = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999).getTime();
      const m = new Date(s).getMonth() + 1;
      buckets.push({ label: `T${m}`, startMs: s, endMs: e });
    }
    return {
      label: '3 tháng qua',
      multiplier: 3,
      buckets,
      windowStartMs: buckets[0].startMs,
    };
  }

  if (period === '1Y') {
    const buckets: BucketWindow[] = [];
    for (let i = 5; i >= 0; i--) {
      const sDate = new Date(now.getFullYear(), now.getMonth() - i * 2 - 1, 1, 0, 0, 0, 0);
      const eDate = new Date(now.getFullYear(), now.getMonth() - i * 2 + 1, 0, 23, 59, 59, 999);
      buckets.push({
        label: `T${eDate.getMonth() + 1}`,
        startMs: sDate.getTime(),
        endMs: eDate.getTime(),
      });
    }
    return {
      label: '12 tháng qua',
      multiplier: 12,
      buckets,
      windowStartMs: buckets[0].startMs,
    };
  }

  // 'All'
  const minStart = Math.min(
    earliestMs,
    new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime()
  );
  const totalSpan = Math.max(endMs - minStart, 6 * DAY);
  const step = totalSpan / 6;
  const buckets: BucketWindow[] = Array.from({ length: 6 }, (_, i) => {
    const s = minStart + i * step;
    const e = i === 5 ? endMs + 1000 : minStart + (i + 1) * step - 1;
    const d = new Date(e);
    return {
      label: `T${d.getMonth() + 1}/${String(d.getFullYear()).slice(-2)}`,
      startMs: s,
      endMs: e,
    };
  });
  const approxMonths = Math.max(Math.round(totalSpan / (30 * DAY)), 1);
  return {
    label: 'Toàn thời gian',
    multiplier: approxMonths,
    buckets,
    windowStartMs: minStart,
  };
};

export const normalizeExpenseCategoryKey = (name?: string | null): string => {
  const raw = String(name || 'Khác').trim().toLowerCase();
  if (!raw || raw === 'khác (chi)' || raw === 'khác') return 'khác';
  return raw;
};

export const normalizeExpenseCategoryDisplayName = (name?: string | null): string => {
  const trimmed = String(name || 'Khác').trim();
  if (!trimmed || trimmed.toLowerCase() === 'khác (chi)') return 'Khác';
  return trimmed;
};

const PALETTE = ['#6E4B8E', '#8F6AB2', '#B292D4', '#4B7B8E', '#D97706', '#059669'];

function buildAnalyticsFromWindow(params: {
  timedTxs: Array<{ tx: TransactionItem; ts: number }>;
  budgets: BudgetItem[];
  currentWealth: number;
  label: string;
  multiplier: number;
  buckets: BucketWindow[];
  windowStartMs: number;
  prevStartMs: number;
  prevEndMs: number;
  isMonthlyCurrent?: boolean;
  endWealthVnd?: number;
}): PeriodAnalyticsMeta & { periodBudgets: BudgetItem[] } {
  const {
    timedTxs,
    budgets,
    currentWealth,
    label,
    multiplier,
    buckets,
    windowStartMs,
    prevStartMs,
    prevEndMs,
    isMonthlyCurrent = false,
    endWealthVnd,
  } = params;
  const windowEndMs = buckets[buckets.length - 1]?.endMs ?? Date.now();

  const inflowVnd = buckets.map(() => 0);
  const outflowVnd = buckets.map(() => 0);

  let bankSpentTotal = 0;
  let cashSpentTotal = 0;
  const inWindowExpenses: TransactionItem[] = [];

  for (const { tx, ts } of timedTxs) {
    if (tx.backendType === 'transfer') continue;
    const idx = buckets.findIndex((b) => ts >= b.startMs && ts <= b.endMs);
    if (idx !== -1) {
      if (tx.amount > 0) {
        inflowVnd[idx] += tx.amount;
      } else if (tx.amount < 0) {
        const abs = Math.abs(tx.amount);
        outflowVnd[idx] += abs;
      }
    }

    if (ts >= windowStartMs && ts <= windowEndMs && tx.amount < 0) {
      const abs = Math.abs(tx.amount);
      const isCash =
        tx.walletKind === 'cash' ||
        tx.source === 'Tiền mặt' ||
        tx.source.toLowerCase().includes('tiền mặt');
      if (isCash) {
        cashSpentTotal += abs;
      } else {
        bankSpentTotal += abs;
      }
      inWindowExpenses.push(tx);
    }
  }

  const inflow = inflowVnd.map((v) => round2(v / 1_000_000));
  const outflow = outflowVnd.map((v) => round2(v / 1_000_000));

  // Đối chiếu lùi đường tài sản ròng (triệu ₫) từ tài sản cuối kỳ
  const wealth: number[] = new Array(buckets.length).fill(0);
  let cursorWealthVnd = Math.max(endWealthVnd ?? currentWealth ?? 0, 0);
  for (let i = buckets.length - 1; i >= 0; i--) {
    wealth[i] = round2(Math.max(cursorWealthVnd, 0) / 1_000_000);
    const bucketNet = inflowVnd[i] - outflowVnd[i];
    cursorWealthVnd -= bucketNet;
  }

  let prevOutflowTotal = 0;
  for (const { tx, ts } of timedTxs) {
    if (ts >= prevStartMs && ts <= prevEndMs && tx.amount < 0) {
      prevOutflowTotal += Math.abs(tx.amount);
    }
  }

  const currentOutflowTotal = bankSpentTotal + cashSpentTotal;
  let deltaText = '0% ổn định';
  if (prevOutflowTotal > 0) {
    const pctDiff = Math.round(((currentOutflowTotal - prevOutflowTotal) / prevOutflowTotal) * 100);
    deltaText = `${pctDiff >= 0 ? '+' : ''}${pctDiff}% vs kỳ trước`;
  } else if (currentOutflowTotal > 0) {
    deltaText = 'Kỳ mới';
  }

  // Tổng hợp chi tiêu theo từng danh mục thật trong kỳ
  const catMap = new Map<
    string,
    { spent: number; txCount: number; iconKey: IconKey; displayName: string }
  >();
  for (const tx of inWindowExpenses) {
    const key = normalizeExpenseCategoryKey(tx.category);
    const prev = catMap.get(key);
    const abs = Math.abs(tx.amount);
    if (prev) {
      prev.spent += abs;
      prev.txCount += 1;
    } else {
      catMap.set(key, {
        spent: abs,
        txCount: 1,
        iconKey: tx.iconKey || 'coffee',
        displayName: normalizeExpenseCategoryDisplayName(tx.category),
      });
    }
  }

  const hasHydratedTransactions = timedTxs.length > 0;
  const seenCatKeys = new Set<string>();
  const periodBudgets: BudgetItem[] = [];
  for (const b of budgets) {
    const key = normalizeExpenseCategoryKey(b.name);
    if (seenCatKeys.has(key)) continue;
    seenCatKeys.add(key);
    const hit = catMap.get(key);
    const scaledLimit = multiplier === 1 ? b.limit : Math.round(b.limit * multiplier);
    const resolvedSpent = hit
      ? hit.spent
      : !hasHydratedTransactions && isMonthlyCurrent
      ? b.spent
      : 0;
    const resolvedTxCount = hit
      ? hit.txCount
      : !hasHydratedTransactions && isMonthlyCurrent
      ? b.txCount
      : 0;
    periodBudgets.push({
      ...b,
      name: normalizeExpenseCategoryDisplayName(b.name),
      spent: resolvedSpent,
      limit: scaledLimit,
      txCount: resolvedTxCount,
    });
  }

  let colorIdx = periodBudgets.length;
  for (const [key, val] of catMap.entries()) {
    if (!seenCatKeys.has(key)) {
      periodBudgets.push({
        id: `cat-${key}`,
        name: val.displayName,
        spent: val.spent,
        limit: 0,
        color: PALETTE[colorIdx % PALETTE.length],
        iconKey: val.iconKey,
        txCount: val.txCount,
      });
      colorIdx += 1;
    }
  }

  periodBudgets.sort((a, b) => (b.spent || 0) - (a.spent || 0) || (b.limit || 0) - (a.limit || 0));

  const totalScaledLimit = periodBudgets.reduce((s, b) => s + (b.limit || 0), 0);
  const planPctNum =
    totalScaledLimit > 0
      ? Math.min(Math.round((currentOutflowTotal / totalScaledLimit) * 100), 999)
      : 0;

  const expenses: PeriodExpenseItem[] = [...inWindowExpenses]
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
    .slice(0, 20)
    .map((tx) => ({
      id: tx.id,
      title: tx.title,
      meta: `${tx.category} • ${tx.source}`,
      amount: Math.abs(tx.amount),
      iconKey: tx.iconKey,
    }));

  return {
    label,
    multiplier,
    cryptoSpent: `${fmtVND(bankSpentTotal)} ₫`,
    cashSpent: `${fmtVND(cashSpentTotal)} ₫`,
    deltaText,
    planPct: `${planPctNum}%`,
    inflow,
    outflow,
    wealth,
    labels: buckets.map((b) => b.label),
    expenses,
    periodBudgets,
  };
}

export function computePeriodAnalytics(params: {
  transactions: TransactionItem[];
  budgets: BudgetItem[];
  currentWealth: number;
  period: AnalyticsPeriod;
  now?: Date;
}): PeriodAnalyticsMeta & { periodBudgets: BudgetItem[] } {
  const { transactions, budgets, currentWealth, period, now = new Date() } = params;

  const timedTxs = transactions.map((tx) => ({
    tx,
    ts: parseTxTimestamp(tx, now),
  }));

  const earliestMs =
    timedTxs.length > 0 ? Math.min(...timedTxs.map((x) => x.ts)) : now.getTime();

  const { label, multiplier, buckets, windowStartMs } = buildBuckets(period, now, earliestMs);
  const windowEndMs = buckets[buckets.length - 1]?.endMs ?? now.getTime();
  const spanMs = Math.max(windowEndMs - windowStartMs, 1);

  return buildAnalyticsFromWindow({
    timedTxs,
    budgets,
    currentWealth,
    label,
    multiplier,
    buckets,
    windowStartMs,
    prevStartMs: windowStartMs - spanMs,
    prevEndMs: windowStartMs - 1,
    isMonthlyCurrent: period === '1M',
  });
}

export function computeMonthAnalytics(params: {
  transactions: TransactionItem[];
  budgets: BudgetItem[];
  currentWealth: number;
  monthId: string; // YYYY-MM
  now?: Date;
}): PeriodAnalyticsMeta & { periodBudgets: BudgetItem[] } {
  const { transactions, budgets, currentWealth, monthId, now = new Date() } = params;
  const [yStr, mStr] = monthId.split('-');
  const year = Number(yStr) || now.getFullYear();
  const monthIdx = (Number(mStr) || now.getMonth() + 1) - 1;

  const monthStart = new Date(year, monthIdx, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, monthIdx + 1, 0, 23, 59, 59, 999);
  const windowStartMs = monthStart.getTime();
  const windowEndMs = monthEnd.getTime();

  const totalDays = monthEnd.getDate();
  const ranges = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, 27],
    [28, totalDays],
  ];
  const buckets: BucketWindow[] = ranges.map(([startDay, endDay]) => {
    const s = new Date(year, monthIdx, startDay, 0, 0, 0, 0).getTime();
    const e = new Date(year, monthIdx, endDay, 23, 59, 59, 999).getTime();
    const labelDay = startDay === 1 ? 1 : endDay;
    return {
      label: formatShortDayMonth(new Date(year, monthIdx, labelDay)),
      startMs: s,
      endMs: e,
    };
  });

  const timedTxs = transactions.map((tx) => ({
    tx,
    ts: parseTxTimestamp(tx, now),
  }));

  // Lùi tài sản ròng về cuối tháng được chọn bằng tổng net flow phát sinh sau tháng đó
  let netAfterMonth = 0;
  for (const { tx, ts } of timedTxs) {
    if (tx.backendType === 'transfer') continue;
    if (ts > windowEndMs) {
      netAfterMonth += tx.amount;
    }
  }
  const endWealthVnd = Math.max((currentWealth || 0) - netAfterMonth, 0);

  const prevStartMs = new Date(year, monthIdx - 1, 1, 0, 0, 0, 0).getTime();
  const prevEndMs = new Date(year, monthIdx, 0, 23, 59, 59, 999).getTime();
  const isCurrent = monthId === getCurrentMonthId(now);

  const baseResult = buildAnalyticsFromWindow({
    timedTxs,
    budgets,
    currentWealth,
    label: `Tháng ${monthIdx + 1}/${year}`,
    multiplier: 1,
    buckets,
    windowStartMs,
    prevStartMs,
    prevEndMs,
    isMonthlyCurrent: isCurrent,
    endWealthVnd,
  });

  // Xây chuỗi từng ngày trong tháng (1..totalDays) + chỉ số trung bình/ngày
  const dailyLabelsShort: string[] = [];
  const dailyLabelsNumeric: string[] = [];
  const dailyDayNumbers: number[] = [];
  const dailyInVnd: number[] = new Array(totalDays).fill(0);
  const dailyOutVnd: number[] = new Array(totalDays).fill(0);

  for (let d = 1; d <= totalDays; d++) {
    dailyDayNumbers.push(d);
    dailyLabelsNumeric.push(String(d));
    dailyLabelsShort.push(formatShortDayMonth(new Date(year, monthIdx, d)));
  }

  for (const { tx, ts } of timedTxs) {
    if (tx.backendType === 'transfer') continue;
    if (ts < windowStartMs || ts > windowEndMs) continue;
    const dayIdx = new Date(ts).getDate() - 1;
    if (dayIdx < 0 || dayIdx >= totalDays) continue;
    if (tx.amount > 0) dailyInVnd[dayIdx] += tx.amount;
    else if (tx.amount < 0) dailyOutVnd[dayIdx] += Math.abs(tx.amount);
  }

  const dailyWealthVnd: number[] = new Array(totalDays).fill(0);
  let runningWealth = endWealthVnd;
  for (let i = totalDays - 1; i >= 0; i--) {
    dailyWealthVnd[i] = Math.max(runningWealth, 0);
    runningWealth = Math.max(runningWealth - (dailyInVnd[i] - dailyOutVnd[i]), 0);
  }

  const elapsedDays = isCurrent
    ? Math.max(1, Math.min(now.getDate(), totalDays))
    : totalDays;
  const defaultDailyIdx = isCurrent
    ? Math.min(Math.max(now.getDate() - 1, 0), totalDays - 1)
    : totalDays - 1;
  const totalDailyIn = dailyInVnd.slice(0, elapsedDays).reduce((a, b) => a + b, 0);
  const totalDailyOut = dailyOutVnd.slice(0, elapsedDays).reduce((a, b) => a + b, 0);
  const totalDailyWealth = dailyWealthVnd.slice(0, elapsedDays).reduce((a, b) => a + b, 0);

  const round4 = (n: number): number => Math.round(n * 10000) / 10000;
  const dailyInflowM = dailyInVnd.map((v) => round4(v / 1_000_000));
  const dailyOutflowM = dailyOutVnd.map((v) => round4(v / 1_000_000));
  const dailyWealthM = dailyWealthVnd.map((v) => round2(v / 1_000_000));

  return {
    ...baseResult,
    dailyInflow: dailyInflowM,
    dailyOutflow: dailyOutflowM,
    dailyWealth: dailyWealthM,
    dailyLabels: dailyLabelsNumeric,
    defaultDailyIdx,
    daily: {
      labels: dailyLabelsShort,
      dayNumbers: dailyDayNumbers,
      inflow: dailyInflowM,
      outflow: dailyOutflowM,
      wealth: dailyWealthM,
      avgInflowVnd: Math.round(totalDailyIn / elapsedDays),
      avgOutflowVnd: Math.round(totalDailyOut / elapsedDays),
      avgNetVnd: Math.round((totalDailyIn - totalDailyOut) / elapsedDays),
      avgWealthVnd: Math.round(totalDailyWealth / elapsedDays),
      daysCount: elapsedDays,
    },
  };
}

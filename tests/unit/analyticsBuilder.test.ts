import {
  computePeriodAnalytics,
  getRecentBudgetMonths,
} from '../../src/utils/analyticsBuilder';
import type { BudgetItem, TransactionItem } from '../../src/types/finance';

describe('analyticsBuilder (Real Data Analytics & Dynamic Budget Months)', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');

  it('builds dynamic recent budget months in YYYY-MM format', () => {
    const months = getRecentBudgetMonths(fixedNow);
    expect(months).toHaveLength(3);
    expect(months[0]).toEqual({ id: '2026-12', label: 'Tháng 12', shortLabel: 'T12' });
    expect(months[1]).toEqual({ id: '2026-11', label: 'Tháng 11', shortLabel: 'T11' });
    expect(months[2]).toEqual({ id: '2026-10', label: 'Tháng 10', shortLabel: 'T10' });
  });

  it('computes period analytics from real transactions and budgets without NaN', () => {
    const txs: TransactionItem[] = [
      {
        id: 'tx-1',
        title: 'Lương tháng 12',
        source: 'Ví MB Bank',
        walletKind: 'bank',
        category: 'Thu nhập',
        time: '10/12/2026 • 09:00',
        rawDate: '2026-12-10T02:00:00.000Z',
        amount: 15000000,
        unit: '₫',
        iconKey: 'banknote',
        group: '10/12/2026',
      },
      {
        id: 'tx-2',
        title: 'Siêu thị cuối tuần',
        source: 'Ví MB Bank',
        walletKind: 'bank',
        category: 'Ăn uống',
        time: '12/12/2026 • 18:00',
        rawDate: '2026-12-12T11:00:00.000Z',
        amount: -800000,
        unit: '₫',
        iconKey: 'utensils',
        group: 'Hôm qua',
      },
      {
        id: 'tx-3',
        title: 'Cà phê sáng',
        source: 'Tiền mặt',
        walletKind: 'cash',
        category: 'Ăn uống',
        time: '13/12/2026 • 08:00',
        rawDate: '2026-12-13T01:00:00.000Z',
        amount: -50000,
        unit: '₫',
        iconKey: 'coffee',
        group: 'Hôm nay',
      },
    ];

    const budgets: BudgetItem[] = [
      {
        id: 'cat_food',
        name: 'Ăn uống',
        spent: 850000,
        limit: 3000000,
        color: '#6E4B8E',
        iconKey: 'utensils',
        txCount: 2,
      },
    ];

    const res = computePeriodAnalytics({
      transactions: txs,
      budgets,
      currentWealth: 20000000,
      period: '1M',
      now: fixedNow,
    });

    expect(res.labels.length).toBeGreaterThanOrEqual(4);
    expect(res.inflow).toHaveLength(res.labels.length);
    expect(res.outflow).toHaveLength(res.labels.length);
    expect(res.wealth).toHaveLength(res.labels.length);
    expect(res.cryptoSpent).toBe('800.000 ₫');
    expect(res.cashSpent).toBe('50.000 ₫');
    expect(res.expenses[0].id).toBe('tx-2');
    expect(res.expenses[0].amount).toBe(800000);
    expect(res.periodBudgets[0].spent).toBe(850000);
    expect(res.periodBudgets[0].txCount).toBe(2);
  });

  it('handles empty transactions and budgets safely with zero values', () => {
    const res = computePeriodAnalytics({
      transactions: [],
      budgets: [],
      currentWealth: 0,
      period: '24H',
      now: fixedNow,
    });

    expect(res.cryptoSpent).toBe('0 ₫');
    expect(res.cashSpent).toBe('0 ₫');
    expect(res.expenses).toEqual([]);
    expect(res.inflow.every((v) => Number.isFinite(v) && v === 0)).toBe(true);
    expect(res.outflow.every((v) => Number.isFinite(v) && v === 0)).toBe(true);
  });
});

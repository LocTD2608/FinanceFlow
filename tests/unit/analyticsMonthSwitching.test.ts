const mockStopFns: jest.Mock[] = [];

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('react-native-svg', () => {
  const ReactLocal = require('react');
  const make = (name: string) =>
    ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement(name, props, children);
  return {
    __esModule: true,
    default: make('Svg'),
    Circle: make('Circle'),
    Defs: make('Defs'),
    G: make('G'),
    Line: make('Line'),
    LinearGradient: make('LinearGradient'),
    Path: make('Path'),
    Rect: make('Rect'),
    Stop: make('Stop'),
    Text: make('SvgText'),
  };
});

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));

jest.mock('react-native', () => {
  const ReactLocal = require('react');

  class MockAnimatedValue {
    _value: number;
    constructor(initial: number) {
      this._value = initial;
    }
    setValue(v: number) {
      this._value = v;
    }
    interpolate() {
      return 0;
    }
  }

  const makeComposite = (onStart?: () => void) => {
    const stop = jest.fn();
    mockStopFns.push(stop);
    return {
      start: (cb?: (res: { finished: boolean }) => void) => {
        onStart?.();
        cb?.({ finished: true });
      },
      stop,
    };
  };

  const Animated = {
    Value: MockAnimatedValue,
    View: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('AnimatedView', props, children),
    timing: jest.fn((value: MockAnimatedValue, config: { toValue: number }) =>
      makeComposite(() => {
        if (typeof value?.setValue === 'function' && typeof config?.toValue === 'number') {
          value.setValue(config.toValue);
        }
      })
    ),
    spring: jest.fn((value: MockAnimatedValue, config: { toValue: number }) =>
      makeComposite(() => {
        if (typeof value?.setValue === 'function' && typeof config?.toValue === 'number') {
          value.setValue(config.toValue);
        }
      })
    ),
    parallel: jest.fn(
      (anims: Array<{ start: (cb?: (res: { finished: boolean }) => void) => void; stop: () => void }>) => {
        const stop = jest.fn(() => anims.forEach((a) => a.stop?.()));
        mockStopFns.push(stop);
        return {
          start: (cb?: (res: { finished: boolean }) => void) => {
            anims.forEach((a) => a.start());
            cb?.({ finished: true });
          },
          stop,
        };
      }
    ),
    sequence: jest.fn(
      (anims: Array<{ start: (cb?: (res: { finished: boolean }) => void) => void; stop: () => void }>) =>
        makeComposite(() => anims.forEach((a) => a.start()))
    ),
    loop: jest.fn((anim: { start: () => void; stop: () => void }) => ({
      start: () => anim.start?.(),
      stop: jest.fn(() => anim.stop?.()),
    })),
  };

  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(() => Promise.resolve(true)),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    Animated,
    Easing: {
      out: (fn: unknown) => fn,
      inOut: (fn: unknown) => fn,
      cubic: (v: number) => v,
      ease: (v: number) => v,
      linear: (v: number) => v,
    },
    PanResponder: {
      create: (config: Record<string, unknown>) => ({
        panHandlers: config,
      }),
    },
    Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj.ios ?? obj.default },
    Pressable: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('Pressable', props, children),
    ScrollView: ReactLocal.forwardRef(
      ({ children, ...props }: Record<string, unknown>, ref: unknown) => {
        if (typeof ref === 'function') {
          ref({ scrollTo: jest.fn() });
        } else if (ref && typeof ref === 'object') {
          (ref as { current: unknown }).current = { scrollTo: jest.fn() };
        }
        return ReactLocal.createElement('ScrollView', props, children);
      }
    ),
    StyleSheet: {
      create: <T extends Record<string, unknown>>(s: T) => s,
      flatten: (s: unknown) => s,
      absoluteFill: {},
    },
    Text: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('Text', props, children),
    View: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('View', props, children),
  };
});

jest.mock('../../src/api/categories', () => ({
  categoriesApi: {
    list: jest.fn(),
  },
}));

jest.mock('../../src/api/budget', () => ({
  budgetApi: {
    getBudgets: jest.fn(),
  },
}));

jest.mock('../../src/api/dashboard', () => ({
  dashboardApi: {
    getBreakdown: jest.fn(),
  },
}));

import React from 'react';
import { createRoot, type Root } from 'test-renderer';
import { budgetApi } from '../../src/api/budget';
import { categoriesApi } from '../../src/api/categories';
import { dashboardApi } from '../../src/api/dashboard';
import { CashFlowAnalyticsChart } from '../../src/components/Charts';
import { SwipeDeckView } from '../../src/components/Motion';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import type { PeriodAnalyticsMeta, TransactionItem } from '../../src/types/finance';
import { computeMonthAnalytics } from '../../src/utils/analyticsBuilder';

function createDeferred<T>() {
  let resolve!: (val: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const flushMicrotasks = async () => {
  await React.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

function collectAllText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectAllText).join(' ');
  if (node && typeof node === 'object') {
    const record = node as { props?: { children?: unknown }; children?: unknown };
    const kids = record.children ?? record.props?.children;
    if (kids !== undefined) return collectAllText(kids);
  }
  return '';
}

describe('Analytics month switching and headline totals', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    mockStopFns.length = 0;
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  it('ignores stale out-of-order syncBudgetsByMonth responses during rapid switching', async () => {
    const catDeferred: Record<string, ReturnType<typeof createDeferred<any>>> = {
      '2026-07': createDeferred(),
      '2026-08': createDeferred(),
      '2026-09': createDeferred(),
    };

    const budgetCallMonths: string[] = [];
    (budgetApi.getBudgets as jest.Mock).mockImplementation((_token: string, month: string) => {
      budgetCallMonths.push(month);
      return catDeferred[month].promise;
    });
    (categoriesApi.list as jest.Mock).mockResolvedValue({
      success: true,
      data: [{ id: 'cat-food', name: 'Ăn uống', color: '#6E4B8E', icon: 'utensils', isDefault: true }],
    });
    (dashboardApi.getBreakdown as jest.Mock).mockResolvedValue({
      success: true,
      data: { items: [] },
    });

    const p7 = useFinanceStore.getState().syncBudgetsByMonth('jwt-token', '2026-07');
    const p8 = useFinanceStore.getState().syncBudgetsByMonth('jwt-token', '2026-08');
    const p9 = useFinanceStore.getState().syncBudgetsByMonth('jwt-token', '2026-09');

    // Immediately updates active month synchronously
    expect(useFinanceStore.getState().homeBudgetMonth).toBe('2026-09');
    expect(budgetCallMonths).toEqual(['2026-07', '2026-08', '2026-09']);

    // Resolve T9 first
    catDeferred['2026-09'].resolve({
      success: true,
      data: [{ _id: 'b-9', categoryId: 'cat-food', limitAmount: 9000000, spentAmount: 900000 }],
    });
    await p9;
    expect(useFinanceStore.getState().homeBudgetMonth).toBe('2026-09');
    expect(useFinanceStore.getState().budgets[0]?.limit).toBe(9000000);

    // Resolve stale T8 and T7 after T9
    catDeferred['2026-08'].resolve({
      success: true,
      data: [{ _id: 'b-8', categoryId: 'cat-food', limitAmount: 8000000, spentAmount: 800000 }],
    });
    catDeferred['2026-07'].resolve({
      success: true,
      data: [{ _id: 'b-7', categoryId: 'cat-food', limitAmount: 7000000, spentAmount: 700000 }],
    });
    await Promise.all([p8, p7]);

    expect(useFinanceStore.getState().homeBudgetMonth).toBe('2026-09');
    expect(useFinanceStore.getState().budgets[0]?.limit).toBe(9000000);
    expect(useFinanceStore.getState().budgets[0]?.spent).toBe(900000);
  });

  it('computes distinct historical wealth and cash flow across months and ignores internal transfers', () => {
    const baseTx = (overrides: Partial<TransactionItem>): TransactionItem => ({
      id: 'tx',
      title: 'Tx',
      source: 'Ví ngân hàng',
      category: 'Khác',
      time: '01/11/2026 • 09:00',
      unit: '₫',
      iconKey: 'banknote',
      group: '01/11/2026',
      amount: 0,
      ...overrides,
    });

    const txs: TransactionItem[] = [
      // October: +10M - 4M = +6M net
      baseTx({ id: 'o1', amount: 10_000_000, rawDate: '2026-10-05T10:00:00.000Z', backendType: 'income' }),
      baseTx({ id: 'o2', amount: -4_000_000, rawDate: '2026-10-15T10:00:00.000Z', backendType: 'expense' }),
      // November: +15M - 5M = +10M net; internal transfer should be ignored
      baseTx({ id: 'n1', amount: 15_000_000, rawDate: '2026-11-01T10:00:00.000Z', backendType: 'income' }),
      baseTx({ id: 'n2', amount: -5_000_000, rawDate: '2026-11-10T10:00:00.000Z', backendType: 'expense' }),
      baseTx({ id: 'n-tr', amount: -3_000_000, rawDate: '2026-11-20T10:00:00.000Z', backendType: 'transfer' }),
      // December: +2M - 1M = +1M net
      baseTx({ id: 'd1', amount: 2_000_000, rawDate: '2026-12-02T10:00:00.000Z', backendType: 'income' }),
      baseTx({ id: 'd2', amount: -1_000_000, rawDate: '2026-12-05T10:00:00.000Z', backendType: 'expense' }),
    ];

    const currentWealth = 50_000_000;
    const now = new Date('2026-12-22T00:00:00.000Z');
    const oct = computeMonthAnalytics({ transactions: txs, budgets: [], currentWealth, monthId: '2026-10', now });
    const nov = computeMonthAnalytics({ transactions: txs, budgets: [], currentWealth, monthId: '2026-11', now });
    const dec = computeMonthAnalytics({ transactions: txs, budgets: [], currentWealth, monthId: '2026-12', now });

    const netOf = (m: PeriodAnalyticsMeta) =>
      m.inflow.reduce((s, v) => s + v, 0) - m.outflow.reduce((s, v) => s + v, 0);

    expect(netOf(oct)).toBeCloseTo(6, 2);
    expect(netOf(nov)).toBeCloseTo(10, 2);
    expect(netOf(dec)).toBeCloseTo(1, 2);

    expect(dec.wealth[4]).toBeCloseTo(50, 2);
    expect(nov.wealth[4]).toBeCloseTo(49, 2);
    expect(oct.wealth[4]).toBeCloseTo(39, 2);
  });

  it('CashFlowAnalyticsChart shows full-month cash flow total by default and toggles drill-down', async () => {
    const novMeta: PeriodAnalyticsMeta = {
      label: 'Tháng 11/2026',
      multiplier: 1,
      cryptoSpent: '5.000.000 ₫',
      cashSpent: '0 ₫',
      deltaText: '-10% vs kỳ trước',
      planPct: '50%',
      inflow: [15, 0, 0, 0, 0],
      outflow: [0, 5, 0, 0, 0],
      wealth: [35, 30, 30, 30, 30],
      labels: ['01/11', '14/11', '21/11', '27/11', '30/11'],
      expenses: [],
    };

    const decMeta: PeriodAnalyticsMeta = {
      ...novMeta,
      label: 'Tháng 12/2026',
      inflow: [20, 0, 0, 0, 0],
      outflow: [2, 0, 0, 0, 0],
      wealth: [50, 50, 50, 50, 52],
      labels: ['01/12', '14/12', '21/12', '27/12', '31/12'],
    };

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(CashFlowAnalyticsChart, {
          mode: 'spending',
          onChangeMode: jest.fn(),
          period: '2026-11',
          meta: novMeta,
        })
      );
    });
    await flushMicrotasks();

    const getText = () =>
      root!.container
        .queryAll((inst) => inst.type === 'Text')
        .map((node) => collectAllText(node))
        .join(' ');

    const initialText = getText();
    expect(initialText).toContain('Dòng tiền • Tháng 11/2026');
    expect(initialText).toContain('10.00');

    // Tap first bar (01/11) to drill down to +15.00
    const firstBar = root!.container
      .queryAll((inst) => inst.type === 'Pressable')
      .find((node) => collectAllText(node).includes('01/11'));
    expect(firstBar).toBeTruthy();

    await React.act(async () => {
      (firstBar!.props.onPress as () => void)();
    });
    const drilledText = getText();
    expect(drilledText).toContain('Dòng tiền • 01/11');
    expect(drilledText).toContain('15.00');

    // Tap again to return to whole month
    await React.act(async () => {
      (firstBar!.props.onPress as () => void)();
    });
    const resetText = getText();
    expect(resetText).toContain('Dòng tiền • Tháng 11/2026');
    expect(resetText).toContain('10.00');

    // Switch to wealth mode with historical month (no currentNetWorthM override)
    await React.act(async () => {
      root!.render(
        React.createElement(CashFlowAnalyticsChart, {
          mode: 'wealth',
          onChangeMode: jest.fn(),
          period: '2026-11',
          meta: novMeta,
        })
      );
    });
    await flushMicrotasks();
    expect(getText()).toContain('30.00');

    // Switch to December wealth
    await React.act(async () => {
      root!.render(
        React.createElement(CashFlowAnalyticsChart, {
          mode: 'wealth',
          onChangeMode: jest.fn(),
          period: '2026-12',
          meta: decMeta,
        })
      );
    });
    await flushMicrotasks();
    expect(getText()).toContain('52.00');
  });

  it('CashFlowAnalyticsChart keeps Dòng tiền / Tài sản pill switch inside card (flex:1 left header, pill radius, and wealth active vertical guide line)', async () => {
    const decMeta: PeriodAnalyticsMeta = {
      label: 'Tháng 12/2026',
      multiplier: 1,
      cryptoSpent: '13.655.000 ₫',
      cashSpent: '2.850.000 ₫',
      deltaText: '+54% vs kỳ trước',
      planPct: '100%',
      inflow: [20, 10, 0, 0, 0],
      outflow: [4, 6, 0, 0, 0],
      wealth: [22, 28.28, 28.28, 28.28, 28.28],
      labels: ['01/12', '14/12', '21/12', '27/12', '31/12'],
      expenses: [],
    };

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(CashFlowAnalyticsChart, {
          mode: 'wealth',
          onChangeMode: jest.fn(),
          period: '2026-12',
          meta: decMeta,
        })
      );
    });
    await flushMicrotasks();

    // 1. Subtitle node uses single-line guard and its parent header-left column has flex: 1 & minWidth: 0 so modeSwitch never overflows card
    const subtitleNode = root!.container
      .queryAll((inst) => inst.type === 'Text')
      .find((n) => collectAllText(n).includes('Tài sản ròng • Tháng 12/2026'));
    expect(subtitleNode).toBeTruthy();
    expect(subtitleNode!.props.numberOfLines).toBe(1);

    const hasFlexShrinkHeaderCol = root!.container
      .queryAll((inst) => inst.type === 'View')
      .some((v) => {
        const st = (Array.isArray(v.props.style)
          ? Object.assign({}, ...v.props.style.filter(Boolean))
          : v.props.style) as Record<string, unknown> | undefined;
        return st?.flex === 1 && st?.minWidth === 0;
      });
    expect(hasFlexShrinkHeaderCol).toBe(true);

    // 2. Wealth chart renders dashed Line elements (2 horizontal grid lines + vertical drop line + optional daily average line)
    const svgLines = root!.container.queryAll((inst) => inst.type === 'Line');
    expect(svgLines.length).toBeGreaterThanOrEqual(3);
  });

  it('computeMonthAnalytics builds full daily 1..totalDays series (31 for Dec, 30 for Nov, 28 for Feb) and CashFlowAnalyticsChart renders all 1->31 labels in wealth mode', async () => {
    const baseTx = (overrides: Partial<TransactionItem>): TransactionItem => ({
      id: 'tx',
      title: 'Tx',
      source: 'Ví ngân hàng',
      category: 'Khác',
      time: '01/12/2026 • 09:00',
      unit: '₫',
      iconKey: 'banknote',
      group: '01/12/2026',
      amount: 0,
      ...overrides,
    });

    const txs: TransactionItem[] = [
      baseTx({ id: 'd2', amount: 10_000_000, rawDate: '2026-12-02T09:00:00', backendType: 'income' }),
      baseTx({ id: 'd15', amount: -2_000_000, rawDate: '2026-12-15T14:00:00', backendType: 'expense' }),
    ];

    const now = new Date(2026, 11, 22, 12, 0, 0);
    const dec = computeMonthAnalytics({
      transactions: txs,
      budgets: [],
      currentWealth: 28_000_000,
      monthId: '2026-12',
      now,
    });
    const nov = computeMonthAnalytics({
      transactions: txs,
      budgets: [],
      currentWealth: 28_000_000,
      monthId: '2026-11',
      now,
    });
    const feb = computeMonthAnalytics({
      transactions: txs,
      budgets: [],
      currentWealth: 28_000_000,
      monthId: '2026-02',
      now,
    });

    expect(dec.dailyLabels).toHaveLength(31);
    expect(dec.dailyLabels?.[0]).toBe('1');
    expect(dec.dailyLabels?.[30]).toBe('31');
    expect(dec.dailyInflow).toHaveLength(31);
    expect(dec.dailyOutflow).toHaveLength(31);
    expect(dec.dailyInflow?.[1]).toBeCloseTo(10, 2); // Dec 2: +10M
    expect(dec.dailyOutflow?.[14]).toBeCloseTo(2, 2); // Dec 15: -2M
    expect(nov.dailyLabels).toHaveLength(30);
    expect(nov.dailyLabels?.[29]).toBe('30');
    expect(feb.dailyLabels).toHaveLength(28);
    expect(feb.dailyLabels?.[27]).toBe('28');

    // Reconstructed daily wealth for Dec:
    // End of Dec = 28M; Dec 15..31 = 28M; Dec 2..14 = 30M (before -2M on Dec 15); Dec 1 = 20M (before +10M on Dec 2)
    expect(dec.dailyWealth).toHaveLength(31);
    expect(dec.dailyWealth?.[0]).toBeCloseTo(20, 2);
    expect(dec.dailyWealth?.[1]).toBeCloseTo(30, 2);
    expect(dec.dailyWealth?.[13]).toBeCloseTo(30, 2);
    expect(dec.dailyWealth?.[14]).toBeCloseTo(28, 2);
    expect(dec.dailyWealth?.[30]).toBeCloseTo(28, 2);
    expect(dec.defaultDailyIdx).toBe(21); // Dec 22 -> index 21

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(CashFlowAnalyticsChart, {
          mode: 'wealth',
          onChangeMode: jest.fn(),
          period: '2026-12',
          meta: dec,
        })
      );
    });
    await flushMicrotasks();

    // Renders horizontal ScrollView and every single day label '1'..'31' as SvgText
    const scrollViews = root!.container.queryAll(
      (inst) => inst.type === 'ScrollView' && inst.props.horizontal === true
    );
    expect(scrollViews.length).toBeGreaterThanOrEqual(1);

    const renderedDayLabels = root!.container
      .queryAll((inst) => inst.type === 'SvgText')
      .map((n) => collectAllText(n).trim());
    expect(renderedDayLabels).toHaveLength(31);
    for (let day = 1; day <= 31; day++) {
      const padded = String(day).padStart(2, '0');
      expect(
        renderedDayLabels.includes(String(day)) || renderedDayLabels.includes(padded)
      ).toBe(true);
    }

    // Tapping day 14 (index 13, 30.00M) drills down into day 14
    const dayNodes = root!.container.queryAll(
      (inst) => inst.type === 'G' && typeof inst.props.onPress === 'function'
    );
    expect(dayNodes).toHaveLength(31);
    await React.act(async () => {
      (dayNodes[13].props.onPress as () => void)();
    });
    const allText = root!.container
      .queryAll((inst) => inst.type === 'Text')
      .map((n) => collectAllText(n))
      .join(' ');
    expect(allText).toContain('14/12');
    expect(allText).toContain('30.00');
    expect(allText).not.toContain('Vuốt ngang');
    expect(allText).not.toContain('Ngày 1 →');

    // Switch to spending mode (Dòng tiền): must ALSO render all 1..31 days horizontally and drill down per day
    await React.act(async () => {
      root!.render(
        React.createElement(CashFlowAnalyticsChart, {
          mode: 'spending',
          onChangeMode: jest.fn(),
          period: '2026-12',
          meta: dec,
        })
      );
    });
    await flushMicrotasks();

    const spendingScrollViews = root!.container.queryAll(
      (inst) => inst.type === 'ScrollView' && inst.props.horizontal === true
    );
    expect(spendingScrollViews.length).toBeGreaterThanOrEqual(1);

    const spendingTexts = root!.container
      .queryAll((inst) => inst.type === 'Text')
      .map((n) => collectAllText(n).trim());
    for (let day = 1; day <= 31; day++) {
      const padded = String(day).padStart(2, '0');
      expect(spendingTexts.includes(String(day)) || spendingTexts.includes(padded)).toBe(true);
    }

    // Tap day '2' / '02' bar group -> drills down to 02/12 (+10.00M)
    const day2Bar = root!.container
      .queryAll((inst) => inst.type === 'Pressable')
      .find((node) => ['2', '02'].includes(collectAllText(node).trim()));
    expect(day2Bar).toBeTruthy();
    await React.act(async () => {
      (day2Bar!.props.onPress as () => void)();
    });
    const drilledSpendingText = root!.container
      .queryAll((inst) => inst.type === 'Text')
      .map((n) => collectAllText(n))
      .join(' ');
    expect(drilledSpendingText).toContain('02/12');
    expect(drilledSpendingText).toContain('10.00');
  });

  it('SwipeDeckView handles rapid itemIndex changes cleanly without throwing', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(
          SwipeDeckView,
          { itemKey: '2026-07', itemIndex: 0, children: React.createElement('View', null, 'T7') }
        )
      );
    });
    await flushMicrotasks();

    for (const [itemKey, itemIndex] of [
      ['2026-08', 1],
      ['2026-09', 2],
      ['2026-10', 3],
    ] as const) {
      await React.act(async () => {
        root!.render(
          React.createElement(
            SwipeDeckView,
            { itemKey, itemIndex, children: React.createElement('View', null, itemKey) }
          )
        );
      });
    }
    await flushMicrotasks();

    const text = root!.container
      .queryAll((inst) => inst.type === 'View')
      .map((node) => collectAllText(node))
      .join(' ');
    expect(text).toContain('2026-10');
  });
});

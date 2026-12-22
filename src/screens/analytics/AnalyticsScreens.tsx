import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Plus,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BudgetQuotaGaugeChart,
  CashFlowAnalyticsChart,
  CompactSegmentedDonut,
  ExpenseRankingChart,
  formatSharePercent,
} from '../../components/Charts';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import {
  getMonthsOfYear,
  MonthYearPickerModal,
  parseMonthId,
  shiftMonthId,
} from '../../components/MonthYearPickerModal';
import { MoneyFigure, useAnimatedNumber } from '../../components/MoneyFigure';
import {
  AnimatedProgressBar,
  SwipeDeckView,
  TactilePressable,
  useReducedMotion,
} from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { isProtectedTransaction } from '../../components/TransactionDetailModal';
import { AnimatedSegmentedTabs } from '../../components/ui/AnimatedSegmentedTabs';
import { COLORS, fmtVND, RADIUS, resolveIcon, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  computeMonthAnalytics,
  getCurrentMonthId,
  normalizeExpenseCategoryKey,
} from '../../utils/analyticsBuilder';

const parseVndDigits = (raw: string): number =>
  parseInt(String(raw || '').replace(/[^\d]/g, ''), 10) || 0;

const AnimatedVndFigure: React.FC<{
  amount: number;
  sign?: string;
  fontSize?: number;
  color?: string;
}> = ({ amount, sign = '', fontSize = 14, color }) => {
  const animVal = useAnimatedNumber(amount, 380);
  return (
    <MoneyFigure
      sign={sign}
      value={fmtVND(Math.round(animVal))}
      unit="₫"
      fontSize={fontSize}
      color={color}
    />
  );
};

const AnimatedPctLabel: React.FC<{
  pct: number;
  prefix?: string;
  suffix?: string;
  style?: any;
}> = ({ pct, prefix = '', suffix = '%', style }) => {
  const animPct = Math.round(useAnimatedNumber(pct, 380));
  return (
    <Text style={style}>
      {prefix}
      {animPct}
      {suffix}
    </Text>
  );
};

type AnalyticsTabId =
  | '17_analytics'
  | '18_rank_expense'
  | '19_rank_category'
  | '20_budget_limits';

const ChartTabTransition: React.FC<{
  tabKey: string;
  tabIndex: number;
  withScale?: boolean;
  children: React.ReactNode;
}> = ({ tabKey, tabIndex, withScale = true, children }) => {
  const reducedMotion = useReducedMotion();
  const prevIdxRef = useRef(tabIndex);
  const progress = useRef(new Animated.Value(1)).current;
  const dirRef = useRef(1);

  useEffect(() => {
    if (prevIdxRef.current === tabIndex) return;
    dirRef.current = tabIndex > prevIdxRef.current ? 1 : -1;
    prevIdxRef.current = tabIndex;

    if (reducedMotion) {
      progress.setValue(1);
      return;
    }

    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [tabKey, tabIndex, reducedMotion, progress]);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [dirRef.current * 26, 0],
  });
  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [withScale ? 0.96 : 1, 1],
  });

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [{ translateX }, { scale }],
      }}
    >
      {children}
    </Animated.View>
  );
};

const MonthStripChip: React.FC<{
  label: string;
  accessibilityLabel: string;
  active: boolean;
  onPress: () => void;
}> = ({ label, accessibilityLabel, active, onPress }) => {
  const anim = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: active ? 1 : 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [active, anim]);

  return (
    <Pressable
      onPress={onPress}
      style={styles.monthChip}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={[styles.monthChipText, active && styles.monthChipTextActive]}>{label}</Text>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.monthChipUnderline,
          {
            opacity: anim,
            transform: [
              {
                scaleX: anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.15, 1],
                }),
              },
            ],
          },
        ]}
      />
    </Pressable>
  );
};

export const AnalyticsScreens: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();
  const [showMonthYearPicker, setShowMonthYearPicker] = useState(false);
  const monthScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const activeMonth = useMemo(() => parseMonthId(s.homeBudgetMonth), [s.homeBudgetMonth]);
  const monthPills = useMemo(() => getMonthsOfYear(activeMonth.year), [activeMonth.year]);
  const activeMonthIdx = activeMonth.month - 1;
  const activeMonthSerial = activeMonth.year * 12 + activeMonth.month;

  useEffect(() => {
    const targetX = Math.max(0, activeMonthIdx * 48 - 72);
    monthScrollRef.current?.scrollTo({ x: targetX, animated: true });
  }, [activeMonthIdx, activeMonth.year]);

  const selectMonthById = useCallback(
    (monthId: string) => {
      const normalized = parseMonthId(monthId).id;
      const currentMonth = useFinanceStore.getState().homeBudgetMonth;
      if (currentMonth === normalized) return;
      useFinanceStore.getState().setField('homeBudgetMonth', normalized);
      if (token) void useFinanceStore.getState().syncBudgetsByMonth(token, normalized);
    },
    [token]
  );

  const stepMonth = useCallback(
    (delta: -1 | 1) => {
      const currentMonth = useFinanceStore.getState().homeBudgetMonth;
      const nextId = shiftMonthId(currentMonth, delta);
      selectMonthById(nextId);
    },
    [selectMonthById]
  );

  const isCurrentMonth = activeMonth.id === getCurrentMonthId();

  const periodMeta = useMemo(
    () =>
      computeMonthAnalytics({
        transactions: s.transactions,
        budgets: s.budgets,
        currentWealth: s.virtualBalance + s.cashBalance,
        monthId: activeMonth.id,
      }),
    [s.transactions, s.budgets, s.virtualBalance, s.cashBalance, activeMonth.id]
  );

  const rankedExpenses = periodMeta.expenses;
  const periodBudgets = periodMeta.periodBudgets;

  const periodTotalSpent = useMemo(
    () => periodBudgets.reduce((sum, b) => sum + (b.spent || 0), 0) || 1,
    [periodBudgets]
  );

  const subTabs: Array<{ key: AnalyticsTabId; label: string }> = [
    { key: '17_analytics', label: 'Tổng quan' },
    { key: '18_rank_expense', label: 'Khoản chi' },
    { key: '19_rank_category', label: 'Danh mục' },
    { key: '20_budget_limits', label: 'Hạn mức' },
  ];

  const activeAnalyticsTab: AnalyticsTabId = subTabs.some((t) => t.key === s.activeScreen)
    ? (s.activeScreen as AnalyticsTabId)
    : '17_analytics';
  const activeTabIdx = Math.max(
    0,
    subTabs.findIndex((t) => t.key === activeAnalyticsTab)
  );

  const monthOptions = useMemo(
    () => monthPills.map((m) => ({ key: m.id, label: m.shortLabel })),
    [monthPills]
  );
  const isNegativeDelta = String(periodMeta.deltaText || '').trim().startsWith('-');

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <TactilePressable
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Trang chủ"
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </TactilePressable>
          <Text style={styles.headerTitle}>Phân tích chi tiêu</Text>
          <TactilePressable
            onPress={() => s.openNewBudgetForm()}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Thêm danh mục ngân sách"
          >
            <Plus size={17} color={COLORS.plumDark} />
          </TactilePressable>
        </View>

        <AnimatedSegmentedTabs
          options={subTabs}
          value={activeAnalyticsTab}
          onChange={(tabId) => {
            s.setField('multiSelectMode', false);
            s.setField('selectedItemIds', []);
            s.setField('contextMenuItem', null);
            s.setActiveScreen(tabId);
          }}
          variant="underline"
          style={styles.underlineTabs}
        />
      </View>

      <View style={styles.timeBarWrap}>
        <View style={[styles.timeFilterShell, s.elevated && SHADOWS.glassOrb]}>
          <Pressable
            onPress={() => setShowMonthYearPicker(true)}
            hitSlop={6}
            style={styles.yearTrigger}
            accessibilityRole="button"
            accessibilityLabel={`Chọn tháng năm, đang xem năm ${activeMonth.year}`}
          >
            <Text style={styles.yearTriggerText}>{activeMonth.year}</Text>
            <ChevronDown size={13} color={COLORS.plumAccent} />
          </Pressable>

          <View style={styles.timeDivider} />

          <ScrollView
            ref={monthScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.monthStripContent}
            style={styles.monthStripScroll}
          >
            {monthPills.map((m) => (
              <MonthStripChip
                key={m.id}
                label={m.shortLabel}
                accessibilityLabel={`${m.label} năm ${m.year}`}
                active={m.id === activeMonth.id}
                onPress={() => selectMonthById(m.id)}
              />
            ))}
          </ScrollView>
        </View>
      </View>

      <MonthYearPickerModal
        visible={showMonthYearPicker}
        value={activeMonth.id}
        onSelect={selectMonthById}
        onClose={() => setShowMonthYearPicker(false)}
      />

      <SwipeDeckView
        itemKey={activeMonth.id}
        itemIndex={activeMonthSerial}
        swipeEnabled={s.activeScreen !== '17_analytics'}
        canSwipeLeft={s.activeScreen !== '17_analytics'}
        canSwipeRight={s.activeScreen !== '17_analytics'}
        onSwipeLeft={() => stepMonth(1)}
        onSwipeRight={() => stepMonth(-1)}
      >
        <ChartTabTransition tabKey={activeAnalyticsTab} tabIndex={activeTabIdx} withScale>
          {s.activeScreen === '17_analytics' && (
            <CashFlowAnalyticsChart
              mode={s.reportMode}
              onChangeMode={(m) => s.setField('reportMode', m)}
              period={activeMonth.id}
              meta={periodMeta}
              elevated={s.elevated}
              currentNetWorthM={
                isCurrentMonth ? (s.virtualBalance + s.cashBalance) / 1000000 : undefined
              }
            />
          )}

          {s.activeScreen === '18_rank_expense' && (
            <ExpenseRankingChart
              items={rankedExpenses}
              planBadge={periodMeta.planPct}
              period={activeMonth.shortLabel}
              elevated={s.elevated}
            />
          )}

          {s.activeScreen === '19_rank_category' && (
            <View style={[styles.donutCard, s.elevated && SHADOWS.glassCard]}>
              <CompactSegmentedDonut segments={periodBudgets} periodLabel={activeMonth.shortLabel} />
            </View>
          )}

          {s.activeScreen === '20_budget_limits' && (
            <BudgetQuotaGaugeChart
              budgets={periodBudgets}
              periodLabel={activeMonth.label}
              elevated={s.elevated}
            />
          )}
        </ChartTabTransition>
      </SwipeDeckView>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 112 }}
      >
        <SwipeDeckView
          itemKey={activeMonth.id}
          itemIndex={activeMonthSerial}
          canSwipeLeft
          canSwipeRight
          onSwipeLeft={() => stepMonth(1)}
          onSwipeRight={() => stepMonth(-1)}
        >
        <ChartTabTransition tabKey={activeAnalyticsTab} tabIndex={activeTabIdx} withScale={false}>
        {s.activeScreen === '17_analytics' && (
          <View>
            <View style={styles.kpiRow}>
              <View>
                <Text style={styles.kpiLabel}>Chi Ví ngân hàng</Text>
                <AnimatedVndFigure
                  amount={parseVndDigits(periodMeta.cryptoSpent)}
                  fontSize={14.5}
                />
              </View>
              <View>
                <Text style={styles.kpiLabel}>Chi Tiền mặt</Text>
                <AnimatedVndFigure
                  amount={parseVndDigits(periodMeta.cashSpent)}
                  fontSize={14.5}
                />
              </View>
              <Text
                style={[
                  styles.deltaText,
                  { color: isNegativeDelta ? COLORS.red : COLORS.green },
                ]}
              >
                {periodMeta.deltaText}
              </Text>
            </View>

            {periodBudgets.map((b, idx) => {
              const rawShare = (b.spent / periodTotalSpent) * 100;
              const share = Math.round(rawShare);
              const isTinyShare = b.spent > 0 && rawShare < 1;
              return (
                <TactilePressable
                  key={b.id}
                  onPress={() => {
                    s.setField('selectedCategoryId', b.id);
                    s.setField('catSourceFilter', 'Tất cả');
                    s.setActiveScreen('21_category_detail');
                  }}
                  style={[styles.catOverviewRow, idx > 0 && styles.hairlineTop]}
                  accessibilityRole="button"
                  accessibilityLabel={`Xem chi tiết ${b.name}`}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.catTitleLine}>
                      <View style={[styles.colorSquare, { backgroundColor: b.color }]} />
                      <Text numberOfLines={1} style={styles.catName}>
                        {b.name}
                      </Text>
                      {isTinyShare ? (
                        <Text style={styles.catShare}>{'< 1%'}</Text>
                      ) : (
                        <AnimatedPctLabel pct={share} style={styles.catShare} />
                      )}
                    </View>
                    <AnimatedProgressBar
                      progress={(b.spent > 0 ? Math.max(share, 4) : 0) / 100}
                      color={b.color}
                      trackColor={COLORS.bgChip}
                      height={4}
                      style={styles.miniTrack}
                    />
                  </View>

                  <View style={styles.catRight}>
                    <AnimatedVndFigure sign="-" amount={b.spent} fontSize={14} />
                    <ChevronRight size={14} color={COLORS.textMuted} />
                  </View>
                </TactilePressable>
              );
            })}
          </View>
        )}

        {s.activeScreen === '18_rank_expense' && (
          <View>
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>Xếp hạng khoản chi ({periodMeta.label})</Text>
            </View>

            {rankedExpenses.map((e, idx) => {
              const IconComp = resolveIcon(e.iconKey);
              return (
                <TactilePressable
                  key={e.id}
                  onPress={() => {
                    s.openTransactionDetail(e.id);
                  }}
                  style={[
                    styles.listRow,
                    idx > 0 && styles.hairlineTop,
                  ]}
                >
                  <View style={styles.rowLeft}>
                    <Text style={styles.rankIdx}>#{idx + 1}</Text>
                    <View style={styles.rowIconCircle}>
                      <IconComp size={16} color={COLORS.plumDark} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.rowTitle}>
                        {e.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.rowSub}>
                        {e.meta}
                      </Text>
                    </View>
                  </View>
                  <AnimatedVndFigure sign="-" amount={e.amount} fontSize={14} />
                </TactilePressable>
              );
            })}
          </View>
        )}

        {s.activeScreen === '19_rank_category' && (
          <View>
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>Tỷ trọng từng danh mục ({periodMeta.label})</Text>
              {s.multiSelectMode ? (
                <View style={styles.multiRow}>
                  {s.selectedItemIds.length > 0 && (
                    <TactilePressable
                      onPress={() => s.bulkDeleteSelected('budget')}
                      style={styles.bulkDelBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    >
                      <Text style={styles.bulkDelText}>Xóa ({s.selectedItemIds.length})</Text>
                    </TactilePressable>
                  )}
                  <TactilePressable
                    onPress={() => {
                      s.setField('multiSelectMode', false);
                      s.setField('selectedItemIds', []);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Text style={styles.doneText}>Xong</Text>
                  </TactilePressable>
                </View>
              ) : (
                <Text style={styles.holdHint}>Giữ để tùy chọn</Text>
              )}
            </View>

            {periodBudgets.map((b, idx) => {
              const shareLabel = formatSharePercent(b.spent, periodTotalSpent);
              const IconComp = resolveIcon(b.iconKey);
              const isChecked = s.selectedItemIds.includes(b.id);
              return (
                <TactilePressable
                  key={b.id}
                  onLongPress={() => {
                    if (!s.multiSelectMode) {
                      s.setField('contextMenuItem', {
                        id: b.id,
                        kind: 'budget',
                        title: b.name,
                        subtitle: `${shareLabel} tổng chi • ${b.txCount} giao dịch`,
                        amount: b.spent,
                        limitAmount: b.limit,
                        isNegative: false,
                        iconKey: b.iconKey,
                        iconBg: `${b.color}18`,
                        iconColor: b.color,
                      });
                    }
                  }}
                  onPress={() => {
                    if (s.multiSelectMode) {
                      s.toggleMultiSelectId(b.id);
                      return;
                    }
                    s.setField('selectedCategoryId', b.id);
                    s.setField('catSourceFilter', 'Tất cả');
                    s.setActiveScreen('21_category_detail');
                  }}
                  style={[
                    styles.listRow,
                    idx > 0 && styles.hairlineTop,
                    isChecked && styles.rowChecked,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Xem chi tiết ${b.name}`}
                >
                  <View style={styles.rowLeft}>
                    {s.multiSelectMode &&
                      (isChecked ? (
                        <CheckCircle2 size={18} color={COLORS.plumAccent} />
                      ) : (
                        <Circle size={18} color={COLORS.placeholder} />
                      ))}
                    <View style={[styles.rowIconCircle, { backgroundColor: `${b.color}18` }]}>
                      <IconComp size={16} color={b.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.rowTitle}>
                        {b.name}
                      </Text>
                      <Text style={styles.rowSub}>
                        {shareLabel} tổng chi • {b.txCount} giao dịch
                      </Text>
                    </View>
                  </View>
                  <AnimatedVndFigure amount={b.spent} fontSize={14} />
                </TactilePressable>
              );
            })}
          </View>
        )}

        {s.activeScreen === '20_budget_limits' && (
          <View>
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>Danh mục & Hạn mức ({periodMeta.label})</Text>
              {s.multiSelectMode ? (
                <View style={styles.multiRow}>
                  {s.selectedItemIds.length > 0 && (
                    <TactilePressable
                      onPress={() => s.bulkDeleteSelected('budget')}
                      style={styles.bulkDelBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    >
                      <Text style={styles.bulkDelText}>Xóa ({s.selectedItemIds.length})</Text>
                    </TactilePressable>
                  )}
                  <TactilePressable
                    onPress={() => {
                      s.setField('multiSelectMode', false);
                      s.setField('selectedItemIds', []);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Text style={styles.doneText}>Xong</Text>
                  </TactilePressable>
                </View>
              ) : (
                <TactilePressable
                  onPress={() => s.openNewBudgetForm()}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                >
                  <Text style={styles.doneText}>+ Thêm danh mục</Text>
                </TactilePressable>
              )}
            </View>

            <View style={{ marginTop: 8 }}>
              {periodBudgets.map((b, idx) => {
                const pct = Math.min(Math.round((b.spent / Math.max(b.limit, 1)) * 100), 100);
                const rem = Math.max(b.limit - b.spent, 0);
                const isChecked = s.selectedItemIds.includes(b.id);
                return (
                  <TactilePressable
                    key={b.id}
                    onLongPress={() => {
                      if (!s.multiSelectMode) {
                        s.setField('contextMenuItem', {
                          id: b.id,
                          kind: 'budget',
                          title: b.name,
                          subtitle: `Đã dùng ${pct}% • Hạn mức ${fmtVND(b.limit)} ₫`,
                          amount: b.spent,
                          limitAmount: b.limit,
                          isNegative: false,
                          iconKey: b.iconKey,
                          iconBg: `${b.color}18`,
                          iconColor: b.color,
                        });
                      }
                    }}
                    onPress={() => {
                      if (s.multiSelectMode) {
                        s.toggleMultiSelectId(b.id);
                        return;
                      }
                      s.setField('selectedCategoryId', b.id);
                      s.setField('catSourceFilter', 'Tất cả');
                      s.setActiveScreen('21_category_detail');
                    }}
                    style={[
                      styles.limitRow,
                      idx > 0 && styles.hairlineTop,
                      isChecked && styles.rowChecked,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Xem hạn mức ${b.name}`}
                  >
                    <View style={styles.limitTopRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {s.multiSelectMode &&
                          (isChecked ? (
                            <CheckCircle2 size={17} color={COLORS.plumAccent} />
                          ) : (
                            <Circle size={17} color={COLORS.placeholder} />
                          ))}
                        <Text style={styles.limitName}>{b.name}</Text>
                      </View>
                      <Text
                        style={[
                          styles.limitStats,
                          pct >= 85 && { color: COLORS.amber },
                        ]}
                      >
                        Đã dùng {pct}% • Còn {fmtVND(rem)} ₫
                      </Text>
                    </View>
                    <AnimatedProgressBar
                      progress={pct / 100}
                      color={b.color}
                      trackColor={COLORS.bgChip}
                      height={6}
                    />
                  </TactilePressable>
                );
              })}
            </View>
          </View>
        )}
        </ChartTabTransition>
        </SwipeDeckView>
      </ScrollableBottomSheet>
    </View>
  );
};

export const CategoryDetailScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();

  const activeMonthId = /^\d{4}-\d{2}$/.test(s.homeBudgetMonth)
    ? s.homeBudgetMonth
    : getCurrentMonthId();

  const periodMeta = useMemo(
    () =>
      computeMonthAnalytics({
        transactions: s.transactions,
        budgets: s.budgets,
        currentWealth: s.virtualBalance + s.cashBalance,
        monthId: activeMonthId,
      }),
    [s.transactions, s.budgets, s.virtualBalance, s.cashBalance, activeMonthId]
  );

  const catObj =
    periodMeta.periodBudgets.find((b) => b.id === s.selectedCategoryId) ||
    s.budgets.find((b) => b.id === s.selectedCategoryId) ||
    periodMeta.periodBudgets[0] ||
    s.budgets[0];
  if (!catObj) return null;

  const CatIcon = resolveIcon(catObj.iconKey);
  const pct =
    catObj.limit > 0
      ? Math.min(Math.round((catObj.spent / Math.max(catObj.limit, 1)) * 100), 100)
      : 0;
  const rem = Math.max(catObj.limit - catObj.spent, 0);

  const [targetYearStr, targetMonthStr] = activeMonthId.split('-');
  const targetYear = Number(targetYearStr) || new Date().getFullYear();
  const targetMonthIdx = (Number(targetMonthStr) || new Date().getMonth() + 1) - 1;
  const monthStartMs = new Date(targetYear, targetMonthIdx, 1, 0, 0, 0, 0).getTime();
  const monthEndMs = new Date(targetYear, targetMonthIdx + 1, 0, 23, 59, 59, 999).getTime();
  const catTargetKey = normalizeExpenseCategoryKey(catObj.name);

  const rawList = s.transactions
    .filter((tx) => {
      if (tx.backendType === 'transfer' || tx.amount >= 0) return false;
      if (normalizeExpenseCategoryKey(tx.category) !== catTargetKey) return false;
      if (tx.rawDate) {
        const ts = new Date(tx.rawDate).getTime();
        if (Number.isFinite(ts)) {
          return ts >= monthStartMs && ts <= monthEndMs;
        }
      }
      return true;
    })
    .map((tx) => ({
      id: tx.id,
      title: tx.title,
      source: tx.source,
      walletKind: tx.walletKind,
      time: tx.time,
      amount: Math.abs(tx.amount),
      unit: tx.unit,
      iconKey: tx.iconKey,
    }));

  const filteredCatList = rawList.filter((item) => {
    if (s.catSourceFilter === 'Tất cả') return true;
    if (s.catSourceFilter === 'Tiền mặt') {
      return item.walletKind === 'cash' || item.source === 'Tiền mặt';
    }
    if (s.catSourceFilter === 'Ví ngân hàng') {
      return item.walletKind === 'bank' || item.source !== 'Tiền mặt';
    }
    return true;
  });

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRowPlain}>
        <TactilePressable
          onPress={() => s.setActiveScreen('20_budget_limits')}
          style={styles.whiteBackBtn}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitlePlain}>Chi tiết danh mục {catObj.name}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={styles.detailSheet}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 104, gap: 18 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.catDetailTop}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.catDetailIcon, { backgroundColor: `${catObj.color}18` }]}>
              <CatIcon size={20} color={catObj.color} />
            </View>
            <View>
              <Text style={styles.catDetailName}>{catObj.name}</Text>
              <Text style={styles.catDetailLimit}>Hạn mức tháng: {fmtVND(catObj.limit)} ₫</Text>
            </View>
          </View>
          <View style={styles.pctBadge}>
            <Text style={styles.pctBadgeText}>{pct}%</Text>
          </View>
        </View>

        <View>
          <View style={styles.spentRow}>
            <Text style={styles.spentText}>
              Đã chi: <Text style={{ fontWeight: '700', color: COLORS.textPrimary }}>{fmtVND(catObj.spent)} ₫</Text>
            </Text>
            <Text style={styles.remText}>Còn lại: {fmtVND(rem)} ₫</Text>
          </View>
          <AnimatedProgressBar
            progress={pct / 100}
            color={catObj.color}
            trackColor={COLORS.bgChip}
            height={8}
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {['Tất cả', 'Ví ngân hàng', 'Tiền mặt'].map((src) => {
            const active = s.catSourceFilter === src;
            return (
              <TactilePressable
                key={src}
                onPress={() => s.setField('catSourceFilter', src)}
                style={[styles.sourceChip, active && styles.sourceChipActive]}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <Text style={[styles.sourceChipText, active && styles.sourceChipTextActive]}>
                  {src}
                </Text>
              </TactilePressable>
            );
          })}
        </View>

        <View>
          {filteredCatList.length === 0 ? (
            <Text style={[styles.rowSub, { textAlign: 'center', paddingVertical: 18 }]}>
              Chưa có khoản chi nào trong danh mục này.
            </Text>
          ) : (
            filteredCatList.map((item, idx) => {
              const ItemIcon = resolveIcon(item.iconKey);
              return (
                <TactilePressable
                  key={item.id}
                  onPress={() => s.openTransactionDetail(item.id)}
                  style={[styles.listRow, idx > 0 && styles.hairlineTop]}
                  accessibilityRole="button"
                  accessibilityLabel={`Xem chi tiết giao dịch ${item.title}`}
                >
                  <View style={styles.rowLeft}>
                    <View style={styles.rowIconCircle}>
                      <ItemIcon size={16} color={COLORS.plumDark} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.rowTitle}>
                        {item.title}
                      </Text>
                      <Text style={styles.rowSub}>{item.source}</Text>
                      <Text style={styles.rowSub}>{item.time}</Text>
                    </View>
                  </View>
                  <MoneyFigure sign="-" value={fmtVND(item.amount)} unit={item.unit} fontSize={14} />
                </TactilePressable>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  header: { paddingHorizontal: 20, paddingBottom: 8, zIndex: 10 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orbBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.plumDark },
  underlineTabs: {
    marginTop: 12,
  },
  timeBarWrap: { paddingHorizontal: 20, paddingVertical: 4, zIndex: 10 },
  timeFilterShell: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingLeft: 12,
    paddingRight: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
  },
  yearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingRight: 8,
  },
  yearTriggerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.plumDark,
    fontVariant: ['tabular-nums'],
  },
  timeDivider: {
    width: 1,
    height: 16,
    backgroundColor: COLORS.bgBorderStrong,
    marginRight: 6,
  },
  monthStripScroll: {
    flex: 1,
  },
  monthStripContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingRight: 10,
  },
  monthChip: {
    minWidth: 40,
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  monthChipUnderline: {
    position: 'absolute',
    bottom: 2,
    width: 22,
    height: 2.5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumDark,
  },
  monthChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  monthChipTextActive: {
    color: COLORS.plumDeep,
    fontWeight: '700',
  },
  donutCard: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
    padding: 16,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
  },
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.bgBorder,
  },
  kpiLabel: { fontSize: 11, color: COLORS.textMuted },
  kpiVal: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, fontVariant: ['tabular-nums'] },
  deltaText: { fontSize: 11.5, fontWeight: '700' },
  catOverviewRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  catTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  colorSquare: { width: 10, height: 10, borderRadius: RADIUS.xs },
  catName: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary, flexShrink: 1 },
  catShare: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  miniTrack: {
    marginTop: 6,
    maxWidth: 165,
  },
  catRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 8,
  },
  sheetTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  multiRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  bulkDelBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.red },
  bulkDelText: { fontSize: 11, fontWeight: '700', color: COLORS.white },
  doneText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumAccent, flexShrink: 0 },
  holdHint: { fontSize: 10.5, color: COLORS.textMuted, flexShrink: 0 },
  listRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: RADIUS.sm,
  },
  rowChecked: { backgroundColor: COLORS.bgPill, paddingHorizontal: 6 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  rankIdx: { width: 20, fontSize: 12, fontWeight: '700', color: COLORS.plumAccent },
  rowIconCircle: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  rowSub: { fontSize: 11.5, color: COLORS.textMuted },
  limitRow: { paddingVertical: 14, gap: 8, borderRadius: RADIUS.sm },
  limitTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  limitName: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  limitStats: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  headerRowPlain: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  whiteBackBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitlePlain: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  detailSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: 8,
  },
  catDetailTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  catDetailIcon: { width: 44, height: 44, borderRadius: 22 /* circle */, alignItems: 'center', justifyContent: 'center' },
  catDetailName: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  catDetailLimit: { fontSize: 11.5, color: COLORS.textMuted },
  pctBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.bgPill },
  pctBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.plumAccent },
  spentRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  spentText: { fontSize: 12, color: COLORS.textMuted },
  remText: { fontSize: 12, fontWeight: '600', color: COLORS.green },
  sourceChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: RADIUS.pill, backgroundColor: COLORS.bgPill },
  sourceChipActive: { backgroundColor: COLORS.plumDark },
  sourceChipText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  sourceChipTextActive: { color: COLORS.white },
});

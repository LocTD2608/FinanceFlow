import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ArrowLeft, CheckCircle2, ChevronRight, Circle, Plus } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BudgetQuotaGaugeChart,
  CashFlowAnalyticsChart,
  CompactSegmentedDonut,
  ExpenseRankingChart,
} from '../../components/Charts';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure, useAnimatedNumber } from '../../components/MoneyFigure';
import { SwipeDeckView } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { COLORS, fmtVND, resolveIcon, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import type { ScreenId } from '../../types/finance';
import {
  computeMonthAnalytics,
  computePeriodAnalytics,
  getRecentBudgetMonths,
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

const AnimatedProgressFill: React.FC<{
  pct: number;
  color: string;
  minPct?: number;
  style?: ViewStyle;
}> = ({ pct, color, minPct = 0, style }) => {
  const clamped = Math.max(minPct, Math.min(100, pct));
  const widthAnim = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: clamped,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped, widthAnim]);

  const widthInterpolated = widthAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[style, { width: widthInterpolated, backgroundColor: color }]}
    />
  );
};

export const AnalyticsScreens: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();

  // Danh sách 6 tháng gần nhất theo thứ tự tăng dần từ trái sang phải (vd: T7..T12), dùng chung state homeBudgetMonth
  const monthPills = useMemo(() => getRecentBudgetMonths(new Date(), 6).reverse(), []);
  const activeMonthIdx = Math.max(
    0,
    monthPills.findIndex((m) => m.id === s.homeBudgetMonth)
  );
  const activeMonth = monthPills[activeMonthIdx] || monthPills[monthPills.length - 1];

  const selectMonthByIndex = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= monthPills.length || nextIdx === activeMonthIdx) return;
      const nextMonth = monthPills[nextIdx];
      s.setField('homeBudgetMonth', nextMonth.id);
      if (token) void s.syncBudgetsByMonth(token, nextMonth.id);
    },
    [monthPills, activeMonthIdx, s, token]
  );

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

  const subTabs: Array<{ id: ScreenId; label: string }> = [
    { id: '17_analytics', label: 'Tổng quan' },
    { id: '18_rank_expense', label: 'Khoản chi' },
    { id: '19_rank_category', label: 'Danh mục' },
    { id: '20_budget_limits', label: 'Hạn mức' },
  ];

  const isNegativeDelta = String(periodMeta.deltaText || '').trim().startsWith('-');

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <Pressable
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </Pressable>
          <Text style={styles.headerTitle}>Phân tích chi tiêu</Text>
          <Pressable
            onPress={() => s.setActiveScreen('06_budget_form')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
          >
            <Plus size={17} color={COLORS.plumDark} />
          </Pressable>
        </View>

        <View style={styles.underlineTabs}>
          {subTabs.map((t) => {
            const active = s.activeScreen === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  s.setField('multiSelectMode', false);
                  s.setField('selectedItemIds', []);
                  s.setField('contextMenuItem', null);
                  s.setActiveScreen(t.id);
                }}
                style={styles.underlineTabBtn}
              >
                <Text style={[styles.underlineTabText, active && styles.underlineTabTextActive]}>
                  {t.label}
                </Text>
                {active && <View style={styles.underlineBar} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.timeBarWrap}>
        <View style={styles.timeBar}>
          {monthPills.map((m, idx) => {
            const active = activeMonth.id === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => selectMonthByIndex(idx)}
                style={[styles.timePill, active && styles.timePillActive]}
              >
                <Text style={[styles.timePillText, active && styles.timePillTextActive]}>
                  {m.shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <SwipeDeckView
        itemKey={activeMonth.id}
        itemIndex={activeMonthIdx}
        canSwipeLeft={activeMonthIdx < monthPills.length - 1}
        canSwipeRight={activeMonthIdx > 0}
        onSwipeLeft={() => selectMonthByIndex(activeMonthIdx + 1)}
        onSwipeRight={() => selectMonthByIndex(activeMonthIdx - 1)}
      >
        {s.activeScreen === '17_analytics' && (
          <CashFlowAnalyticsChart
            mode={s.reportMode}
            onChangeMode={(m) => s.setField('reportMode', m)}
            period={activeMonth.id}
            meta={periodMeta}
            elevated={s.elevated}
            currentNetWorthM={(s.virtualBalance + s.cashBalance) / 1000000}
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
      </SwipeDeckView>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 112 }}
      >
        <SwipeDeckView
          itemKey={activeMonth.id}
          itemIndex={activeMonthIdx}
          canSwipeLeft={activeMonthIdx < monthPills.length - 1}
          canSwipeRight={activeMonthIdx > 0}
          onSwipeLeft={() => selectMonthByIndex(activeMonthIdx + 1)}
          onSwipeRight={() => selectMonthByIndex(activeMonthIdx - 1)}
        >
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
              <View
                style={[
                  styles.deltaBadge,
                  { backgroundColor: isNegativeDelta ? COLORS.redSoft : COLORS.greenSoft },
                ]}
              >
                <Text
                  style={[
                    styles.deltaText,
                    { color: isNegativeDelta ? COLORS.red : COLORS.green },
                  ]}
                >
                  {periodMeta.deltaText}
                </Text>
              </View>
            </View>

            {periodBudgets.map((b, idx) => {
              const share = Math.round((b.spent / periodTotalSpent) * 100);
              return (
                <Pressable
                  key={b.id}
                  onPress={() => {
                    s.setField('selectedCategoryId', b.id);
                    s.setField('catSourceFilter', 'Tất cả');
                    s.setActiveScreen('21_category_detail');
                  }}
                  style={[styles.catOverviewRow, idx > 0 && styles.hairlineTop]}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.catTitleLine}>
                      <View style={[styles.colorSquare, { backgroundColor: b.color }]} />
                      <Text numberOfLines={1} style={styles.catName}>
                        {b.name}
                      </Text>
                      <AnimatedPctLabel pct={share} style={styles.catShare} />
                    </View>
                    <View style={styles.miniTrack}>
                      <AnimatedProgressFill
                        pct={share}
                        minPct={b.spent > 0 ? 4 : 0}
                        color={b.color}
                        style={styles.miniFill}
                      />
                    </View>
                  </View>

                  <View style={styles.catRight}>
                    <AnimatedVndFigure sign="-" amount={b.spent} fontSize={14} />
                    <ChevronRight size={14} color={COLORS.textMuted} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {s.activeScreen === '18_rank_expense' && (
          <View>
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>Xếp hạng khoản chi ({periodMeta.label})</Text>
              {s.multiSelectMode ? (
                <View style={styles.multiRow}>
                  {s.selectedItemIds.length > 0 && (
                    <Pressable
                      onPress={() => s.bulkDeleteSelected('expense')}
                      style={styles.bulkDelBtn}
                    >
                      <Text style={styles.bulkDelText}>Xóa ({s.selectedItemIds.length})</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => {
                      s.setField('multiSelectMode', false);
                      s.setField('selectedItemIds', []);
                    }}
                  >
                    <Text style={styles.doneText}>Xong</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.holdHint}>Giữ để tùy chọn</Text>
              )}
            </View>

            {rankedExpenses.map((e, idx) => {
              const IconComp = resolveIcon(e.iconKey);
              const isChecked = s.selectedItemIds.includes(e.id);
              return (
                <Pressable
                  key={e.id}
                  onLongPress={() => {
                    if (!s.multiSelectMode) {
                      s.setField('contextMenuItem', {
                        id: e.id,
                        kind: 'expense',
                        title: e.title,
                        subtitle: e.meta,
                        amount: e.amount,
                        isNegative: true,
                        iconKey: e.iconKey,
                        iconBg: COLORS.bgSoft,
                        iconColor: COLORS.plumDark,
                      });
                    }
                  }}
                  onPress={() => {
                    if (s.multiSelectMode) s.toggleMultiSelectId(e.id);
                  }}
                  style={[
                    styles.listRow,
                    idx > 0 && styles.hairlineTop,
                    isChecked && styles.rowChecked,
                  ]}
                >
                  <View style={styles.rowLeft}>
                    {s.multiSelectMode ? (
                      isChecked ? (
                        <CheckCircle2 size={18} color={COLORS.plumAccent} />
                      ) : (
                        <Circle size={18} color="#C4BDD0" />
                      )
                    ) : (
                      <Text style={styles.rankIdx}>#{idx + 1}</Text>
                    )}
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
                </Pressable>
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
                    <Pressable
                      onPress={() => s.bulkDeleteSelected('budget')}
                      style={styles.bulkDelBtn}
                    >
                      <Text style={styles.bulkDelText}>Xóa ({s.selectedItemIds.length})</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => {
                      s.setField('multiSelectMode', false);
                      s.setField('selectedItemIds', []);
                    }}
                  >
                    <Text style={styles.doneText}>Xong</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.holdHint}>Giữ để tùy chọn</Text>
              )}
            </View>

            {periodBudgets.map((b, idx) => {
              const share = Math.round((b.spent / periodTotalSpent) * 100);
              const IconComp = resolveIcon(b.iconKey);
              const isChecked = s.selectedItemIds.includes(b.id);
              return (
                <Pressable
                  key={b.id}
                  onLongPress={() => {
                    if (!s.multiSelectMode) {
                      s.setField('contextMenuItem', {
                        id: b.id,
                        kind: 'budget',
                        title: b.name,
                        subtitle: `${share}% tổng chi • ${b.txCount} giao dịch`,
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
                >
                  <View style={styles.rowLeft}>
                    {s.multiSelectMode &&
                      (isChecked ? (
                        <CheckCircle2 size={18} color={COLORS.plumAccent} />
                      ) : (
                        <Circle size={18} color="#C4BDD0" />
                      ))}
                    <View style={[styles.rowIconCircle, { backgroundColor: `${b.color}18` }]}>
                      <IconComp size={16} color={b.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.rowTitle}>
                        {b.name}
                      </Text>
                      <Text style={styles.rowSub}>
                        {share}% tổng chi • {b.txCount} giao dịch
                      </Text>
                    </View>
                  </View>
                  <AnimatedVndFigure amount={b.spent} fontSize={14} />
                </Pressable>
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
                    <Pressable
                      onPress={() => s.bulkDeleteSelected('budget')}
                      style={styles.bulkDelBtn}
                    >
                      <Text style={styles.bulkDelText}>Xóa ({s.selectedItemIds.length})</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => {
                      s.setField('multiSelectMode', false);
                      s.setField('selectedItemIds', []);
                    }}
                  >
                    <Text style={styles.doneText}>Xong</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={() => s.setActiveScreen('06_budget_form')}>
                  <Text style={styles.doneText}>+ Thêm danh mục</Text>
                </Pressable>
              )}
            </View>

            <View style={{ marginTop: 8 }}>
              {periodBudgets.map((b, idx) => {
                const pct = Math.min(Math.round((b.spent / Math.max(b.limit, 1)) * 100), 100);
                const rem = Math.max(b.limit - b.spent, 0);
                const isChecked = s.selectedItemIds.includes(b.id);
                return (
                  <Pressable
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
                  >
                    <View style={styles.limitTopRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {s.multiSelectMode &&
                          (isChecked ? (
                            <CheckCircle2 size={17} color={COLORS.plumAccent} />
                          ) : (
                            <Circle size={17} color="#C4BDD0" />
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
                    <View style={styles.limitTrack}>
                      <AnimatedProgressFill
                        pct={pct}
                        color={b.color}
                        style={styles.limitFill}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        </SwipeDeckView>
      </ScrollableBottomSheet>
    </View>
  );
};

export const CategoryDetailScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();

  const periodMeta = useMemo(
    () =>
      computePeriodAnalytics({
        transactions: s.transactions,
        budgets: s.budgets,
        currentWealth: s.virtualBalance + s.cashBalance,
        period: s.reportPeriod,
      }),
    [s.transactions, s.budgets, s.virtualBalance, s.cashBalance, s.reportPeriod]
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

  const rawList = s.transactions
    .filter(
      (tx) =>
        tx.amount < 0 &&
        tx.category.trim().toLowerCase() === catObj.name.trim().toLowerCase()
    )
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
        <Pressable onPress={() => s.setActiveScreen('20_budget_limits')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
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
          <View style={[styles.limitTrack, { height: 8 }]}>
            <View style={[styles.limitFill, { width: `${pct}%`, backgroundColor: catObj.color }]} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {['Tất cả', 'Ví ngân hàng', 'Tiền mặt'].map((src) => {
            const active = s.catSourceFilter === src;
            return (
              <Pressable
                key={src}
                onPress={() => s.setField('catSourceFilter', src)}
                style={[styles.sourceChip, active && styles.sourceChipActive]}
              >
                <Text style={[styles.sourceChipText, active && styles.sourceChipTextActive]}>
                  {src}
                </Text>
              </Pressable>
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
                <View key={item.id} style={[styles.listRow, idx > 0 && styles.hairlineTop]}>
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
                </View>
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
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.plumDark },
  underlineTabs: {
    marginTop: 12,
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(45, 34, 53, 0.1)',
  },
  underlineTabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    position: 'relative',
  },
  underlineTabText: { fontSize: 12, fontWeight: '500', color: COLORS.textSecondary },
  underlineTabTextActive: { fontWeight: '700', color: COLORS.plumDark },
  underlineBar: {
    position: 'absolute',
    bottom: 0,
    left: 12,
    right: 12,
    height: 2.5,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: COLORS.plumDark,
  },
  timeBarWrap: { paddingHorizontal: 20, paddingVertical: 4, zIndex: 10 },
  timeBar: {
    padding: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.75)',
    flexDirection: 'row',
    gap: 4,
  },
  timePill: { flex: 1, paddingVertical: 5, borderRadius: 9, alignItems: 'center' },
  timePillActive: { backgroundColor: COLORS.plumDark },
  timePillText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  timePillTextActive: { color: COLORS.white },
  donutCard: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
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
  deltaBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9 },
  deltaText: { fontSize: 10.5, fontWeight: '700' },
  catOverviewRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  catTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  colorSquare: { width: 10, height: 10, borderRadius: 3 },
  catName: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary, flexShrink: 1 },
  catShare: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  miniTrack: {
    marginTop: 6,
    height: 4,
    width: '100%',
    maxWidth: 165,
    borderRadius: 999,
    backgroundColor: COLORS.bgChip,
    overflow: 'hidden',
  },
  miniFill: { height: '100%', borderRadius: 999 },
  catRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  sheetTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  multiRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bulkDelBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: COLORS.red },
  bulkDelText: { fontSize: 11, fontWeight: '700', color: COLORS.white },
  doneText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumAccent },
  holdHint: { fontSize: 10.5, color: COLORS.textMuted },
  listRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 12,
  },
  rowChecked: { backgroundColor: COLORS.bgPill, paddingHorizontal: 6 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  rankIdx: { width: 20, fontSize: 12, fontWeight: '700', color: COLORS.plumAccent },
  rowIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  rowSub: { fontSize: 11.5, color: COLORS.textMuted },
  limitRow: { paddingVertical: 14, gap: 8, borderRadius: 12 },
  limitTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  limitName: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  limitStats: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  limitTrack: {
    height: 6,
    width: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.bgChip,
    overflow: 'hidden',
  },
  limitFill: { height: '100%', borderRadius: 999 },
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
    borderRadius: 18,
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
  catDetailIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  catDetailName: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  catDetailLimit: { fontSize: 11.5, color: COLORS.textMuted },
  pctBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: COLORS.bgPill },
  pctBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.plumAccent },
  spentRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  spentText: { fontSize: 12, color: COLORS.textMuted },
  remText: { fontSize: 12, fontWeight: '600', color: COLORS.green },
  sourceChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: COLORS.bgPill },
  sourceChipActive: { backgroundColor: COLORS.plumDark },
  sourceChipText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  sourceChipTextActive: { color: COLORS.white },
});

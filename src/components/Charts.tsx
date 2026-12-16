import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { COLORS, fmtVND, SHADOWS } from '../constants/theme';
import type {
  AnalyticsPeriod,
  BudgetItem,
  PeriodAnalyticsMeta,
  PeriodExpenseItem,
  ReportMode,
} from '../types/finance';
import { MoneyFigure, useAnimatedNumber } from './MoneyFigure';

export const CompactSegmentedDonut: React.FC<{
  segments: BudgetItem[];
  periodLabel?: string;
}> = ({ segments = [], periodLabel = 'T11' }) => {
  const [animSegments, setAnimSegments] = useState(segments);
  const prevRef = useRef(segments);

  useEffect(() => {
    const startList = prevRef.current;
    const duration = 420;
    const t0 = Date.now();
    let frameId: ReturnType<typeof requestAnimationFrame>;

    const tick = () => {
      const raw = Math.min((Date.now() - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - raw, 3);
      const nextList = segments.map((targetSeg, i) => {
        const prevSeg = startList[i] || { spent: 0 };
        const interpSpent =
          (prevSeg.spent || 0) + ((targetSeg.spent || 0) - (prevSeg.spent || 0)) * ease;
        return { ...targetSeg, spent: interpSpent };
      });
      prevRef.current = nextList;
      setAnimSegments(nextList);
      if (raw < 1) frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [segments]);

  const rawTotal = animSegments.reduce((sum, s) => sum + (s.spent || 0), 0);
  const total = rawTotal || 1;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <View style={styles.donutRow}>
      <View style={styles.donutWrap}>
        <Svg width={96} height={96} viewBox="0 0 96 96">
          <Circle cx={48} cy={48} r={radius} fill="none" stroke="#F2EEF7" strokeWidth={10} />
          {rawTotal > 0 && (
            <G origin="48, 48" rotation={-90}>
              {animSegments
                .filter((seg) => (seg.spent || 0) > 0)
                .map((seg) => {
                  const pct = (seg.spent || 0) / total;
                  const dash = Math.max(pct * circumference - 3, 2);
                  const offset = -cumulative * circumference;
                  cumulative += pct;
                  return (
                    <Circle
                      key={seg.id}
                      cx={48}
                      cy={48}
                      r={radius}
                      fill="none"
                      stroke={seg.color || COLORS.plumSoft}
                      strokeWidth={10}
                      strokeLinecap="round"
                      strokeDasharray={`${dash} ${circumference}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
            </G>
          )}
        </Svg>
        <View style={styles.donutCenter}>
          <Text style={styles.donutCenterLabel}>Tổng {periodLabel}</Text>
          <Text style={styles.donutCenterVal}>
            {`${(rawTotal / 1_000_000).toFixed(2)}M`}
          </Text>
        </View>
      </View>

      <View style={styles.donutLegend}>
        {animSegments.slice(0, 4).map((seg) => (
          <View key={seg.id} style={styles.legendRow}>
            <View style={styles.legendLeft}>
              <View style={[styles.legendDot, { backgroundColor: seg.color || COLORS.plumSoft }]} />
              <Text numberOfLines={1} style={styles.legendName}>
                {seg.name}
              </Text>
            </View>
            <Text style={styles.legendAmount}>
              {`${((seg.spent || 0) / 1_000_000).toFixed(2)}M`}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

export const CashFlowAnalyticsChart: React.FC<{
  mode: ReportMode;
  onChangeMode: (m: ReportMode) => void;
  period: AnalyticsPeriod | string;
  meta: PeriodAnalyticsMeta;
  elevated?: boolean;
  /** Tài sản ròng hiện tại (triệu đồng) để đồng bộ với thẻ Tài sản ròng ở HomeScreen */
  currentNetWorthM?: number;
}> = ({
  mode = 'spending',
  onChangeMode,
  period = '1M',
  meta,
  elevated = true,
  currentNetWorthM,
}) => {
  const targetWealth = React.useMemo(() => {
    if (typeof currentNetWorthM !== 'number' || meta.wealth.length === 0) {
      return meta.wealth;
    }
    return meta.wealth.map((v, idx) =>
      idx === meta.wealth.length - 1 ? Number(currentNetWorthM.toFixed(2)) : v
    );
  }, [meta.wealth, currentNetWorthM]);

  const [selectedIdx, setSelectedIdx] = useState(Math.max(meta.labels.length - 1, 0));
  const [animInflow, setAnimInflow] = useState(meta.inflow);
  const [animOutflow, setAnimOutflow] = useState(meta.outflow);
  const [animWealth, setAnimWealth] = useState(targetWealth);

  useEffect(() => {
    setSelectedIdx(Math.max(meta.labels.length - 1, 0));
    const startIn = [...animInflow];
    const startOut = [...animOutflow];
    const startW = [...animWealth];
    const duration = 400;
    const t0 = Date.now();
    let frameId: ReturnType<typeof requestAnimationFrame>;

    const tick = () => {
      const raw = Math.min((Date.now() - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - raw, 3);
      setAnimInflow(
        meta.inflow.map((target, i) => (startIn[i] ?? 0) + (target - (startIn[i] ?? 0)) * ease)
      );
      setAnimOutflow(
        meta.outflow.map((target, i) => (startOut[i] ?? 0) + (target - (startOut[i] ?? 0)) * ease)
      );
      setAnimWealth(
        targetWealth.map((target, i) => (startW[i] ?? 0) + (target - (startW[i] ?? 0)) * ease)
      );
      if (raw < 1) frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, meta, targetWealth]);

  const maxBar = Math.max(...animInflow, ...animOutflow, 1);
  const minW = Math.min(...animWealth) * 0.94;
  const maxW = Math.max(...animWealth) * 1.03 || 1;
  const points = animWealth.map((val, i) => {
    const x = 24 + (i * 232) / Math.max(animWealth.length - 1, 1);
    const y = 76 - ((val - minW) / Math.max(maxW - minW, 0.1)) * 56;
    return { x, y, val };
  });

  const linePath = points
    .map((pt, idx) => {
      if (idx === 0) return `M ${pt.x} ${pt.y}`;
      const prev = points[idx - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    })
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} 84 L ${points[0].x} 84 Z`
      : '';

  const isDailyAxis = meta.labels.length > 10;
  const shouldShowAxisLabel = (idx: number) =>
    !isDailyAxis || idx === 0 || (idx + 1) % 5 === 0 || idx === meta.labels.length - 1;

  const activeDayIn = animInflow[selectedIdx] ?? 0;
  const activeDayOut = animOutflow[selectedIdx] ?? 0;
  const activeNet = activeDayIn - activeDayOut;
  const activeWealthVal = animWealth[selectedIdx] ?? 0;
  const tooltipLeftPct =
    meta.labels.length > 1
      ? Math.min(72, Math.max(6, (selectedIdx / (meta.labels.length - 1)) * 78))
      : 35;

  return (
    <View style={[styles.panelCard, elevated && SHADOWS.glassCard]}>
      <View style={styles.chartHeader}>
        <View>
          <Text style={styles.chartSubtitle}>
            {mode === 'spending'
              ? `Dòng tiền • ${isDailyAxis ? 'Ngày ' : ''}${meta.labels[selectedIdx] || ''}`
              : `Tài sản ròng • ${isDailyAxis ? 'Ngày ' : ''}${meta.labels[selectedIdx] || ''}`}
          </Text>
          <View style={{ marginTop: 2 }}>
            {mode === 'spending' ? (
              <MoneyFigure
                sign={activeNet >= 0 ? '+' : '-'}
                value={Math.abs(activeNet).toFixed(2)}
                unit="M ₫"
                fontSize={20}
                color={activeNet >= 0 ? COLORS.green : COLORS.textPrimary}
              />
            ) : (
              <MoneyFigure
                value={activeWealthVal.toFixed(2)}
                unit="M ₫"
                fontSize={20}
                color={COLORS.plumDark}
              />
            )}
          </View>
        </View>

        <View style={styles.modeSwitch}>
          {[
            { id: 'spending' as const, label: 'Dòng tiền' },
            { id: 'wealth' as const, label: 'Tài sản' },
          ].map((tab) => {
            const active = mode === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onChangeMode(tab.id)}
                style={[styles.modeBtn, active && styles.modeBtnActive]}
              >
                <Text style={[styles.modeBtnText, active && styles.modeBtnTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Nhãn nổi (Tooltip) cho ngày đang chạm */}
      <View style={styles.tooltipAnchorRow}>
        <View style={[styles.floatingTooltip, { left: `${tooltipLeftPct}%` as any }]}>
          <Text style={styles.floatingTooltipDate}>
            {isDailyAxis ? `Ngày ${meta.labels[selectedIdx]}` : meta.labels[selectedIdx]}
          </Text>
          <Text style={styles.floatingTooltipVal}>
            {mode === 'spending'
              ? `+${activeDayIn.toFixed(2)}M • -${activeDayOut.toFixed(2)}M`
              : `${activeWealthVal.toFixed(2)} M ₫`}
          </Text>
        </View>
      </View>

      {mode === 'spending' ? (
        <View style={{ marginTop: 4 }}>
          <View style={[styles.barsArea, isDailyAxis && { gap: 1, paddingHorizontal: 2 }]}>
            <View pointerEvents="none" style={styles.gridLines}>
              <View style={styles.gridLine} />
              <View style={styles.gridLine} />
            </View>
            {meta.labels.map((lbl, idx) => {
              const inH = Math.max(((animInflow[idx] || 0) / maxBar) * 68, isDailyAxis ? 3 : 6);
              const outH = Math.max(((animOutflow[idx] || 0) / maxBar) * 68, isDailyAxis ? 3 : 6);
              const isSelected = selectedIdx === idx;
              return (
                <Pressable
                  key={`${lbl}-${idx}`}
                  onPress={() => setSelectedIdx(idx)}
                  style={[
                    styles.barGroup,
                    isDailyAxis && { paddingHorizontal: 0, paddingVertical: 4 },
                    isSelected && styles.barGroupSelected,
                  ]}
                >
                  <View style={[styles.barPair, isDailyAxis && { gap: 1 }]}>
                    <View
                      style={[
                        styles.barIn,
                        isDailyAxis && { width: 3.5 },
                        { height: inH },
                      ]}
                    />
                    <View
                      style={[
                        styles.barOut,
                        isDailyAxis && { width: 3.5 },
                        { height: outH },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      isDailyAxis && { fontSize: 9 },
                      isSelected && styles.barLabelSelected,
                    ]}
                  >
                    {shouldShowAxisLabel(idx) ? lbl : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.chartLegendRow}>
            <View style={styles.chartLegendItem}>
              <View style={[styles.chartLegendBox, { backgroundColor: COLORS.green }]} />
              <Text style={styles.chartLegendText}>Thu vào</Text>
            </View>
            <View style={styles.chartLegendItem}>
              <View style={[styles.chartLegendBox, { backgroundColor: COLORS.plumSoft }]} />
              <Text style={styles.chartLegendText}>Chi ra</Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={{ marginTop: 4 }}>
          <Svg width="100%" height={102} viewBox="0 0 280 100">
            <Defs>
              <LinearGradient id="wealthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#6E4B8E" stopOpacity="0.22" />
                <Stop offset="100%" stopColor="#6E4B8E" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Line
              x1={16}
              y1={22}
              x2={264}
              y2={22}
              stroke="rgba(45, 34, 53, 0.08)"
              strokeDasharray="3 3"
            />
            <Line
              x1={16}
              y1={52}
              x2={264}
              y2={52}
              stroke="rgba(45, 34, 53, 0.08)"
              strokeDasharray="3 3"
            />
            {!!areaPath && <Path d={areaPath} fill="url(#wealthAreaGrad)" />}
            {!!linePath && (
              <Path
                d={linePath}
                fill="none"
                stroke="#2D2235"
                strokeWidth={2.25}
                strokeLinecap="round"
              />
            )}
            {points.map((pt, idx) => (
              <G key={idx} onPress={() => setSelectedIdx(idx)}>
                <Circle cx={pt.x} cy={pt.y} r={10} fill="transparent" />
                {(!isDailyAxis || selectedIdx === idx || shouldShowAxisLabel(idx)) && (
                  <Circle
                    cx={pt.x}
                    cy={pt.y}
                    r={selectedIdx === idx ? 5 : isDailyAxis ? 2.4 : 3.2}
                    fill={selectedIdx === idx ? '#6E4B8E' : '#FFFFFF'}
                    stroke="#2D2235"
                    strokeWidth={selectedIdx === idx ? 2 : 1.5}
                  />
                )}
                {shouldShowAxisLabel(idx) && (
                  <SvgText
                    x={pt.x}
                    y={95}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight={selectedIdx === idx ? '700' : '500'}
                    fill={selectedIdx === idx ? '#2D2235' : '#8E8899'}
                  >
                    {meta.labels[idx]}
                  </SvgText>
                )}
              </G>
            ))}
          </Svg>
        </View>
      )}
    </View>
  );
};

export const ExpenseRankingChart: React.FC<{
  items: PeriodExpenseItem[];
  planBadge?: string;
  period?: AnalyticsPeriod | string;
  elevated?: boolean;
}> = ({ items = [], planBadge = '77%', period = '1M', elevated = true }) => {
  const [animItems, setAnimItems] = useState(items);
  const prevItemsRef = useRef(items);
  const numericPlan = parseInt(String(planBadge).replace(/[^\d]/g, ''), 10) || 0;
  const animPlanPct = useAnimatedNumber(numericPlan, 420);

  useEffect(() => {
    const startList = prevItemsRef.current;
    const duration = 450;
    const t0 = Date.now();
    let frameId: ReturnType<typeof requestAnimationFrame>;

    const tick = () => {
      const raw = Math.min((Date.now() - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - raw, 3);
      const nextList = items.map((targetItem, i) => {
        const prevItem = startList[i] || { amount: 0 };
        const interpAmount =
          (prevItem.amount || 0) + ((targetItem.amount || 0) - (prevItem.amount || 0)) * ease;
        return { ...targetItem, amount: interpAmount };
      });
      prevItemsRef.current = nextList;
      setAnimItems(nextList);
      if (raw < 1) frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [items, period]);

  const maxVal = Math.max(...animItems.map((i) => i.amount), 1);

  return (
    <View style={[styles.panelCard, elevated && SHADOWS.glassCard, { gap: 10 }]}>
      <View style={styles.rankHeader}>
        <Text style={styles.rankTitle}>Top khoản chi ({period})</Text>
        <View style={styles.rankBadge}>
          <Text style={styles.rankBadgeText}>Đạt {Math.round(animPlanPct)}% kế hoạch</Text>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        {animItems.slice(0, 4).map((item, idx) => {
          const pct = Math.max(Math.min((item.amount / maxVal) * 100, 100), 8);
          return (
            <View key={item.id || idx} style={{ gap: 4 }}>
              <View style={styles.rankItemRow}>
                <Text numberOfLines={1} style={styles.rankItemName}>
                  0{idx + 1}. {item.title}
                </Text>
                <Text style={styles.rankItemVal}>{fmtVND(item.amount)} ₫</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFillDark, { width: `${pct}%` }]} />
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

export const BudgetQuotaGaugeChart: React.FC<{
  budgets: BudgetItem[];
  periodLabel?: string;
  elevated?: boolean;
}> = ({ budgets = [], periodLabel = 'Tháng 11', elevated = true }) => {
  const targetSpent = budgets.reduce((s, b) => s + (b.spent || 0), 0);
  const targetLimit = budgets.reduce((s, b) => s + (b.limit || 0), 0) || 1;
  const animSpent = useAnimatedNumber(targetSpent, 420);
  const animLimit = useAnimatedNumber(targetLimit, 420);
  const pct = Math.min((animSpent / Math.max(animLimit, 1)) * 100, 100);

  return (
    <View style={[styles.panelCard, elevated && SHADOWS.glassCard]}>
      <View style={styles.rankHeader}>
        <Text style={styles.rankTitle}>Tổng hạn mức ({periodLabel})</Text>
        <Text style={styles.gaugePct}> {Math.round(pct)}% đã dùng</Text>
      </View>
      <View style={styles.gaugeMoneyRow}>
        <MoneyFigure value={fmtVND(animSpent)} unit="₫" fontSize={19} />
        <Text style={styles.gaugeLimit}>/ {fmtVND(animLimit)} ₫</Text>
      </View>
      <View style={[styles.progressTrack, { height: 8, marginTop: 10 }]}>
        <View style={{ width: `${pct}%`, height: '100%', borderRadius: 999, overflow: 'hidden' }}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="quotaBarGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#6E4B8E" />
                <Stop offset="100%" stopColor="#2D2235" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width="100%" height="100%" fill="url(#quotaBarGrad)" />
          </Svg>
        </View>
      </View>
    </View>
  );
};

const computeOrbWaterY = (pct: number): number => {
  if (pct <= 0) return 170;
  if (pct >= 100) return -28;
  // Nội suy mượt từ gần đáy (152px) lên sát đỉnh (-16px) trong lõi tròn 164px
  return Math.round(152 - (pct / 100) * 168);
};

export const LiquidSavingsOrb: React.FC<{
  current: number;
  target: number;
  onAction: () => void;
  elevated?: boolean;
}> = ({ current = 42500000, target = 50000000, onAction, elevated = true }) => {
  const pct = Math.max(0, Math.min(Math.round((current / Math.max(target, 1)) * 100), 100));
  const animPct = Math.round(useAnimatedNumber(pct, 380));
  const animCurrent = Math.round(useAnimatedNumber(current, 380));
  const targetWaterY = computeOrbWaterY(pct);

  const waterY = useRef(new Animated.Value(targetWaterY)).current;
  const backWaterY = useMemo(
    () => Animated.add(waterY, new Animated.Value(-3)),
    [waterY]
  );
  const waveSlowPhase = useRef(new Animated.Value(0)).current;
  const waveFastPhase = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(waterY, {
      toValue: targetWaterY,
      tension: 56,
      friction: 11,
      useNativeDriver: true,
    }).start();
  }, [targetWaterY, waterY]);

  useEffect(() => {
    waveSlowPhase.setValue(0);
    waveFastPhase.setValue(0);

    const slowLoop = Animated.loop(
      Animated.timing(waveSlowPhase, {
        toValue: 1,
        duration: 5200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const fastLoop = Animated.loop(
      Animated.timing(waveFastPhase, {
        toValue: 1,
        duration: 3400,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    slowLoop.start();
    fastLoop.start();
    return () => {
      slowLoop.stop();
      fastLoop.stop();
    };
  }, [waveSlowPhase, waveFastPhase]);

  const waveSlowX = waveSlowPhase.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -168],
  });
  const waveFastX = waveFastPhase.interpolate({
    inputRange: [0, 1],
    outputRange: [-168, 0],
  });

  const isHighWater = pct >= 65;

  return (
    <Pressable onPress={onAction} style={[styles.orbOuterRing, elevated && SHADOWS.glassCard]}>
      <View
        style={[
          styles.orbInnerClip,
          Platform.OS === 'web'
            ? ({ WebkitMaskImage: '-webkit-radial-gradient(white, black)' } as object)
            : null,
        ]}
      >
        {/* Back Slow Wave Layer */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.waveWrap,
            { transform: [{ translateY: backWaterY }, { translateX: waveSlowX }] },
          ]}
        >
          <Svg width={336} height={224} viewBox="0 0 320 224" preserveAspectRatio="none">
            <Path
              d="M0 16 Q 40 2, 80 16 T 160 16 T 240 16 T 320 16 L 320 224 L 0 224 Z"
              fill="rgba(143, 106, 178, 0.42)"
            />
          </Svg>
        </Animated.View>

        {/* Front Fast Wave Layer */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.waveWrap,
            { transform: [{ translateY: waterY }, { translateX: waveFastX }] },
          ]}
        >
          <Svg width={336} height={224} viewBox="0 0 320 224" preserveAspectRatio="none">
            <Path
              d="M0 14 Q 40 26, 80 14 T 160 14 T 240 14 T 320 14 L 320 224 L 0 224 Z"
              fill="rgba(110, 75, 142, 0.68)"
            />
          </Svg>
        </Animated.View>

        <View style={styles.orbCenterText}>
          <Text style={[styles.orbPct, isHighWater && { color: COLORS.white }]}>
            {animPct}%
          </Text>
          <Text style={[styles.orbAmount, isHighWater && { color: 'rgba(255,255,255,0.95)' }]}>
            {fmtVND(animCurrent)} ₫
          </Text>
          <View style={styles.orbActionPill}>
            <Text style={styles.orbActionText}>+ Nạp / Rút</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  donutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  donutWrap: {
    width: 96,
    height: 96,
    position: 'relative',
  },
  donutCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterLabel: {
    fontSize: 9.5,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  donutCenterVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  donutLegend: {
    flex: 1,
    gap: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendName: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textBody,
    flexShrink: 1,
  },
  legendAmount: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginLeft: 8,
    fontVariant: ['tabular-nums'],
  },
  panelCard: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  tooltipAnchorRow: {
    height: 28,
    marginTop: 6,
    position: 'relative',
    justifyContent: 'center',
  },
  floatingTooltip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: COLORS.plumDark,
  },
  floatingTooltipDate: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.bgChip,
  },
  floatingTooltipVal: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chartSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  modeSwitch: {
    padding: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(45, 34, 53, 0.05)',
    flexDirection: 'row',
    gap: 4,
  },
  modeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9,
  },
  modeBtnActive: {
    backgroundColor: COLORS.plumDark,
  },
  modeBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  modeBtnTextActive: {
    color: COLORS.white,
  },
  barsArea: {
    height: 92,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingHorizontal: 4,
    position: 'relative',
  },
  gridLines: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 8,
    bottom: 22,
    justifyContent: 'space-between',
  },
  gridLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(45, 34, 53, 0.08)',
  },
  barGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    borderRadius: 10,
  },
  barGroupSelected: {
    backgroundColor: 'rgba(255,255,255,0.82)',
  },
  barPair: {
    height: 68,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  barIn: {
    width: 10,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: COLORS.green,
  },
  barOut: {
    width: 10,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: COLORS.plumSoft,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  barLabelSelected: {
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  chartLegendRow: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
  },
  chartLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chartLegendBox: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  chartLegendText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  rankHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rankTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  rankBadge: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  rankBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.plumAccent,
    fontVariant: ['tabular-nums'],
  },
  rankItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  rankItemName: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
    flex: 1,
  },
  rankItemVal: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.plumDark,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 6,
    width: '100%',
    borderRadius: 999,
    backgroundColor: 'rgba(45, 34, 53, 0.08)',
    overflow: 'hidden',
  },
  progressFillDark: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.plumDark,
  },
  gaugePct: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
    fontVariant: ['tabular-nums'],
  },
  gaugeMoneyRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  gaugeLimit: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textSubtle,
    fontVariant: ['tabular-nums'],
  },
  orbOuterRing: {
    width: 172,
    height: 172,
    borderRadius: 86,
    padding: 4,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbInnerClip: {
    width: 164,
    height: 164,
    borderRadius: 82,
    backgroundColor: 'rgba(250, 248, 252, 0.96)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  waveWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 336,
    height: 224,
  },
  orbCenterText: {
    position: 'relative',
    zIndex: 10,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  orbPct: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
  },
  orbAmount: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumDark,
    fontVariant: ['tabular-nums'],
  },
  orbActionPill: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.88)',
  },
  orbActionText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
});

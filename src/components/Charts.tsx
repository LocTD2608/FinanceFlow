import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
import { COLORS, fmtVND, RADIUS, SHADOWS } from '../constants/theme';
import type {
  AnalyticsPeriod,
  BudgetItem,
  PeriodAnalyticsMeta,
  PeriodExpenseItem,
  ReportMode,
} from '../types/finance';
import { MoneyFigure, useAnimatedNumber } from './MoneyFigure';
import { useReducedMotion } from './Motion';

export const formatCompactVnd = (amount: number): string => {
  const abs = Math.abs(amount || 0);
  if (abs === 0) return '0 ₫';
  if (abs < 10_000) return `${fmtVND(Math.round(abs))} ₫`;
  if (abs < 1_000_000) {
    const k = abs / 1_000;
    const formatted = Number.isInteger(k) ? String(k) : k.toFixed(1).replace(/\.0$/, '');
    return `${formatted}k`;
  }
  return `${(abs / 1_000_000).toFixed(2)}M`;
};

export const formatSharePercent = (spent: number, total: number): string => {
  if (!spent || spent <= 0 || !total || total <= 0) return '0%';
  const rawPct = (spent / total) * 100;
  if (rawPct < 1) return '< 1%';
  return `${Math.round(rawPct)}%`;
};

export const CompactSegmentedDonut: React.FC<{
  segments: BudgetItem[];
  periodLabel?: string;
}> = ({ segments = [], periodLabel = 'T11' }) => {
  const reducedMotion = useReducedMotion();
  const [animSegments, setAnimSegments] = useState<BudgetItem[]>(() =>
    reducedMotion ? segments : segments.map((s) => ({ ...s, spent: 0 }))
  );
  const prevRef = useRef<BudgetItem[]>(
    reducedMotion ? segments : segments.map((s) => ({ ...s, spent: 0 }))
  );

  useEffect(() => {
    if (reducedMotion) {
      prevRef.current = segments;
      setAnimSegments(segments);
      return;
    }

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
  }, [segments, reducedMotion]);

  const rawTotal = animSegments.reduce((sum, s) => sum + (s.spent || 0), 0);
  const total = rawTotal || 1;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <View style={styles.donutRow}>
      <View style={styles.donutWrap}>
        <Svg width={96} height={96} viewBox="0 0 96 96">
          <Circle cx={48} cy={48} r={radius} fill="none" stroke={COLORS.bgChip} strokeWidth={10} />
          {rawTotal > 0 && (
            <G transform="rotate(-90 48 48)">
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
          <Text style={styles.donutCenterVal} numberOfLines={1} adjustsFontSizeToFit>
            {formatCompactVnd(rawTotal)}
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
              {formatCompactVnd(seg.spent || 0)}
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
  const sourceLabels = meta.daily?.labels?.length ? meta.daily.labels : meta.labels;
  const sourceInflow = meta.daily?.inflow?.length ? meta.daily.inflow : meta.inflow;
  const sourceOutflow = meta.daily?.outflow?.length ? meta.daily.outflow : meta.outflow;
  const sourceWealth = meta.daily?.wealth?.length ? meta.daily.wealth : meta.wealth;
  const isDailySeries = Boolean(meta.daily && meta.daily.labels.length > 10);

  const targetWealth = React.useMemo(() => {
    if (typeof currentNetWorthM !== 'number' || sourceWealth.length === 0) {
      return sourceWealth;
    }
    return sourceWealth.map((v, idx) =>
      idx === sourceWealth.length - 1 ? Number(currentNetWorthM.toFixed(2)) : v
    );
  }, [sourceWealth, currentNetWorthM]);

  const reducedMotion = useReducedMotion();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [chartAreaWidth, setChartAreaWidth] = useState<number>(280);
  const [tooltipWidth, setTooltipWidth] = useState<number>(138);
  const dailyScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const dailyScrollXRef = useRef<number>(0);
  const tooltipAnim = useRef(new Animated.Value(0)).current;
  const [animInflow, setAnimInflow] = useState<number[]>(() =>
    reducedMotion ? sourceInflow : sourceInflow.map(() => 0)
  );
  const [animOutflow, setAnimOutflow] = useState<number[]>(() =>
    reducedMotion ? sourceOutflow : sourceOutflow.map(() => 0)
  );
  const [animWealth, setAnimWealth] = useState<number[]>(targetWealth);
  const [wealthReveal, setWealthReveal] = useState<number>(reducedMotion ? 1 : 0);
  const animInflowRef = useRef<number[]>(reducedMotion ? sourceInflow : sourceInflow.map(() => 0));
  const animOutflowRef = useRef<number[]>(
    reducedMotion ? sourceOutflow : sourceOutflow.map(() => 0)
  );
  const animWealthRef = useRef<number[]>(targetWealth);
  const modeAnim = useRef(new Animated.Value(1)).current;
  const modeDirRef = useRef(1);
  const prevModeRef = useRef(mode);

  useEffect(() => {
    setSelectedIdx(null);
    dailyScrollXRef.current = 0;
    dailyScrollRef.current?.scrollTo?.({ x: 0, animated: false });
  }, [period]);

  useEffect(() => {
    if (!isDailySeries) return;
    const savedX = dailyScrollXRef.current;
    if (savedX > 0) {
      const id = setTimeout(() => {
        dailyScrollRef.current?.scrollTo?.({ x: savedX, animated: false });
      }, 16);
      return () => clearTimeout(id);
    }
  }, [mode, isDailySeries]);

  useEffect(() => {
    if (selectedIdx === null) {
      tooltipAnim.setValue(0);
      return;
    }
    if (reducedMotion) {
      tooltipAnim.setValue(1);
      return;
    }
    tooltipAnim.setValue(0);
    Animated.spring(tooltipAnim, {
      toValue: 1,
      tension: 120,
      friction: 13,
      useNativeDriver: true,
    }).start();
  }, [selectedIdx, reducedMotion, tooltipAnim]);

  const handleSelectDay = (idx: number) => {
    setSelectedIdx((prev) => {
      const next = prev === idx ? null : idx;
      if (next !== null && isDailySeries && dailyScrollRef.current?.scrollTo) {
        const itemStride = mode === 'spending' ? 30 : 26;
        const targetX = Math.max(0, next * itemStride - chartAreaWidth / 2 + itemStride / 2);
        dailyScrollXRef.current = targetX;
        dailyScrollRef.current.scrollTo({ x: targetX, animated: true });
      }
      return next;
    });
  };

  useEffect(() => {
    const modeChanged = prevModeRef.current !== mode;
    if (modeChanged) {
      modeDirRef.current = mode === 'wealth' ? 1 : -1;
      prevModeRef.current = mode;
      if (reducedMotion) {
        modeAnim.setValue(1);
      } else {
        modeAnim.setValue(0);
        Animated.timing(modeAnim, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
    }

    if (reducedMotion) {
      animInflowRef.current = sourceInflow;
      animOutflowRef.current = sourceOutflow;
      animWealthRef.current = targetWealth;
      setAnimInflow(sourceInflow);
      setAnimOutflow(sourceOutflow);
      setAnimWealth(targetWealth);
      setWealthReveal(1);
      return;
    }

    const startIn =
      modeChanged && mode === 'spending'
        ? sourceInflow.map(() => 0)
        : [...animInflowRef.current];
    const startOut =
      modeChanged && mode === 'spending'
        ? sourceOutflow.map(() => 0)
        : [...animOutflowRef.current];
    const startW = [...animWealthRef.current];
    const startReveal = modeChanged && mode === 'wealth' ? 0 : mode === 'wealth' ? 0.2 : 1;
    const duration = mode === 'wealth' ? 480 : 460;
    const t0 = Date.now();
    let frameId: ReturnType<typeof requestAnimationFrame>;

    const tick = () => {
      const raw = Math.min((Date.now() - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - raw, 3);
      const staggerStep = isDailySeries ? 0.008 : 0.05;
      const nextIn = sourceInflow.map((target, i) => {
        const stagger = Math.min(Math.max((raw - i * staggerStep) / 0.72, 0), 1);
        const barEase = 1 - Math.pow(1 - stagger, 3);
        return (startIn[i] ?? 0) + (target - (startIn[i] ?? 0)) * barEase;
      });
      const nextOut = sourceOutflow.map((target, i) => {
        const stagger = Math.min(Math.max((raw - i * staggerStep) / 0.72, 0), 1);
        const barEase = 1 - Math.pow(1 - stagger, 3);
        return (startOut[i] ?? 0) + (target - (startOut[i] ?? 0)) * barEase;
      });
      const nextW = targetWealth.map(
        (target, i) => (startW[i] ?? 0) + (target - (startW[i] ?? 0)) * ease
      );
      animInflowRef.current = nextIn;
      animOutflowRef.current = nextOut;
      animWealthRef.current = nextW;
      setAnimInflow(nextIn);
      setAnimOutflow(nextOut);
      setAnimWealth(nextW);
      setWealthReveal(startReveal + (1 - startReveal) * ease);
      if (raw < 1) frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [period, sourceInflow, sourceOutflow, targetWealth, mode, reducedMotion, modeAnim, isDailySeries]);

  const maxBar = Math.max(...animInflow, ...animOutflow, 0.01);
  const hasWealth = animWealth.length > 0;
  const minW = hasWealth ? Math.min(...animWealth) * 0.94 : 0;
  const maxW = hasWealth ? Math.max(...animWealth) * 1.03 || 1 : 1;
  const wealthSvgW = isDailySeries ? Math.max(300, animWealth.length * 26 + 24) : 280;
  const wealthPlotW = wealthSvgW - 40;
  const points = animWealth.map((val, i) => {
    const x = 20 + (i * wealthPlotW) / Math.max(animWealth.length - 1, 1);
    const targetY = 74 - ((val - minW) / Math.max(maxW - minW, 0.1)) * 48;
    const ptProgress = Math.min(
      Math.max((wealthReveal - i * (isDailySeries ? 0.006 : 0.04)) / 0.82, 0),
      1
    );
    const y = 82 - (82 - targetY) * ptProgress;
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

  const totalMonthNet =
    animInflow.reduce((sum, v) => sum + (v || 0), 0) -
    animOutflow.reduce((sum, v) => sum + (v || 0), 0);
  const hasSelectedPoint =
    selectedIdx !== null && selectedIdx >= 0 && selectedIdx < sourceLabels.length;
  const activeNet = hasSelectedPoint
    ? (animInflow[selectedIdx] ?? 0) - (animOutflow[selectedIdx] ?? 0)
    : totalMonthNet;
  const lastWealthIdx = Math.max(animWealth.length - 1, 0);
  const activeWealthIdx = hasSelectedPoint ? selectedIdx : lastWealthIdx;
  const activeWealthVal = animWealth[activeWealthIdx] ?? 0;
  const subtitleSuffix = hasSelectedPoint
    ? sourceLabels[selectedIdx] || meta.label
    : meta.label;
  const selectedPointInVnd = hasSelectedPoint
    ? Math.round((animInflow[selectedIdx] ?? 0) * 1_000_000)
    : 0;
  const selectedPointOutVnd = hasSelectedPoint
    ? Math.round((animOutflow[selectedIdx] ?? 0) * 1_000_000)
    : 0;
  const selectedWealthVnd = Math.round(activeWealthVal * 1_000_000);

  // Chỉ số trung bình/ngày
  const avgDaysCount = meta.daily?.daysCount || Math.max(sourceLabels.length, 1);
  const avgInflowVnd =
    meta.daily?.avgInflowVnd ??
    Math.round((sourceInflow.reduce((s, v) => s + (v || 0), 0) * 1_000_000) / avgDaysCount);
  const avgOutflowVnd =
    meta.daily?.avgOutflowVnd ??
    Math.round((sourceOutflow.reduce((s, v) => s + (v || 0), 0) * 1_000_000) / avgDaysCount);
  const avgWealthVnd =
    meta.daily?.avgWealthVnd ??
    Math.round((targetWealth.reduce((s, v) => s + (v || 0), 0) * 1_000_000) / avgDaysCount);
  const avgOutflowM = avgOutflowVnd / 1_000_000;
  const avgOutBarOffsetBottom =
    avgOutflowM > 0 ? 26 + Math.min(60, Math.max((avgOutflowM / maxBar) * 60, 6)) : null;
  const avgWealthM = avgWealthVnd / 1_000_000;
  const avgWealthY =
    hasWealth && avgWealthM > 0
      ? Math.max(20, Math.min(76, 74 - ((avgWealthM - minW) / Math.max(maxW - minW, 0.1)) * 48))
      : null;

  const tooltipAnchorX =
    hasSelectedPoint && sourceLabels.length > 1
      ? isDailySeries
        ? chartAreaWidth / 2
        : mode === 'wealth'
        ? ((points[selectedIdx]?.x ?? 20) / wealthSvgW) * chartAreaWidth
        : ((selectedIdx + 0.5) / sourceLabels.length) * chartAreaWidth
      : chartAreaWidth / 2;
  const clampedTooltipLeft = Math.max(
    0,
    Math.min(Math.max(chartAreaWidth - tooltipWidth, 0), tooltipAnchorX - tooltipWidth / 2)
  );
  const HorizontalScroller = (ScrollView || View) as React.ComponentType<any>;

  return (
    <View style={[styles.panelCard, elevated && SHADOWS.glassCard]}>
      <View style={styles.chartHeader}>
        <View>
          <Text style={styles.chartSubtitle}>
            {mode === 'spending'
              ? `Dòng tiền • ${subtitleSuffix}`
              : `Tài sản ròng • ${subtitleSuffix}`}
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

      <Animated.View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - chartAreaWidth) > 2) setChartAreaWidth(w);
        }}
        style={{
          opacity: modeAnim,
          transform: [
            {
              translateX: modeAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [modeDirRef.current * 20, 0],
              }),
            },
            {
              scale: modeAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.97, 1],
              }),
            },
          ],
        }}
      >
      {hasSelectedPoint && (
        <View style={styles.tooltipAnchorRow}>
          <Animated.View
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - tooltipWidth) > 2) setTooltipWidth(w);
            }}
            style={[
              styles.floatingTooltip,
              SHADOWS.glassOrb,
              {
                left: clampedTooltipLeft,
                opacity: tooltipAnim,
                transform: [
                  {
                    translateY: tooltipAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [4, 0],
                    }),
                  },
                  {
                    scale: tooltipAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.95, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.floatingTooltipDate}>{sourceLabels[selectedIdx]}</Text>
            <View style={styles.floatingTooltipDivider} />
            {mode === 'spending' ? (
              selectedPointInVnd === 0 && selectedPointOutVnd === 0 ? (
                <Text style={styles.floatingTooltipMuted} numberOfLines={1}>
                  Không có giao dịch
                </Text>
              ) : (
                <View style={styles.floatingTooltipPair}>
                  {selectedPointInVnd > 0 && (
                    <Text
                      style={[styles.floatingTooltipVal, { color: COLORS.green }]}
                      numberOfLines={1}
                    >
                      +{selectedPointOutVnd > 0 ? formatCompactVnd(selectedPointInVnd) : `${fmtVND(selectedPointInVnd)} ₫`}
                    </Text>
                  )}
                  {selectedPointInVnd > 0 && selectedPointOutVnd > 0 && (
                    <Text style={styles.floatingTooltipSep}>/</Text>
                  )}
                  {selectedPointOutVnd > 0 && (
                    <Text
                      style={[styles.floatingTooltipVal, { color: COLORS.plumDark }]}
                      numberOfLines={1}
                    >
                      -{selectedPointInVnd > 0 ? formatCompactVnd(selectedPointOutVnd) : `${fmtVND(selectedPointOutVnd)} ₫`}
                    </Text>
                  )}
                </View>
              )
            ) : (
              <Text style={styles.floatingTooltipVal} numberOfLines={1}>
                {fmtVND(selectedWealthVnd)} ₫
              </Text>
            )}
          </Animated.View>
        </View>
      )}
      {mode === 'spending' ? (
        <View style={{ marginTop: hasSelectedPoint ? 4 : 10 }}>
          <View style={styles.barsViewport}>
            <View pointerEvents="none" style={styles.gridLines}>
              <View style={styles.gridLine} />
              <View style={styles.gridLine} />
            </View>
            {avgOutBarOffsetBottom !== null && (
              <View
                pointerEvents="none"
                style={[styles.avgHorizontalLine, { bottom: avgOutBarOffsetBottom }]}
              />
            )}
            <HorizontalScroller
              ref={dailyScrollRef}
              horizontal={isDailySeries}
              nestedScrollEnabled
              bounces
              decelerationRate="normal"
              scrollEventThrottle={16}
              onScroll={(e: { nativeEvent?: { contentOffset?: { x?: number } } }) => {
                const x = e?.nativeEvent?.contentOffset?.x;
                if (typeof x === 'number') dailyScrollXRef.current = x;
              }}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={
                isDailySeries ? styles.barsAreaScrollable : styles.barsArea
              }
            >
              {sourceLabels.map((lbl, idx) => {
                const rawIn = animInflow[idx] || 0;
                const rawOut = animOutflow[idx] || 0;
                const inH = rawIn > 0 ? Math.min(60, Math.max((rawIn / maxBar) * 60, 5)) : 3;
                const outH = rawOut > 0 ? Math.min(60, Math.max((rawOut / maxBar) * 60, 5)) : 3;
                const isSelected = selectedIdx === idx;
                const shortDay = isDailySeries ? lbl.split('/')[0] : lbl;
                return (
                  <Pressable
                    key={`${lbl}-${idx}`}
                    onPress={() => handleSelectDay(idx)}
                    style={[
                      isDailySeries ? styles.dailyBarGroup : styles.barGroup,
                      isSelected && styles.barGroupSelected,
                    ]}
                  >
                    {isSelected && <View pointerEvents="none" style={styles.barSelectedGuide} />}
                    <View style={[styles.barPair, isDailySeries && styles.dailyBarPair]}>
                      <View
                        style={[
                          styles.barIn,
                          isDailySeries && styles.dailyBar,
                          rawIn === 0 && styles.barZero,
                          { height: inH },
                        ]}
                      />
                      <View
                        style={[
                          styles.barOut,
                          isDailySeries && styles.dailyBar,
                          rawOut === 0 && styles.barZero,
                          { height: outH },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.barLabel,
                        isDailySeries && styles.dailyBarLabel,
                        isSelected && styles.barLabelSelected,
                      ]}
                    >
                      {shortDay}
                    </Text>
                  </Pressable>
                );
              })}
            </HorizontalScroller>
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
            <View style={styles.chartLegendItem}>
              <View style={styles.chartLegendDash} />
              <Text style={styles.chartLegendText}>TB chi/ngày</Text>
            </View>
          </View>
          <View style={styles.avgSummaryRow}>
            <Text style={styles.avgSummaryText}>
              TB thu/ngày:{' '}
              <Text style={[styles.avgSummaryVal, { color: COLORS.green }]}>
                +{formatCompactVnd(avgInflowVnd)}
              </Text>
            </Text>
            <Text style={styles.avgSummaryDot}>•</Text>
            <Text style={styles.avgSummaryText}>
              TB chi/ngày:{' '}
              <Text style={styles.avgSummaryVal}>-{formatCompactVnd(avgOutflowVnd)}</Text>
            </Text>
          </View>
        </View>
      ) : (
        <View style={{ marginTop: hasSelectedPoint ? 2 : 8 }}>
          <HorizontalScroller
            ref={dailyScrollRef}
            horizontal={isDailySeries}
            nestedScrollEnabled
            bounces
            decelerationRate="normal"
            scrollEventThrottle={16}
            onScroll={(e: { nativeEvent?: { contentOffset?: { x?: number } } }) => {
              const x = e?.nativeEvent?.contentOffset?.x;
              if (typeof x === 'number') dailyScrollXRef.current = x;
            }}
            showsHorizontalScrollIndicator={false}
          >
            <Svg
              width={isDailySeries ? wealthSvgW : '100%'}
              height={102}
              viewBox={`0 0 ${wealthSvgW} 100`}
            >
              <Defs>
                <LinearGradient id="wealthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={COLORS.plumSoft} stopOpacity="0.22" />
                  <Stop offset="100%" stopColor={COLORS.plumSoft} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Line
                x1={14}
                y1={22}
                x2={wealthSvgW - 14}
                y2={22}
                stroke={COLORS.plumTint}
                strokeDasharray="3 3"
              />
              <Line
                x1={14}
                y1={52}
                x2={wealthSvgW - 14}
                y2={52}
                stroke={COLORS.plumTint}
                strokeDasharray="3 3"
              />
              {avgWealthY !== null && (
                <Line
                  x1={14}
                  y1={avgWealthY}
                  x2={wealthSvgW - 14}
                  y2={avgWealthY}
                  stroke={COLORS.amber}
                  strokeWidth={1.2}
                  strokeDasharray="4 3"
                />
              )}
              {!!areaPath && <Path d={areaPath} fill="url(#wealthAreaGrad)" />}
              {!!linePath && (
                <Path
                  d={linePath}
                  fill="none"
                  stroke={COLORS.plumDark}
                  strokeWidth={2.1}
                  strokeLinecap="round"
                />
              )}
              {points[activeWealthIdx] && (
                <Line
                  x1={points[activeWealthIdx].x}
                  y1={points[activeWealthIdx].y}
                  x2={points[activeWealthIdx].x}
                  y2={84}
                  stroke={COLORS.plumAccent}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                />
              )}
              {points.map((pt, idx) => {
                const isSelectedPt = activeWealthIdx === idx;
                const shortLbl = isDailySeries
                  ? sourceLabels[idx]?.split('/')[0] || ''
                  : sourceLabels[idx] || '';
                const showLabel =
                  !isDailySeries ||
                  isSelectedPt ||
                  idx === 0 ||
                  idx === points.length - 1 ||
                  (idx + 1) % 3 === 0;
                return (
                  <G
                    key={idx}
                    onPress={() => handleSelectDay(idx)}
                  >
                    <Circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                    {isSelectedPt && (
                      <Circle
                        cx={pt.x}
                        cy={pt.y}
                        r={8}
                        fill={COLORS.plumSoft}
                        fillOpacity={0.22}
                      />
                    )}
                    <Circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelectedPt ? 4.8 : isDailySeries ? 2.4 : 3.2}
                      fill={isSelectedPt ? COLORS.plumDark : COLORS.white}
                      stroke={isSelectedPt ? COLORS.white : COLORS.plumDark}
                      strokeWidth={isSelectedPt ? 2 : 1.6}
                    />
                    {showLabel && (
                      <SvgText
                        x={pt.x}
                        y={95}
                        textAnchor="middle"
                        fontFamily={
                          Platform.OS === 'web'
                            ? 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
                            : 'sans-serif'
                        }
                        fontSize={9.5}
                        fontWeight={isSelectedPt ? '700' : '500'}
                        fill={isSelectedPt ? COLORS.plumDark : COLORS.textMuted}
                      >
                        {shortLbl}
                      </SvgText>
                    )}
                  </G>
                );
              })}
            </Svg>
          </HorizontalScroller>
          <View style={styles.avgSummaryRow}>
            <View style={styles.chartLegendDash} />
            <Text style={styles.avgSummaryText}>
              Tài sản TB/ngày:{' '}
              <Text style={styles.avgSummaryVal}>{formatCompactVnd(avgWealthVnd)}</Text>
            </Text>
          </View>
        </View>
      )}
      </Animated.View>
    </View>
  );
};

export const ExpenseRankingChart: React.FC<{
  items: PeriodExpenseItem[];
  planBadge?: string;
  period?: AnalyticsPeriod | string;
  elevated?: boolean;
}> = ({ items = [], planBadge = '77%', period = '1M', elevated = true }) => {
  const reducedMotion = useReducedMotion();
  const [animItems, setAnimItems] = useState<PeriodExpenseItem[]>(() =>
    reducedMotion ? items : items.map((it) => ({ ...it, amount: 0 }))
  );
  const prevItemsRef = useRef<PeriodExpenseItem[]>(
    reducedMotion ? items : items.map((it) => ({ ...it, amount: 0 }))
  );
  const numericPlan = parseInt(String(planBadge).replace(/[^\d]/g, ''), 10) || 0;
  const animPlanPct = useAnimatedNumber(numericPlan, 420);

  useEffect(() => {
    if (reducedMotion) {
      prevItemsRef.current = items;
      setAnimItems(items);
      return;
    }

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
  }, [items, period, reducedMotion]);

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
        <View style={{ width: `${pct}%`, height: '100%', borderRadius: RADIUS.pill, overflow: 'hidden' }}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="quotaBarGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor={COLORS.plumSoft} />
                <Stop offset="100%" stopColor={COLORS.plumDark} />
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
  const reducedMotion = useReducedMotion();
  const pct = Math.max(0, Math.min(Math.round((current / Math.max(target, 1)) * 100), 100));
  const animPct = Math.round(useAnimatedNumber(pct, 380));
  const animCurrent = Math.round(useAnimatedNumber(current, 380));
  const targetWaterY = computeOrbWaterY(pct);

  const waterY = useRef(new Animated.Value(targetWaterY)).current;
  const textOffsetY = useRef(new Animated.Value(0)).current;
  const prevWaterYRef = useRef(targetWaterY);
  const waveSlowPhase = useRef(new Animated.Value(0)).current;
  const waveFastPhase = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const prevY = prevWaterYRef.current;
    prevWaterYRef.current = targetWaterY;
    const deltaY = targetWaterY - prevY;

    if (reducedMotion) {
      waterY.setValue(targetWaterY);
      textOffsetY.setValue(0);
      return;
    }

    Animated.spring(waterY, {
      toValue: targetWaterY,
      tension: 54,
      friction: 11,
      useNativeDriver: true,
    }).start();

    if (Math.abs(deltaY) > 1) {
      // Phần tử chữ bên trong di chuyển nhẹ lên/xuống cùng chiều mực nước rồi về tâm
      textOffsetY.setValue(deltaY > 0 ? -12 : 12);
      Animated.spring(textOffsetY, {
        toValue: 0,
        tension: 70,
        friction: 11,
        useNativeDriver: true,
      }).start();
    }
  }, [targetWaterY, waterY, textOffsetY, reducedMotion]);

  useEffect(() => {
    waveSlowPhase.setValue(0);
    waveFastPhase.setValue(0);
    if (reducedMotion) return;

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
  }, [waveSlowPhase, waveFastPhase, reducedMotion]);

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
            { top: -3, transform: [{ translateY: waterY }, { translateX: waveSlowX }] },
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

        <Animated.View
          style={[
            styles.orbCenterText,
            { transform: [{ translateY: textOffsetY }] },
          ]}
        >
          <Text style={[styles.orbPct, isHighWater && { color: COLORS.white }]}>
            {animPct}%
          </Text>
          <Text style={[styles.orbAmount, isHighWater && { color: 'rgba(255,255,255,0.95)' }]}>
            {fmtVND(animCurrent)} ₫
          </Text>
          <View style={styles.orbActionPill}>
            <Text style={styles.orbActionText}>+ Nạp / Rút</Text>
          </View>
        </Animated.View>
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
    borderRadius: 5, /* circle */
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
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
  },
  tooltipAnchorRow: {
    height: 30,
    marginTop: 6,
    position: 'relative',
    justifyContent: 'center',
  },
  floatingTooltip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  floatingTooltipDate: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  floatingTooltipDivider: {
    width: 1,
    height: 11,
    backgroundColor: COLORS.bgBorderStrong,
  },
  floatingTooltipPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  floatingTooltipVal: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.plumDark,
    fontVariant: ['tabular-nums'],
  },
  floatingTooltipSep: {
    fontSize: 10.5,
    color: COLORS.textMuted,
  },
  floatingTooltipMuted: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textMuted,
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
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.plumTint,
    flexDirection: 'row',
    gap: 4,
  },
  modeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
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
  barsViewport: {
    height: 112,
    position: 'relative',
  },
  barsArea: {
    height: 112,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingHorizontal: 4,
    paddingTop: 14,
    paddingBottom: 2,
  },
  barsAreaScrollable: {
    height: 112,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    paddingHorizontal: 4,
    paddingTop: 14,
    paddingBottom: 2,
  },
  avgHorizontalLine: {
    position: 'absolute',
    left: 4,
    right: 4,
    borderBottomWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: COLORS.amber,
    opacity: 0.78,
    zIndex: 2,
  },
  dailyBarGroup: {
    width: 26,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    position: 'relative',
  },
  dailyBarPair: {
    gap: 2,
  },
  dailyBar: {
    width: 6.5,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  barZero: {
    opacity: 0.25,
  },
  dailyBarLabel: {
    fontSize: 9.5,
  },
  chartLegendDash: {
    width: 12,
    height: 0,
    borderBottomWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.amber,
  },
  avgSummaryRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  avgSummaryText: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  avgSummaryVal: {
    fontWeight: '700',
    color: COLORS.plumDark,
    fontVariant: ['tabular-nums'],
  },
  avgSummaryDot: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  gridLines: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 14,
    bottom: 26,
    justifyContent: 'space-between',
  },
  gridLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.plumTint,
  },
  barGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    position: 'relative',
  },
  barGroupSelected: {
    backgroundColor: COLORS.surfaceGlass,
  },
  barSelectedGuide: {
    position: 'absolute',
    top: 2,
    bottom: 20,
    width: 1,
    borderLeftWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.plumAccent,
    opacity: 0.65,
  },
  barPair: {
    height: 62,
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
    borderRadius: RADIUS.xs,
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
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceGlassBorder,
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
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumTint,
    overflow: 'hidden',
  },
  progressFillDark: {
    height: '100%',
    borderRadius: RADIUS.pill,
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
    borderRadius: 86, /* circle */
    padding: 4,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbInnerClip: {
    width: 164,
    height: 164,
    borderRadius: 82, /* circle */
    backgroundColor: COLORS.surfaceGlass,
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
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
  },
  orbActionText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
});

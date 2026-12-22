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
  const spendingInflowSource = useMemo(
    () => (meta.dailyInflow && meta.dailyInflow.length > 0 ? meta.dailyInflow : meta.inflow),
    [meta.dailyInflow, meta.inflow]
  );
  const spendingOutflowSource = useMemo(
    () =>
      meta.dailyOutflow && meta.dailyOutflow.length === spendingInflowSource.length
        ? meta.dailyOutflow
        : meta.outflow,
    [meta.dailyOutflow, meta.outflow, spendingInflowSource.length]
  );
  const spendingLabels = useMemo(
    () =>
      meta.dailyLabels && meta.dailyLabels.length === spendingInflowSource.length
        ? meta.dailyLabels
        : meta.labels,
    [meta.dailyLabels, meta.labels, spendingInflowSource.length]
  );
  const isDailySpending = spendingLabels.length > 10;

  const wealthSource = useMemo(
    () => (meta.dailyWealth && meta.dailyWealth.length > 0 ? meta.dailyWealth : meta.wealth),
    [meta.dailyWealth, meta.wealth]
  );
  const wealthLabels = useMemo(
    () =>
      meta.dailyLabels && meta.dailyLabels.length === wealthSource.length
        ? meta.dailyLabels
        : meta.labels,
    [meta.dailyLabels, meta.labels, wealthSource.length]
  );
  const isDailyWealth = wealthLabels.length > 10;

  const defaultSpendingIdx = useMemo(() => {
    if (spendingInflowSource.length === 0) return 0;
    if (
      typeof meta.defaultDailyIdx === 'number' &&
      meta.defaultDailyIdx >= 0 &&
      meta.defaultDailyIdx < spendingInflowSource.length
    ) {
      return meta.defaultDailyIdx;
    }
    return spendingInflowSource.length - 1;
  }, [meta.defaultDailyIdx, spendingInflowSource.length]);

  const defaultWealthIdx = useMemo(() => {
    if (wealthSource.length === 0) return 0;
    if (
      typeof meta.defaultDailyIdx === 'number' &&
      meta.defaultDailyIdx >= 0 &&
      meta.defaultDailyIdx < wealthSource.length
    ) {
      return meta.defaultDailyIdx;
    }
    return wealthSource.length - 1;
  }, [meta.defaultDailyIdx, wealthSource.length]);

  const targetWealth = useMemo(() => {
    if (typeof currentNetWorthM !== 'number' || wealthSource.length === 0) {
      return wealthSource;
    }
    const roundedCurrent = Number(currentNetWorthM.toFixed(2));
    return wealthSource.map((v, idx) =>
      idx >= defaultWealthIdx ? roundedCurrent : v
    );
  }, [wealthSource, currentNetWorthM, defaultWealthIdx]);

  const reducedMotion = useReducedMotion();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [chartAreaWidth, setChartAreaWidth] = useState<number>(280);
  const [tooltipWidth, setTooltipWidth] = useState<number>(138);
  const spendingScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const wealthScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [animInflow, setAnimInflow] = useState<number[]>(() =>
    reducedMotion ? spendingInflowSource : spendingInflowSource.map(() => 0)
  );
  const [animOutflow, setAnimOutflow] = useState<number[]>(() =>
    reducedMotion ? spendingOutflowSource : spendingOutflowSource.map(() => 0)
  );
  const [animWealth, setAnimWealth] = useState<number[]>(targetWealth);
  const [wealthReveal, setWealthReveal] = useState<number>(reducedMotion ? 1 : 0);
  const animInflowRef = useRef<number[]>(
    reducedMotion ? spendingInflowSource : spendingInflowSource.map(() => 0)
  );
  const animOutflowRef = useRef<number[]>(
    reducedMotion ? spendingOutflowSource : spendingOutflowSource.map(() => 0)
  );
  const animWealthRef = useRef<number[]>(targetWealth);
  const modeAnim = useRef(new Animated.Value(1)).current;
  const modeDirRef = useRef(1);
  const prevModeRef = useRef(mode);

  useEffect(() => {
    setSelectedIdx(null);
  }, [period, mode]);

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
      animInflowRef.current = spendingInflowSource;
      animOutflowRef.current = spendingOutflowSource;
      animWealthRef.current = targetWealth;
      setAnimInflow(spendingInflowSource);
      setAnimOutflow(spendingOutflowSource);
      setAnimWealth(targetWealth);
      setWealthReveal(1);
      return;
    }

    const startIn =
      modeChanged && mode === 'spending'
        ? spendingInflowSource.map(() => 0)
        : [...animInflowRef.current];
    const startOut =
      modeChanged && mode === 'spending'
        ? spendingOutflowSource.map(() => 0)
        : [...animOutflowRef.current];
    const startW = [...animWealthRef.current];
    const startReveal = modeChanged && mode === 'wealth' ? 0 : mode === 'wealth' ? 0.2 : 1;
    const duration = mode === 'wealth' ? 480 : 460;
    const t0 = Date.now();
    let frameId: ReturnType<typeof requestAnimationFrame>;

    const tick = () => {
      const raw = Math.min((Date.now() - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - raw, 3);
      const nextIn = spendingInflowSource.map((target, i) => {
        const staggerOffset =
          spendingInflowSource.length > 1
            ? (i / (spendingInflowSource.length - 1)) * 0.22
            : 0;
        const stagger = Math.min(Math.max((raw - staggerOffset) / 0.78, 0), 1);
        const barEase = 1 - Math.pow(1 - stagger, 3);
        return (startIn[i] ?? 0) + (target - (startIn[i] ?? 0)) * barEase;
      });
      const nextOut = spendingOutflowSource.map((target, i) => {
        const staggerOffset =
          spendingOutflowSource.length > 1
            ? (i / (spendingOutflowSource.length - 1)) * 0.22
            : 0;
        const stagger = Math.min(Math.max((raw - staggerOffset) / 0.78, 0), 1);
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
  }, [
    period,
    meta,
    spendingInflowSource,
    spendingOutflowSource,
    targetWealth,
    mode,
    reducedMotion,
    modeAnim,
  ]);

  const maxBar = Math.max(...animInflow, ...animOutflow, 1);
  const hasWealth = animWealth.length > 0;
  const minW = hasWealth ? Math.min(...animWealth) * 0.94 : 0;
  const maxW = hasWealth ? Math.max(...animWealth) * 1.03 || 1 : 1;
  const DAILY_PAD_X = 20;
  const DAILY_STEP_X = 30;
  const wealthSvgWidth = isDailyWealth
    ? Math.max(
        chartAreaWidth,
        DAILY_PAD_X * 2 + Math.max(animWealth.length - 1, 1) * DAILY_STEP_X
      )
    : 280;
  const wealthSvgHeight = isDailyWealth ? 110 : 100;
  const wealthBaselineY = isDailyWealth ? 86 : 84;
  const wealthLabelY = isDailyWealth ? 102 : 95;

  const points = animWealth.map((val, i) => {
    const x = isDailyWealth
      ? DAILY_PAD_X + i * DAILY_STEP_X
      : 24 + (i * 232) / Math.max(animWealth.length - 1, 1);
    const targetY =
      (isDailyWealth ? 76 : 74) - ((val - minW) / Math.max(maxW - minW, 0.1)) * 48;
    const staggerOffset =
      animWealth.length > 1 ? (i / (animWealth.length - 1)) * 0.18 : 0;
    const ptProgress = Math.min(Math.max((wealthReveal - staggerOffset) / 0.82, 0), 1);
    const baseAnimY = wealthBaselineY - 2;
    const y = baseAnimY - (baseAnimY - targetY) * ptProgress;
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
      ? `${linePath} L ${points[points.length - 1].x} ${wealthBaselineY} L ${points[0].x} ${wealthBaselineY} Z`
      : '';

  const DAILY_BAR_PAD_X = 8;
  const DAILY_BAR_STEP = 30;
  const spendingCanvasWidth = isDailySpending
    ? Math.max(chartAreaWidth, DAILY_BAR_PAD_X * 2 + spendingLabels.length * DAILY_BAR_STEP)
    : chartAreaWidth;

  const formatDailyPointLabel = (
    dayStr: string,
    includeYear: boolean,
    isDaily: boolean
  ): string => {
    if (!isDaily || !/^\d+$/.test(dayStr)) return dayStr;
    const dayPad = dayStr.padStart(2, '0');
    const periodMatch = String(period).match(/^(\d{4})-(\d{1,2})$/);
    if (periodMatch) {
      const mm = periodMatch[2].padStart(2, '0');
      return includeYear ? `${dayPad}/${mm}/${periodMatch[1]}` : `${dayPad}/${mm}`;
    }
    const labelMatch = String(meta.label).match(/(\d{1,2})\/(\d{4})/);
    if (labelMatch) {
      const mm = labelMatch[1].padStart(2, '0');
      return includeYear ? `${dayPad}/${mm}/${labelMatch[2]}` : `${dayPad}/${mm}`;
    }
    return `Ngày ${dayStr}`;
  };

  const activeModeLabels = mode === 'wealth' ? wealthLabels : spendingLabels;
  const isActiveModeDaily = mode === 'wealth' ? isDailyWealth : isDailySpending;
  const totalMonthNet =
    animInflow.reduce((sum, v) => sum + (v || 0), 0) -
    animOutflow.reduce((sum, v) => sum + (v || 0), 0);
  const hasSelectedPoint =
    selectedIdx !== null && selectedIdx >= 0 && selectedIdx < activeModeLabels.length;
  const activeNet =
    mode === 'spending' && hasSelectedPoint
      ? (animInflow[selectedIdx] ?? 0) - (animOutflow[selectedIdx] ?? 0)
      : totalMonthNet;
  const fallbackSpendingIdx = Math.min(defaultSpendingIdx, Math.max(animInflow.length - 1, 0));
  const fallbackWealthIdx = Math.min(defaultWealthIdx, Math.max(animWealth.length - 1, 0));
  const activeWealthIdx =
    mode === 'wealth' && hasSelectedPoint ? selectedIdx : fallbackWealthIdx;
  const activeWealthVal = animWealth[activeWealthIdx] ?? 0;

  useEffect(() => {
    if (mode !== 'spending' || !isDailySpending || chartAreaWidth <= 0) return;
    const targetX = DAILY_BAR_PAD_X + (fallbackSpendingIdx + 0.5) * DAILY_BAR_STEP;
    const maxScroll = Math.max(spendingCanvasWidth - chartAreaWidth, 0);
    const offset = Math.max(0, Math.min(maxScroll, targetX - chartAreaWidth * 0.55));
    const timer = setTimeout(() => {
      spendingScrollRef.current?.scrollTo?.({ x: offset, animated: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [
    mode,
    isDailySpending,
    period,
    fallbackSpendingIdx,
    chartAreaWidth,
    spendingCanvasWidth,
  ]);

  useEffect(() => {
    if (mode !== 'wealth' || !isDailyWealth || chartAreaWidth <= 0) return;
    const targetX = DAILY_PAD_X + fallbackWealthIdx * DAILY_STEP_X;
    const maxScroll = Math.max(wealthSvgWidth - chartAreaWidth, 0);
    const offset = Math.max(0, Math.min(maxScroll, targetX - chartAreaWidth * 0.55));
    const timer = setTimeout(() => {
      wealthScrollRef.current?.scrollTo?.({ x: offset, animated: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [
    mode,
    isDailyWealth,
    period,
    fallbackWealthIdx,
    chartAreaWidth,
    wealthSvgWidth,
  ]);

  const subtitleSuffix = hasSelectedPoint
    ? formatDailyPointLabel(activeModeLabels[selectedIdx] || '', true, isActiveModeDaily) ||
      meta.label
    : meta.label;
  const selectedTooltipDateLabel = hasSelectedPoint
    ? formatDailyPointLabel(activeModeLabels[selectedIdx] || '', false, isActiveModeDaily)
    : '';
  const selectedPointInVnd =
    mode === 'spending' && hasSelectedPoint
      ? Math.round((animInflow[selectedIdx] ?? 0) * 1_000_000)
      : 0;
  const selectedPointOutVnd =
    mode === 'spending' && hasSelectedPoint
      ? Math.round((animOutflow[selectedIdx] ?? 0) * 1_000_000)
      : 0;
  const selectedWealthVnd = Math.round(activeWealthVal * 1_000_000);
  const tooltipContainerWidth =
    mode === 'wealth'
      ? isDailyWealth
        ? wealthSvgWidth
        : chartAreaWidth
      : isDailySpending
      ? spendingCanvasWidth
      : chartAreaWidth;
  const tooltipAnchorX =
    hasSelectedPoint && activeModeLabels.length > 1
      ? mode === 'wealth'
        ? isDailyWealth
          ? points[selectedIdx]?.x ?? DAILY_PAD_X
          : ((points[selectedIdx]?.x ?? 24) / 280) * chartAreaWidth
        : isDailySpending
        ? DAILY_BAR_PAD_X + (selectedIdx + 0.5) * DAILY_BAR_STEP
        : ((selectedIdx + 0.5) / spendingLabels.length) * chartAreaWidth
      : tooltipContainerWidth / 2;
  const clampedTooltipLeft = Math.max(
    0,
    Math.min(
      Math.max(tooltipContainerWidth - tooltipWidth, 0),
      tooltipAnchorX - tooltipWidth / 2
    )
  );

  return (
    <View style={[styles.panelCard, elevated && SHADOWS.glassCard]}>
      <View style={styles.chartHeader}>
        <View style={styles.chartHeaderLeft}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.84}
            style={styles.chartSubtitle}
          >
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
                <Text
                  numberOfLines={1}
                  style={[styles.modeBtnText, active && styles.modeBtnTextActive]}
                >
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
      {hasSelectedPoint && !isActiveModeDaily && (
        <View style={styles.tooltipAnchorRow}>
          <View
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - tooltipWidth) > 2) setTooltipWidth(w);
            }}
            style={[styles.floatingTooltip, { left: clampedTooltipLeft }]}
          >
            <Text style={styles.floatingTooltipDate}>{selectedTooltipDateLabel}</Text>
            <Text style={styles.floatingTooltipVal} numberOfLines={1}>
              {mode === 'spending'
                ? `+${formatCompactVnd(selectedPointInVnd)} • -${formatCompactVnd(selectedPointOutVnd)}`
                : `${fmtVND(selectedWealthVnd)} ₫`}
            </Text>
          </View>
        </View>
      )}
      {mode === 'spending' ? (
        isDailySpending ? (
          <View style={{ marginTop: 6 }}>
            <ScrollView
              ref={spendingScrollRef}
              horizontal
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ width: spendingCanvasWidth }}
            >
              <View style={{ width: spendingCanvasWidth }}>
                {hasSelectedPoint && (
                  <View style={styles.tooltipAnchorRow}>
                    <View
                      onLayout={(e) => {
                        const w = e.nativeEvent.layout.width;
                        if (w > 0 && Math.abs(w - tooltipWidth) > 2) setTooltipWidth(w);
                      }}
                      style={[styles.floatingTooltip, { left: clampedTooltipLeft }]}
                    >
                      <Text style={styles.floatingTooltipDate}>{selectedTooltipDateLabel}</Text>
                      <Text style={styles.floatingTooltipVal} numberOfLines={1}>
                        {`+${formatCompactVnd(selectedPointInVnd)} • -${formatCompactVnd(selectedPointOutVnd)}`}
                      </Text>
                    </View>
                  </View>
                )}
                <View
                  style={[
                    styles.barsArea,
                    {
                      width: spendingCanvasWidth,
                      paddingHorizontal: DAILY_BAR_PAD_X,
                      gap: 0,
                      justifyContent: 'flex-start',
                    },
                  ]}
                >
                  <View pointerEvents="none" style={styles.gridLines}>
                    <View style={styles.gridLine} />
                    <View style={styles.gridLine} />
                  </View>
                  {spendingLabels.map((lbl, idx) => {
                    const rawIn = animInflow[idx] || 0;
                    const rawOut = animOutflow[idx] || 0;
                    const inH =
                      rawIn > 0 ? Math.min(60, Math.max((rawIn / maxBar) * 60, 7)) : 4;
                    const outH =
                      rawOut > 0 ? Math.min(60, Math.max((rawOut / maxBar) * 60, 7)) : 4;
                    const isSelected = selectedIdx === idx;
                    const isDefaultDay = !hasSelectedPoint && idx === fallbackSpendingIdx;
                    return (
                      <Pressable
                        key={`${lbl}-${idx}`}
                        onPress={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                        style={[
                          styles.dailyBarGroup,
                          { width: DAILY_BAR_STEP },
                          isSelected && styles.barGroupSelected,
                        ]}
                      >
                        {isSelected && (
                          <View pointerEvents="none" style={styles.barSelectedGuide} />
                        )}
                        <View style={styles.dailyBarPair}>
                          <View
                            style={[
                              styles.dailyBarIn,
                              { height: inH, opacity: rawIn > 0 ? 1 : 0.28 },
                            ]}
                          />
                          <View
                            style={[
                              styles.dailyBarOut,
                              { height: outH, opacity: rawOut > 0 ? 1 : 0.28 },
                            ]}
                          />
                        </View>
                        <Text
                          style={[
                            styles.barLabel,
                            (isSelected || isDefaultDay) && styles.barLabelSelected,
                          ]}
                        >
                          {lbl}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </ScrollView>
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
          <View style={{ marginTop: hasSelectedPoint ? 4 : 12 }}>
            <View style={styles.barsArea}>
              <View pointerEvents="none" style={styles.gridLines}>
                <View style={styles.gridLine} />
                <View style={styles.gridLine} />
              </View>
              {spendingLabels.map((lbl, idx) => {
                const inH = Math.min(60, Math.max(((animInflow[idx] || 0) / maxBar) * 60, 6));
                const outH = Math.min(60, Math.max(((animOutflow[idx] || 0) / maxBar) * 60, 6));
                const isSelected = selectedIdx === idx;
                return (
                  <Pressable
                    key={`${lbl}-${idx}`}
                    onPress={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                    style={[styles.barGroup, isSelected && styles.barGroupSelected]}
                  >
                    {isSelected && <View pointerEvents="none" style={styles.barSelectedGuide} />}
                    <View style={styles.barPair}>
                      <View style={[styles.barIn, { height: inH }]} />
                      <View style={[styles.barOut, { height: outH }]} />
                    </View>
                    <Text style={[styles.barLabel, isSelected && styles.barLabelSelected]}>
                      {lbl}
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
        )
      ) : isDailyWealth ? (
        <View style={{ marginTop: 6 }}>
          <ScrollView
            ref={wealthScrollRef}
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ width: wealthSvgWidth }}
          >
            <View style={{ width: wealthSvgWidth }}>
              {hasSelectedPoint && (
                <View style={styles.tooltipAnchorRow}>
                  <View
                    onLayout={(e) => {
                      const w = e.nativeEvent.layout.width;
                      if (w > 0 && Math.abs(w - tooltipWidth) > 2) setTooltipWidth(w);
                    }}
                    style={[styles.floatingTooltip, { left: clampedTooltipLeft }]}
                  >
                    <Text style={styles.floatingTooltipDate}>{selectedTooltipDateLabel}</Text>
                    <Text style={styles.floatingTooltipVal} numberOfLines={1}>
                      {`${fmtVND(selectedWealthVnd)} ₫`}
                    </Text>
                  </View>
                </View>
              )}
              <Svg
                width={wealthSvgWidth}
                height={wealthSvgHeight}
                viewBox={`0 0 ${wealthSvgWidth} ${wealthSvgHeight}`}
              >
                <Defs>
                  <LinearGradient id="wealthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={COLORS.plumSoft} stopOpacity="0.22" />
                    <Stop offset="100%" stopColor={COLORS.plumSoft} stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Line
                  x1={12}
                  y1={22}
                  x2={wealthSvgWidth - 12}
                  y2={22}
                  stroke={COLORS.plumTint}
                  strokeDasharray="3 3"
                />
                <Line
                  x1={12}
                  y1={54}
                  x2={wealthSvgWidth - 12}
                  y2={54}
                  stroke={COLORS.plumTint}
                  strokeDasharray="3 3"
                />
                {!!areaPath && <Path d={areaPath} fill="url(#wealthAreaGrad)" />}
                {!!linePath && (
                  <Path
                    d={linePath}
                    fill="none"
                    stroke={COLORS.plumDark}
                    strokeWidth={2.25}
                    strokeLinecap="round"
                  />
                )}
                {points[activeWealthIdx] && (
                  <Line
                    x1={points[activeWealthIdx].x}
                    y1={points[activeWealthIdx].y}
                    x2={points[activeWealthIdx].x}
                    y2={wealthBaselineY}
                    stroke={COLORS.plumAccent}
                    strokeWidth={1.25}
                    strokeDasharray="3 3"
                  />
                )}
                {points.map((pt, idx) => {
                  const isSelectedPt = activeWealthIdx === idx;
                  return (
                    <G
                      key={idx}
                      onPress={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                    >
                      <Circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                      {isSelectedPt && (
                        <Circle
                          cx={pt.x}
                          cy={pt.y}
                          r={8.5}
                          fill={COLORS.plumSoft}
                          fillOpacity={0.22}
                        />
                      )}
                      <Circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelectedPt ? 5 : 3.3}
                        fill={isSelectedPt ? COLORS.plumDark : COLORS.white}
                        stroke={isSelectedPt ? COLORS.white : COLORS.plumDark}
                        strokeWidth={2}
                      />
                      <SvgText
                        x={pt.x}
                        y={wealthLabelY}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={isSelectedPt ? '700' : '500'}
                        fill={isSelectedPt ? COLORS.plumDark : COLORS.textMuted}
                      >
                        {wealthLabels[idx]}
                      </SvgText>
                    </G>
                  );
                })}
              </Svg>
            </View>
          </ScrollView>
        </View>
      ) : (
        <View style={{ marginTop: hasSelectedPoint ? 2 : 8 }}>
          <Svg width="100%" height={102} viewBox="0 0 280 100">
            <Defs>
              <LinearGradient id="wealthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={COLORS.plumSoft} stopOpacity="0.22" />
                <Stop offset="100%" stopColor={COLORS.plumSoft} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Line
              x1={16}
              y1={22}
              x2={264}
              y2={22}
              stroke={COLORS.plumTint}
              strokeDasharray="3 3"
            />
            <Line
              x1={16}
              y1={52}
              x2={264}
              y2={52}
              stroke={COLORS.plumTint}
              strokeDasharray="3 3"
            />
            {!!areaPath && <Path d={areaPath} fill="url(#wealthAreaGrad)" />}
            {!!linePath && (
              <Path
                d={linePath}
                fill="none"
                stroke={COLORS.plumDark}
                strokeWidth={2.25}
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
              return (
                <G
                  key={idx}
                  onPress={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                >
                  <Circle cx={pt.x} cy={pt.y} r={16} fill="transparent" />
                  {isSelectedPt && (
                    <Circle
                      cx={pt.x}
                      cy={pt.y}
                      r={8.5}
                      fill={COLORS.plumSoft}
                      fillOpacity={0.22}
                    />
                  )}
                  <Circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelectedPt ? 5 : 3.2}
                    fill={isSelectedPt ? COLORS.plumDark : COLORS.white}
                    stroke={isSelectedPt ? COLORS.white : COLORS.plumDark}
                    strokeWidth={2}
                  />
                  <SvgText
                    x={pt.x}
                    y={95}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight={isSelectedPt ? '700' : '500'}
                    fill={isSelectedPt ? COLORS.plumDark : COLORS.textMuted}
                  >
                    {wealthLabels[idx]}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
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
    borderRadius: RADIUS.pill,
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
  chartHeaderLeft: {
    flex: 1,
    minWidth: 0,
  },
  chartSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  modeSwitch: {
    padding: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(45, 34, 53, 0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  modeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  modeBtnActive: {
    backgroundColor: COLORS.plumDark,
  },
  modeBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modeBtnTextActive: {
    color: COLORS.white,
  },
  barsArea: {
    height: 112,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingHorizontal: 4,
    paddingTop: 14,
    paddingBottom: 2,
    position: 'relative',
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
  dailyBarGroup: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    position: 'relative',
  },
  dailyBarPair: {
    height: 62,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2.5,
  },
  dailyBarIn: {
    width: 6.5,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: COLORS.green,
  },
  dailyBarOut: {
    width: 6.5,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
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

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, TrendingUp } from 'lucide-react-native';
import { netWorthApi, NetWorthPoint } from '../api/networth';
import { COLORS, fmtVND, RADIUS, SHADOWS } from '../constants/theme';
import { useAuthStore } from '../store/useAuthStore';
import { formatBalanceValue } from '../utils/balanceMask';
import { MoneyFigure } from './MoneyFigure';
import { TactilePressable } from './Motion';

interface Props {
  token?: string;
  /** Đổi giá trị để tải lại (vd: sau khi nạp tiền hoặc pull-to-refresh) */
  refreshKey?: number;
  /** Số dư tài sản hiện tại để hiển thị tóm tắt khi chưa có lịch sử snapshot */
  fallbackAssets?: number;
  /** 'glass' cho dải thẻ kéo ngang trên đầu HomeScreen, 'sheet' cho danh sách dọc */
  variant?: 'glass' | 'sheet';
  elevated?: boolean;
  /** Bấm thẻ để mở chi tiết Tài sản ròng trong Phân tích chi tiêu */
  onPress?: () => void;
}

/**
 * Thẻ xu hướng tài sản ròng 6 tháng gần nhất (dữ liệu từ snapshot cuối tháng).
 */
export default function NetWorthCard({
  token,
  refreshKey,
  fallbackAssets,
  variant = 'sheet',
  elevated = true,
  onPress,
}: Props) {
  const privacyHideBalances = useAuthStore((st) => st.privacyHideBalances);
  const [points, setPoints] = useState<NetWorthPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await netWorthApi.snapshot(token);
        const trend = await netWorthApi.getTrend(token, 6);
        if (!cancelled) setPoints(Array.isArray(trend) ? trend : []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, refreshKey]);

  const isGlass = variant === 'glass';
  const cardStyle = [
    isGlass ? styles.glassCard : styles.card,
    isGlass && Platform.OS !== 'android' && elevated && SHADOWS.glassCard,
  ];
  const Container: React.ComponentType<any> = onPress ? TactilePressable : View;
  const containerProps = onPress
    ? { onPress, style: cardStyle, accessibilityRole: 'button' as const }
    : { style: cardStyle };

  if (loading && points.length === 0) {
    return (
      <Container {...containerProps}>
        <View style={styles.headerRow}>
          <View style={styles.labelRow}>
            <TrendingUp size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
            <Text style={styles.title}>Tài sản ròng</Text>
          </View>
          <View style={styles.trendPill}>
            <Text style={styles.trendPillText}>6 tháng</Text>
          </View>
        </View>
        <View style={styles.stateBox}>
          <ActivityIndicator size="small" color={COLORS.plumAccent} />
          <Text style={styles.stateText}>Đang tổng hợp...</Text>
        </View>
      </Container>
    );
  }

  if (!points.length) {
    return (
      <Container {...containerProps}>
        <View>
          <View style={styles.headerRow}>
            <View style={styles.labelRow}>
              <TrendingUp size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
              <Text style={styles.title}>Tài sản ròng</Text>
            </View>
            <View style={styles.trendPill}>
              <Text style={styles.trendPillText}>6 tháng</Text>
            </View>
          </View>
          {typeof fallbackAssets === 'number' ? (
            <>
              <View style={{ marginTop: 10 }}>
                <MoneyFigure
                  value={formatBalanceValue(fallbackAssets, privacyHideBalances)}
                  unit="₫"
                  fontSize={isGlass ? 21 : 22}
                />
              </View>
              <Text style={styles.subCompact} numberOfLines={2}>
                Tổng tài sản khả dụng hiện tại
              </Text>
            </>
          ) : (
            <Text style={styles.emptySub}>Chưa có snapshot 6 tháng</Text>
          )}
        </View>
        {isGlass && onPress && (
          <View style={styles.glassFooter}>
            <View style={styles.linkRow}>
              <Text style={styles.linkText}>Phân tích</Text>
              <ChevronRight size={13} color={COLORS.plumDark} />
            </View>
          </View>
        )}
      </Container>
    );
  }

  const max = Math.max(...points.map((p) => Math.abs(p.netWorth)), 1);
  const last = points[points.length - 1];
  const isNegative = last.netWorth < 0;

  return (
    <Container {...containerProps}>
      <View>
        <View style={styles.headerRow}>
          <View style={styles.labelRow}>
            <TrendingUp size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
            <Text style={styles.title}>Tài sản ròng</Text>
          </View>
          <View style={styles.trendPill}>
            <Text style={styles.trendPillText}>{points.length} tháng</Text>
          </View>
        </View>

        <View style={{ marginTop: isGlass ? 10 : 4 }}>
          <MoneyFigure
            sign={isNegative && !privacyHideBalances ? '-' : undefined}
            value={formatBalanceValue(last.netWorth, privacyHideBalances)}
            unit="₫"
            fontSize={isGlass ? 21 : 22}
            color={isNegative ? COLORS.red : COLORS.plumDark}
          />
        </View>
        <Text style={styles.subCompact} numberOfLines={1}>
          TS {formatBalanceValue(last.totalAssets, privacyHideBalances)} • Nợ{' '}
          {formatBalanceValue(last.totalLiabilities, privacyHideBalances)}
        </Text>
      </View>

      {isGlass ? (
        onPress ? (
          <View style={styles.glassFooter}>
            <View style={styles.linkRow}>
              <Text style={styles.linkText}>Phân tích</Text>
              <ChevronRight size={13} color={COLORS.plumDark} />
            </View>
          </View>
        ) : null
      ) : (
        <View style={styles.bars}>
          {points.map((p, idx) => {
            const isLast = idx === points.length - 1;
            const barNeg = p.netWorth < 0;
            return (
              <View key={p.month} style={styles.barCol}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(4, (Math.abs(p.netWorth) / max) * 64),
                      backgroundColor: barNeg
                        ? COLORS.red
                        : isLast
                        ? COLORS.plumDark
                        : COLORS.plumLight,
                    },
                  ]}
                />
                <Text style={[styles.barLabel, isLast && styles.barLabelActive]}>
                  T{Number(p.month.slice(5))}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </Container>
  );
}

const styles = StyleSheet.create({
  glassCard: {
    width: 220,
    padding: 16,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.36)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.68)',
    justifyContent: 'space-between',
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' } as any)
      : null),
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  trendPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.plumTintStrong,
  },
  trendPillText: { fontSize: 10.5, fontWeight: '600', color: COLORS.plumAccent },
  subCompact: {
    fontSize: 11.5,
    color: COLORS.textSubtle,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 86,
    paddingTop: 6,
  },
  glassFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: 14,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  barCol: { alignItems: 'center', flex: 1, justifyContent: 'flex-end' },
  bar: { width: 20, borderRadius: RADIUS.xs },
  barLabel: { fontSize: 10.5, color: COLORS.textSecondary, marginTop: 5, fontWeight: '500' },
  barLabelActive: { color: COLORS.plumDark, fontWeight: '700' },
  stateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  stateText: { fontSize: 11.5, color: COLORS.textSecondary },
  emptySub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 8,
    lineHeight: 16,
  },
});

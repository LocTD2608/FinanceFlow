import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AlertTriangle, CalendarPlus, RotateCcw } from 'lucide-react-native';
import { goalApi, PendingDecisionGoal } from '../api/goal';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../constants/theme';
import { TactilePressable } from './Motion';
import { ModalSheetFrame, SurfaceCard, TactileButton } from './ui/Primitives';

interface Props {
  visible: boolean;
  goal: PendingDecisionGoal | null;
  token: string | null;
  onResolved: (goalId: string) => void;
}

const EXTENSION_DAYS = [7, 14, 30] as const;

export default function GoalOverdueDecisionModal({ visible, goal, token, onResolved }: Props) {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [submitting, setSubmitting] = useState<'extend' | 'close' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const previewDeadline = useMemo(() => {
    const d = new Date(Date.now() + selectedDays * 86400000);
    return d.toLocaleDateString('vi-VN');
  }, [selectedDays]);

  if (!goal) return null;

  const handleExtend = async () => {
    if (!token || submitting) return;
    setSubmitting('extend');
    setErrorMsg(null);
    try {
      const nextDate = new Date(Date.now() + selectedDays * 86400000).toISOString();
      await goalApi.extendGoal(token, goal._id, nextDate);
      onResolved(goal._id);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gia hạn mục tiêu thất bại.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleStopAndRefund = async () => {
    if (!token || submitting) return;
    setSubmitting('close');
    setErrorMsg(null);
    try {
      await goalApi.expireCloseGoal(token, goal._id);
      onResolved(goal._id);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Hoàn tiền và đóng mục tiêu thất bại.');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <ModalSheetFrame
      visible={visible}
      title="Mục tiêu đã hết hạn"
      subtitle="Bắt buộc chọn gia hạn tiếp hoặc hoàn 100% về ví chính"
      disableSwipeToClose
      onClose={() => {
        // Bắt buộc chọn Gia hạn tiếp hoặc Dừng gia hạn (KAN-70)
      }}
      footer={
        <View style={styles.footerActions}>
          <TactileButton
            label={`Gia hạn tiếp (+${selectedDays} ngày)`}
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting === 'extend'}
            disabled={!!submitting}
            leftIcon={<CalendarPlus size={18} color={COLORS.white} />}
            onPress={handleExtend}
          />
          <TactilePressable
            style={[styles.stopBtn, !!submitting && styles.disabledBtn]}
            onPress={handleStopAndRefund}
            disabled={!!submitting}
            accessibilityRole="button"
            accessibilityLabel="Dừng gia hạn (Hoàn 100% về ví chính)"
            accessibilityState={{ disabled: !!submitting, busy: submitting === 'close' }}
          >
            {submitting === 'close' ? (
              <ActivityIndicator color={COLORS.red} size="small" />
            ) : (
              <>
                <RotateCcw size={18} color={COLORS.red} />
                <Text style={styles.stopBtnText}>
                  Dừng gia hạn (Hoàn 100% về ví chính)
                </Text>
              </>
            )}
          </TactilePressable>
        </View>
      }
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.iconBadge}>
          <AlertTriangle size={28} color={COLORS.amber} />
        </View>

        <Text style={styles.subtitle}>
          Mục tiêu <Text style={styles.bold}>{goal.name}</Text> đã quá hạn hơn 24 giờ. Vui lòng
          chọn tiếp tục gia hạn hoặc dừng để hoàn 100% tiền về ví chính.
        </Text>

        <SurfaceCard variant="tinted" padding="md" style={styles.summaryBox}>
          <View style={styles.row}>
            <Text style={styles.label}>Đã tiết kiệm</Text>
            <Text style={[styles.value, TYPOGRAPHY.tabularNum]}>
              {(goal.currentAmount || 0).toLocaleString('vi-VN')} đ
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Mục tiêu</Text>
            <Text style={[styles.value, TYPOGRAPHY.tabularNum]}>
              {(goal.targetAmount || 0).toLocaleString('vi-VN')} đ
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Hoàn nếu dừng</Text>
            <Text style={[styles.refundValue, TYPOGRAPHY.tabularNum]}>
              {(goal.currentAmount || 0).toLocaleString('vi-VN')} đ (100% - 0 đ phí)
            </Text>
          </View>
        </SurfaceCard>

        <Text style={styles.sectionLabel}>Chọn thời gian gia hạn ({previewDeadline}):</Text>
        <View style={styles.chipRow}>
          {EXTENSION_DAYS.map((days) => {
            const active = selectedDays === days;
            return (
              <View key={days} style={styles.chipWrap}>
                <TactilePressable
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setSelectedDays(days)}
                  disabled={!!submitting}
                  accessibilityRole="button"
                  accessibilityLabel={`Gia hạn thêm ${days} ngày`}
                  accessibilityState={{ selected: active, disabled: !!submitting }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    +{days} ngày
                  </Text>
                </TactilePressable>
              </View>
            );
          })}
        </View>

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
      </ScrollView>
    </ModalSheetFrame>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: SPACING.sm,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: SPACING.md,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: SPACING.lg,
  },
  bold: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  summaryBox: {
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
    gap: SPACING.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  value: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  refundValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.green,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textBody,
    marginBottom: SPACING.sm,
  },
  chipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  chipWrap: {
    flex: 1,
  },
  chip: {
    minHeight: 44,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: COLORS.bgChip,
    borderColor: COLORS.plumAccent,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.plumDark,
    fontWeight: '700',
  },
  errorText: {
    color: COLORS.red,
    fontSize: 13,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  footerActions: {
    gap: SPACING.sm,
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  stopBtnText: {
    color: COLORS.red,
    fontWeight: '700',
    fontSize: 14,
  },
  disabledBtn: {
    opacity: 0.6,
  },
});

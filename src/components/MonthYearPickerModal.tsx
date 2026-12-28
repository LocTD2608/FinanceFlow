import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import { getCurrentMonthId } from '../utils/analyticsBuilder';

export interface ParsedMonthId {
  year: number;
  month: number; // 1..12
  id: string; // YYYY-MM
  label: string; // Tháng 12
  shortLabel: string; // T12
}

export const parseMonthId = (monthId?: string, fallbackNow: Date = new Date()): ParsedMonthId => {
  const m = /^(\d{4})-(\d{2})$/.exec(String(monthId || ''));
  const year = m ? parseInt(m[1], 10) : fallbackNow.getFullYear();
  const rawMonth = m ? parseInt(m[2], 10) : fallbackNow.getMonth() + 1;
  const month = Math.min(12, Math.max(1, Number.isFinite(rawMonth) ? rawMonth : 1));
  const id = `${year}-${String(month).padStart(2, '0')}`;
  return {
    year,
    month,
    id,
    label: `Tháng ${month}`,
    shortLabel: `T${month}`,
  };
};

export const shiftMonthId = (monthId: string, deltaMonths: number): string => {
  const { year, month } = parseMonthId(monthId);
  const d = new Date(year, month - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const getMonthsOfYear = (year: number): ParsedMonthId[] =>
  Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    return {
      year,
      month,
      id: `${year}-${String(month).padStart(2, '0')}`,
      label: `Tháng ${month}`,
      shortLabel: `T${month}`,
    };
  });

const MonthCellButton: React.FC<{
  label: string;
  accessibilityLabel: string;
  active: boolean;
  isCurrent: boolean;
  onPress: () => void;
}> = ({ label, accessibilityLabel, active, isCurrent, onPress }) => {
  const anim = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: active ? 1 : 0,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [active, anim]);

  const textScale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.05],
  });

  const underlineScaleX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.15, 1],
  });

  return (
    <Pressable
      onPress={onPress}
      style={styles.monthCell}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={{ alignItems: 'center', transform: [{ scale: textScale }] }}>
        <Text
          style={[
            styles.monthCellText,
            active && styles.monthCellTextActive,
            !active && isCurrent && styles.monthCellTextCurrent,
          ]}
        >
          {label}
        </Text>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.activeUnderline,
          {
            opacity: anim,
            transform: [{ scaleX: underlineScaleX }],
          },
        ]}
      />

      {isCurrent && !active && <View style={styles.currentDot} />}
    </Pressable>
  );
};

export const MonthYearPickerModal: React.FC<{
  visible: boolean;
  value: string; // YYYY-MM
  onSelect: (monthId: string) => void;
  onClose: () => void;
}> = ({ visible, value, onSelect, onClose }) => {
  const parsed = parseMonthId(value);
  const currentMonthId = getCurrentMonthId();
  const [viewYear, setViewYear] = useState<number>(parsed.year);
  const [selectedId, setSelectedId] = useState<string>(parsed.id);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gridAnim = useRef(new Animated.Value(1)).current;
  const gridDirRef = useRef<number>(1);

  useEffect(() => {
    if (visible) {
      const next = parseMonthId(value);
      setViewYear(next.year);
      setSelectedId(next.id);
      gridAnim.setValue(1);
    }
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [visible, value, gridAnim]);

  const changeYear = (delta: -1 | 1) => {
    gridDirRef.current = delta;
    setViewYear((y) => Math.min(2099, Math.max(2000, y + delta)));
    gridAnim.setValue(0);
    Animated.timing(gridAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const handlePickMonth = (monthId: string) => {
    setSelectedId(monthId);
    onSelect(monthId);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 180);
  };

  const months = getMonthsOfYear(viewYear);
  const showTodayAction =
    selectedId !== currentMonthId || viewYear !== parseMonthId(currentMonthId).year;

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.card, SHADOWS.aiCard]}>
          <View style={styles.headerRow}>
            <View style={styles.yearControl}>
              <Pressable
                onPress={() => changeYear(-1)}
                style={styles.yearArrowBtn}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Năm trước"
              >
                <ChevronLeft size={16} color={COLORS.textSecondary} />
              </Pressable>
              <Text style={styles.yearText}>{viewYear}</Text>
              <Pressable
                onPress={() => changeYear(1)}
                style={styles.yearArrowBtn}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Năm sau"
              >
                <ChevronRight size={16} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            {showTodayAction ? (
              <Pressable
                onPress={() => handlePickMonth(currentMonthId)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Về tháng hiện tại"
              >
                <Text style={styles.todayLink}>Tháng này</Text>
              </Pressable>
            ) : (
              <Text style={styles.subtitleText}>Chọn tháng</Text>
            )}
          </View>

          <View style={styles.divider} />

          <Animated.View
            style={[
              styles.grid,
              {
                opacity: gridAnim,
                transform: [
                  {
                    translateX: gridAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [gridDirRef.current * 14, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {months.map((m) => (
              <MonthCellButton
                key={m.id}
                label={m.label}
                accessibilityLabel={`${m.label} năm ${m.year}`}
                active={m.id === selectedId}
                isCurrent={m.id === currentMonthId}
                onPress={() => handlePickMonth(m.id)}
              />
            ))}
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 20, 30, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 316,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  yearControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  yearArrowBtn: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.plumDeep,
    fontVariant: ['tabular-nums'],
    minWidth: 44,
    textAlign: 'center',
  },
  todayLink: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  subtitleText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  divider: {
    height: 0.5,
    backgroundColor: COLORS.bgBorder,
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 6,
    justifyContent: 'space-between',
  },
  monthCell: {
    width: '32%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  monthCellText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  monthCellTextActive: {
    color: COLORS.plumDeep,
    fontWeight: '700',
  },
  monthCellTextCurrent: {
    color: COLORS.plumAccent,
    fontWeight: '600',
  },
  activeUnderline: {
    position: 'absolute',
    bottom: 5,
    width: 34,
    height: 2.5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumDark,
  },
  currentDot: {
    position: 'absolute',
    bottom: 5,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.plumAccent,
  },
});

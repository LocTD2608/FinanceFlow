import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../constants/theme';
import { TactilePressable } from './Motion';
import { ModalSheetFrame, TactileButton } from './ui/Primitives';

interface Props {
  visible: boolean;
  initialDate?: Date;
  onSelect: (date: Date) => void;
  onClose: () => void;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export default function CalendarDatePickerModal({ visible, initialDate, onSelect, onClose }: Props) {
  const base = initialDate && !Number.isNaN(initialDate.getTime()) ? initialDate : new Date();
  const [viewYear, setViewYear] = useState(base.getFullYear());
  const [viewMonth, setViewMonth] = useState(base.getMonth()); // 0..11

  useEffect(() => {
    if (visible) {
      const target = initialDate && !Number.isNaN(initialDate.getTime()) ? initialDate : new Date();
      setViewYear(target.getFullYear());
      setViewMonth(target.getMonth());
    }
  }, [visible, initialDate]);

  const cells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // Thứ 2 = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list: Array<number | null> = [];
    for (let i = 0; i < startOffset; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) list.push(d);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [viewYear, viewMonth]);

  const today = new Date();
  const isSameDay = (a: Date | undefined, y: number, m: number, d: number) =>
    !!a && a.getFullYear() === y && a.getMonth() === m && a.getDate() === d;

  const goMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <ModalSheetFrame
      visible={visible}
      title="Chọn ngày đến hạn"
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          <View style={styles.flex1}>
            <TactileButton
              label="Chọn hôm nay"
              variant="secondary"
              size="md"
              fullWidth
              onPress={() =>
                onSelect(new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0))
              }
            />
          </View>
          <View style={styles.flex1}>
            <TactileButton
              label="Đóng"
              variant="outline"
              size="md"
              fullWidth
              onPress={onClose}
            />
          </View>
        </View>
      }
    >
      <View style={styles.calendarWrap}>
        <View style={styles.navRow}>
          <TactilePressable
            minTouchTarget
            style={styles.navBtn}
            onPress={() => goMonth(-1)}
            accessibilityRole="button"
            accessibilityLabel="Tháng trước"
          >
            <ChevronLeft size={18} color={COLORS.plumDark} />
          </TactilePressable>
          <Text style={[styles.monthLabel, TYPOGRAPHY.tabularNum]}>
            Tháng {viewMonth + 1} / {viewYear}
          </Text>
          <TactilePressable
            minTouchTarget
            style={styles.navBtn}
            onPress={() => goMonth(1)}
            accessibilityRole="button"
            accessibilityLabel="Tháng sau"
          >
            <ChevronRight size={18} color={COLORS.plumDark} />
          </TactilePressable>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS.map((w) => (
            <Text key={w} style={styles.weekText}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((day, idx) => {
            if (!day) {
              return <View key={`empty-${idx}`} style={styles.cellSlot} />;
            }
            const selected = isSameDay(initialDate, viewYear, viewMonth, day);
            const isToday = isSameDay(today, viewYear, viewMonth, day);
            return (
              <View key={`d-${day}`} style={styles.cellSlot}>
                <TactilePressable
                  hitSlop={2}
                  style={[
                    styles.cellBtn,
                    isToday && styles.todayCell,
                    selected && styles.selectedCell,
                  ]}
                  onPress={() => onSelect(new Date(viewYear, viewMonth, day, 12, 0, 0))}
                  accessibilityRole="button"
                  accessibilityLabel={`Ngày ${day} tháng ${viewMonth + 1} năm ${viewYear}`}
                  accessibilityState={{ selected }}
                >
                  <Text
                    style={[
                      styles.dayText,
                      TYPOGRAPHY.tabularNum,
                      isToday && styles.todayText,
                      selected && styles.selectedText,
                    ]}
                  >
                    {day}
                  </Text>
                </TactilePressable>
              </View>
            );
          })}
        </View>
      </View>
    </ModalSheetFrame>
  );
}

const styles = StyleSheet.create({
  calendarWrap: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    paddingBottom: SPACING.xs,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  navBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: SPACING.xs,
  },
  weekText: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cellSlot: {
    width: '14.285%',
    aspectRatio: 1,
    padding: 2,
  },
  cellBtn: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
  },
  todayCell: {
    borderWidth: 1.5,
    borderColor: COLORS.plumAccent,
    backgroundColor: COLORS.bgChip,
  },
  selectedCell: {
    backgroundColor: COLORS.plumDark,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  todayText: {
    color: COLORS.plumAccent,
    fontWeight: '800',
  },
  selectedText: {
    color: COLORS.white,
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  flex1: {
    flex: 1,
  },
});

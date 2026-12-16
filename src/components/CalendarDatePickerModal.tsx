import React, { useEffect, useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { COLORS } from '../constants/theme';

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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <Text style={styles.heading}>Chọn ngày đến hạn</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.navBtn} onPress={() => goMonth(-1)}>
              <ChevronLeft size={18} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.monthLabel}>
              Tháng {viewMonth + 1} / {viewYear}
            </Text>
            <TouchableOpacity style={styles.navBtn} onPress={() => goMonth(1)}>
              <ChevronRight size={18} color="#0F172A" />
            </TouchableOpacity>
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
                return <View key={`empty-${idx}`} style={styles.cell} />;
              }
              const selected = isSameDay(initialDate, viewYear, viewMonth, day);
              const isToday = isSameDay(today, viewYear, viewMonth, day);
              return (
                <TouchableOpacity
                  key={`d-${day}`}
                  style={[
                    styles.cell,
                    isToday && styles.todayCell,
                    selected && styles.selectedCell,
                  ]}
                  onPress={() => onSelect(new Date(viewYear, viewMonth, day, 12, 0, 0))}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isToday && styles.todayText,
                      selected && styles.selectedText,
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.footerRow}>
            <TouchableOpacity
              style={styles.todayBtn}
              onPress={() => onSelect(new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0))}
            >
              <Text style={styles.todayBtnText}>Chọn hôm nay</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 4,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekText: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  todayCell: {
    borderWidth: 1,
    borderColor: COLORS.plumAccent,
  },
  selectedCell: {
    backgroundColor: COLORS.plumDark,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  todayText: {
    color: COLORS.plumAccent,
    fontWeight: '800',
  },
  selectedText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 10,
  },
  todayBtn: {
    flex: 1,
    backgroundColor: COLORS.bgChip,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  todayBtnText: {
    color: COLORS.plumDark,
    fontSize: 13,
    fontWeight: '700',
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
  },
});

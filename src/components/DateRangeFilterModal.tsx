import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';
import type { TransactionItem } from '../types/finance';

export type DateFilterTab = 'day' | 'month' | 'range';

const pad2 = (n: number) => String(n).padStart(2, '0');

export const formatDateDMY = (d: Date): string =>
  `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;

const parseDMY = (str: string): Date | null => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str.trim());
  if (!m) return null;
  const d = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
  return Number.isFinite(d.getTime()) ? d : null;
};

const toDayStartMs = (d: Date): number =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();

const toDayEndMs = (d: Date): number =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();

const resolveTxDate = (tx: TransactionItem, now: Date): Date | null => {
  if (tx.rawDate) {
    const d = new Date(tx.rawDate);
    if (Number.isFinite(d.getTime())) return d;
  }
  if (tx.group === 'Hôm nay') return now;
  if (tx.group === 'Hôm qua') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  }
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(tx.group || '');
  if (m) {
    return new Date(
      m[3] ? parseInt(m[3], 10) : now.getFullYear(),
      parseInt(m[2], 10) - 1,
      parseInt(m[1], 10)
    );
  }
  return null;
};

export const matchesTxDateFilter = (
  tx: TransactionItem,
  filterValue: string,
  now: Date = new Date()
): boolean => {
  const val = (filterValue || '').trim();
  if (!val || val === 'Tất cả') return true;

  const txDate = resolveTxDate(tx, now);
  if (!txDate) {
    if (val === 'Hôm nay') return tx.group === 'Hôm nay';
    if (val === 'Hôm qua') return tx.group === 'Hôm qua';
    return true;
  }

  if (val === 'Hôm nay') {
    return (
      txDate.getFullYear() === now.getFullYear() &&
      txDate.getMonth() === now.getMonth() &&
      txDate.getDate() === now.getDate()
    );
  }

  if (val === 'Hôm qua') {
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return (
      txDate.getFullYear() === yest.getFullYear() &&
      txDate.getMonth() === yest.getMonth() &&
      txDate.getDate() === yest.getDate()
    );
  }

  if (val === '7 ngày gần nhất') {
    return now.getTime() - txDate.getTime() <= 7 * 24 * 3600 * 1000 && txDate.getTime() <= toDayEndMs(now);
  }

  if (val === '30 ngày gần nhất') {
    return now.getTime() - txDate.getTime() <= 30 * 24 * 3600 * 1000 && txDate.getTime() <= toDayEndMs(now);
  }

  const singleDayMatch = /^Ngày\s+(\d{1,2}\/\d{1,2}\/\d{4})$/.exec(val);
  if (singleDayMatch) {
    const target = parseDMY(singleDayMatch[1]);
    if (!target) return true;
    return (
      txDate.getFullYear() === target.getFullYear() &&
      txDate.getMonth() === target.getMonth() &&
      txDate.getDate() === target.getDate()
    );
  }

  const monthMatch = /^Tháng\s+(\d{1,2})\/(\d{4})$/.exec(val);
  if (monthMatch) {
    return (
      txDate.getMonth() + 1 === parseInt(monthMatch[1], 10) &&
      txDate.getFullYear() === parseInt(monthMatch[2], 10)
    );
  }

  const rangeMatch = /^(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})$/.exec(val);
  if (rangeMatch) {
    const start = parseDMY(rangeMatch[1]);
    const end = parseDMY(rangeMatch[2]);
    if (!start || !end) return true;
    const minMs = Math.min(toDayStartMs(start), toDayStartMs(end));
    const maxMs = Math.max(toDayEndMs(start), toDayEndMs(end));
    const ts = txDate.getTime();
    return ts >= minMs && ts <= maxMs;
  }

  return true;
};

export const formatTxDateFilterLabel = (
  filterValue: string,
  now: Date = new Date()
): string => {
  const val = (filterValue || '').trim();
  if (!val || val === 'Tất cả') return 'Tất cả';
  if (val === 'Hôm nay') return `Hôm nay • ${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}`;
  if (val === 'Hôm qua') {
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return `Hôm qua • ${pad2(y.getDate())}/${pad2(y.getMonth() + 1)}`;
  }
  const singleDayMatch = /^Ngày\s+(\d{1,2}\/\d{1,2}\/\d{4})$/.exec(val);
  if (singleDayMatch) return singleDayMatch[1];

  const rangeMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(val);
  if (rangeMatch) {
    const [, d1, m1, y1, d2, m2, y2] = rangeMatch;
    if (y1 === y2) return `${d1}/${m1} – ${d2}/${m2}/${y2}`;
    return `${d1}/${m1}/${y1.slice(-2)} – ${d2}/${m2}/${y2.slice(-2)}`;
  }
  return val;
};

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const detectInitialTab = (value: string): DateFilterTab => {
  const v = (value || '').trim();
  if (/^Tháng\s+\d{1,2}\/\d{4}$/.test(v)) return 'month';
  if (/^\d{1,2}\/\d{1,2}\/\d{4}\s*-\s*\d{1,2}\/\d{1,2}\/\d{4}$/.test(v) || v === '7 ngày gần nhất' || v === '30 ngày gần nhất') {
    return 'range';
  }
  return 'day';
};

export const DateRangeFilterModal: React.FC<{
  visible: boolean;
  value: string;
  onSelect: (nextValue: string) => void;
  onClose: () => void;
}> = ({ visible, value, onSelect, onClose }) => {
  const now = useMemo(() => new Date(), []);
  const [tab, setTab] = useState<DateFilterTab>(() => detectInitialTab(value));
  const [viewYear, setViewYear] = useState<number>(now.getFullYear());
  const [viewMonthIdx, setViewMonthIdx] = useState<number>(now.getMonth()); // 0..11
  const [rangeStart, setRangeStart] = useState<Date | null>(null);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(null);
  const [tabRowWidth, setTabRowWidth] = useState<number>(300);

  const tabOrder: DateFilterTab[] = ['day', 'month', 'range'];
  const tabIndex = Math.max(0, tabOrder.indexOf(tab));

  const cardAnim = useRef(new Animated.Value(0)).current;
  const tabIndicatorAnim = useRef(new Animated.Value(tabIndex)).current;
  const tabContentAnim = useRef(new Animated.Value(1)).current;
  const tabDirRef = useRef<number>(1);
  const gridAnim = useRef(new Animated.Value(1)).current;
  const gridDirRef = useRef<number>(1);

  useEffect(() => {
    if (!visible) return;
    const nextTab = detectInitialTab(value);
    const nextIdx = Math.max(0, tabOrder.indexOf(nextTab));
    setTab(nextTab);
    tabIndicatorAnim.setValue(nextIdx);
    tabContentAnim.setValue(1);
    gridAnim.setValue(1);

    cardAnim.setValue(0);
    Animated.spring(cardAnim, {
      toValue: 1,
      tension: 110,
      friction: 14,
      useNativeDriver: true,
    }).start();

    const monthM = /^Tháng\s+(\d{1,2})\/(\d{4})$/.exec(value || '');
    const dayM = /^Ngày\s+(\d{1,2}\/\d{1,2}\/\d{4})$/.exec(value || '');
    const rangeM = /^(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})$/.exec(value || '');

    if (monthM) {
      setViewMonthIdx(parseInt(monthM[1], 10) - 1);
      setViewYear(parseInt(monthM[2], 10));
      setRangeStart(null);
      setRangeEnd(null);
    } else if (dayM) {
      const parsed = parseDMY(dayM[1]);
      if (parsed) {
        setViewMonthIdx(parsed.getMonth());
        setViewYear(parsed.getFullYear());
      }
      setRangeStart(null);
      setRangeEnd(null);
    } else if (rangeM) {
      const s = parseDMY(rangeM[1]);
      const e = parseDMY(rangeM[2]);
      setRangeStart(s);
      setRangeEnd(e);
      if (s) {
        setViewMonthIdx(s.getMonth());
        setViewYear(s.getFullYear());
      }
    } else {
      setViewYear(now.getFullYear());
      setViewMonthIdx(now.getMonth());
      setRangeStart(null);
      setRangeEnd(null);
    }
  }, [visible, value, now, cardAnim, tabIndicatorAnim, tabContentAnim, gridAnim]);

  const handleSwitchTab = (nextTab: DateFilterTab) => {
    if (nextTab === tab) return;
    const prevIdx = Math.max(0, tabOrder.indexOf(tab));
    const nextIdx = Math.max(0, tabOrder.indexOf(nextTab));
    tabDirRef.current = nextIdx > prevIdx ? 1 : -1;
    setTab(nextTab);

    Animated.spring(tabIndicatorAnim, {
      toValue: nextIdx,
      tension: 120,
      friction: 15,
      useNativeDriver: true,
    }).start();

    tabContentAnim.setValue(0);
    Animated.timing(tabContentAnim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const triggerGridSlide = (delta: -1 | 1) => {
    gridDirRef.current = delta;
    gridAnim.setValue(0);
    Animated.timing(gridAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonthIdx, 1);
    const totalDays = new Date(viewYear, viewMonthIdx + 1, 0).getDate();
    // Monday = 0 .. Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<Date | null> = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(new Date(viewYear, viewMonthIdx, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonthIdx]);

  const activeSingleDayMs = useMemo(() => {
    if (value === 'Hôm nay') return toDayStartMs(now);
    if (value === 'Hôm qua') {
      return toDayStartMs(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    }
    const dayM = /^Ngày\s+(\d{1,2}\/\d{1,2}\/\d{4})$/.exec(value || '');
    if (dayM) {
      const d = parseDMY(dayM[1]);
      return d ? toDayStartMs(d) : null;
    }
    return null;
  }, [value, now]);

  const todayMs = toDayStartMs(now);

  const stepCalendarMonth = (delta: -1 | 1) => {
    const d = new Date(viewYear, viewMonthIdx + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonthIdx(d.getMonth());
    triggerGridSlide(delta);
  };

  const stepPickerYear = (delta: -1 | 1) => {
    setViewYear((y) => Math.min(2099, Math.max(2000, y + delta)));
    triggerGridSlide(delta);
  };

  const handlePressCalendarDay = (day: Date) => {
    if (tab === 'day') {
      const ms = toDayStartMs(day);
      if (ms === todayMs) {
        onSelect('Hôm nay');
      } else {
        onSelect(`Ngày ${formatDateDMY(day)}`);
      }
      onClose();
      return;
    }

    // Range mode
    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(day);
      setRangeEnd(null);
    } else {
      const startMs = toDayStartMs(rangeStart);
      const pickedMs = toDayStartMs(day);
      if (pickedMs < startMs) {
        setRangeEnd(rangeStart);
        setRangeStart(day);
      } else {
        setRangeEnd(day);
      }
    }
  };

  const handleApplyRange = () => {
    if (!rangeStart) return;
    const end = rangeEnd || rangeStart;
    if (toDayStartMs(rangeStart) === toDayStartMs(end)) {
      onSelect(`Ngày ${formatDateDMY(rangeStart)}`);
    } else {
      onSelect(`${formatDateDMY(rangeStart)} - ${formatDateDMY(end)}`);
    }
    onClose();
  };

  const tabSlotW = tabRowWidth / 3;
  const indicatorTranslateX = tabIndicatorAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [
      tabSlotW * 0 + (tabSlotW - 32) / 2,
      tabSlotW * 1 + (tabSlotW - 32) / 2,
      tabSlotW * 2 + (tabSlotW - 32) / 2,
    ],
  });

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View
          style={[
            styles.card,
            SHADOWS.aiCard,
            {
              opacity: cardAnim,
              transform: [
                {
                  scale: cardAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.95, 1],
                  }),
                },
                {
                  translateY: cardAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {/* 3 Clean Animated Underline Tabs */}
          <View
            style={styles.tabRow}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - tabRowWidth) > 2) setTabRowWidth(w);
            }}
          >
            {(
              [
                { id: 'day', label: 'Theo ngày' },
                { id: 'month', label: 'Theo tháng' },
                { id: 'range', label: 'Khoảng ngày' },
              ] as Array<{ id: DateFilterTab; label: string }>
            ).map((t) => {
              const active = tab === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => handleSwitchTab(t.id)}
                  style={styles.tabBtn}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
                </Pressable>
              );
            })}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.tabUnderlineSliding,
                { transform: [{ translateX: indicatorTranslateX }] },
              ]}
            />
          </View>

          <View style={styles.divider} />

          <Animated.View
            style={{
              opacity: tabContentAnim,
              transform: [
                {
                  translateX: tabContentAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [tabDirRef.current * 22, 0],
                  }),
                },
                {
                  scale: tabContentAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.985, 1],
                  }),
                },
              ],
            }}
          >
          {/* Month Mode */}
          {tab === 'month' ? (
            <View style={{ gap: 10 }}>
              <View style={styles.navHeader}>
                <View style={styles.navGroup}>
                  <Pressable
                    onPress={() => stepPickerYear(-1)}
                    hitSlop={8}
                    style={styles.navArrow}
                  >
                    <ChevronLeft size={16} color={COLORS.textSecondary} />
                  </Pressable>
                  <Text style={styles.navTitle}>{viewYear}</Text>
                  <Pressable
                    onPress={() => stepPickerYear(1)}
                    hitSlop={8}
                    style={styles.navArrow}
                  >
                    <ChevronRight size={16} color={COLORS.textSecondary} />
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => {
                    onSelect('Tất cả');
                    onClose();
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.quickLink}>Tất cả</Text>
                </Pressable>
              </View>

              <Animated.View
                style={[
                  styles.monthGrid,
                  {
                    opacity: gridAnim,
                    transform: [
                      {
                        translateX: gridAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [gridDirRef.current * 18, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                {Array.from({ length: 12 }, (_, idx) => {
                  const mNum = idx + 1;
                  const labelStr = `Tháng ${mNum}/${viewYear}`;
                  const active = value === labelStr;
                  const isCurrent =
                    viewYear === now.getFullYear() && idx === now.getMonth();
                  return (
                    <Pressable
                      key={mNum}
                      onPress={() => {
                        onSelect(labelStr);
                        onClose();
                      }}
                      style={styles.monthCell}
                    >
                      <Text
                        style={[
                          styles.monthCellText,
                          active && styles.monthCellTextActive,
                          !active && isCurrent && styles.monthCellTextCurrent,
                        ]}
                      >
                        Tháng {mNum}
                      </Text>
                      {active && <View style={styles.activeUnderline} />}
                      {isCurrent && !active && <View style={styles.currentDot} />}
                    </Pressable>
                  );
                })}
              </Animated.View>
            </View>
          ) : (
            /* Day & Range Calendar Mode */
            <View style={{ gap: 10 }}>
              <View style={styles.navHeader}>
                <View style={styles.navGroup}>
                  <Pressable
                    onPress={() => stepCalendarMonth(-1)}
                    hitSlop={8}
                    style={styles.navArrow}
                  >
                    <ChevronLeft size={16} color={COLORS.textSecondary} />
                  </Pressable>
                  <Text style={styles.navTitle}>
                    Tháng {viewMonthIdx + 1}, {viewYear}
                  </Text>
                  <Pressable
                    onPress={() => stepCalendarMonth(1)}
                    hitSlop={8}
                    style={styles.navArrow}
                  >
                    <ChevronRight size={16} color={COLORS.textSecondary} />
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => {
                    onSelect('Tất cả');
                    onClose();
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.quickLink}>Tất cả</Text>
                </Pressable>
              </View>

              <View style={styles.weekdayRow}>
                {WEEKDAYS.map((wd) => (
                  <Text key={wd} style={styles.weekdayText}>
                    {wd}
                  </Text>
                ))}
              </View>

              <Animated.View
                style={[
                  styles.calendarGrid,
                  {
                    opacity: gridAnim,
                    transform: [
                      {
                        translateX: gridAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [gridDirRef.current * 18, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return <View key={`empty-${idx}`} style={styles.dayCell} />;
                  }
                  const ms = toDayStartMs(cell);
                  const isToday = ms === todayMs;
                  const isSingleSelected = tab === 'day' && activeSingleDayMs === ms;
                  const startMs = rangeStart ? toDayStartMs(rangeStart) : null;
                  const endMs = rangeEnd ? toDayStartMs(rangeEnd) : null;
                  const isRangeEdge =
                    tab === 'range' && (ms === startMs || ms === endMs);
                  const isInRange =
                    tab === 'range' &&
                    startMs !== null &&
                    endMs !== null &&
                    ms > startMs &&
                    ms < endMs;

                  return (
                    <Pressable
                      key={ms}
                      onPress={() => handlePressCalendarDay(cell)}
                      style={[
                        styles.dayCell,
                        isInRange && styles.dayCellInRange,
                      ]}
                    >
                      <View
                        style={[
                          styles.dayCircle,
                          (isSingleSelected || isRangeEdge) && styles.dayCircleSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            isToday && !(isSingleSelected || isRangeEdge) && styles.dayTextToday,
                            (isSingleSelected || isRangeEdge) && styles.dayTextSelected,
                          ]}
                        >
                          {cell.getDate()}
                        </Text>
                      </View>
                      {isToday && !(isSingleSelected || isRangeEdge) && (
                        <View style={styles.todayMiniDot} />
                      )}
                    </Pressable>
                  );
                })}
              </Animated.View>

              {/* Footer quick links / apply */}
              <View style={styles.footerRow}>
                {tab === 'day' ? (
                  <>
                    <Pressable
                      onPress={() => {
                        onSelect('Hôm nay');
                        onClose();
                      }}
                      hitSlop={8}
                    >
                      <Text style={styles.footerActionLink}>Hôm nay</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        onSelect('Hôm qua');
                        onClose();
                      }}
                      hitSlop={8}
                    >
                      <Text style={styles.footerActionMuted}>Hôm qua</Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <View />
                    <Pressable
                      disabled={!rangeStart}
                      onPress={handleApplyRange}
                      hitSlop={8}
                      style={styles.applyLinkBtn}
                    >
                      <Text
                        style={[
                          styles.applyLinkText,
                          !rangeStart && styles.applyLinkTextDisabled,
                        ]}
                      >
                        Áp dụng
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            </View>
          )}
          </Animated.View>
        </Animated.View>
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
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 336,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: COLORS.plumDeep,
    fontWeight: '700',
  },
  tabUnderlineSliding: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 32,
    height: 2.5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumDark,
  },
  divider: {
    height: 0.5,
    backgroundColor: COLORS.bgBorder,
    marginBottom: 10,
  },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navArrow: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.plumDeep,
    fontVariant: ['tabular-nums'],
  },
  quickLink: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 4,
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
    width: 30,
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
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 2,
  },
  dayCell: {
    width: '14.2857%',
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dayCellInRange: {
    backgroundColor: COLORS.bgChip,
  },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleSelected: {
    backgroundColor: COLORS.plumDark,
  },
  dayText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dayTextToday: {
    color: COLORS.plumAccent,
    fontWeight: '700',
  },
  dayTextSelected: {
    color: COLORS.white,
    fontWeight: '700',
  },
  todayMiniDot: {
    position: 'absolute',
    bottom: 2,
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: COLORS.plumAccent,
  },
  footerRow: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rangeQuickGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerDot: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  footerActionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  footerActionMuted: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  applyLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  applyLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  applyLinkTextDisabled: {
    color: COLORS.textMuted,
    opacity: 0.5,
  },
});

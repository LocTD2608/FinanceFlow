import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Edit3,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveAssetUrl } from '../../api/upload';
import { FieldError } from '../../components/FieldError';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure } from '../../components/MoneyFigure';
import { TactilePressable, useReducedMotion } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { TactileButton } from '../../components/ui/Primitives';
import { COLORS, fmtVND, RADIUS, resolveIcon, SHADOWS, SPACING } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import { TransactionItem } from '../../types/finance';
import { isProtectedTransaction } from '../../components/TransactionDetailModal';
import { getDynamicTxDatePresets } from '../../utils/analyticsBuilder';

export const TxHistoryScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();
  const hasScrolledDownRef = useRef(false);

  // D5: Reset cờ multiSelectMode khi unmount hoặc rời màn
  useEffect(() => {
    return () => {
      const st = useFinanceStore.getState();
      if (st.multiSelectMode || st.selectedItemIds.length > 0) {
        st.setField('multiSelectMode', false);
        st.setField('selectedItemIds', []);
      }
    };
  }, []);

  const datePresets = useMemo(() => {
    const base = getDynamicTxDatePresets();
    const monthKeys = new Map<string, number>();
    s.transactions.forEach((tx) => {
      if (!tx.rawDate) return;
      const d = new Date(tx.rawDate);
      if (!Number.isFinite(d.getTime())) return;
      const label = `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`;
      const sortVal = d.getFullYear() * 12 + d.getMonth();
      monthKeys.set(label, sortVal);
    });
    const sortedTxMonths = Array.from(monthKeys.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label]) => label);
    const merged = new Set<string>([...sortedTxMonths, ...base]);
    return Array.from(merged);
  }, [s.transactions]);
  const categoryOptions = useMemo(() => {
    const set = new Set<string>(['Tất cả']);
    s.budgets.forEach((b) => set.add(b.name));
    s.transactions.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set);
  }, [s.budgets, s.transactions]);

  const walletOptions = useMemo(() => {
    const hasActiveCashWallet = token
      ? s.wallets.length > 0
        ? s.wallets.some((w) => !w.isArchived && w.type === 'cash')
        : Boolean(s.cashWalletId)
      : true;
    const hasCashTransactions = s.transactions.some(
      (tx) => tx.walletKind === 'cash' || tx.source === 'Tiền mặt'
    );
    const cashOption = hasActiveCashWallet || hasCashTransactions ? ['Tiền mặt'] : [];
    const bankNames = s.bankWallets.map((w) => w.name);
    if (bankNames.length > 0) {
      return ['Tất cả', ...bankNames, ...cashOption];
    }
    return ['Tất cả', 'Ví ngân hàng', ...cashOption];
  }, [s.bankWallets, s.wallets, s.cashWalletId, s.transactions, token]);

  const filteredTx = s.transactions.filter((tx) => {
    // 1. Lọc theo mốc thời gian thật
    let matchDate = true;
    if (s.txDatePreset && s.txDatePreset !== 'Tất cả') {
      if (s.txDatePreset === '7 ngày gần nhất') {
        if (tx.rawDate) {
          const ts = new Date(tx.rawDate).getTime();
          matchDate = Date.now() - ts <= 7 * 24 * 3600 * 1000;
        }
      } else {
        const m = /^Tháng\s+(\d{1,2})\/(\d{4})$/.exec(s.txDatePreset);
        if (m && tx.rawDate) {
          const d = new Date(tx.rawDate);
          matchDate =
            d.getMonth() + 1 === parseInt(m[1], 10) &&
            d.getFullYear() === parseInt(m[2], 10);
        }
      }
    }

    const matchCat = s.txHistoryCategory === 'Tất cả' || tx.category === s.txHistoryCategory;
    const matchWallet =
      s.txHistoryWallet === 'Tất cả' ||
      (s.txHistoryWallet === 'Tiền mặt' &&
        (tx.walletKind === 'cash' || tx.source === 'Tiền mặt')) ||
      (s.txHistoryWallet === 'Ví ngân hàng' && tx.walletKind === 'bank') ||
      tx.source === s.txHistoryWallet;

    const q = s.txHistorySearch.trim().toLowerCase();
    const matchQuery =
      !q ||
      tx.title.toLowerCase().includes(q) ||
      tx.category.toLowerCase().includes(q) ||
      tx.source.toLowerCase().includes(q);
    return matchDate && matchCat && matchWallet && matchQuery;
  });

  const totalIn = filteredTx.filter((t) => t.amount > 0).reduce((acc, t) => acc + t.amount, 0);
  const totalOut = filteredTx
    .filter((t) => t.amount < 0)
    .reduce((acc, t) => acc + Math.abs(t.amount), 0);

  const searchVisible = s.showTxSearchBar || s.txHistorySearch.trim().length > 0;
  const reducedMotion = useReducedMotion();
  const searchRevealAnim = useRef(new Animated.Value(searchVisible ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      searchRevealAnim.setValue(searchVisible ? 1 : 0);
      return;
    }
    Animated.timing(searchRevealAnim, {
      toValue: searchVisible ? 1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [searchVisible, searchRevealAnim, reducedMotion]);

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      {(s.showDateDropdown || s.showCatDropdown) && (
        <Pressable
          onPress={() => {
            s.setField('showDateDropdown', false);
            s.setField('showCatDropdown', false);
          }}
          style={styles.dropdownBackdrop}
        />
      )}

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <TactilePressable
            minTouchTarget
            onPress={() => {
              s.setField('multiSelectMode', false);
              s.setField('selectedItemIds', []);
              s.setActiveScreen('05_home');
            }}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Trang chủ"
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </TactilePressable>
          <Text style={styles.headerTitle}>Lịch sử giao dịch</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.dropdownGrid}>
          <View style={{ flex: 1, position: 'relative' }}>
            <TactilePressable
              onPress={() => {
                s.setField('showDateDropdown', !s.showDateDropdown);
                s.setField('showCatDropdown', false);
              }}
              style={[styles.filterPill, s.elevated && SHADOWS.glassOrb]}
              accessibilityRole="button"
              accessibilityLabel={`Lọc thời gian: ${s.txDatePreset}`}
            >
              <View style={styles.filterPillInner}>
                <Calendar size={13} color={COLORS.plumAccent} />
                <Text numberOfLines={1} style={styles.filterPillText}>
                  {s.txDatePreset}
                </Text>
              </View>
              <ChevronDown size={13} color={COLORS.textSecondary} />
            </TactilePressable>

            {s.showDateDropdown && (
              <View style={[styles.dropdownMenu, { left: 0, maxHeight: 230 }, SHADOWS.aiCard]}>
                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                  {datePresets.map((preset) => {
                    const active = s.txDatePreset === preset;
                    return (
                      <TactilePressable
                        key={preset}
                        onPress={() => {
                          s.setField('txDatePreset', preset);
                          s.setField('showDateDropdown', false);
                        }}
                        style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                        accessibilityRole="button"
                        accessibilityLabel={preset}
                      >
                        <Text
                          style={[styles.dropdownText, active && styles.dropdownTextActive]}
                        >
                          {preset}
                        </Text>
                        {active && <Check size={13} color={COLORS.white} />}
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>

          <View style={{ flex: 1, position: 'relative' }}>
            <TactilePressable
              onPress={() => {
                s.setField('showCatDropdown', !s.showCatDropdown);
                s.setField('showDateDropdown', false);
              }}
              style={[styles.filterPill, s.elevated && SHADOWS.glassOrb]}
              accessibilityRole="button"
              accessibilityLabel={`Lọc danh mục: ${s.txHistoryCategory}`}
            >
              <Text numberOfLines={1} style={styles.filterPillText}>
                {s.txHistoryCategory === 'Tất cả' ? 'Tất cả danh mục' : s.txHistoryCategory}
              </Text>
              <ChevronDown size={13} color={COLORS.textSecondary} />
            </TactilePressable>

            {s.showCatDropdown && (
              <View style={[styles.dropdownMenu, { right: 0, maxHeight: 260 }, SHADOWS.aiCard]}>
                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                  {categoryOptions.map((cat) => {
                    const active = s.txHistoryCategory === cat;
                    return (
                      <TactilePressable
                        key={cat}
                        onPress={() => {
                          s.setField('txHistoryCategory', cat);
                          s.setField('showCatDropdown', false);
                        }}
                        style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                        accessibilityRole="button"
                        accessibilityLabel={cat === 'Tất cả' ? 'Tất cả danh mục' : cat}
                      >
                        <Text
                          style={[styles.dropdownText, active && styles.dropdownTextActive]}
                        >
                          {cat === 'Tất cả' ? 'Tất cả danh mục' : cat}
                        </Text>
                        {active && <Check size={13} color={COLORS.white} />}
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

        <Animated.View
          pointerEvents={searchVisible ? 'auto' : 'none'}
          style={{
            overflow: 'hidden',
            maxHeight: searchRevealAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 54] }),
            marginTop: searchRevealAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }),
            opacity: searchRevealAnim,
            transform: [
              {
                translateY: searchRevealAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-8, 0],
                }),
              },
            ],
          }}
        >
          <View style={[styles.searchBar, { marginTop: 0 }, s.elevated && SHADOWS.glassOrb]}>
            <Search size={14} color={COLORS.textMuted} />
            <TextInput
              value={s.txHistorySearch}
              onChangeText={(t) => s.setField('txHistorySearch', t)}
              placeholder="Tìm nội dung giao dịch..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
            />
            {!!s.txHistorySearch && (
              <TactilePressable
                onPress={() => s.setField('txHistorySearch', '')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Xóa từ khóa tìm kiếm"
              >
                <X size={13} color={COLORS.textMuted} />
              </TactilePressable>
            )}
          </View>
        </Animated.View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.walletChipRow}
        >
          {walletOptions.map((src) => {
            const active = s.txHistoryWallet === src;
            return (
              <TactilePressable
                key={src}
                onPress={() => s.setField('txHistoryWallet', src)}
                style={[styles.walletChip, active && styles.walletChipActive]}
                accessibilityRole="button"
                accessibilityLabel={src === 'Tất cả' ? 'Tất cả nguồn tiền' : src}
              >
                <Text style={[styles.walletChipText, active && styles.walletChipTextActive]}>
                  {src === 'Tất cả' ? 'Tất cả nguồn tiền' : src}
                </Text>
              </TactilePressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        onScrollDelta={(delta, scrollTop) => {
          if (scrollTop <= 8) {
            hasScrolledDownRef.current = false;
            if (!s.showTxSearchBar) {
              s.setField('showTxSearchBar', true);
            }
            return;
          }
          if (delta > 8 && scrollTop > 28) {
            hasScrolledDownRef.current = true;
            if (!s.txHistorySearch.trim() && s.showTxSearchBar) {
              s.setField('showTxSearchBar', false);
            }
          } else if (delta < -8 && hasScrolledDownRef.current) {
            if (!s.showTxSearchBar) {
              s.setField('showTxSearchBar', true);
            }
          }
        }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 112 }}
      >
        {s.multiSelectMode && (
          <View style={styles.multiActionBar}>
            <Text style={styles.multiCountText}>
              Đã chọn {s.selectedItemIds.length} giao dịch
            </Text>
            <View style={styles.multiBtnRow}>
              <Pressable
                disabled={s.selectedItemIds.length === 0}
                onPress={() => s.bulkDeleteSelected('expense')}
                style={[
                  styles.bulkDeleteBtn,
                  s.selectedItemIds.length === 0 && { opacity: 0.45 },
                ]}
              >
                <Text style={styles.bulkDeleteText}>
                  Xóa ({s.selectedItemIds.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  s.setField('multiSelectMode', false);
                  s.setField('selectedItemIds', []);
                }}
                style={styles.multiDoneBtn}
              >
                <Text style={styles.multiDoneText}>Xong</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.summaryLabel}>Tổng thu bộ lọc</Text>
            <MoneyFigure sign="+" value={fmtVND(totalIn)} unit="₫" fontSize={15} color={COLORS.green} />
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.summaryLabel}>Tổng chi bộ lọc</Text>
            <MoneyFigure sign="-" value={fmtVND(totalOut)} unit="₫" fontSize={15} />
          </View>
        </View>

        {filteredTx.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>Không có giao dịch nào khớp với bộ lọc hiện tại.</Text>
          </View>
        ) : (
          filteredTx.map((tx, idx) => {
            const IconComp = resolveIcon(tx.iconKey);
            const isPos = tx.amount > 0;
            const isChecked = s.selectedItemIds.includes(tx.id);
            return (
              <TactilePressable
                key={tx.id}
                onPress={() => {
                  if (s.multiSelectMode) {
                    s.toggleMultiSelectId(tx.id);
                    return;
                  }
                  s.openTransactionDetail(tx.id);
                }}
                onLongPress={() => {
                  if (s.multiSelectMode) {
                    s.toggleMultiSelectId(tx.id);
                    return;
                  }
                  s.setField('contextMenuItem', {
                    id: tx.id,
                    kind: 'expense',
                    title: tx.title,
                    subtitle: `${tx.category} • ${tx.source}`,
                    amount: Math.abs(tx.amount),
                    isNegative: !isPos,
                    isProtected: isProtectedTransaction(tx),
                    iconKey: tx.iconKey,
                    iconBg: COLORS.bgSoft,
                    iconColor: COLORS.plumDark,
                  });
                }}
                style={[styles.txRow, idx > 0 && styles.hairlineTop]}
                accessibilityRole="button"
                accessibilityLabel={`Xem chi tiết giao dịch ${tx.title}`}
              >
                <View style={styles.txLeft}>
                  {s.multiSelectMode && (
                    <View style={{ marginRight: 2 }}>
                      {isChecked ? (
                        <CheckCircle2 size={18} color={COLORS.plumAccent} />
                      ) : (
                        <Circle size={18} color={COLORS.placeholder} />
                      )}
                    </View>
                  )}
                  <View style={styles.txIcon}>
                    <IconComp size={16} strokeWidth={1.9} color={COLORS.plumDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.txTitle}>
                      {tx.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.txSub}>
                      {tx.category} • {tx.source}
                    </Text>
                    <Text style={styles.txTime}>{tx.time}</Text>
                  </View>
                </View>

                <MoneyFigure
                  sign={isPos ? '+' : '-'}
                  value={fmtVND(tx.amount)}
                  unit={tx.unit}
                  fontSize={14}
                  color={isPos ? COLORS.green : COLORS.textPrimary}
                />
              </TactilePressable>
            );
          })
        )}
      </ScrollableBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
  },
  dropdownBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 15,
    backgroundColor: 'transparent',
  },
  multiActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderRadius: 14,
    backgroundColor: COLORS.bgChip,
  },
  multiCountText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  multiBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bulkDeleteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.redSoft,
  },
  bulkDeleteText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.red,
  },
  multiDoneBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumDark,
  },
  multiDoneText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  protectedNoteBox: {
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
  },
  protectedNoteText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  header: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
    zIndex: 20,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: {
    width: 44,
  },
  orbBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  dropdownGrid: {
    marginTop: SPACING.md,
    flexDirection: 'row',
    gap: SPACING.sm,
    zIndex: 30,
  },
  filterPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  filterPillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.plumDark,
    flexShrink: 1,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 40,
    width: 185,
    padding: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    zIndex: 50,
    gap: 2,
  },
  dropdownItem: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownItemActive: {
    backgroundColor: COLORS.plumDark,
  },
  dropdownText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  dropdownTextActive: {
    color: COLORS.white,
  },
  searchBar: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  walletChipRow: {
    marginTop: 10,
    gap: 6,
  },
  walletChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
  },
  walletChipActive: {
    backgroundColor: COLORS.plumDark,
  },
  walletChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  walletChipTextActive: {
    color: COLORS.white,
  },
  summaryRow: {
    paddingBottom: SPACING.lg,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.bgBorder,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  emptyWrap: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  txRow: {
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  hairlineTop: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorder,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  txSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  txTime: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  modalCard: {
    maxHeight: '85%',
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.white,
    padding: SPACING.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
  },
  typeBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  modalTimeText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  modalAmount: {
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  detailBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    gap: SPACING.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  detailLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  receiptBox: {
    gap: 6,
  },
  receiptImage: {
    width: '100%',
    height: 180,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
  },
  editSection: {
    gap: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  editLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  editInput: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  modalErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.red,
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: 10,
  },
  loadingText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  confirmDeleteBox: {
    gap: 10,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.redSoft,
  },
  confirmDeleteText: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: SPACING.xs,
  },
  flexAction: {
    flex: 1,
  },
  modalBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
  },
  modalBtnDangerOutline: {
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
  },
  modalBtnDangerOutlineText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.red,
  },
});

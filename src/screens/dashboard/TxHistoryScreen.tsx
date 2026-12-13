import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, Calendar, Check, ChevronDown, Search, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure } from '../../components/MoneyFigure';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { COLORS, fmtVND, resolveIcon, SHADOWS } from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';
import { getDynamicTxDatePresets } from '../../utils/analyticsBuilder';

export const TxHistoryScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const hasScrolledDownRef = useRef(false);

  const datePresets = useMemo(() => getDynamicTxDatePresets(), []);
  const categoryOptions = useMemo(() => {
    const set = new Set<string>(['Tất cả']);
    s.budgets.forEach((b) => set.add(b.name));
    s.transactions.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set);
  }, [s.budgets, s.transactions]);

  const walletOptions = useMemo(() => {
    const bankNames = s.bankWallets.map((w) => w.name);
    if (bankNames.length > 0) {
      return ['Tất cả', ...bankNames, 'Tiền mặt'];
    }
    return ['Tất cả', 'Ví ngân hàng', 'Tiền mặt'];
  }, [s.bankWallets]);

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
  const searchRevealAnim = useRef(new Animated.Value(searchVisible ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(searchRevealAnim, {
      toValue: searchVisible ? 1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [searchVisible, searchRevealAnim]);

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <Pressable
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </Pressable>
          <Text style={styles.headerTitle}>Lịch sử giao dịch</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={styles.dropdownGrid}>
          <View style={{ flex: 1, position: 'relative' }}>
            <Pressable
              onPress={() => {
                s.setField('showDateDropdown', !s.showDateDropdown);
                s.setField('showCatDropdown', false);
              }}
              style={[styles.filterPill, s.elevated && SHADOWS.glassOrb]}
            >
              <View style={styles.filterPillInner}>
                <Calendar size={13} color={COLORS.plumAccent} />
                <Text numberOfLines={1} style={styles.filterPillText}>
                  {s.txDatePreset}
                </Text>
              </View>
              <ChevronDown size={13} color={COLORS.textSecondary} />
            </Pressable>

            {s.showDateDropdown && (
              <View style={[styles.dropdownMenu, { left: 0 }, SHADOWS.aiCard]}>
                {datePresets.map((preset) => {
                  const active = s.txDatePreset === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => {
                        s.setField('txDatePreset', preset);
                        s.setField('showDateDropdown', false);
                      }}
                      style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                    >
                      <Text
                        style={[styles.dropdownText, active && styles.dropdownTextActive]}
                      >
                        {preset}
                      </Text>
                      {active && <Check size={13} color={COLORS.white} />}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={{ flex: 1, position: 'relative' }}>
            <Pressable
              onPress={() => {
                s.setField('showCatDropdown', !s.showCatDropdown);
                s.setField('showDateDropdown', false);
              }}
              style={[styles.filterPill, s.elevated && SHADOWS.glassOrb]}
            >
              <Text numberOfLines={1} style={styles.filterPillText}>
                {s.txHistoryCategory === 'Tất cả' ? 'Tất cả danh mục' : s.txHistoryCategory}
              </Text>
              <ChevronDown size={13} color={COLORS.textSecondary} />
            </Pressable>

            {s.showCatDropdown && (
              <View style={[styles.dropdownMenu, { right: 0, maxHeight: 260 }, SHADOWS.aiCard]}>
                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                  {categoryOptions.map((cat) => {
                    const active = s.txHistoryCategory === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => {
                          s.setField('txHistoryCategory', cat);
                          s.setField('showCatDropdown', false);
                        }}
                        style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                      >
                        <Text
                          style={[styles.dropdownText, active && styles.dropdownTextActive]}
                        >
                          {cat === 'Tất cả' ? 'Tất cả danh mục' : cat}
                        </Text>
                        {active && <Check size={13} color={COLORS.white} />}
                      </Pressable>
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
              <Pressable onPress={() => s.setField('txHistorySearch', '')}>
                <X size={13} color={COLORS.textMuted} />
              </Pressable>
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
              <Pressable
                key={src}
                onPress={() => s.setField('txHistoryWallet', src)}
                style={[styles.walletChip, active && styles.walletChipActive]}
              >
                <Text style={[styles.walletChipText, active && styles.walletChipTextActive]}>
                  {src === 'Tất cả' ? 'Tất cả nguồn tiền' : src}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        onScrollDelta={(delta, scrollTop) => {
          if (delta > 6 && scrollTop > 18) {
            hasScrolledDownRef.current = true;
            if (!s.txHistorySearch.trim()) {
              s.setField('showTxSearchBar', false);
            }
          } else if (delta < -6 && hasScrolledDownRef.current) {
            s.setField('showTxSearchBar', true);
          }
        }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 112 }}
      >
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
            return (
              <Pressable
                key={tx.id}
                onLongPress={() => {
                  s.setField('contextMenuItem', {
                    id: tx.id,
                    kind: 'expense',
                    title: tx.title,
                    subtitle: `${tx.category} • ${tx.source}`,
                    amount: Math.abs(tx.amount),
                    isNegative: !isPos,
                    iconKey: tx.iconKey,
                    iconBg: COLORS.bgSoft,
                    iconColor: COLORS.plumDark,
                  });
                }}
                style={[styles.txRow, idx > 0 && styles.hairlineTop]}
              >
                <View style={styles.txLeft}>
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
              </Pressable>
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
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 20,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orbBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  dropdownGrid: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
    zIndex: 30,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.88)',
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
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    zIndex: 50,
    gap: 2,
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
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
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.65)',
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
    paddingBottom: 16,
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
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  hairlineTop: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorder,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
});

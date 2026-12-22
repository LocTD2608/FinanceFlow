import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Landmark,
  Layers,
  Plus,
  Search,
  Target,
  Wallet,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveAssetUrl } from '../../api/upload';
import type { WalletItem } from '../../api/wallet';
import BillRemindersCard from '../../components/BillRemindersCard';
import { CompactSegmentedDonut } from '../../components/Charts';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure } from '../../components/MoneyFigure';
import { AnimatedProgressBar, StaggerItem, SwipeDeckView, TactilePressable } from '../../components/Motion';
import NetWorthCard from '../../components/NetWorthCard';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import TopupModal from '../../components/TopupModal';
import WalletManagementModal from '../../components/WalletManagementModal';
import { BUDGET_COLOR_POOL, COLORS, fmtVND, getInitials, RADIUS, resolveIcon, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  formatShortDayMonth,
  getRecentBudgetMonths,
} from '../../utils/analyticsBuilder';
import { formatBalanceValue, formatBalanceWithUnit } from '../../utils/balanceMask';

const AVATAR_SANTA_HAT = require('../../../assets/avatar-santa-hat.png');
const BUDGET_SANTA_MASCOT = require('../../../assets/budget-santa-mascot.png');

export const HomeScreen: React.FC = () => {
  const s = useFinanceStore();
  const user = useAuthStore((st) => st.user);
  const token = useAuthStore((st) => st.token);
  const customStk = useAuthStore((st) => st.customStk);
  const avatarPhoto = useAuthStore((st) => st.avatarPhoto);
  const avatarGradientIdx = useAuthStore((st) => st.avatarGradientIdx);
  const privacyHideBalances = useAuthStore((st) => st.privacyHideBalances);
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const homeAvatarUrl = useMemo(
    () => resolveAssetUrl(user?.avatar || avatarPhoto),
    [user?.avatar, avatarPhoto]
  );
  const homeAvatarFallbackBg = useMemo(() => {
    const palette = [
      COLORS.plumDark,
      COLORS.info,
      BUDGET_COLOR_POOL[5].hex,
      BUDGET_COLOR_POOL[3].hex,
    ];
    return palette[avatarGradientIdx] || COLORS.plumDark;
  }, [avatarGradientIdx]);

  const activeWalletForBills = useMemo<WalletItem>(() => {
    const selectedBank =
      s.bankWallets.find((w) => String(w._id || w.id) === s.selectedBankWalletId) ||
      s.bankWallets[0];
    if (selectedBank) return selectedBank;
    const cashWallet = s.wallets.find((w) => !w.isArchived && w.type === 'cash');
    if (cashWallet) return cashWallet;
    return {
      id: s.primaryWalletId || 'local_bank',
      _id: s.primaryWalletId || 'local_bank',
      userId: user?.id || 'local_user',
      name: 'Ví ngân hàng',
      type: 'bank',
      balance: s.virtualBalance,
      currency: 'VND',
    };
  }, [s.bankWallets, s.selectedBankWalletId, s.wallets, s.primaryWalletId, s.virtualBalance, user?.id]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await s.hydrateFinanceData(token);
      setRefreshKey((k) => k + 1);
    } finally {
      setRefreshing(false);
    }
  }, [s, token]);

  const [showWalletModal, setShowWalletModal] = useState(false);
  const [topupTargetWallet, setTopupTargetWallet] = useState<WalletItem | null>(null);
  const [topupInitialAmount, setTopupInitialAmount] = useState<number | undefined>(undefined);

  const userName = user?.username || 'Người dùng';
  const totalGoalsSavedM = (
    s.goals.reduce((sum, g) => sum + (g.current || 0), 0) / 1000000
  ).toFixed(2);

  const budgetMonths = useMemo(() => getRecentBudgetMonths(new Date(), 6), []);
  const activeBudgetMonthIdx = Math.max(
    0,
    budgetMonths.findIndex((m) => m.id === s.homeBudgetMonth)
  );
  const activeMonthMeta = budgetMonths[activeBudgetMonthIdx] || budgetMonths[0];

  const selectBudgetMonthByIndex = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= budgetMonths.length || nextIdx === activeBudgetMonthIdx) {
        return;
      }
      const nextMonth = budgetMonths[nextIdx];
      s.setField('homeBudgetMonth', nextMonth.id);
      s.setField('showHomeMonthMenu', false);
      if (token) void s.syncBudgetsByMonth(token, nextMonth.id);
    },
    [budgetMonths, activeBudgetMonthIdx, s, token]
  );

  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const currentMonthTitle = `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`;
  const todayLabel = `Hôm nay • ${formatShortDayMonth(now)}`;
  const yesterdayLabel = `Hôm qua • ${formatShortDayMonth(yesterday)}`;

  const homeFilteredTx = s.transactions.filter((tx) => {
    if (s.homeTxPeriod === 'Tất cả') return true;
    if (s.homeTxPeriod === 'Hôm nay') return tx.group === 'Hôm nay';
    if (s.homeTxPeriod === 'Hôm qua') return tx.group === 'Hôm qua';
    return true;
  });

  const nonSavingsWallets = useMemo(
    () => s.wallets.filter((w) => w.type !== 'savings'),
    [s.wallets]
  );

  const activeCashWallet = useMemo(
    () => nonSavingsWallets.find((w) => !w.isArchived && w.type === 'cash') || null,
    [nonSavingsWallets]
  );

  const hasActiveCashWallet = token
    ? s.wallets.length > 0
      ? Boolean(activeCashWallet)
      : Boolean(s.cashWalletId)
    : true;

  const unreadNotifCount = React.useMemo(() => {
    const budgetAlertIds = s.budgets
      .filter((b) => Math.round((b.spent / Math.max(b.limit, 1)) * 100) >= 80)
      .map((b) => `alert-budget-${b.id}`);
    const allIds = [...budgetAlertIds, ...s.transactions.map((t) => t.id)].filter(
      (id) => !s.hiddenNotifIds.includes(id)
    );
    return allIds.filter((id) => !s.readNotifIds.includes(id)).length;
  }, [s.budgets, s.transactions, s.hiddenNotifIds, s.readNotifIds]);

  const { totalBudgetSpent, totalBudgetLimit, totalBudgetPct } = useMemo(() => {
    const spent = s.budgets.reduce((sum, b) => sum + (b.spent || 0), 0);
    const limit = s.budgets.reduce((sum, b) => sum + (b.limit || 0), 0);
    const pct = limit > 0 ? Math.min(Math.round((spent / limit) * 100), 100) : 0;
    return { totalBudgetSpent: spent, totalBudgetLimit: limit, totalBudgetPct: pct };
  }, [s.budgets]);

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      <View style={[styles.headerZone, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <StaggerItem delay={40}>
          <View style={styles.topBar}>
            <TactilePressable
              onPress={() => s.setActiveScreen('22_profile')}
              style={styles.profileRow}
              accessibilityRole="button"
              accessibilityLabel={`Hồ sơ ${userName}`}
            >
              <View style={styles.avatarHatAnchor}>
                <View
                  style={[
                    styles.avatarCircle,
                    !homeAvatarUrl && { backgroundColor: homeAvatarFallbackBg },
                    s.elevated && SHADOWS.activePill,
                  ]}
                >
                  {homeAvatarUrl ? (
                    <Image
                      source={{ uri: homeAvatarUrl }}
                      style={styles.avatarImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.avatarText}>{getInitials(userName)}</Text>
                  )}
                </View>
                <Image
                  source={AVATAR_SANTA_HAT}
                  pointerEvents="none"
                  style={styles.avatarSantaHat}
                  resizeMode="contain"
                  accessible={false}
                />
              </View>
              <View>
                <Text style={styles.greetingSub}>Chào buổi chiều,</Text>
                <Text style={styles.greetingName}>{userName}</Text>
              </View>
            </TactilePressable>

            <View style={styles.topActions}>
              <TactilePressable
                onPress={() => {
                  s.setField('globalSearchQuery', '');
                  s.setActiveScreen('05d_global_search');
                }}
                style={[styles.iconOrb, s.elevated && SHADOWS.glassOrb]}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Tìm kiếm toàn hệ thống"
              >
                <Search size={16} strokeWidth={2} color={COLORS.plumDark} />
              </TactilePressable>

              <TactilePressable
                onPress={() => {
                  s.setField('notifFilter', 'all');
                  s.setField('showNotifFilterMenu', false);
                  s.setField('notifMultiSelect', false);
                  s.setField('selectedNotifIds', []);
                  s.setActiveScreen('28_popup_balance');
                }}
                style={[styles.iconOrb, s.elevated && SHADOWS.glassOrb]}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Thông báo"
              >
                <Bell size={16} strokeWidth={2} color={COLORS.plumDark} />
                {unreadNotifCount > 0 && (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadBadgeText}>{unreadNotifCount}</Text>
                  </View>
                )}
              </TactilePressable>
            </View>
          </View>
        </StaggerItem>

        <StaggerItem delay={110}>
          <View style={styles.walletBarHeader}>
            <Text style={styles.walletBarHint}>
              {s.bankWallets.length > 0
                ? `${s.bankWallets.length} Ví ngân hàng • Tổng ${formatBalanceWithUnit(
                    s.virtualBalance,
                    privacyHideBalances
                  )}`
                : 'Chưa có Ví ngân hàng'}
            </Text>
            <TactilePressable
              onPress={() => setShowWalletModal(true)}
              style={styles.manageWalletsPill}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel="Quản lý Đa Ví"
            >
              <Layers size={12} color={COLORS.plumDark} />
              <Text style={styles.manageWalletsText}>Quản lý Đa Ví</Text>
            </TactilePressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cardsScroll}
            style={{ marginHorizontal: -20, marginTop: 6 }}
          >
            {/* Phương án A: Render từng thẻ Ví ngân hàng thật của user */}
            {s.bankWallets.length > 0 ? (
              s.bankWallets.map((bw) => {
                const bwId = String(bw._id || bw.id || '');
                return (
                  <View
                    key={bwId}
                    style={[
                      styles.glassCard,
                      { width: 232 },
                      Platform.OS !== 'android' && s.elevated && SHADOWS.glassCard,
                    ]}
                  >
                    <View>
                      <View style={styles.cardTopRow}>
                        <View style={styles.cardLabelRow}>
                          <Landmark size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
                          <Text numberOfLines={1} style={[styles.cardLabel, { maxWidth: 128 }]}>
                            {bw.name}
                          </Text>
                        </View>
                        <TactilePressable
                          onPress={() => setTopupTargetWallet(bw)}
                          style={styles.statusPill}
                          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                          accessibilityRole="button"
                          accessibilityLabel={`Nạp vào ${bw.name}`}
                        >
                          <Text style={styles.statusPillText}>+ Nạp</Text>
                        </TactilePressable>
                      </View>
                      <View style={{ marginTop: 10 }}>
                        <MoneyFigure
                          value={formatBalanceValue(bw.balance, privacyHideBalances)}
                          unit="₫"
                          fontSize={21}
                        />
                      </View>
                      <Text numberOfLines={1} style={styles.cardSubText}>
                        STK: {bw.accountNumber || customStk || 'Chưa gắn STK'}
                      </Text>
                    </View>

                    <View style={styles.cardActionRow}>
                      <View style={styles.flexOne}>
                        <TactilePressable
                          onPress={() => {
                            s.setField('selectedBankWalletId', bwId);
                            s.setField('verifiedRecipient', null);
                            s.setField('recipientError', '');
                            s.setField('recipientStkInput', '');
                            s.setField('transferAmount', '');
                            s.setField('transferCategory', '');
                            s.setField('transferNote', '');
                            s.setActiveScreen('12_transfer');
                          }}
                          style={styles.cardPrimaryBtn}
                          accessibilityRole="button"
                        >
                          <Text style={styles.cardPrimaryBtnText}>Chuyển tiền</Text>
                        </TactilePressable>
                      </View>
                      <TactilePressable
                        onPress={() => {
                          s.setField('selectedBankWalletId', bwId);
                          s.setActiveScreen('08_qr_scan');
                        }}
                        style={styles.cardGhostBtn}
                        accessibilityRole="button"
                      >
                        <Text style={styles.cardGhostBtnText}>Quét QR</Text>
                      </TactilePressable>
                    </View>
                  </View>
                );
              })
            ) : (
              <TactilePressable
                onPress={() => setShowWalletModal(true)}
                style={[
                  styles.glassCard,
                  { width: 214 },
                  Platform.OS !== 'android' && s.elevated && SHADOWS.glassCard,
                ]}
                accessibilityRole="button"
              >
                <View>
                  <View style={styles.cardLabelRow}>
                    <Landmark size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
                    <Text style={styles.cardLabel}>Ví ngân hàng</Text>
                  </View>
                  <View style={{ marginTop: 10 }}>
                    <MoneyFigure
                      value={formatBalanceValue(token ? 0 : s.virtualBalance, privacyHideBalances)}
                      unit="₫"
                      fontSize={21}
                    />
                  </View>
                  <Text style={styles.cardSubText}>
                    {token ? 'Bấm để tạo Ví ngân hàng mới' : `STK: ${customStk}`}
                  </Text>
                </View>

                <View style={styles.cardActionRow}>
                  <View style={[styles.cardPrimaryBtn, styles.flexOne]}>
                    <Text style={styles.cardPrimaryBtnText}>+ Thêm Ví ngân hàng</Text>
                  </View>
                </View>
              </TactilePressable>
            )}

            {/* Card: Sổ Tiền Mặt Bóp (chỉ hiển thị khi tài khoản thực sự có Ví tiền mặt đang hoạt động) */}
            {hasActiveCashWallet && (
              <View
                style={[
                  styles.glassCard,
                  { width: 210 },
                  Platform.OS !== 'android' && s.elevated && SHADOWS.glassCard,
                ]}
              >
                <View>
                  <View style={styles.cardLabelRow}>
                    <Wallet size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
                    <Text style={styles.cardLabel}>Sổ tiền mặt bóp</Text>
                  </View>
                  <View style={{ marginTop: 10 }}>
                    <MoneyFigure
                      value={formatBalanceValue(
                        activeCashWallet ? Number(activeCashWallet.balance || 0) : s.cashBalance,
                        privacyHideBalances
                      )}
                      unit="₫"
                      fontSize={21}
                    />
                  </View>
                  <Text style={styles.cardSubText}>Tiền mặt thực tế trong bóp</Text>
                </View>

                <View style={styles.cardActionRow}>
                  <View style={styles.flexOne}>
                    <TactilePressable
                      onPress={() => {
                        setTopupInitialAmount(undefined);
                        if (activeCashWallet) setTopupTargetWallet(activeCashWallet);
                      }}
                      style={styles.cardGreenBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Nạp tiền vào ví tiền mặt"
                    >
                      <Text style={styles.cardGreenBtnText}>+ Nạp</Text>
                    </TactilePressable>
                  </View>
                  <View style={styles.flexOne}>
                    <TactilePressable
                      onPress={() => {
                        s.setField('cashAmount', '');
                        s.setField('cashCategory', '');
                        s.setField('cashNote', '');
                        s.setActiveScreen('16_cash_out');
                      }}
                      style={styles.cardGhostBtn}
                      accessibilityRole="button"
                    >
                      <Text style={styles.cardGhostBtnText}>- Chi</Text>
                    </TactilePressable>
                  </View>
                </View>
              </View>
            )}

            {/* Card: Tích lũy mục tiêu */}
            <TactilePressable
              onPress={() => s.setActiveScreen('29_goals')}
              style={[
                styles.glassCard,
                { width: 184 },
                Platform.OS !== 'android' && s.elevated && SHADOWS.glassCard,
              ]}
              accessibilityRole="button"
            >
              <View>
                <View style={styles.cardLabelRow}>
                  <Target size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
                  <Text style={styles.cardLabel}>Tích lũy mục tiêu</Text>
                </View>
                <View style={{ marginTop: 10 }}>
                  <MoneyFigure
                    value={privacyHideBalances ? '••••' : totalGoalsSavedM}
                    unit="M ₫"
                    fontSize={21}
                  />
                </View>
                <Text style={styles.cardSubText}>{s.goals.length} quỹ đang mở</Text>
              </View>
              <View style={styles.cardLinkRow}>
                <Text style={styles.cardLinkText}>Chi tiết quỹ</Text>
                <ChevronRight size={13} color={COLORS.plumDark} />
              </View>
            </TactilePressable>

            {/* Card 4: Tài sản ròng */}
            <NetWorthCard
              variant="glass"
              elevated={s.elevated}
              token={token ?? undefined}
              refreshKey={refreshKey}
              fallbackAssets={s.virtualBalance + s.cashBalance}
              onPress={() => {
                s.setField('reportMode', 'wealth');
                s.setField('reportPeriod', '1M');
                s.setActiveScreen('17_analytics');
              }}
            />
          </ScrollView>
        </StaggerItem>
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={styles.sheetContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.plumAccent}
            colors={[COLORS.plumAccent]}
          />
        }
      >
        {/* Chuyển nhanh */}
        <View>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Chuyển nhanh</Text>
            {s.multiSelectMode ? (
              <View style={styles.multiActionRow}>
                {s.selectedItemIds.length > 0 && (
                  <TactilePressable
                    onPress={() => s.bulkDeleteSelected('contact')}
                    style={styles.bulkDeleteBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                  >
                    <Text style={styles.bulkDeleteText}>
                      Xóa ({s.selectedItemIds.length})
                    </Text>
                  </TactilePressable>
                )}
                <TactilePressable
                  onPress={() => {
                    s.setField('multiSelectMode', false);
                    s.setField('selectedItemIds', []);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                >
                  <Text style={styles.doneText}>Xong</Text>
                </TactilePressable>
              </View>
            ) : (
              <TactilePressable
                onPress={() => {
                  s.setField('contactSearch', '');
                  s.setActiveScreen('05b_contacts');
                }}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Text style={styles.seeAllText}>Xem tất cả</Text>
              </TactilePressable>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickContactsRow}
          >
            {s.quickContacts.slice(0, 4).map((c) => {
              const isChecked = s.selectedItemIds.includes(c.id);
              return (
                <TactilePressable
                  key={c.id}
                  onLongPress={() => {
                    if (!s.multiSelectMode) {
                      s.setField('contextMenuItem', {
                        id: c.id,
                        kind: 'contact',
                        title: c.name,
                        subtitle: `STK: ${c.handle} • ${c.tag}`,
                        stk: c.handle,
                        tag: c.tag,
                        amount: 0,
                        iconKey: 'user',
                        iconBg: COLORS.bgChip,
                        iconColor: COLORS.plumDark,
                      });
                    }
                  }}
                  onPress={() => {
                    if (s.multiSelectMode) {
                      s.toggleMultiSelectId(c.id);
                      return;
                    }
                    s.setField('recipientStkInput', c.handle);
                    if (token) {
                      s.setField('verifiedRecipient', null);
                      s.setField('selectedRecipientBankId', null);
                      s.setField('recipientError', '');
                      void s.verifyRecipientAccount(c.handle);
                    } else {
                      s.setField('verifiedRecipient', {
                        name: c.name,
                        stk: c.handle,
                        tag: c.tag,
                      });
                      s.setField('recipientError', '');
                    }
                    s.setActiveScreen('12_transfer');
                  }}
                  style={styles.contactItem}
                  accessibilityRole="button"
                  accessibilityLabel={`Chuyển nhanh cho ${c.name}`}
                >
                  <View style={styles.contactAvatarWrap}>
                    <View
                      style={[
                        styles.contactAvatar,
                        isChecked && styles.contactAvatarChecked,
                      ]}
                    >
                      <Text
                        style={[
                          styles.contactInitials,
                          isChecked && { color: COLORS.white },
                        ]}
                      >
                        {c.initials}
                      </Text>
                    </View>
                    {s.multiSelectMode && (
                      <View style={styles.multiBadge}>
                        {isChecked ? (
                          <CheckCircle2 size={14} color={COLORS.plumAccent} />
                        ) : (
                          <Circle size={14} color={COLORS.placeholder} />
                        )}
                      </View>
                    )}
                  </View>
                  <Text numberOfLines={1} style={styles.contactName}>
                    {c.name}
                  </Text>
                </TactilePressable>
              );
            })}

            {!s.multiSelectMode && (
              <TactilePressable
                onPress={() => {
                  s.setField('newContactName', '');
                  s.setField('newContactStk', '');
                  s.setField('newContactTag', 'Bạn bè');
                  s.setField('verifiedNewContact', null);
                  s.setField('newContactStkError', '');
                  s.setField('showAddContactModal', true);
                }}
                style={styles.contactItem}
                accessibilityRole="button"
                accessibilityLabel="Thêm liên hệ chuyển nhanh"
              >
                <View style={styles.addContactCircle}>
                  <Plus size={16} strokeWidth={2.2} color={COLORS.plumAccent} />
                </View>
                <Text style={styles.addContactLabel}>Thêm</Text>
              </TactilePressable>
            )}
          </ScrollView>
        </View>

        {/* Ngân sách tháng */}
        <View
          style={[
            styles.sectionDivider,
            styles.sectionStackBase,
            s.showHomeMonthMenu && styles.sectionStackOpen,
          ]}
        >
          <View style={[styles.sectionHeader, { zIndex: 25 }]}>
            <View style={{ position: 'relative' }}>
              <TactilePressable
                onPress={() => {
                  s.setField('showHomeMonthMenu', !s.showHomeMonthMenu);
                  s.setField('showHomeTxMenu', false);
                }}
                style={styles.dropdownTrigger}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              >
                <Image
                  source={BUDGET_SANTA_MASCOT}
                  style={styles.budgetMascotIcon}
                  resizeMode="contain"
                  accessible={false}
                />
                <Text style={styles.sectionTitle}>
                  Ngân sách {activeMonthMeta.label.toLowerCase()}
                </Text>
                <View
                  style={{
                    transform: [{ rotate: s.showHomeMonthMenu ? '180deg' : '0deg' }],
                  }}
                >
                  <ChevronDown size={14} color={COLORS.plumAccent} />
                </View>
              </TactilePressable>

              {s.showHomeMonthMenu && (
                <View style={[styles.dropdownMenu, SHADOWS.aiCard]}>
                  {budgetMonths.map((m) => {
                    const isSelected = s.homeBudgetMonth === m.id;
                    return (
                      <TactilePressable
                        key={m.id}
                        onPress={() => {
                          s.setField('homeBudgetMonth', m.id);
                          s.setField('showHomeMonthMenu', false);
                          if (token) void s.syncBudgetsByMonth(token, m.id);
                        }}
                        style={[styles.dropdownOption, isSelected && styles.dropdownOptionActive]}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            isSelected && styles.dropdownOptionTextActive,
                          ]}
                        >
                          Ngân sách {m.label.toLowerCase()}
                        </Text>
                        {isSelected && <Check size={13} strokeWidth={2.5} color={COLORS.white} />}
                      </TactilePressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.budgetHeaderRight}>
              <TactilePressable
                onPress={() => s.openNewBudgetForm()}
                style={[styles.miniAddBtn, s.elevated && SHADOWS.activePill]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Thêm danh mục ngân sách"
              >
                <Plus size={14} strokeWidth={2.5} color={COLORS.white} />
              </TactilePressable>
              <TactilePressable
                onPress={() => s.setActiveScreen('17_analytics')}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <Text style={styles.linkAccentText}>Phân tích →</Text>
              </TactilePressable>
            </View>
          </View>

          <SwipeDeckView
            itemKey={activeMonthMeta.id}
            itemIndex={budgetMonths.length - 1 - activeBudgetMonthIdx}
            canSwipeLeft={activeBudgetMonthIdx > 0}
            canSwipeRight={activeBudgetMonthIdx < budgetMonths.length - 1}
            onSwipeLeft={() => selectBudgetMonthByIndex(activeBudgetMonthIdx - 1)}
            onSwipeRight={() => selectBudgetMonthByIndex(activeBudgetMonthIdx + 1)}
          >
            <TactilePressable
              onPress={() => s.setActiveScreen('17_analytics')}
              accessibilityRole="button"
              accessibilityLabel="Mở phân tích chi tiêu"
            >
              <CompactSegmentedDonut
                segments={s.budgets}
                periodLabel={activeMonthMeta.shortLabel}
              />
            </TactilePressable>
            <View style={styles.budgetPagerRow}>
              {[...budgetMonths].reverse().map((m) => {
                const isActive = m.id === activeMonthMeta.id;
                const origIdx = budgetMonths.findIndex((x) => x.id === m.id);
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => selectBudgetMonthByIndex(origIdx)}
                    hitSlop={6}
                    style={[styles.budgetPagerDot, isActive && styles.budgetPagerDotActive]}
                  />
                );
              })}
            </View>
          </SwipeDeckView>

          {totalBudgetLimit > 0 && (
            <TactilePressable
              onPress={() => s.setActiveScreen('20_budget_limits')}
              style={styles.budgetProgressWrap}
              accessibilityRole="button"
              accessibilityLabel="Xem hạn mức ngân sách chi tiết"
            >
              <View style={styles.budgetProgressLabels}>
                <Text style={styles.budgetProgressLabel}>
                  Đã chi {totalBudgetPct}% tổng hạn mức
                </Text>
                <Text style={styles.budgetProgressAmount}>
                  {fmtVND(totalBudgetSpent)} / {fmtVND(totalBudgetLimit)} ₫
                </Text>
              </View>
              <AnimatedProgressBar
                progress={totalBudgetSpent / Math.max(totalBudgetLimit, 1)}
                color={
                  totalBudgetPct >= 90
                    ? COLORS.red
                    : totalBudgetPct >= 75
                    ? COLORS.amber
                    : COLORS.plumAccent
                }
                trackColor={COLORS.bgChip}
                height={6}
              />
            </TactilePressable>
          )}
        </View>

        {/* Nhắc hóa đơn định kỳ */}
        <View style={[styles.sectionDivider, styles.sectionStackBase]}>
          <BillRemindersCard
            token={token ?? undefined}
            wallet={activeWalletForBills}
            monthStr={s.homeBudgetMonth}
            refreshKey={refreshKey}
            onPaid={() => {
              void handleRefresh();
            }}
            onInsufficient={(insufficientWallet, deficit) => {
              setTopupInitialAmount(deficit > 0 ? deficit : undefined);
              setTopupTargetWallet(insufficientWallet);
            }}
          />
        </View>

        {/* Lịch sử giao dịch */}
        <View
          style={[
            styles.sectionDivider,
            styles.sectionStackBase,
            s.showHomeTxMenu && styles.sectionStackOpen,
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Lịch sử giao dịch</Text>
            <TactilePressable
              onPress={() => {
                s.setField('txDatePreset', currentMonthTitle);
                s.setField('showDateDropdown', false);
                s.setField('showCatDropdown', false);
                s.setField('txHistoryCategory', 'Tất cả');
                s.setField('txHistoryWallet', 'Tất cả');
                s.setField('txHistorySearch', '');
                s.setField('showTxSearchBar', false);
                s.setActiveScreen('05c_tx_history');
              }}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            >
              <Text style={styles.linkAccentText}>Xem thêm →</Text>
            </TactilePressable>
          </View>

          <View style={[styles.txFilterRow, { zIndex: 20 }]}>
            <View style={{ position: 'relative' }}>
              <TactilePressable
                onPress={() => {
                  s.setField('showHomeTxMenu', !s.showHomeTxMenu);
                  s.setField('showHomeMonthMenu', false);
                }}
                style={styles.pillFilterBtn}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              >
                <Text style={styles.pillFilterText}>
                  {s.homeTxPeriod === 'Tất cả'
                    ? `${currentMonthTitle} (Tất cả)`
                    : s.homeTxPeriod === 'Hôm nay'
                    ? todayLabel
                    : yesterdayLabel}
                </Text>
                <View
                  style={{
                    transform: [{ rotate: s.showHomeTxMenu ? '180deg' : '0deg' }],
                  }}
                >
                  <ChevronDown size={13} color={COLORS.textSecondary} />
                </View>
              </TactilePressable>

              {s.showHomeTxMenu && (
                <View style={[styles.dropdownMenu, SHADOWS.aiCard]}>
                  {[
                    { id: 'Tất cả', label: `${currentMonthTitle} (Tất cả)` },
                    { id: 'Hôm nay', label: todayLabel },
                    { id: 'Hôm qua', label: yesterdayLabel },
                  ].map((opt) => {
                    const isSelected = s.homeTxPeriod === opt.id;
                    return (
                      <TactilePressable
                        key={opt.id}
                        onPress={() => {
                          s.setField('homeTxPeriod', opt.id);
                          s.setField('showHomeTxMenu', false);
                        }}
                        style={[styles.dropdownOption, isSelected && styles.dropdownOptionActive]}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            isSelected && styles.dropdownOptionTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        {isSelected && <Check size={13} strokeWidth={2.5} color={COLORS.white} />}
                      </TactilePressable>
                    );
                  })}
                </View>
              )}
            </View>

            <Text style={styles.txCountText}>{homeFilteredTx.length} giao dịch</Text>
          </View>

          <View>
            {homeFilteredTx.length === 0 ? (
              <Text style={[styles.txSub, { paddingVertical: 14, textAlign: 'center' }]}>
                Chưa có giao dịch nào trong mục này.
              </Text>
            ) : (
              homeFilteredTx.slice(0, 5).map((tx, idx) => {
                const IconComp = resolveIcon(tx.iconKey);
                const isPos = tx.amount > 0;
                return (
                  <TactilePressable
                    key={tx.id}
                    onPress={() => s.openTransactionDetail(tx.id)}
                    style={[styles.txRow, idx > 0 && styles.hairlineTop]}
                    accessibilityRole="button"
                    accessibilityLabel={`${tx.title}, ${tx.category}`}
                  >
                    <View style={styles.txLeft}>
                      <View style={styles.txIconCircle}>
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
          </View>
        </View>
      </ScrollableBottomSheet>

      <WalletManagementModal
        visible={showWalletModal}
        token={token || undefined}
        wallets={nonSavingsWallets}
        selectedWalletId={s.selectedBankWalletId || undefined}
        onSelectWallet={(w) => {
          const id = String(w._id || w.id || '');
          if (w.type === 'bank' && id) s.setField('selectedBankWalletId', id);
        }}
        onTopupWallet={(w) => {
          setShowWalletModal(false);
          setTopupInitialAmount(undefined);
          setTopupTargetWallet(w);
        }}
        onClose={() => setShowWalletModal(false)}
        onUpdated={() => {
          if (token) void s.hydrateFinanceData(token);
        }}
      />

      <TopupModal
        visible={!!topupTargetWallet}
        token={token || undefined}
        wallet={topupTargetWallet}
        wallets={nonSavingsWallets}
        initialAmount={topupInitialAmount}
        onClose={() => {
          setTopupTargetWallet(null);
          setTopupInitialAmount(undefined);
        }}
        onSuccess={() => {
          setTopupTargetWallet(null);
          setTopupInitialAmount(undefined);
          if (token) void s.hydrateFinanceData(token);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
  },
  headerZone: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    zIndex: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarHatAnchor: {
    position: 'relative',
    width: 40,
    height: 40,
  },
  avatarSantaHat: {
    position: 'absolute',
    top: -15,
    left: -9,
    width: 28,
    height: 21,
    transform: [{ rotate: '-26deg' }],
    zIndex: 5,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  greetingSub: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(45, 34, 53, 0.65)',
  },
  greetingName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconOrb: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  walletBarHeader: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  walletBarHint: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  manageWalletsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
  },
  manageWalletsText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  cardsScroll: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 12,
  },
  glassCard: {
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
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.plumTintStrong,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  cardSubText: {
    marginTop: 4,
    fontSize: 11.5,
    color: COLORS.textSubtle,
    fontVariant: ['tabular-nums'],
  },
  cardActionRow: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 6,
  },
  flexOne: {
    flex: 1,
  },
  cardPrimaryBtn: {
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
  },
  cardPrimaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
  },
  cardGhostBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.plumTint,
    alignItems: 'center',
  },
  cardGhostBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  cardGreenBtn: {
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.greenSoft,
    alignItems: 'center',
  },
  cardGreenBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.green,
  },
  cardLinkRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 112,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  linkAccentText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  multiActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bulkDeleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.red,
  },
  bulkDeleteText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.white,
  },
  doneText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  quickContactsRow: {
    gap: 16,
    paddingTop: 6,
    paddingRight: 6,
    paddingBottom: 2,
  },
  contactItem: {
    alignItems: 'center',
    gap: 6,
    overflow: 'visible',
  },
  contactAvatarWrap: {
    position: 'relative',
    width: 44,
    height: 44,
    overflow: 'visible',
  },
  contactAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22 /* circle */,
    overflow: 'hidden',
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactAvatarChecked: {
    backgroundColor: COLORS.plumDark,
    borderWidth: 2,
    borderColor: COLORS.plumLight,
  },
  contactInitials: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  multiBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8 /* circle */,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactName: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textBody,
    maxWidth: 60,
  },
  addContactCircle: {
    width: 44,
    height: 44,
    borderRadius: 22 /* circle */,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.placeholder,
    backgroundColor: COLORS.bgApp,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addContactLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  sectionDivider: {
    marginTop: 24,
    paddingTop: 22,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorder,
  },
  sectionStackBase: {
    position: 'relative',
    zIndex: 1,
  },
  sectionStackOpen: {
    zIndex: 50,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  budgetMascotIcon: {
    width: 26,
    height: 30,
  },
  dropdownMenu: {
    position: 'absolute',
    left: 0,
    top: 34,
    width: 196,
    padding: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    zIndex: 100,
    elevation: 8,
    gap: 2,
  },
  dropdownOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownOptionActive: {
    backgroundColor: COLORS.plumDark,
  },
  dropdownOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  dropdownOptionTextActive: {
    color: COLORS.white,
  },
  budgetHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniAddBtn: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetPagerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  budgetPagerDot: {
    width: 6,
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(94, 61, 122, 0.2)',
  },
  budgetPagerDotActive: {
    width: 18,
    backgroundColor: COLORS.plumDark,
  },
  budgetProgressWrap: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorder,
    gap: 6,
  },
  budgetProgressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  budgetProgressLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  budgetProgressAmount: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.plumDark,
    fontVariant: ['tabular-nums'],
  },
  txFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  pillFilterBtn: {
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillFilterText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  txCountText: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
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
    minWidth: 0,
  },
  txIconCircle: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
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
    fontVariant: ['tabular-nums'],
  },
});

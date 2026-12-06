<<<<<<< HEAD
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CreditCard,
  Plus,
  Search,
  Target,
  Wallet,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompactSegmentedDonut } from '../../components/Charts';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure } from '../../components/MoneyFigure';
import { StaggerItem } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { HOME_BUDGET_MONTHS } from '../../constants/seedData';
import { COLORS, fmtVND, getInitials, resolveIcon, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
=======
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { THEME } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useTransactionStore } from '../../store/useTransactionStore';
import AddTransactionModal from './AddTransactionModal';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  LogOut,
  Wallet,
  PieChart,
  Home,
  PlusCircle,
  User as UserIcon,
  Clock,
  TrendingUp,
} from 'lucide-react-native';
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe

export const HomeScreen: React.FC = () => {
  const s = useFinanceStore();
  const user = useAuthStore((st) => st.user);
  const customStk = useAuthStore((st) => st.customStk);
  const insets = useSafeAreaInsets();

<<<<<<< HEAD
  const userName = user?.username || 'Nguyễn Liên';
  const totalGoalsSavedM = (
    s.goals.reduce((sum, g) => sum + (g.current || 0), 0) / 1000000
  ).toFixed(2);
=======
export default function HomeScreen({ onLogout }: Props) {
  const { user, token, logout } = useAuthStore();
  const { transactions, summary, isLoading, fetchTransactions, fetchSummary } = useTransactionStore();

  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchSummary(token || undefined);
    fetchTransactions(token || undefined);
  }, [token]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchSummary(token || undefined),
      fetchTransactions(token || undefined),
    ]);
    setRefreshing(false);
  };
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe

  const activeMonthMeta =
    HOME_BUDGET_MONTHS.find((m) => m.id === s.homeBudgetMonth) || HOME_BUDGET_MONTHS[0];

  const homeDisplayedBudgets = s.budgets.map((b, idx) => {
    const factor = s.homeBudgetMonth === 'T11' ? 1 : activeMonthMeta.factors[idx] ?? 0.9;
    return {
      ...b,
      spent:
        s.homeBudgetMonth === 'T11'
          ? b.spent
          : Math.round((b.spent * factor) / 10000) * 10000,
    };
  });

  const homeFilteredTx = s.transactions.filter((tx) => {
    if (s.homeTxPeriod === 'Tất cả') return true;
    if (s.homeTxPeriod === 'Hôm nay') return tx.group === 'Hôm nay';
    if (s.homeTxPeriod === 'Hôm qua') return tx.group === 'Hôm qua';
    return true;
  });

  const unreadNotifCount = React.useMemo(() => {
    const budgetAlertIds = s.budgets
      .filter((b) => Math.round((b.spent / Math.max(b.limit, 1)) * 100) >= 80)
      .map((b) => `alert-budget-${b.id}`);
    const allIds = [...budgetAlertIds, ...s.transactions.map((t) => t.id)].filter(
      (id) => !s.hiddenNotifIds.includes(id)
    );
    return allIds.filter((id) => !s.readNotifIds.includes(id)).length;
  }, [s.budgets, s.transactions, s.hiddenNotifIds, s.readNotifIds]);

  const formatVND = (num: number) => {
    return (num || 0).toLocaleString('vi-VN') + ' đ';
  };

  // Tính số dư hiển thị: 10.000.000đ base + dòng tiền ròng
  const baseBalance = 10000000;
  const currentBalance = baseBalance + summary.netCashFlow;

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

<<<<<<< HEAD
      <View style={[styles.headerZone, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <StaggerItem delay={40}>
          <View style={styles.topBar}>
          <Pressable onPress={() => s.setActiveScreen('22_profile')} style={styles.profileRow}>
            <View style={[styles.avatarCircle, s.elevated && SHADOWS.activePill]}>
              <Text style={styles.avatarText}>{getInitials(userName)}</Text>
            </View>
            <View>
              <Text style={styles.greetingSub}>Chào buổi chiều,</Text>
              <Text style={styles.greetingName}>{userName}</Text>
            </View>
          </Pressable>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => {
                s.setField('globalSearchQuery', '');
                s.setActiveScreen('05d_global_search');
              }}
              style={[styles.iconOrb, s.elevated && SHADOWS.glassOrb]}
              accessibilityLabel="Tìm kiếm toàn hệ thống"
            >
              <Search size={16} strokeWidth={2} color={COLORS.plumDark} />
            </Pressable>

            <Pressable
              onPress={() => {
                s.setField('notifFilter', 'all');
                s.setField('showNotifFilterMenu', false);
                s.setField('notifMultiSelect', false);
                s.setField('selectedNotifIds', []);
                s.setActiveScreen('28_popup_balance');
              }}
              style={[styles.iconOrb, s.elevated && SHADOWS.glassOrb]}
              accessibilityLabel="Thông báo"
            >
              <Bell size={16} strokeWidth={2} color={COLORS.plumDark} />
              {unreadNotifCount > 0 && (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadBadgeText}>{unreadNotifCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
          </View>
        </StaggerItem>

        <StaggerItem delay={110}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cardsScroll}
          style={{ marginHorizontal: -20, marginTop: 14 }}
        >
          {/* Card 1: Ví chính */}
          <View style={[styles.glassCard, { width: 224 }, s.elevated && SHADOWS.glassCard]}>
            <View>
              <View style={styles.cardTopRow}>
                <View style={styles.cardLabelRow}>
                  <CreditCard size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
                  <Text style={styles.cardLabel}>Ví chính</Text>
                </View>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>Đang hoạt động</Text>
                </View>
              </View>
              <View style={{ marginTop: 10 }}>
                <MoneyFigure value={fmtVND(s.virtualBalance)} unit="₫" fontSize={21} />
=======
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284C7']} />}
      >
        {/* Thẻ Tổng quan Số dư chuẩn Figma */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Số dư khả dụng</Text>
          <Text style={styles.balanceValue}>{formatVND(currentBalance)}</Text>

          <View style={styles.cashFlowRow}>
            {/* Tiền vào (Thu nhập) */}
            <View style={styles.cashFlowItem}>
              <View style={[styles.iconCircle, { backgroundColor: '#DCFCE7' }]}>
                <ArrowDownLeft size={18} color="#16A34A" />
              </View>
              <View>
                <Text style={styles.cashFlowSub}>Tiền vào</Text>
                <Text style={[styles.cashFlowAmount, { color: '#16A34A' }]}>
                  +{formatVND(summary.totalIncome)}
                </Text>
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe
              </View>
              <Text style={styles.cardSubText}>STK: {customStk}</Text>
            </View>

<<<<<<< HEAD
            <View style={styles.cardActionRow}>
              <Pressable
                onPress={() => {
                  s.setField('verifiedRecipient', null);
                  s.setField('recipientError', '');
                  s.setField('recipientStkInput', '');
                  s.setField('transferAmount', '');
                  s.setField('transferCategory', '');
                  s.setField('transferNote', '');
                  s.setActiveScreen('12_transfer');
                }}
                style={styles.cardPrimaryBtn}
              >
                <Text style={styles.cardPrimaryBtnText}>Chuyển tiền</Text>
              </Pressable>
              <Pressable
                onPress={() => s.setActiveScreen('08_qr_scan')}
                style={styles.cardGhostBtn}
              >
                <Text style={styles.cardGhostBtnText}>Quét QR</Text>
              </Pressable>
=======
            {/* Tiền ra (Chi tiêu) */}
            <View style={styles.cashFlowItem}>
              <View style={[styles.iconCircle, { backgroundColor: '#FEE2E2' }]}>
                <ArrowUpRight size={18} color="#DC2626" />
              </View>
              <View>
                <Text style={styles.cashFlowSub}>Tiền ra</Text>
                <Text style={[styles.cashFlowAmount, { color: '#DC2626' }]}>
                  -{formatVND(summary.totalExpense)}
                </Text>
              </View>
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe
            </View>
          </View>

<<<<<<< HEAD
          {/* Card 2: Sổ Tiền Mặt Bóp */}
          <View style={[styles.glassCard, { width: 210 }, s.elevated && SHADOWS.glassCard]}>
            <View>
              <View style={styles.cardLabelRow}>
                <Wallet size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
                <Text style={styles.cardLabel}>Sổ tiền mặt bóp</Text>
              </View>
              <View style={{ marginTop: 10 }}>
                <MoneyFigure value={fmtVND(s.cashBalance)} unit="₫" fontSize={21} />
              </View>
              <Text style={styles.cardSubText}>Tiền mặt thực tế trong bóp</Text>
            </View>

            <View style={styles.cardActionRow}>
              <Pressable
                onPress={() => {
                  s.setField('cashAmount', '500000');
                  s.setField('cashSource', '');
                  s.setField('cashNote', '');
                  s.setActiveScreen('15_cash_in');
                }}
                style={styles.cardGreenBtn}
              >
                <Text style={styles.cardGreenBtnText}>+ Thu</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  s.setField('cashAmount', '45000');
                  s.setField('cashCategory', '');
                  s.setField('cashNote', '');
                  s.setActiveScreen('16_cash_out');
                }}
                style={[styles.cardGhostBtn, { flex: 1 }]}
              >
                <Text style={styles.cardGhostBtnText}>- Chi</Text>
              </Pressable>
            </View>
          </View>

          {/* Card 3: Tích lũy mục tiêu */}
          <Pressable
            onPress={() => s.setActiveScreen('29_goals')}
            style={[styles.glassCard, { width: 184 }, s.elevated && SHADOWS.glassCard]}
          >
            <View>
              <View style={styles.cardLabelRow}>
                <Target size={13} strokeWidth={1.8} color={COLORS.plumAccent} />
                <Text style={styles.cardLabel}>Tích lũy mục tiêu</Text>
              </View>
              <View style={{ marginTop: 10 }}>
                <MoneyFigure value={totalGoalsSavedM} unit="M ₫" fontSize={21} />
              </View>
              <Text style={styles.cardSubText}>{s.goals.length} quỹ đang mở</Text>
            </View>
            <View style={styles.cardLinkRow}>
              <Text style={styles.cardLinkText}>Chi tiết quỹ</Text>
              <ChevronRight size={13} color={COLORS.plumDark} />
            </View>
          </Pressable>
        </ScrollView>
        </StaggerItem>
=======
        {/* Nút bấm Tạo giao dịch nhanh */}
        <TouchableOpacity
          style={styles.quickAddBanner}
          onPress={() => setIsAddModalVisible(true)}
          activeOpacity={0.8}
        >
          <View style={styles.quickAddIcon}>
            <TrendingUp size={20} color="#0284C7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.quickAddTitle}>Ghi chép giao dịch tức thì</Text>
            <Text style={styles.quickAddSubtitle}>Tự động tính toán & cập nhật số dư ví ngay</Text>
          </View>
          <Text style={styles.quickAddPlus}>+ Thêm</Text>
        </TouchableOpacity>

        {/* Danh sách Giao dịch gần đây */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Giao dịch gần đây</Text>
          <Text style={styles.sectionCount}>{transactions.length} giao dịch</Text>
        </View>

        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Clock size={36} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có giao dịch nào</Text>
            <Text style={styles.emptyDesc}>Bấm nút "+" để thêm giao dịch thu hoặc chi đầu tiên của bạn!</Text>
          </View>
        ) : (
          <View style={styles.txList}>
            {transactions.slice(0, 10).map((tx) => {
              const isIncome = tx.type === 'income' || (tx.type as any) === 'transfer_in' || (tx.type as any) === 'p2p_in';
              const isTransfer = (tx.type as any) === 'transfer_in' || (tx.type as any) === 'transfer_out' || (tx.type as any) === 'p2p_in' || (tx.type as any) === 'p2p_out';
              const dateText = tx.transactionDate ? new Date(tx.transactionDate).toLocaleDateString('vi-VN') : '';
              return (
                <View key={tx._id || tx.id} style={styles.txItem}>
                  <View
                    style={[
                      styles.txIconCircle,
                      { backgroundColor: isIncome ? '#DCFCE7' : isTransfer ? '#EDE9FE' : '#FEE2E2' },
                    ]}
                  >
                    {isTransfer ? (
                      <ArrowLeftRight size={18} color="#7C3AED" />
                    ) : isIncome ? (
                      <ArrowDownLeft size={18} color="#16A34A" />
                    ) : (
                      <ArrowUpRight size={18} color="#DC2626" />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txTitle}>{tx.note || (isIncome ? 'Nhận tiền' : isTransfer ? 'Chuyển tiền' : 'Chi tiêu')}</Text>
                    <Text style={styles.txDate}>{dateText}</Text>
                  </View>
                  <Text
                    style={[
                      styles.txAmount,
                      { color: isIncome ? '#16A34A' : isTransfer ? '#7C3AED' : '#DC2626' },
                    ]}
                  >
                    {isIncome ? '+' : '-'}{formatVND(tx.amount)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modal Thêm Giao Dịch */}
      <AddTransactionModal
        visible={isAddModalVisible}
        onClose={() => setIsAddModalVisible(false)}
        onSuccess={() => {
          fetchSummary(token || undefined);
          fetchTransactions(token || undefined);
        }}
      />

      {/* Bottom Navigation */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.tabItem}>
          <Home size={22} color="#0284C7" />
          <Text style={[styles.tabLabel, { color: '#0284C7' }]}>Trang chủ</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem}>
          <Wallet size={22} color="#94A3B8" />
          <Text style={styles.tabLabel}>Ví tiền</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.centerAddBtn} onPress={() => setIsAddModalVisible(true)} activeOpacity={0.8}>
          <PlusCircle size={32} color="#BAE6FD" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem}>
          <PieChart size={22} color="#94A3B8" />
          <Text style={styles.tabLabel}>Ngân sách</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem}>
          <UserIcon size={22} color="#94A3B8" />
          <Text style={styles.tabLabel}>Hồ sơ</Text>
        </TouchableOpacity>
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={styles.sheetContent}
      >
        {/* Chuyển nhanh */}
        <View>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Chuyển nhanh</Text>
            {s.multiSelectMode ? (
              <View style={styles.multiActionRow}>
                {s.selectedItemIds.length > 0 && (
                  <Pressable
                    onPress={() => s.bulkDeleteSelected('contact')}
                    style={styles.bulkDeleteBtn}
                  >
                    <Text style={styles.bulkDeleteText}>
                      Xóa ({s.selectedItemIds.length})
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => {
                    s.setField('multiSelectMode', false);
                    s.setField('selectedItemIds', []);
                  }}
                >
                  <Text style={styles.doneText}>Xong</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => {
                  s.setField('contactSearch', '');
                  s.setActiveScreen('05b_contacts');
                }}
              >
                <Text style={styles.seeAllText}>Xem tất cả</Text>
              </Pressable>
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
                <Pressable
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
                    s.setField('verifiedRecipient', {
                      name: c.name,
                      stk: c.handle,
                      tag: c.tag,
                    });
                    s.setField('recipientError', '');
                    s.setActiveScreen('12_transfer');
                  }}
                  style={styles.contactItem}
                >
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
                    {s.multiSelectMode && (
                      <View style={styles.multiBadge}>
                        {isChecked ? (
                          <CheckCircle2 size={14} color={COLORS.plumAccent} />
                        ) : (
                          <Circle size={14} color="#C4BDD0" />
                        )}
                      </View>
                    )}
                  </View>
                  <Text numberOfLines={1} style={styles.contactName}>
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}

            {!s.multiSelectMode && (
              <Pressable
                onPress={() => {
                  s.setField('newContactName', '');
                  s.setField('newContactStk', '');
                  s.setField('newContactTag', 'Bạn bè');
                  s.setField('verifiedNewContact', null);
                  s.setField('newContactStkError', '');
                  s.setField('showAddContactModal', true);
                }}
                style={styles.contactItem}
              >
                <View style={styles.addContactCircle}>
                  <Plus size={16} strokeWidth={2.2} color={COLORS.plumAccent} />
                </View>
                <Text style={styles.addContactLabel}>Thêm</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>

        {/* Ngân sách tháng */}
        <View style={styles.sectionDivider}>
          <View style={[styles.sectionHeader, { zIndex: 25 }]}>
            <View style={{ position: 'relative' }}>
              <Pressable
                onPress={() => {
                  s.setField('showHomeMonthMenu', !s.showHomeMonthMenu);
                  s.setField('showHomeTxMenu', false);
                }}
                style={styles.dropdownTrigger}
              >
                <Text style={styles.sectionTitle}>
                  Ngân sách {activeMonthMeta.label.toLowerCase()}
                </Text>
                <ChevronDown size={14} color={COLORS.plumAccent} />
              </Pressable>

              {s.showHomeMonthMenu && (
                <View style={[styles.dropdownMenu, SHADOWS.aiCard]}>
                  {HOME_BUDGET_MONTHS.map((m) => {
                    const isSelected = s.homeBudgetMonth === m.id;
                    return (
                      <Pressable
                        key={m.id}
                        onPress={() => {
                          s.setField('homeBudgetMonth', m.id);
                          s.setField('showHomeMonthMenu', false);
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
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.budgetHeaderRight}>
              <Pressable
                onPress={() => s.setActiveScreen('06_budget_form')}
                style={[styles.miniAddBtn, s.elevated && SHADOWS.activePill]}
                accessibilityLabel="Thêm danh mục ngân sách"
              >
                <Plus size={14} strokeWidth={2.5} color={COLORS.white} />
              </Pressable>
              <Pressable onPress={() => s.setActiveScreen('17_analytics')}>
                <Text style={styles.linkAccentText}>Phân tích →</Text>
              </Pressable>
            </View>
          </View>

          <CompactSegmentedDonut
            segments={homeDisplayedBudgets}
            periodLabel={activeMonthMeta.shortLabel}
          />
        </View>

        {/* Lịch sử giao dịch */}
        <View style={styles.sectionDivider}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Lịch sử giao dịch</Text>
            <Pressable
              onPress={() => {
                s.setField('txDatePreset', 'Tháng 11/2026');
                s.setField('showDateDropdown', false);
                s.setField('showCatDropdown', false);
                s.setField('txHistoryCategory', 'Tất cả');
                s.setField('txHistoryWallet', 'Tất cả');
                s.setField('txHistorySearch', '');
                s.setField('showTxSearchBar', false);
                s.setActiveScreen('05c_tx_history');
              }}
            >
              <Text style={styles.linkAccentText}>Xem thêm →</Text>
            </Pressable>
          </View>

          <View style={[styles.txFilterRow, { zIndex: 20 }]}>
            <View style={{ position: 'relative' }}>
              <Pressable
                onPress={() => {
                  s.setField('showHomeTxMenu', !s.showHomeTxMenu);
                  s.setField('showHomeMonthMenu', false);
                }}
                style={styles.pillFilterBtn}
              >
                <Text style={styles.pillFilterText}>
                  {s.homeTxPeriod === 'Tất cả'
                    ? 'Tháng 11/2026 (Tất cả)'
                    : s.homeTxPeriod === 'Hôm nay'
                    ? 'Hôm nay • 30/11'
                    : 'Hôm qua • 29/11'}
                </Text>
                <ChevronDown size={13} color={COLORS.textSecondary} />
              </Pressable>

              {s.showHomeTxMenu && (
                <View style={[styles.dropdownMenu, SHADOWS.aiCard]}>
                  {[
                    { id: 'Tất cả', label: 'Tháng 11/2026 (Tất cả)' },
                    { id: 'Hôm nay', label: 'Hôm nay • 30/11' },
                    { id: 'Hôm qua', label: 'Hôm qua • 29/11' },
                  ].map((opt) => {
                    const isSelected = s.homeTxPeriod === opt.id;
                    return (
                      <Pressable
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
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <Text style={styles.txCountText}>{homeFilteredTx.length} giao dịch</Text>
          </View>

          <View>
            {homeFilteredTx.slice(0, 5).map((tx, idx) => {
              const IconComp = resolveIcon(tx.iconKey);
              const isPos = tx.amount > 0;
              return (
                <View
                  key={tx.id}
                  style={[styles.txRow, idx > 0 && styles.hairlineTop]}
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
                        {tx.source}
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
                </View>
              );
            })}
          </View>
        </View>
      </ScrollableBottomSheet>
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
<<<<<<< HEAD
=======
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  greeting: {
    fontSize: 14,
    color: '#64748B',
  },
  username: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  logoutBtn: {
    padding: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    paddingBottom: 24,
  },
  balanceCard: {
    backgroundColor: '#BAE6FD',
    borderRadius: 24,
    padding: 22,
    marginBottom: 16,
    ...THEME.shadow,
  },
  balanceLabel: {
    fontSize: 14,
    color: '#0369A1',
    fontWeight: '600',
    marginBottom: 4,
  },
  balanceValue: {
    fontSize: 30,
    fontWeight: '900',
    color: '#0C4A6E',
    marginBottom: 20,
  },
  cashFlowRow: {
    flexDirection: 'row',
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe
    justifyContent: 'space-between',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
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
    borderRadius: 8,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  cardsScroll: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 12,
  },
  glassCard: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'space-between',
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
    borderRadius: 8,
    backgroundColor: 'rgba(94, 61, 122, 0.08)',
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
  cardPrimaryBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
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
    borderRadius: 11,
    backgroundColor: 'rgba(45, 34, 53, 0.06)',
    alignItems: 'center',
  },
  cardGhostBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  cardGreenBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    backgroundColor: 'rgba(21, 128, 61, 0.1)',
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
    borderRadius: 999,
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
    paddingBottom: 2,
  },
  contactItem: {
    alignItems: 'center',
    gap: 6,
  },
  contactAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactAvatarChecked: {
    backgroundColor: COLORS.plumDark,
    borderWidth: 2,
    borderColor: 'rgba(110, 75, 142, 0.4)',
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
    borderRadius: 8,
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
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#C4BDD0',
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
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  dropdownMenu: {
    position: 'absolute',
    left: 0,
    top: 34,
    width: 196,
    padding: 6,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    zIndex: 50,
    gap: 2,
  },
  dropdownOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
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
    borderRadius: 14,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 999,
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
    borderRadius: 18,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
<<<<<<< HEAD
  txTitle: {
    fontSize: 13.5,
=======
  cashFlowSub: {
    fontSize: 12,
    color: '#64748B',
  },
  cashFlowAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
  quickAddBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
    ...THEME.shadow,
  },
  quickAddIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  quickAddSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  quickAddPlus: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284C7',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionCount: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginTop: 10,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  txList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  txItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  txIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  txDate: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  bottomBar: {
    height: 68,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: 8,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 3,
    color: '#94A3B8',
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe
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

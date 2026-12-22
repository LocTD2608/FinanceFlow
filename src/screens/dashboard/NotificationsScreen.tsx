import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, Check, CheckCircle2, ChevronDown, Circle } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { TactilePressable } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { COLORS, fmtVND, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useNotificationStore, type BalanceNotification } from '../../store/useNotificationStore';
import type { NotificationFeedItem, TransactionItem } from '../../types/finance';

interface BuildNotificationFeedParams {
  liveNotifications: BalanceNotification[];
  budgets: Array<{ id: string; name: string; spent: number; limit: number }>;
  transactions: TransactionItem[];
  hiddenNotifIds: string[];
}

export const buildNotificationFeed = ({
  liveNotifications,
  budgets,
  transactions,
  hiddenNotifIds,
}: BuildNotificationFeedParams): NotificationFeedItem[] => {
  const liveItems: NotificationFeedItem[] = liveNotifications.map((n) => {
    if (n.kind === 'financial_alert') {
      return {
        id: n.id,
        kind: 'limit',
        severity: n.level === 'danger' ? 'danger' : 'warning',
        title: n.title || 'Cảnh báo tài chính',
        note: n.body || '',
        time: formatTime(n.timestamp),
        targetScreen:
          n.type === 'goal_completed' || n.type === 'goal_expired'
            ? '29_goals'
            : '20_budget_limits',
      };
    }
    const isPositive = n.direction === 'in';
    return {
      id: n.id,
      kind: 'balance',
      isPositive,
      amountText: `${isPositive ? '+' : '-'}${fmtVND(n.amount || 0)} ₫`,
      note: (n.note || 'Biến động số dư') + (n.walletName ? ' • ' + n.walletName : ''),
      time: formatTime(n.timestamp),
      targetScreen: '05c_tx_history',
    };
  });

  const liveIds = new Set(liveItems.map((item) => item.id));
  const liveTxIds = new Set(
    liveNotifications
      .map((n) => n.transactionId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
  );
  const liveBalanceMatches = liveNotifications
    .filter((n) => n.kind !== 'financial_alert')
    .map((n) => ({
      isPositive: n.direction === 'in',
      absAmount: Math.round(Math.abs(Number(n.amount || 0))),
      normalizedNote: (n.note || '').trim().toLowerCase(),
      matched: false,
    }));

  const budgetAlerts = budgets
    .map((b): NotificationFeedItem | null => {
      const pct = Math.round((b.spent / Math.max(b.limit, 1)) * 100);
      if (pct < 80) return null;
      const rem = Math.max(b.limit - b.spent, 0);
      const isExceeded = pct >= 100;
      return {
        id: `alert-budget-${b.id}`,
        kind: 'limit',
        severity: isExceeded ? 'danger' : 'warning',
        title: isExceeded
          ? `${b.name} đã chạm trần hạn mức (${pct}%)`
          : `${b.name} sắp hết hạn mức (${pct}%)`,
        note: isExceeded
          ? `Đã dùng ${fmtVND(b.spent)} / ${fmtVND(b.limit)} ₫`
          : `Còn lại ${fmtVND(rem)} ₫ trong tổng ${fmtVND(b.limit)} ₫`,
        time: 'Cảnh báo hiện tại',
        targetScreen: '20_budget_limits',
      };
    })
    .filter((x): x is NotificationFeedItem => x !== null);

  const balanceAlerts: NotificationFeedItem[] = [];
  for (const tx of transactions) {
    if (liveIds.has(tx.id) || liveTxIds.has(tx.id)) {
      continue;
    }
    const isPos = tx.amount > 0;
    const absAmount = Math.round(Math.abs(Number(tx.amount || 0)));
    const normalizedTitle = (tx.title || '').trim().toLowerCase();

    const sigMatch = liveBalanceMatches.find(
      (m) =>
        !m.matched &&
        m.isPositive === isPos &&
        m.absAmount === absAmount &&
        (m.normalizedNote === '' ||
          m.normalizedNote === 'biến động số dư' ||
          normalizedTitle === '' ||
          m.normalizedNote.includes(normalizedTitle) ||
          normalizedTitle.includes(m.normalizedNote))
    );
    if (sigMatch) {
      sigMatch.matched = true;
      continue;
    }

    balanceAlerts.push({
      id: tx.id,
      kind: 'balance',
      isPositive: isPos,
      amountText: `${isPos ? '+' : '-'}${fmtVND(tx.amount)} ₫`,
      note: `${tx.title} • ${tx.source}`,
      time: tx.time,
      targetScreen: '05c_tx_history',
    });
  }

  const computedItems = [...budgetAlerts, ...balanceAlerts].filter(
    (item) => !liveIds.has(item.id)
  );

  return [...liveItems, ...computedItems].filter(
    (item) => !hiddenNotifIds.includes(item.id)
  );
};

const formatTime = (timestamp?: string): string => {
  if (!timestamp) return 'Vừa xong';
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return 'Vừa xong';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
};

export const NotificationsScreen: React.FC = () => {
  const s = useFinanceStore();
  const liveNotifications = useNotificationStore((st) => st.notifications);
  const liveReadIds = useNotificationStore((st) => st.readIds);
  const markAsRead = useNotificationStore((st) => st.markAsRead);
  const markAllAsRead = useNotificationStore((st) => st.markAllAsRead);
  const insets = useSafeAreaInsets();

  const notificationFeed = useMemo<NotificationFeedItem[]>(
    () =>
      buildNotificationFeed({
        liveNotifications,
        budgets: s.budgets,
        transactions: s.transactions,
        hiddenNotifIds: s.hiddenNotifIds,
      }),
    [liveNotifications, s.budgets, s.transactions, s.hiddenNotifIds]
  );

  const visibleNotifs = notificationFeed.filter((n) => {
    if (s.notifFilter === 'balance') return n.kind === 'balance';
    if (s.notifFilter === 'limit') return n.kind === 'limit';
    return true;
  });

  const notifFilterOptions = [
    { id: 'all' as const, label: 'Tất cả thông báo' },
    { id: 'balance' as const, label: 'Biến động số dư' },
    { id: 'limit' as const, label: 'Danh mục sắp hết hạn' },
  ];
  const currentFilterLabel =
    notifFilterOptions.find((t) => t.id === s.notifFilter)?.label || 'Tất cả thông báo';

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <TactilePressable
            minTouchTarget
            onPress={() => {
              s.setField('showNotifFilterMenu', false);
              s.setField('notifMultiSelect', false);
              s.setField('selectedNotifIds', []);
              s.setActiveScreen('05_home');
            }}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Trang chủ"
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </TactilePressable>
          <Text style={styles.headerTitle}>Thông báo</Text>
          {s.notifMultiSelect ? (
            <TactilePressable
              minTouchTarget
              onPress={() => {
                s.setField('notifMultiSelect', false);
                s.setField('selectedNotifIds', []);
              }}
              style={styles.headerActionBtn}
              accessibilityRole="button"
              accessibilityLabel="Xong"
            >
              <Text style={styles.actionText}>Xong</Text>
            </TactilePressable>
          ) : (
            <TactilePressable
              minTouchTarget
              onPress={() => {
                markAllAsRead();
                s.setField(
                  'readNotifIds',
                  notificationFeed.map((n) => n.id)
                );
              }}
              style={styles.headerActionBtn}
              accessibilityRole="button"
              accessibilityLabel="Đánh dấu đã đọc tất cả"
            >
              <Text style={styles.actionText}>Đọc hết</Text>
            </TactilePressable>
          )}
        </View>

        <View style={styles.filterBarRow}>
          <View style={{ position: 'relative' }}>
            <TactilePressable
              onPress={() => s.setField('showNotifFilterMenu', !s.showNotifFilterMenu)}
              style={[styles.filterPill, s.elevated && SHADOWS.glassOrb]}
              accessibilityRole="button"
              accessibilityLabel={`Lọc thông báo: ${currentFilterLabel}`}
            >
              <Text style={styles.filterPillText}>{currentFilterLabel}</Text>
              <ChevronDown size={13} color={COLORS.plumAccent} />
            </TactilePressable>

            {s.showNotifFilterMenu && (
              <View style={[styles.dropdownMenu, SHADOWS.aiCard]}>
                {notifFilterOptions.map((tab) => {
                  const isSelected = s.notifFilter === tab.id;
                  return (
                    <TactilePressable
                      key={tab.id}
                      onPress={() => {
                        s.setField('notifFilter', tab.id);
                        s.setField('showNotifFilterMenu', false);
                      }}
                      style={[styles.dropdownItem, isSelected && styles.dropdownItemActive]}
                      accessibilityRole="button"
                      accessibilityLabel={tab.label}
                    >
                      <Text
                        style={[
                          styles.dropdownText,
                          isSelected && styles.dropdownTextActive,
                        ]}
                      >
                        {tab.label}
                      </Text>
                      {isSelected && <Check size={13} color={COLORS.white} />}
                    </TactilePressable>
                  );
                })}
              </View>
            )}
          </View>

          {s.notifMultiSelect && s.selectedNotifIds.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TactilePressable
                onPress={() => {
                  s.setField(
                    'hiddenNotifIds',
                    Array.from(new Set([...s.hiddenNotifIds, ...s.selectedNotifIds]))
                  );
                  s.setField('selectedNotifIds', []);
                  s.setField('notifMultiSelect', false);
                }}
                style={styles.hideBtn}
                accessibilityRole="button"
                accessibilityLabel={`Ẩn ${s.selectedNotifIds.length} thông báo`}
              >
                <Text style={styles.hideBtnText}>Ẩn ({s.selectedNotifIds.length})</Text>
              </TactilePressable>
              <TactilePressable
                onPress={() => s.bulkDeleteSelected('notif')}
                style={styles.deleteBtn}
                accessibilityRole="button"
                accessibilityLabel={`Xóa ${s.selectedNotifIds.length} thông báo`}
              >
                <Text style={styles.deleteBtnText}>Xóa ({s.selectedNotifIds.length})</Text>
              </TactilePressable>
            </View>
          )}
        </View>
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 112 }}
      >
        {visibleNotifs.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>Không có thông báo nào.</Text>
          </View>
        ) : (
          visibleNotifs.map((n, idx) => {
            const isRead = s.readNotifIds.includes(n.id) || liveReadIds.includes(n.id);
            const isUnread = !isRead;
            const isChecked = s.selectedNotifIds.includes(n.id);
            const bgColor =
              n.kind === 'limit'
                ? n.severity === 'danger'
                  ? 'rgba(254, 242, 242, 0.88)'
                  : 'rgba(255, 251, 235, 0.88)'
                : isUnread
                ? COLORS.bgApp
                : COLORS.white;

            return (
              <TactilePressable
                key={n.id}
                onLongPress={() => {
                  if (!s.notifMultiSelect) {
                    s.setField('contextMenuItem', {
                      id: n.id,
                      kind: 'notif',
                      title: (n.kind === 'limit' ? n.title : n.amountText) || 'Thông báo',
                      subtitle: n.note,
                      amount: 0,
                      iconKey: 'receipt',
                      iconBg: n.kind === 'limit' ? COLORS.redSoft : COLORS.bgChip,
                      iconColor: n.kind === 'limit' ? COLORS.red : COLORS.plumAccent,
                    });
                  }
                }}
                onPress={() => {
                  if (s.notifMultiSelect) {
                    s.toggleNotifSelectId(n.id);
                    return;
                  }
                  markAsRead(n.id);
                  if (!s.readNotifIds.includes(n.id)) {
                    s.setField('readNotifIds', [...s.readNotifIds, n.id]);
                  }
                  if (n.kind === 'balance') {
                    const liveItem = liveNotifications.find((ln) => ln.id === n.id);
                    const candidateTxId = liveItem?.transactionId || n.id;
                    const matchedTx = s.transactions.find((t) => t.id === candidateTxId);
                    if (matchedTx) {
                      s.openTransactionDetail(matchedTx.id);
                    }
                  }
                }}
                style={[
                  styles.notifRow,
                  { backgroundColor: bgColor },
                  idx > 0 && styles.hairlineTop,
                ]}
              >
                <View style={styles.notifLeft}>
                  {s.notifMultiSelect &&
                    (isChecked ? (
                      <CheckCircle2 size={18} color={COLORS.plumAccent} style={{ marginTop: 2 }} />
                    ) : (
                      <Circle size={18} color={COLORS.placeholder} style={{ marginTop: 2 }} />
                    ))}

                  <View style={{ flex: 1 }}>
                    {n.kind === 'balance' ? (
                      <Text
                        style={[
                          styles.balanceText,
                          { color: n.isPositive ? COLORS.green : COLORS.red },
                        ]}
                      >
                        {n.amountText}
                      </Text>
                    ) : (
                      <Text
                        style={[
                          styles.limitText,
                          { color: n.severity === 'danger' ? COLORS.red : COLORS.amber },
                        ]}
                      >
                        {n.title}
                      </Text>
                    )}
                    <Text style={styles.noteText}>{n.note}</Text>
                    <Text style={styles.timeText}>{n.time}</Text>
                  </View>
                </View>

                {isUnread && !s.notifMultiSelect && <View style={styles.unreadDot} />}
              </TactilePressable>
            );
          })
        )}
      </ScrollableBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  header: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.md, zIndex: 20 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.plumDark },
  headerActionBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontSize: 12, fontWeight: '600', color: COLORS.plumAccent },
  filterBarRow: {
    marginTop: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 30,
  },
  filterPill: {
    paddingLeft: 14,
    paddingRight: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterPillText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumDark },
  dropdownMenu: {
    position: 'absolute',
    left: 0,
    top: 38,
    width: 192,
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
  dropdownItemActive: { backgroundColor: COLORS.plumDark },
  dropdownText: { fontSize: 12, fontWeight: '600', color: COLORS.textBody },
  dropdownTextActive: { color: COLORS.white },
  hideBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
  },
  hideBtnText: { fontSize: 11, fontWeight: '600', color: COLORS.plumDark },
  deleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.red,
  },
  deleteBtnText: { fontSize: 11, fontWeight: '600', color: COLORS.white },
  emptyWrap: { paddingVertical: 56, alignItems: 'center' },
  emptyText: { fontSize: 12.5, color: COLORS.textMuted },
  notifRow: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  notifLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md, flex: 1 },
  balanceText: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  limitText: { fontSize: 13.5, fontWeight: '700' },
  noteText: { marginTop: 2, fontSize: 12, color: COLORS.textBody },
  timeText: { marginTop: SPACING.xs, fontSize: 11, color: COLORS.textMuted },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4, /* circle */
    backgroundColor: COLORS.plumSoft,
    marginTop: SPACING.sm,
  },
});

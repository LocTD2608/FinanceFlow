import React, { useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  BarChart2,
  Bell,
  ChevronRight,
  Lock,
  Plus,
  QrCode,
  Receipt,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  User,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { TactilePressable } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { COLORS, fmtVND, RADIUS, resolveIcon, SHADOWS, SPACING } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import type { QuickContact } from '../../types/finance';

export const handleSelectSearchContact = (
  s: ReturnType<typeof useFinanceStore.getState>,
  c: QuickContact,
  token?: string | null
) => {
  s.setField('recipientStkInput', c.handle);
  s.setField('recipientError', '');
  if (token) {
    s.setField('verifiedRecipient', null);
    s.setField('selectedRecipientBankId', null);
    void s.verifyRecipientAccount(c.handle);
  } else {
    s.setField('verifiedRecipient', { name: c.name, stk: c.handle, tag: c.tag });
  }
  s.setActiveScreen('12_transfer');
};

export const handleSelectSearchTransaction = (
  s: ReturnType<typeof useFinanceStore.getState>,
  txTitle: string,
  txId?: string
) => {
  s.setField('txDatePreset', 'Tất cả');
  s.setField('txHistoryCategory', 'Tất cả');
  s.setField('txHistoryWallet', 'Tất cả');
  s.setField('txHistorySearch', txTitle);
  s.setField('showTxSearchBar', true);
  s.setActiveScreen('05c_tx_history');
  if (txId) {
    s.openTransactionDetail(txId);
  }
};

interface SearchEntry {
  id: string;
  title: string;
  desc: string;
  keywords: string;
  icon: LucideIcon;
  onSelect: () => void;
}

export const GlobalSearchScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();

  const hasActiveCashWallet = token
    ? s.wallets.length > 0
      ? s.wallets.some((w) => !w.isArchived && w.type === 'cash')
      : Boolean(s.cashWalletId)
    : true;

  const globalSystemItems = useMemo<SearchEntry[]>(() => {
    const coreActions: SearchEntry[] = [
      {
        id: 'act-transfer',
        title: 'Chuyển tiền Ví chính',
        desc: 'Chuyển khoản nhanh theo STK hoặc danh bạ',
        keywords: 'chuyen tien vi chinh stk chuyen khoan',
        icon: Send,
        onSelect: () => {
          s.setField('verifiedRecipient', null);
          s.setField('recipientError', '');
          s.setField('recipientStkInput', '');
          s.setField('transferAmount', '');
          s.setField('transferCategory', '');
          s.setField('transferNote', '');
          s.setActiveScreen('12_transfer');
        },
      },
      {
        id: 'act-qr',
        title: 'Quét mã QR thanh toán',
        desc: 'VietQR, ShopeePay, Ví FinanceFlow',
        keywords: 'quet ma qr thanh toan vietqr shopeepay',
        icon: QrCode,
        onSelect: () => s.setActiveScreen('08_qr_scan'),
      },
      ...(hasActiveCashWallet
        ? [
            {
              id: 'act-cash-out',
              title: 'Ghi nhận - Chi tiền mặt bóp',
              desc: 'Trừ chi tiêu tiền mặt hằng ngày',
              keywords: 'chi tien mat bop tru tien tieu vat',
              icon: Wallet,
              onSelect: () => {
                s.setField('cashAmount', '45000');
                s.setField('cashCategory', '');
                s.setField('cashNote', '');
                s.setActiveScreen('16_cash_out');
              },
            },
          ]
        : []),
      {
        id: 'act-history',
        title: 'Lịch sử giao dịch & Sao kê',
        desc: 'Lọc theo thời gian, danh mục, nguồn tiền',
        keywords: 'lich su giao dich sao ke tim kiem',
        icon: Receipt,
        onSelect: () => s.setActiveScreen('05c_tx_history'),
      },
      {
        id: 'act-contacts',
        title: 'Danh bạ người nhận',
        desc: 'Quản lý danh sách STK đã lưu',
        keywords: 'danh ba nguoi nhan stk ban be',
        icon: User,
        onSelect: () => {
          s.setField('contactSearch', '');
          s.setActiveScreen('05b_contacts');
        },
      },
      {
        id: 'act-analytics',
        title: 'Phân tích dòng tiền & Tài sản',
        desc: 'Biểu đồ thu chi và biến động tài sản ròng',
        keywords: 'phan tich dong tien tai san bieu do bao cao',
        icon: BarChart2,
        onSelect: () => s.setActiveScreen('17_analytics'),
      },
      {
        id: 'act-rank-exp',
        title: 'Xếp hạng khoản chi lớn',
        desc: 'Xem các khoản chi tiêu cao nhất theo kỳ',
        keywords: 'xep hang khoan chi lon top chi tieu',
        icon: TrendingUp,
        onSelect: () => s.setActiveScreen('18_rank_expense'),
      },
      {
        id: 'act-rank-cat',
        title: 'Xếp hạng danh mục chi tiêu',
        desc: 'Tỷ trọng từng danh mục ngân sách',
        keywords: 'xep hang danh muc ty trong bieu do tron',
        icon: SlidersHorizontal,
        onSelect: () => s.setActiveScreen('19_rank_category'),
      },
      {
        id: 'act-limits',
        title: 'Danh mục & Hạn mức chi tiêu',
        desc: 'Theo dõi mức dùng và số dư còn lại từng mục',
        keywords: 'danh muc han muc ngan sach vuot muc',
        icon: AlertCircle,
        onSelect: () => s.setActiveScreen('20_budget_limits'),
      },
      {
        id: 'act-add-budget',
        title: 'Thêm danh mục ngân sách mới',
        desc: 'Thiết lập hạn mức chi tiêu theo tháng',
        keywords: 'them danh muc moi tao ngan sach',
        icon: Plus,
        onSelect: () => s.setActiveScreen('06_budget_form'),
      },
      {
        id: 'act-goals',
        title: 'Quỹ mục tiêu tích lũy',
        desc: 'Theo dõi tiến độ, nạp hoặc rút quỹ về Ví tiền ảo',
        keywords: 'muc tieu tich luy quy tiet kiem nap rut',
        icon: Target,
        onSelect: () => s.setActiveScreen('29_goals'),
      },
      {
        id: 'act-add-goal',
        title: 'Tạo mục tiêu tích lũy mới',
        desc: 'Đặt số tiền mục tiêu và ngày tới hạn',
        keywords: 'tao muc tieu moi them quy tich luy',
        icon: ShieldCheck,
        onSelect: () => s.setActiveScreen('24_goal_add'),
      },
      {
        id: 'act-ai',
        title: 'Trợ lý Snowe AI',
        desc: 'Hỏi đáp nhanh tình hình thu chi và gợi ý tiết kiệm',
        keywords: 'tro ly ai snowe chiikawa tu van tai chinh',
        icon: Sparkles,
        onSelect: () => s.setActiveScreen('25_ai'),
      },
      {
        id: 'act-notif',
        title: 'Thông báo biến động & Hạn mức',
        desc: 'Biến động số dư và danh mục sắp hết hạn mức',
        keywords: 'thong bao bien dong so du sap het han',
        icon: Bell,
        onSelect: () => s.setActiveScreen('28_popup_balance'),
      },
      {
        id: 'act-profile',
        title: 'Hồ sơ cá nhân & Bảo mật',
        desc: 'Chỉnh sửa thông tin, FaceID, xác thực 2FA',
        keywords: 'ho so ca nhan bao mat faceid 2fa doi mat khau',
        icon: Lock,
        onSelect: () => s.setActiveScreen('22_profile'),
      },
    ];

    const budgetItems: SearchEntry[] = s.budgets.map((b) => ({
      id: `search-b-${b.id}`,
      title: `Danh mục: ${b.name}`,
      desc: `Đã chi ${fmtVND(b.spent)} / ${fmtVND(b.limit)} ₫`,
      keywords: `danh muc ${b.name}`.toLowerCase(),
      icon: resolveIcon(b.iconKey),
      onSelect: () => {
        s.setField('selectedCategoryId', b.id);
        s.setField('catSourceFilter', 'Tất cả');
        s.setActiveScreen('21_category_detail');
      },
    }));

    const goalItems: SearchEntry[] = s.goals.map((g) => ({
      id: `search-g-${g.id}`,
      title: `Mục tiêu: ${g.name}`,
      desc: `Đã tích lũy ${fmtVND(g.current)} / ${fmtVND(g.target)} ₫`,
      keywords: `muc tieu quy ${g.name}`.toLowerCase(),
      icon: resolveIcon(g.iconKey),
      onSelect: () => {
        s.setField('selectedGoalId', g.id);
        s.setField('goalActionMode', 'deposit');
        s.setActiveScreen('30_goal_detail');
      },
    }));

    const contactItems: SearchEntry[] = s.quickContacts.map((c) => ({
      id: `search-c-${c.id}`,
      title: `Chuyển tới ${c.name}`,
      desc: `STK: ${c.handle} • ${c.tag}`,
      keywords: `nguoi nhan chuyen tien ${c.name} ${c.handle} ${c.tag}`.toLowerCase(),
      icon: Send,
      onSelect: () => handleSelectSearchContact(s, c, token),
    }));

    const txItems: SearchEntry[] = s.transactions.map((t) => ({
      id: `search-tx-${t.id}`,
      title: t.title,
      desc: `${t.amount > 0 ? '+' : '-'}${fmtVND(t.amount)} ₫ • ${t.source}`,
      keywords: `giao dich ${t.title} ${t.category} ${t.source}`.toLowerCase(),
      icon: resolveIcon(t.iconKey),
      onSelect: () => handleSelectSearchTransaction(s, t.title, t.id),
    }));

    return [...coreActions, ...budgetItems, ...goalItems, ...contactItems, ...txItems];
  }, [s, token, hasActiveCashWallet]);

  const q = s.globalSearchQuery.trim().toLowerCase();
  const searchResults = q
    ? globalSystemItems.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q) ||
          item.keywords.includes(q)
      )
    : globalSystemItems;

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <TactilePressable
            minTouchTarget
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Trang chủ"
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </TactilePressable>
          <Text style={styles.headerTitle}>Tìm kiếm hệ thống</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={[styles.searchBar, s.elevated && SHADOWS.glassOrb]}>
          <Search size={15} color={COLORS.textMuted} />
          <TextInput
            autoFocus
            value={s.globalSearchQuery}
            onChangeText={(t) => s.setField('globalSearchQuery', t)}
            placeholder="Tìm chuyển tiền, quét QR, hạn mức, mục tiêu..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {!!s.globalSearchQuery && (
            <TactilePressable
              onPress={() => s.setField('globalSearchQuery', '')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa tìm kiếm"
            >
              <X size={14} color={COLORS.textMuted} />
            </TactilePressable>
          )}
        </View>
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 112 }}
      >
        {searchResults.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>Không tìm thấy kết quả phù hợp.</Text>
          </View>
        ) : (
          searchResults.map((item, idx) => {
            const ItemIcon = item.icon;
            return (
              <TactilePressable
                key={item.id}
                onPress={item.onSelect}
                style={[styles.row, idx > 0 && styles.hairlineTop]}
                accessibilityRole="button"
                accessibilityLabel={item.title}
              >
                <View style={styles.rowLeft}>
                  <View style={styles.iconCircle}>
                    <ItemIcon size={16} strokeWidth={1.9} color={COLORS.plumDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.title}>
                      {item.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.desc}>
                      {item.desc}
                    </Text>
                  </View>
                </View>
                <ChevronRight size={15} color={COLORS.textMuted} />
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
  header: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.lg, zIndex: 10 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerSpacer: { width: 44 },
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
  searchBar: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.textPrimary, paddingVertical: 0 },
  emptyWrap: { paddingVertical: 48, alignItems: 'center' },
  emptyText: { fontSize: 12.5, color: COLORS.textMuted },
  row: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, flex: 1 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  desc: { fontSize: 11.5, color: COLORS.textMuted },
});

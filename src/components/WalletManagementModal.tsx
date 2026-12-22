import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  Modal,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import {
  Wallet as WalletIcon,
  Landmark,
  PiggyBank,
  Layers,
  Plus,
  Edit3,
  Trash2,
  ArrowLeftRight,
  Check,
  type LucideIcon,
} from 'lucide-react-native';
import { walletApi, WalletItem } from '../api/wallet';
import { transactionApi } from '../api/transaction';
import { COLORS, RADIUS, SHADOWS, SPACING, TYPOGRAPHY } from '../constants/theme';
import { useAuthStore } from '../store/useAuthStore';
import { isAuthExpiredMessage, useFinanceStore } from '../store/useFinanceStore';
import { formatBalanceWithUnit } from '../utils/balanceMask';
import { TactilePressable } from './Motion';
import { AnimatedSegmentedTabs, type SegmentedTabOption } from './ui/AnimatedSegmentedTabs';
import { ModalSheetFrame, TactileButton, ConfirmDialogModal } from './ui/Primitives';

interface WalletConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

interface Props {
  visible: boolean;
  token?: string;
  wallets: WalletItem[];
  selectedWalletId?: string;
  onSelectAllWallets?: () => void;
  onSelectWallet: (wallet: WalletItem) => void;
  onTopupWallet: (wallet: WalletItem) => void;
  onClose: () => void;
  onUpdated: () => void;
}

type ModalTab = 'list' | 'form' | 'transfer';

interface WalletTypeMeta {
  type: WalletItem['type'];
  label: string;
  defaultName: string;
  icon: LucideIcon;
  color: string;
  softBg: string;
}

// Chỉ cho phép tạo mới 2 loại ví trên UI: Ví tiền mặt & Ví ngân hàng
const CREATABLE_WALLET_TYPES: WalletTypeMeta[] = [
  {
    type: 'cash',
    label: 'Tiền mặt',
    defaultName: 'Ví tiền mặt',
    icon: WalletIcon,
    color: COLORS.walletCash,
    softBg: COLORS.greenSoft,
  },
  {
    type: 'bank',
    label: 'Ngân hàng',
    defaultName: 'Ví ngân hàng',
    icon: Landmark,
    color: COLORS.walletBank,
    softBg: COLORS.plumTintStrong,
  },
];

// Hệ thống chỉ gồm 3 loại ví: Tiền mặt, Ngân hàng và Tiết kiệm (dành cho Mục tiêu tiết kiệm)
const ALL_WALLET_TYPE_META: WalletTypeMeta[] = [
  ...CREATABLE_WALLET_TYPES,
  {
    type: 'savings',
    label: 'Tiết kiệm',
    defaultName: 'Ví tiết kiệm',
    icon: PiggyBank,
    color: COLORS.walletSavings,
    softBg: COLORS.amberSoft,
  },
];

const POPULAR_BANKS = [
  'MB Bank',
  'Vietcombank',
  'Techcombank',
  'BIDV',
  'VietinBank',
  'ACB',
  'TPBank',
  'VPBank',
];

const ACTION_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 } as const;

const getWalletId = (w?: WalletItem | null) => (w ? (w._id || w.id || '') : '');

export default function WalletManagementModal({
  visible,
  token,
  wallets,
  selectedWalletId,
  onSelectAllWallets,
  onSelectWallet,
  onTopupWallet,
  onClose,
  onUpdated,
}: Props) {
  const privacyHideBalances = useAuthStore((st) => st.privacyHideBalances);
  const activeWallets = wallets.filter((w) => !w.isArchived);
  const totalAllBalance = activeWallets.reduce((sum, w) => sum + (w.balance || 0), 0);
  const hasActiveCashWallet = activeWallets.some((w) => w.type === 'cash');
  const sharedAccountNumber = activeWallets.find((w) => !!w.accountNumber)?.accountNumber || null;

  const [tab, setTab] = useState<ModalTab>('list');
  const [editingWallet, setEditingWallet] = useState<WalletItem | null>(null);
  const formScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Form states (Create / Edit)
  const [walletType, setWalletType] = useState<'cash' | 'bank'>('bank');
  const [balanceStr, setBalanceStr] = useState('');
  const [bankName, setBankName] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Transfer states
  const [sourceId, setSourceId] = useState('');
  const [destId, setDestId] = useState('');
  const [transferAmountStr, setTransferAmountStr] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [transferError, setTransferError] = useState('');
  const [confirmDialog, setConfirmDialog] = useState<WalletConfirmDialogState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [cashNoticeWalletId, setCashNoticeWalletId] = useState<string | null>(null);
  const [transferDeleteModal, setTransferDeleteModal] = useState<{
    wallet: WalletItem;
    targetId: string;
    error?: string;
  } | null>(null);
  const [transferDeleteLoading, setTransferDeleteLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setTab('list');
      setEditingWallet(null);
      setFormError('');
      setTransferError('');
      setCashNoticeWalletId(null);
      setTransferDeleteModal(null);
      if (activeWallets.length >= 1) {
        const firstId =
          selectedWalletId && selectedWalletId !== 'ALL'
            ? selectedWalletId
            : getWalletId(activeWallets[0]);
        setSourceId(firstId);
        const second = activeWallets.find((w) => getWalletId(w) !== firstId);
        setDestId(second ? getWalletId(second) : '');
      }
    }
  }, [visible]);

  const getTypeMeta = (type: WalletItem['type']) => {
    return ALL_WALLET_TYPE_META.find((t) => t.type === type) || CREATABLE_WALLET_TYPES[0];
  };

  /**
   * Tự động đặt tên ví theo Loại ví đã chọn (kèm tên ngân hàng hoặc đánh số nếu trùng)
   */
  const buildAutoWalletName = (
    type: WalletItem['type'],
    customBankName: string,
    excludeWalletId?: string
  ): string => {
    const meta = getTypeMeta(type);
    const trimmedBank = customBankName.trim();
    const baseName =
      type === 'bank' && trimmedBank
        ? `${meta.defaultName} (${trimmedBank})`
        : meta.defaultName;

    const others = activeWallets.filter((w) => getWalletId(w) !== excludeWalletId);
    if (!others.some((w) => w.name.toLowerCase() === baseName.toLowerCase())) {
      return baseName;
    }

    let idx = 2;
    while (others.some((w) => w.name.toLowerCase() === `${baseName} ${idx}`.toLowerCase())) {
      idx += 1;
    }
    return `${baseName} ${idx}`;
  };

  const openCreateForm = () => {
    setEditingWallet(null);
    setWalletType(hasActiveCashWallet ? 'bank' : 'cash');
    setBalanceStr('');
    setBankName('');
    setFormError('');
    setTab('form');
  };

  const openEditForm = (wallet: WalletItem) => {
    setEditingWallet(wallet);
    setWalletType('bank');
    setBankName(wallet.bankName || '');
    setFormError('');
    setTab('form');
  };

  const openTransferTab = () => {
    if (activeWallets.length < 2) {
      setConfirmDialog({
        title: 'Thông báo',
        message: 'Bạn cần có ít nhất 2 ví để chuyển tiền nội bộ. Hãy tạo thêm ví mới trước.',
        confirmLabel: 'Đã hiểu',
        cancelLabel: '',
        onConfirm: () => setConfirmDialog(null),
      });
      return;
    }
    const firstId =
      selectedWalletId && selectedWalletId !== 'ALL'
        ? selectedWalletId
        : getWalletId(activeWallets[0]);
    setSourceId(firstId);
    const second = activeWallets.find((w) => getWalletId(w) !== firstId);
    setDestId(second ? getWalletId(second) : '');
    setTransferAmountStr('');
    setTransferNote('');
    setTransferError('');
    setTab('transfer');
  };

  const handleTabChange = (nextTab: ModalTab) => {
    if (nextTab === tab) return;
    if (nextTab === 'list') {
      setEditingWallet(null);
      setTab('list');
    } else if (nextTab === 'form') {
      openCreateForm();
    } else {
      openTransferTab();
    }
  };

  const handleSaveWallet = async () => {
    Keyboard.dismiss();

    setSubmitting(true);
    setFormError('');
    try {
      if (editingWallet) {
        const wId = getWalletId(editingWallet);
        const autoName = buildAutoWalletName('bank', bankName, wId);
        // Chỉnh sửa Ví ngân hàng: chỉ cập nhật tên ngân hàng & tên ví tương ứng, KHÔNG sửa số dư
        const res = await walletApi.updateWallet(token, wId, {
          name: autoName,
          type: 'bank',
          bankName: bankName.trim() || undefined,
        });
        if (res.success) {
          onUpdated();
          setEditingWallet(null);
          setTab('list');
        } else {
          if (isAuthExpiredMessage(res.message)) {
            onClose();
            await useAuthStore.getState().logout();
            useFinanceStore.getState().setActiveScreen('02_login');
            useFinanceStore.getState().setField('validationPopup', {
              title: 'Phiên đăng nhập đã hết hạn',
              message: 'Token cũ không còn hợp lệ. Vui lòng đăng nhập lại để tạo và quản lý ví.',
            });
            return;
          }
          setFormError(res.message || 'Không thể cập nhật ví.');
        }
      } else {
        if (walletType === 'cash' && hasActiveCashWallet) {
          setFormError('Bạn đã có Ví tiền mặt đang hoạt động.');
          setSubmitting(false);
          return;
        }

        const rawNum = balanceStr.replace(/[^0-9]/g, '');
        const numericBalance = rawNum ? Number(rawNum) : 0;
        if (!Number.isFinite(numericBalance) || numericBalance < 0) {
          setFormError('Số dư ban đầu phải là số >= 0.');
          setSubmitting(false);
          return;
        }

        const autoName = buildAutoWalletName(walletType, bankName);
        const res = await walletApi.createWallet(token, {
          name: autoName,
          type: walletType,
          balance: numericBalance,
          bankName: walletType === 'bank' ? bankName.trim() || undefined : undefined,
        });
        if (res.success) {
          onUpdated();
          if (res.data) {
            onSelectWallet(res.data);
          }
          setTab('list');
        } else {
          if (isAuthExpiredMessage(res.message)) {
            onClose();
            await useAuthStore.getState().logout();
            useFinanceStore.getState().setActiveScreen('02_login');
            useFinanceStore.getState().setField('validationPopup', {
              title: 'Phiên đăng nhập đã hết hạn',
              message: 'Token cũ không còn hợp lệ. Vui lòng đăng nhập lại để tạo và quản lý ví.',
            });
            return;
          }
          setFormError(res.message || 'Không thể tạo ví mới.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteWallet = (wallet: WalletItem) => {
    if (activeWallets.length <= 1) {
      setConfirmDialog({
        title: 'Không thể xóa',
        message: 'Hệ thống yêu cầu giữ lại ít nhất 1 ví đang hoạt động.',
        confirmLabel: 'Đã hiểu',
        cancelLabel: '',
        onConfirm: () => setConfirmDialog(null),
      });
      return;
    }
    if ((wallet.balance || 0) > 0) {
      const otherWallets = activeWallets.filter((w) => getWalletId(w) !== getWalletId(wallet));
      if (otherWallets.length === 0) {
        setConfirmDialog({
          title: 'Không thể xóa',
          message: 'Hệ thống yêu cầu giữ lại ít nhất 1 ví đang hoạt động.',
          confirmLabel: 'Đã hiểu',
          cancelLabel: '',
          onConfirm: () => setConfirmDialog(null),
        });
        return;
      }
      setTransferDeleteModal({
        wallet,
        targetId: getWalletId(otherWallets[0]),
        error: '',
      });
      return;
    }
    setConfirmDialog({
      title: 'Xóa ví',
      message: `Bạn có chắc muốn xóa mềm ví "${wallet.name}"? Lịch sử giao dịch của ví vẫn được bảo toàn.`,
      confirmLabel: 'Xóa ví',
      cancelLabel: 'Hủy',
      destructive: true,
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const res = await walletApi.deleteWallet(token, getWalletId(wallet));
          if (res.success) {
            setConfirmDialog(null);
            onUpdated();
          } else {
            const msg =
              res.code === 'WALLET_BALANCE_NOT_ZERO'
                ? 'Không thể xóa ví đang còn số dư. Vui lòng chuyển hết tiền sang ví khác trước khi xóa.'
                : res.message || 'Không thể xóa ví.';
            setConfirmDialog({
              title: 'Không thể xóa ví',
              message: msg,
              confirmLabel: 'Đã hiểu',
              cancelLabel: '',
              onConfirm: () => setConfirmDialog(null),
            });
          }
        } finally {
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleTransfer = async () => {
    Keyboard.dismiss();
    if (!sourceId || !destId) {
      setTransferError('Vui lòng chọn ví nguồn và ví đích.');
      return;
    }
    if (sourceId === destId) {
      setTransferError('Ví nguồn và ví đích phải khác nhau.');
      return;
    }
    const amount = Number(transferAmountStr.replace(/[^0-9]/g, ''));
    if (!amount || amount <= 0) {
      setTransferError('Vui lòng nhập số tiền chuyển hợp lệ (> 0 đ).');
      return;
    }

    setSubmitting(true);
    setTransferError('');
    try {
      const res = await transactionApi.createTransaction(token, {
        type: 'transfer',
        walletId: sourceId,
        destinationWalletId: destId,
        amount,
        note: transferNote.trim() || 'Chuyển tiền nội bộ giữa các ví',
      });
      if (res.success) {
        onUpdated();
        setTab('list');
      } else {
        setTransferError(res.message || 'Chuyển tiền thất bại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeFormType: 'cash' | 'bank' = editingWallet ? 'bank' : walletType;
  const previewAutoName = buildAutoWalletName(
    activeFormType,
    bankName,
    editingWallet ? getWalletId(editingWallet) : undefined
  );

  const tabOptions: Array<SegmentedTabOption<ModalTab>> = [
    { key: 'list', label: 'Danh sách', badge: activeWallets.length },
    { key: 'form', label: editingWallet ? 'Sửa ví' : '+ Tạo ví' },
    { key: 'transfer', label: 'Chuyển nội bộ' },
  ];

  const modalTitle =
    tab === 'list'
      ? 'Quản lý Đa Ví'
      : tab === 'form'
      ? editingWallet
        ? 'Cập nhật Ví ngân hàng'
        : 'Tạo Ví Mới'
      : 'Chuyển tiền nội bộ';

  const modalSubtitle =
    tab === 'list'
      ? `${activeWallets.length} ví hoạt động • ${totalAllBalance.toLocaleString('vi-VN')} đ`
      : undefined;

  const footerContent =
    tab === 'list' ? (
      <View style={styles.listFooterRow}>
        <View style={styles.flex1}>
          <TactileButton
            label="Thêm ví mới"
            variant="primary"
            size="md"
            fullWidth
            leftIcon={<Plus size={18} color={COLORS.white} />}
            onPress={openCreateForm}
          />
        </View>
        {activeWallets.length >= 2 && (
          <View style={styles.flex1}>
            <TactileButton
              label="Chuyển tiền nội bộ"
              variant="secondary"
              size="md"
              fullWidth
              leftIcon={<ArrowLeftRight size={18} color={COLORS.plumDark} />}
              onPress={openTransferTab}
            />
          </View>
        )}
      </View>
    ) : tab === 'form' ? (
      <View style={styles.formActionRow}>
        <View style={styles.flex1}>
          <TactileButton
            label="Quay lại"
            variant="secondary"
            size="md"
            fullWidth
            disabled={submitting}
            onPress={() => {
              setEditingWallet(null);
              setTab('list');
            }}
          />
        </View>
        <View style={styles.flex16}>
          <TactileButton
            label={editingWallet ? 'Lưu thay đổi' : 'Tạo ví ngay'}
            variant="primary"
            size="md"
            fullWidth
            loading={submitting}
            disabled={submitting}
            onPress={handleSaveWallet}
          />
        </View>
      </View>
    ) : (
      <View style={styles.formActionRow}>
        <View style={styles.flex1}>
          <TactileButton
            label="Quay lại"
            variant="secondary"
            size="md"
            fullWidth
            disabled={submitting}
            onPress={() => setTab('list')}
          />
        </View>
        <View style={styles.flex16}>
          <TactileButton
            label="Xác nhận chuyển"
            variant="primary"
            size="md"
            fullWidth
            loading={submitting}
            disabled={submitting}
            onPress={handleTransfer}
          />
        </View>
      </View>
    );

  return (
    <>
    <ModalSheetFrame
      visible={visible}
      title={modalTitle}
      subtitle={modalSubtitle}
      onClose={onClose}
      footer={footerContent}
    >
      <View style={styles.tabWrap}>
        <AnimatedSegmentedTabs
          options={tabOptions}
          value={tab}
          onChange={handleTabChange}
          compact
        />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.kavWrap}
      >
        <ScrollView
          ref={formScrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {tab === 'list' && (
            <View>
              {/* Thẻ chọn chế độ: Tất cả các ví (Tổng hợp) */}
              {onSelectAllWallets && (
                <TactilePressable
                  style={[
                    styles.walletCard,
                    selectedWalletId === 'ALL' && styles.walletCardSelected,
                  ]}
                  onPress={() => {
                    onSelectAllWallets();
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Chọn tất cả các ví"
                >
                  <View style={styles.walletTopRow}>
                    <View style={[styles.iconBox, { backgroundColor: COLORS.infoSoft }]}>
                      <Layers size={20} color={COLORS.info} />
                    </View>
                    <View style={styles.flex1}>
                      <View style={styles.nameRow}>
                        <Text style={styles.walletName} numberOfLines={1}>
                          Tất cả các ví
                        </Text>
                        {selectedWalletId === 'ALL' && (
                          <View style={styles.activeBadge}>
                            <Check size={12} color={COLORS.white} />
                            <Text style={styles.activeBadgeText}>Đang chọn</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.walletMeta}>
                        Tổng hợp toàn bộ {activeWallets.length} ví đang hoạt động
                      </Text>
                    </View>
                  </View>
                  <View style={styles.walletBottomRow}>
                    <Text style={[styles.walletBalance, TYPOGRAPHY.tabularNum]}>
                      {formatBalanceWithUnit(totalAllBalance, privacyHideBalances, 'đ')}
                    </Text>
                    <Text style={styles.summaryLinkText}>Xem tổng hợp</Text>
                  </View>
                </TactilePressable>
              )}

              {activeWallets.map((w) => {
                const id = getWalletId(w);
                const isSelected = id === selectedWalletId;
                const meta = getTypeMeta(w.type);
                const IconComp = meta.icon;
                const displayAccountNumber =
                  w.accountNumber || (w.type === 'bank' ? sharedAccountNumber : null);

                return (
                  <TactilePressable
                    key={id}
                    style={[styles.walletCard, isSelected && styles.walletCardSelected]}
                    onPress={() => {
                      if (w.type === 'cash') {
                        setCashNoticeWalletId(id);
                        return;
                      }
                      setCashNoticeWalletId(null);
                      onSelectWallet(w);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Chọn ${w.name}`}
                  >
                    <View style={styles.walletTopRow}>
                      <View style={[styles.iconBox, { backgroundColor: meta.softBg }]}>
                        <IconComp size={20} color={meta.color} />
                      </View>
                      <View style={styles.flex1}>
                        <View style={styles.nameRow}>
                          <Text style={styles.walletName} numberOfLines={1}>
                            {w.name}
                          </Text>
                          {isSelected && (
                            <View style={styles.activeBadge}>
                              <Check size={12} color={COLORS.white} />
                              <Text style={styles.activeBadgeText}>Đang chọn</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.walletMeta}>
                          {meta.label}
                          {w.bankName ? ` • ${w.bankName}` : ''}
                          {displayAccountNumber ? ` • STK: ${displayAccountNumber}` : ''}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.walletBottomRow}>
                      <Text style={[styles.walletBalance, TYPOGRAPHY.tabularNum]}>
                        {formatBalanceWithUnit(w.balance || 0, privacyHideBalances, 'đ')}
                      </Text>
                      <View style={styles.walletActions}>
                        <TactilePressable
                          hitSlop={ACTION_HIT_SLOP}
                          style={styles.actionChipTopup}
                          onPress={() => {
                            onSelectWallet(w);
                            onClose();
                            setTimeout(() => onTopupWallet(w), 150);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Nạp tiền vào ${w.name}`}
                        >
                          <Plus size={14} color={COLORS.green} />
                          <Text style={styles.actionChipTopupText}>Nạp</Text>
                        </TactilePressable>
                        {/* Chỉ hiện nút Sửa cho Ví ngân hàng (để cập nhật Tên ngân hàng) */}
                        {w.type === 'bank' && (
                          <TactilePressable
                            hitSlop={ACTION_HIT_SLOP}
                            style={styles.actionIconBtn}
                            onPress={() => openEditForm(w)}
                            accessibilityRole="button"
                            accessibilityLabel={`Chỉnh sửa ${w.name}`}
                          >
                            <Edit3 size={16} color={COLORS.plumAccent} />
                          </TactilePressable>
                        )}
                        <TactilePressable
                          hitSlop={ACTION_HIT_SLOP}
                          style={styles.actionIconBtn}
                          onPress={() => handleDeleteWallet(w)}
                          accessibilityRole="button"
                          accessibilityLabel={`Xóa ${w.name}`}
                        >
                          <Trash2 size={16} color={COLORS.red} />
                        </TactilePressable>
                      </View>
                    </View>
                    {w.type === 'cash' && cashNoticeWalletId === id && (
                      <Text style={styles.cashDefaultNote}>
                        Ví tiền mặt dùng cho chi tiêu tiền mặt trực tiếp, không thể đặt làm ví thanh toán mặc định.
                      </Text>
                    )}
                  </TactilePressable>
                );
              })}
            </View>
          )}

          {tab === 'form' && (
            <View>
              {!editingWallet && (
                <>
                  <Text style={styles.label}>Chọn loại ví *</Text>
                  <View style={styles.typeGrid}>
                    {CREATABLE_WALLET_TYPES.map((item) => {
                      const IconComp = item.icon;
                      const isCashDisabled = item.type === 'cash' && hasActiveCashWallet;
                      const active = walletType === item.type && !isCashDisabled;

                      return (
                        <View key={item.type} style={styles.typeGridItem}>
                          <TactilePressable
                            disabled={isCashDisabled}
                            style={[
                              styles.typeChip,
                              active && {
                                borderColor: item.color,
                                backgroundColor: item.softBg,
                              },
                              isCashDisabled && styles.typeChipDisabled,
                            ]}
                            onPress={() => {
                              setWalletType(item.type as 'cash' | 'bank');
                              setFormError('');
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={item.defaultName}
                            accessibilityState={{ selected: active, disabled: isCashDisabled }}
                          >
                            <IconComp
                              size={16}
                              color={
                                isCashDisabled
                                  ? COLORS.textMuted
                                  : active
                                  ? item.color
                                  : COLORS.textSecondary
                              }
                            />
                            <View style={styles.flex1}>
                              <Text
                                style={[
                                  styles.typeChipText,
                                  active && { color: item.color, fontWeight: '800' },
                                  isCashDisabled && styles.typeChipTextDisabled,
                                ]}
                              >
                                {item.defaultName}
                              </Text>
                              {isCashDisabled && (
                                <Text style={styles.alreadyExistsTag}>Đã có</Text>
                              )}
                            </View>
                          </TactilePressable>
                        </View>
                      );
                    })}
                  </View>
                </>
              )}

              <View style={styles.autoNamePreview}>
                <Text style={styles.autoNameLabel}>Tên ví hiển thị:</Text>
                <Text style={styles.autoNameValue}>{previewAutoName}</Text>
              </View>

              {activeFormType === 'bank' && (
                <>
                  <Text style={styles.label}>Chọn nhanh ngân hàng (hoặc bỏ trống)</Text>
                  <View style={styles.bankQuickRow}>
                    {POPULAR_BANKS.map((bank) => {
                      const isPicked = bankName.trim().toLowerCase() === bank.toLowerCase();
                      return (
                        <TactilePressable
                          key={bank}
                          style={[styles.bankChip, isPicked && styles.bankChipActive]}
                          onPress={() => {
                            setBankName(isPicked ? '' : bank);
                            setFormError('');
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={bank}
                          accessibilityState={{ selected: isPicked }}
                        >
                          <Text
                            style={[
                              styles.bankChipText,
                              isPicked && styles.bankChipTextActive,
                            ]}
                          >
                            {bank}
                          </Text>
                        </TactilePressable>
                      );
                    })}
                  </View>

                  <Text style={styles.label}>Tên ngân hàng (tuỳ chọn)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Nhập tên ngân hàng khác hoặc bỏ trống..."
                    placeholderTextColor={COLORS.placeholder}
                    value={bankName}
                    onChangeText={(t) => {
                      setBankName(t);
                      setFormError('');
                    }}
                  />

                  {!!sharedAccountNumber && (
                    <Text style={styles.sharedAccountNote}>
                      Ví ngân hàng dùng chung STK của tài khoản: {sharedAccountNumber}
                    </Text>
                  )}
                </>
              )}

              {/* Khi tạo mới: cho phép đặt số dư ban đầu. Khi sửa ví: KHÔNG cho sửa số dư hiện tại */}
              {!editingWallet ? (
                <>
                  <Text style={styles.label}>Số dư ban đầu (VNĐ)</Text>
                  <TextInput
                    style={[styles.amountInput, TYPOGRAPHY.tabularNum]}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={COLORS.placeholder}
                    onFocus={() => {
                      setTimeout(() => formScrollRef.current?.scrollToEnd({ animated: true }), 120);
                    }}
                    value={
                      balanceStr
                        ? Number(balanceStr.replace(/[^0-9]/g, '') || 0).toLocaleString('vi-VN')
                        : ''
                    }
                    onChangeText={(t) => {
                      const raw = t.replace(/[^0-9]/g, '');
                      setBalanceStr(raw);
                      setFormError('');
                    }}
                  />
                </>
              ) : (
                <View style={styles.readonlyBalanceBox}>
                  <Text style={styles.readonlyBalanceLabel}>
                    Số dư hiện tại (không chỉnh sửa trực tiếp)
                  </Text>
                  <Text style={[styles.readonlyBalanceValue, TYPOGRAPHY.tabularNum]}>
                    {(editingWallet.balance || 0).toLocaleString('vi-VN')} đ
                  </Text>
                  <Text style={styles.readonlyBalanceHint}>
                    Sử dụng nút &quot;Nạp tiền (+)&quot; hoặc ghi nhận Thu/Chi để thay đổi số dư ví.
                  </Text>
                </View>
              )}

              {!!formError && <Text style={styles.errorText}>{formError}</Text>}
            </View>
          )}

          {tab === 'transfer' && (
            <View>
              <Text style={styles.label}>Từ ví nguồn</Text>
              <View style={styles.walletSelectRow}>
                {activeWallets.map((w) => {
                  const id = getWalletId(w);
                  const active = id === sourceId;
                  return (
                    <TactilePressable
                      key={id}
                      style={[styles.walletPill, active && styles.walletPillActive]}
                      onPress={() => {
                        setSourceId(id);
                        if (destId === id) {
                          const other = activeWallets.find((x) => getWalletId(x) !== id);
                          if (other) setDestId(getWalletId(other));
                        }
                        setTransferError('');
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Ví nguồn ${w.name}`}
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.walletPillName, active && styles.walletPillNameActive]}>
                        {w.name}
                      </Text>
                      <Text
                        style={[
                          styles.walletPillBal,
                          TYPOGRAPHY.tabularNum,
                          active && styles.walletPillBalActive,
                        ]}
                      >
                        {(w.balance || 0).toLocaleString('vi-VN')} đ
                      </Text>
                    </TactilePressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Đến ví đích</Text>
              <View style={styles.walletSelectRow}>
                {activeWallets.map((w) => {
                  const id = getWalletId(w);
                  const active = id === destId;
                  return (
                    <TactilePressable
                      key={id}
                      style={[styles.walletPill, active && styles.walletPillDestActive]}
                      onPress={() => {
                        setDestId(id);
                        setTransferError('');
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Ví đích ${w.name}`}
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.walletPillName, active && styles.walletPillNameActive]}>
                        {w.name}
                      </Text>
                      <Text
                        style={[
                          styles.walletPillBal,
                          TYPOGRAPHY.tabularNum,
                          active && styles.walletPillBalDestActive,
                        ]}
                      >
                        {(w.balance || 0).toLocaleString('vi-VN')} đ
                      </Text>
                    </TactilePressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Số tiền chuyển (VNĐ)</Text>
              <TextInput
                style={[styles.amountInput, TYPOGRAPHY.tabularNum]}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={COLORS.placeholder}
                value={
                  transferAmountStr
                    ? Number(transferAmountStr.replace(/[^0-9]/g, '') || 0).toLocaleString('vi-VN')
                    : ''
                }
                onChangeText={(t) => {
                  setTransferAmountStr(t.replace(/[^0-9]/g, ''));
                  setTransferError('');
                }}
              />

              <Text style={styles.label}>Ghi chú</Text>
              <TextInput
                style={styles.input}
                placeholder="Chuyển tiền nội bộ..."
                placeholderTextColor={COLORS.placeholder}
                value={transferNote}
                onChangeText={setTransferNote}
              />

              {!!transferError && <Text style={styles.errorText}>{transferError}</Text>}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ModalSheetFrame>

    <ConfirmDialogModal
      visible={!!confirmDialog}
      title={confirmDialog?.title ?? ''}
      message={confirmDialog?.message ?? ''}
      confirmLabel={confirmDialog?.confirmLabel}
      cancelLabel={confirmDialog?.cancelLabel}
      destructive={confirmDialog?.destructive}
      loading={confirmLoading}
      onConfirm={() => {
        void confirmDialog?.onConfirm();
      }}
      onCancel={() => {
        if (!confirmLoading) setConfirmDialog(null);
      }}
    />

    <Modal
      visible={!!transferDeleteModal}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!transferDeleteLoading) setTransferDeleteModal(null);
      }}
    >
      <View style={styles.tdOverlay}>
        <View style={[styles.tdCard, SHADOWS.aiCard]}>
          <Text style={styles.tdTitle}>Ví còn số dư trước khi xóa</Text>
          <Text style={styles.tdMessage}>
            {transferDeleteModal
              ? `Ví "${transferDeleteModal.wallet.name}" đang còn ${formatBalanceWithUnit(
                  transferDeleteModal.wallet.balance || 0,
                  privacyHideBalances,
                  'đ'
                )}. Chọn ví nhận để chuyển toàn bộ số dư rồi xóa mềm ví:`
              : ''}
          </Text>
          <View style={styles.tdTargetList}>
            {transferDeleteModal &&
              activeWallets
                .filter((w) => getWalletId(w) !== getWalletId(transferDeleteModal.wallet))
                .map((target) => {
                  const tId = getWalletId(target);
                  const active = transferDeleteModal.targetId === tId;
                  return (
                    <TactilePressable
                      key={tId}
                      onPress={() =>
                        setTransferDeleteModal((prev) =>
                          prev ? { ...prev, targetId: tId, error: '' } : null
                        )
                      }
                      style={[styles.tdTargetChip, active && styles.tdTargetChipActive]}
                      accessibilityRole="button"
                      accessibilityLabel={`Chuyển sang ${target.name}`}
                    >
                      <Text
                        style={[
                          styles.tdTargetChipText,
                          active && styles.tdTargetChipTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {target.name} • {formatBalanceWithUnit(target.balance || 0, privacyHideBalances, 'đ')}
                      </Text>
                    </TactilePressable>
                  );
                })}
          </View>
          {!!transferDeleteModal?.error && (
            <Text style={styles.errorText}>{transferDeleteModal.error}</Text>
          )}
          <View style={styles.tdActions}>
            <View style={styles.flex1}>
              <TactileButton
                label="Hủy"
                variant="secondary"
                size="md"
                fullWidth
                disabled={transferDeleteLoading}
                onPress={() => setTransferDeleteModal(null)}
              />
            </View>
            <View style={styles.flex16}>
              <TactileButton
                label="Chuyển & Xóa ví"
                variant="danger"
                size="md"
                fullWidth
                loading={transferDeleteLoading}
                disabled={transferDeleteLoading || !transferDeleteModal?.targetId}
                onPress={async () => {
                  if (!transferDeleteModal || transferDeleteLoading) return;
                  const src = transferDeleteModal.wallet;
                  const srcId = getWalletId(src);
                  const dstId = transferDeleteModal.targetId;
                  setTransferDeleteLoading(true);
                  try {
                    const txRes = await transactionApi.createTransaction(token, {
                      type: 'transfer',
                      walletId: srcId,
                      destinationWalletId: dstId,
                      amount: src.balance || 0,
                      note: `Chuyển toàn bộ số dư trước khi xóa ví ${src.name}`,
                    });
                    if (!txRes.success) {
                      setTransferDeleteModal((prev) =>
                        prev
                          ? { ...prev, error: txRes.message || 'Không thể chuyển số dư trước khi xóa.' }
                          : null
                      );
                      return;
                    }
                    const delRes = await walletApi.deleteWallet(token, srcId);
                    if (!delRes.success) {
                      setTransferDeleteModal((prev) =>
                        prev
                          ? { ...prev, error: delRes.message || 'Đã chuyển tiền nhưng chưa thể xóa ví.' }
                          : null
                      );
                      onUpdated();
                      return;
                    }
                    setTransferDeleteModal(null);
                    onUpdated();
                  } finally {
                    setTransferDeleteLoading(false);
                  }
                }}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  tabWrap: {
    marginBottom: SPACING.md,
  },
  kavWrap: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.md,
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
  flex16: {
    flex: 1.6,
  },
  walletCard: {
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1.5,
    borderColor: COLORS.bgBorder,
  },
  walletCardSelected: {
    borderColor: COLORS.plumAccent,
    backgroundColor: COLORS.surfaceSubtle,
    ...SHADOWS.glassOrb,
  },
  walletTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.sm,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  walletName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    backgroundColor: COLORS.plumAccent,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
    flexShrink: 0,
  },
  activeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.white,
  },
  walletMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  walletBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.bgBorder,
    paddingTop: SPACING.sm,
  },
  walletBalance: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  summaryLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  walletActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  actionChipTopup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: COLORS.greenBorder,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    minHeight: 34,
    borderRadius: RADIUS.sm,
  },
  actionChipTopupText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.green,
  },
  actionIconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listFooterRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textBody,
    marginBottom: SPACING.sm,
    marginTop: SPACING.sm,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: SPACING.sm,
  },
  typeGridItem: {
    width: '48%',
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
  },
  typeChipDisabled: {
    backgroundColor: COLORS.bgPill,
    borderColor: COLORS.bgBorder,
    opacity: 0.65,
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  typeChipTextDisabled: {
    color: COLORS.textMuted,
  },
  alreadyExistsTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginTop: 1,
  },
  autoNamePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    gap: SPACING.sm,
  },
  autoNameLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  autoNameValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  bankQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  bankChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
  },
  bankChipActive: {
    borderColor: COLORS.plumAccent,
    backgroundColor: COLORS.bgChip,
  },
  bankChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  bankChipTextActive: {
    color: COLORS.plumDark,
    fontWeight: '800',
  },
  sharedAccountNote: {
    fontSize: 11.5,
    color: COLORS.plumAccent,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  input: {
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  amountInput: {
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  readonlyBalanceBox: {
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
  },
  readonlyBalanceLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  readonlyBalanceValue: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  readonlyBalanceHint: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  walletSelectRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  walletPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
  },
  walletPillActive: {
    borderColor: COLORS.plumDark,
    backgroundColor: COLORS.plumDark,
  },
  walletPillDestActive: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.green,
  },
  walletPillName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  walletPillNameActive: {
    color: COLORS.white,
  },
  walletPillBal: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  walletPillBalActive: {
    color: COLORS.textOnDarkMuted,
  },
  walletPillBalDestActive: {
    color: COLORS.greenSoft,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: '600',
    marginTop: SPACING.sm,
  },
  formActionRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  cashDefaultNote: {
    marginTop: SPACING.sm,
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.amber,
    lineHeight: 16,
  },
  tdOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  tdCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  tdTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.plumDark,
  },
  tdMessage: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  tdTargetList: {
    gap: SPACING.sm,
  },
  tdTargetChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
  },
  tdTargetChipActive: {
    borderColor: COLORS.plumAccent,
    backgroundColor: COLORS.plumTintStrong,
  },
  tdTargetChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  tdTargetChipTextActive: {
    color: COLORS.plumAccent,
    fontWeight: '700',
  },
  tdActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
});

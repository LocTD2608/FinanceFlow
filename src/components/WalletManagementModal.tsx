import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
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
  X,
} from 'lucide-react-native';
import { walletApi, WalletItem } from '../api/wallet';
import { transactionApi } from '../api/transaction';
import { COLORS } from '../constants/theme';
import { useAuthStore } from '../store/useAuthStore';
import { isAuthExpiredMessage, useFinanceStore } from '../store/useFinanceStore';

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
  icon: any;
  color: string;
}

// Chỉ cho phép tạo mới 2 loại ví trên UI: Ví tiền mặt & Ví ngân hàng
const CREATABLE_WALLET_TYPES: WalletTypeMeta[] = [
  { type: 'cash', label: 'Tiền mặt', defaultName: 'Ví tiền mặt', icon: WalletIcon, color: COLORS.plumSoft },
  { type: 'bank', label: 'Ngân hàng', defaultName: 'Ví ngân hàng', icon: Landmark, color: COLORS.plumAccent },
];

// Hệ thống chỉ gồm 3 loại ví: Tiền mặt, Ngân hàng và Tiết kiệm (dành cho Mục tiêu tiết kiệm)
const ALL_WALLET_TYPE_META: WalletTypeMeta[] = [
  ...CREATABLE_WALLET_TYPES,
  { type: 'savings', label: 'Tiết kiệm', defaultName: 'Ví tiết kiệm', icon: PiggyBank, color: '#F59E0B' },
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
  const activeWallets = wallets.filter((w) => !w.isArchived);
  const totalAllBalance = activeWallets.reduce((sum, w) => sum + (w.balance || 0), 0);
  const hasActiveCashWallet = activeWallets.some((w) => w.type === 'cash');
  const sharedAccountNumber = activeWallets.find((w) => !!w.accountNumber)?.accountNumber || null;

  const [tab, setTab] = useState<ModalTab>('list');
  const [editingWallet, setEditingWallet] = useState<WalletItem | null>(null);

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

  useEffect(() => {
    if (visible) {
      setTab('list');
      setEditingWallet(null);
      setFormError('');
      setTransferError('');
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
      useFinanceStore.getState().setField('validationPopup', {
        title: 'Chưa đủ số lượng ví',
        message: 'Bạn cần có ít nhất 2 ví để chuyển tiền nội bộ. Hãy tạo thêm ví mới trước.',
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
    const store = useFinanceStore.getState();
    if (activeWallets.length <= 1) {
      store.setField('validationPopup', {
        title: 'Không thể xóa ví',
        message: 'Hệ thống yêu cầu giữ lại ít nhất 1 ví đang hoạt động.',
      });
      return;
    }
    store.setField('textConfirmModal', {
      title: 'Xóa ví?',
      message: `Bạn có chắc muốn xóa mềm ví "${wallet.name}"? Lịch sử giao dịch của ví vẫn được bảo toàn.`,
      confirmLabel: 'Xóa ví',
      isDestructive: true,
      onConfirm: () => {
        useFinanceStore.getState().setField('textConfirmModal', null);
        void (async () => {
          const res = await walletApi.deleteWallet(token, getWalletId(wallet));
          if (res.success) {
            onUpdated();
          } else {
            useFinanceStore.getState().setField('validationPopup', {
              title: 'Không thể xóa ví',
              message: res.message || 'Không thể xóa ví lúc này.',
            });
          }
        })();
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

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            {/* Header */}
            <View style={styles.headerRow}>
              <Text style={styles.title}>
                {tab === 'list'
                  ? 'Quản lý Đa Ví'
                  : tab === 'form'
                  ? editingWallet
                    ? 'Cập nhật Ví ngân hàng'
                    : 'Tạo Ví Mới'
                  : 'Chuyển tiền nội bộ'}
              </Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X size={20} color="#475569" />
              </TouchableOpacity>
            </View>

            {/* Sub-navigation tabs */}
            <View style={styles.tabBar}>
              <TouchableOpacity
                style={[styles.tabBtn, tab === 'list' && styles.tabBtnActive]}
                onPress={() => {
                  setEditingWallet(null);
                  setTab('list');
                }}
              >
                <Text style={[styles.tabText, tab === 'list' && styles.tabTextActive]}>
                  Danh sách ({activeWallets.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabBtn, tab === 'form' && styles.tabBtnActive]}
                onPress={openCreateForm}
              >
                <Text style={[styles.tabText, tab === 'form' && styles.tabTextActive]}>
                  {editingWallet ? 'Sửa ví' : '+ Tạo ví'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabBtn, tab === 'transfer' && styles.tabBtnActive]}
                onPress={openTransferTab}
              >
                <Text style={[styles.tabText, tab === 'transfer' && styles.tabTextActive]}>
                  Chuyển nội bộ
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {tab === 'list' && (
                <View style={{ paddingBottom: 16 }}>
                  {/* Thẻ chọn chế độ: Tất cả các ví (Tổng hợp) */}
                  {onSelectAllWallets && (
                    <TouchableOpacity
                      style={[
                        styles.walletCard,
                        selectedWalletId === 'ALL' && styles.walletCardSelected,
                      ]}
                      onPress={() => {
                        onSelectAllWallets();
                        onClose();
                      }}
                      activeOpacity={0.8}
                    >
                      <View style={styles.walletTopRow}>
                        <View style={[styles.iconBox, { backgroundColor: COLORS.bgChip }]}>
                          <Layers size={20} color={COLORS.plumAccent} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.nameRow}>
                            <Text style={styles.walletName} numberOfLines={1}>
                              Tất cả các ví
                            </Text>
                            {selectedWalletId === 'ALL' && (
                              <View style={styles.activeBadge}>
                                <Check size={12} color="#FFFFFF" />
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
                        <Text style={styles.walletBalance}>
                          {totalAllBalance.toLocaleString('vi-VN')} đ
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.plumAccent }}>
                          Xem tổng hợp
                        </Text>
                      </View>
                    </TouchableOpacity>
                  )}

                  {activeWallets.map((w) => {
                    const id = getWalletId(w);
                    const isSelected = id === selectedWalletId;
                    const meta = getTypeMeta(w.type);
                    const IconComp = meta.icon;
                    const displayAccountNumber =
                      w.accountNumber || (w.type === 'bank' ? sharedAccountNumber : null);

                    return (
                      <TouchableOpacity
                        key={id}
                        style={[styles.walletCard, isSelected && styles.walletCardSelected]}
                        onPress={() => {
                          onSelectWallet(w);
                          onClose();
                        }}
                        activeOpacity={0.8}
                      >
                        <View style={styles.walletTopRow}>
                          <View style={[styles.iconBox, { backgroundColor: `${meta.color}18` }]}>
                            <IconComp size={20} color={meta.color} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={styles.nameRow}>
                              <Text style={styles.walletName} numberOfLines={1}>
                                {w.name}
                              </Text>
                              {isSelected && (
                                <View style={styles.activeBadge}>
                                  <Check size={12} color="#FFFFFF" />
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
                          <Text style={styles.walletBalance}>
                            {(w.balance || 0).toLocaleString('vi-VN')} đ
                          </Text>
                          <View style={styles.walletActions}>
                            <TouchableOpacity
                              style={styles.actionChipTopup}
                              onPress={() => {
                                onSelectWallet(w);
                                onClose();
                                setTimeout(() => onTopupWallet(w), 150);
                              }}
                            >
                              <Plus size={14} color={COLORS.plumAccent} />
                              <Text style={styles.actionChipTopupText}>Nạp</Text>
                            </TouchableOpacity>
                            {/* Chỉ hiện nút Sửa cho Ví ngân hàng (để cập nhật Tên ngân hàng) */}
                            {w.type === 'bank' && (
                              <TouchableOpacity
                                style={styles.actionIconBtn}
                                onPress={() => openEditForm(w)}
                              >
                                <Edit3 size={16} color={COLORS.plumAccent} />
                              </TouchableOpacity>
                            )}
                            {activeWallets.length > 1 && (
                              <TouchableOpacity
                                style={styles.actionIconBtn}
                                onPress={() => handleDeleteWallet(w)}
                              >
                                <Trash2 size={16} color="#EF4444" />
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  <View style={styles.listFooterRow}>
                    <TouchableOpacity style={styles.addWalletBtn} onPress={openCreateForm}>
                      <Plus size={18} color="#FFFFFF" />
                      <Text style={styles.addWalletBtnText}>Thêm ví mới</Text>
                    </TouchableOpacity>
                    {activeWallets.length >= 2 && (
                      <TouchableOpacity style={styles.transferQuickBtn} onPress={openTransferTab}>
                        <ArrowLeftRight size={18} color={COLORS.plumAccent} />
                        <Text style={styles.transferQuickBtnText}>Chuyển tiền nội bộ</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}

              {tab === 'form' && (
                <View style={{ paddingBottom: 16 }}>
                  {!editingWallet && (
                    <>
                      <Text style={styles.label}>Chọn loại ví *</Text>
                      <View style={styles.typeGrid}>
                        {CREATABLE_WALLET_TYPES.map((item) => {
                          const IconComp = item.icon;
                          const isCashDisabled = item.type === 'cash' && hasActiveCashWallet;
                          const active = walletType === item.type && !isCashDisabled;

                          return (
                            <TouchableOpacity
                              key={item.type}
                              disabled={isCashDisabled}
                              style={[
                                styles.typeChip,
                                active && {
                                  borderColor: item.color,
                                  backgroundColor: `${item.color}14`,
                                },
                                isCashDisabled && styles.typeChipDisabled,
                              ]}
                              onPress={() => {
                                setWalletType(item.type as 'cash' | 'bank');
                                setFormError('');
                              }}
                              activeOpacity={0.75}
                            >
                              <IconComp
                                size={16}
                                color={
                                  isCashDisabled
                                    ? '#94A3B8'
                                    : active
                                    ? item.color
                                    : '#64748B'
                                }
                              />
                              <View style={{ flex: 1 }}>
                                <Text
                                  style={[
                                    styles.typeChipText,
                                    active && { color: item.color, fontWeight: '800' },
                                    isCashDisabled && { color: '#94A3B8' },
                                  ]}
                                >
                                  {item.defaultName}
                                </Text>
                                {isCashDisabled && (
                                  <Text style={styles.alreadyExistsTag}>Đã có</Text>
                                )}
                              </View>
                            </TouchableOpacity>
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
                            <TouchableOpacity
                              key={bank}
                              style={[styles.bankChip, isPicked && styles.bankChipActive]}
                              onPress={() => {
                                setBankName(isPicked ? '' : bank);
                                setFormError('');
                              }}
                              activeOpacity={0.75}
                            >
                              <Text
                                style={[
                                  styles.bankChipText,
                                  isPicked && styles.bankChipTextActive,
                                ]}
                              >
                                {bank}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      <Text style={styles.label}>Tên ngân hàng (tuỳ chọn)</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Nhập tên ngân hàng khác hoặc bỏ trống..."
                        placeholderTextColor="#94A3B8"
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
                        style={styles.amountInput}
                        keyboardType="number-pad"
                        placeholder="0"
                        placeholderTextColor="#94A3B8"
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
                      <Text style={styles.readonlyBalanceValue}>
                        {(editingWallet.balance || 0).toLocaleString('vi-VN')} đ
                      </Text>
                      <Text style={styles.readonlyBalanceHint}>
                        Sử dụng nút "Nạp tiền (+)" hoặc ghi nhận Thu/Chi để thay đổi số dư ví.
                      </Text>
                    </View>
                  )}

                  {!!formError && <Text style={styles.errorText}>{formError}</Text>}

                  <View style={styles.formActionRow}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => {
                        setEditingWallet(null);
                        setTab('list');
                      }}
                      disabled={submitting}
                    >
                      <Text style={styles.cancelText}>Quay lại</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.submitBtn}
                      onPress={handleSaveWallet}
                      disabled={submitting}
                    >
                      {submitting ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text style={styles.submitText}>
                          {editingWallet ? 'Lưu thay đổi' : 'Tạo ví ngay'}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {tab === 'transfer' && (
                <View style={{ paddingBottom: 16 }}>
                  <Text style={styles.label}>Từ ví nguồn</Text>
                  <View style={styles.walletSelectRow}>
                    {activeWallets.map((w) => {
                      const id = getWalletId(w);
                      const active = id === sourceId;
                      return (
                        <TouchableOpacity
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
                        >
                          <Text style={[styles.walletPillName, active && styles.walletPillNameActive]}>
                            {w.name}
                          </Text>
                          <Text style={[styles.walletPillBal, active && styles.walletPillBalActive]}>
                            {(w.balance || 0).toLocaleString('vi-VN')} đ
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.label}>Đến ví đích</Text>
                  <View style={styles.walletSelectRow}>
                    {activeWallets.map((w) => {
                      const id = getWalletId(w);
                      const active = id === destId;
                      return (
                        <TouchableOpacity
                          key={id}
                          style={[styles.walletPill, active && styles.walletPillDestActive]}
                          onPress={() => {
                            setDestId(id);
                            setTransferError('');
                          }}
                        >
                          <Text style={[styles.walletPillName, active && styles.walletPillNameActive]}>
                            {w.name}
                          </Text>
                          <Text style={[styles.walletPillBal, active && styles.walletPillBalActive]}>
                            {(w.balance || 0).toLocaleString('vi-VN')} đ
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.label}>Số tiền chuyển (VNĐ)</Text>
                  <TextInput
                    style={styles.amountInput}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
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
                    placeholderTextColor="#94A3B8"
                    value={transferNote}
                    onChangeText={setTransferNote}
                  />

                  {!!transferError && <Text style={styles.errorText}>{transferError}</Text>}

                  <View style={styles.formActionRow}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => setTab('list')}
                      disabled={submitting}
                    >
                      <Text style={styles.cancelText}>Quay lại</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.submitBtn}
                      onPress={handleTransfer}
                      disabled={submitting}
                    >
                      {submitting ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text style={styles.submitText}>Xác nhận chuyển</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
    maxHeight: '88%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: COLORS.plumAccent,
    fontWeight: '800',
  },
  walletCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  walletCardSelected: {
    borderColor: COLORS.plumAccent,
    backgroundColor: COLORS.bgSoft,
  },
  walletTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  walletName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.plumDark,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    flexShrink: 0,
  },
  activeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  walletMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  walletBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 10,
  },
  walletBalance: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  walletActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionChipTopup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.bgChip,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  actionChipTopupText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  actionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listFooterRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  addWalletBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.plumDark,
    paddingVertical: 13,
    borderRadius: 14,
  },
  addWalletBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  transferQuickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.bgChip,
    paddingVertical: 13,
    borderRadius: 14,
  },
  transferQuickBtnText: {
    color: COLORS.plumAccent,
    fontWeight: '800',
    fontSize: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
    marginTop: 8,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  typeChip: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  typeChipDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    opacity: 0.65,
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    flexShrink: 1,
  },
  alreadyExistsTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#94A3B8',
    marginTop: 1,
  },
  autoNamePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgSoft,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    gap: 8,
  },
  autoNameLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  autoNameValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
    textAlign: 'right',
  },
  bankQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  bankChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  bankChipActive: {
    borderColor: COLORS.plumAccent,
    backgroundColor: COLORS.bgChip,
  },
  bankChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  bankChipTextActive: {
    color: COLORS.plumAccent,
    fontWeight: '800',
  },
  sharedAccountNote: {
    fontSize: 11.5,
    color: COLORS.plumAccent,
    fontWeight: '600',
    marginTop: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0F172A',
  },
  amountInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  readonlyBalanceBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  readonlyBalanceLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  readonlyBalanceValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 4,
  },
  readonlyBalanceHint: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 4,
  },
  walletSelectRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  walletPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  walletPillActive: {
    borderColor: COLORS.plumDark,
    backgroundColor: COLORS.plumDark,
  },
  walletPillDestActive: {
    borderColor: COLORS.plumAccent,
    backgroundColor: COLORS.plumAccent,
  },
  walletPillName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  walletPillNameActive: {
    color: '#FFFFFF',
  },
  walletPillBal: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  walletPillBalActive: {
    color: COLORS.bgChip,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  formActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  submitBtn: {
    flex: 1.6,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
  },
  submitText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

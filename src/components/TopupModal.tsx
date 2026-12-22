import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
} from 'react-native';
import { categoriesApi, BackendCategory } from '../api/categories';
import { walletApi, WalletItem } from '../api/wallet';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../constants/theme';
import { useAuthStore } from '../store/useAuthStore';
import { isAuthExpiredMessage, useFinanceStore } from '../store/useFinanceStore';
import { formatBalanceWithUnit } from '../utils/balanceMask';
import { TactilePressable } from './Motion';
import { ModalSheetFrame, TactileButton } from './ui/Primitives';

// Danh mục nạp tiền cho phép chọn (theo thứ tự hiển thị). "Lương" là mặc định.
export const TOPUP_CATEGORY_NAMES = [
  'Lương',
  'Thưởng',
  'Công việc phụ',
  'Vay mượn',
  'Đầu tư',
  'Kinh doanh',
  'Khác',
];

const PRESET_AMOUNTS = [
  { label: '100.000 đ', value: 100000 },
  { label: '500.000 đ', value: 500000 },
  { label: '1.000.000 đ', value: 1000000 },
  { label: '5.000.000 đ', value: 5000000 },
] as const;

const NOTE_MAX = 50;
const AMOUNT_MAX = 100000000;

interface Props {
  visible: boolean;
  token?: string;
  wallet: Pick<WalletItem, '_id' | 'id' | 'name' | 'balance'> | null;
  /** Danh sách tất cả ví khả dụng (cho phép chọn ví nạp khi đang xem chế độ Tất cả các ví) */
  wallets?: WalletItem[];
  /** Số tiền gợi ý điền sẵn (vd: số tiền còn thiếu) */
  suggestedAmount?: number;
  /** Số tiền điền sẵn ban đầu khi mở modal */
  initialAmount?: number;
  onClose: () => void;
  /** Gọi sau khi nạp thành công, kèm số dư mới của ví */
  onSuccess: (newBalance: number) => void;
}

const matchName = (cat: BackendCategory, label: string) =>
  label === 'Khác' ? /^Khác/.test(cat.name) : cat.name === label;

export default function TopupModal({
  visible,
  token,
  wallet,
  wallets,
  suggestedAmount,
  initialAmount,
  onClose,
  onSuccess,
}: Props) {
  const activeWallets = useMemo(
    () => (wallets ? wallets.filter((w) => !w.isArchived) : []),
    [wallets]
  );
  const [targetWallet, setTargetWallet] = useState<Pick<
    WalletItem,
    '_id' | 'id' | 'name' | 'balance'
  > | null>(wallet);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [selected, setSelected] = useState<string>('Lương');
  const privacyHideBalances = useAuthStore((st) => st.privacyHideBalances);
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const prefillAmount = initialAmount ?? suggestedAmount;
    setTargetWallet(wallet || activeWallets[0] || null);
    setSelected('Lương');
    setNote('');
    setError('');
    setAmountStr(
      prefillAmount && prefillAmount > 0 ? prefillAmount.toLocaleString('vi-VN') : ''
    );
    categoriesApi.list(token ?? null, 'income').then((res) => {
      if (res?.success && Array.isArray(res.data)) setCategories(res.data);
    });
  }, [visible, initialAmount, suggestedAmount, token, wallet, activeWallets]);

  const options = useMemo(
    () =>
      TOPUP_CATEGORY_NAMES.map((label) => ({
        label,
        cat: categories.find((c) => matchName(c, label)),
      })),
    [categories]
  );

  const needsNote = selected === 'Khác';
  const currentNumericAmount = Number(amountStr.replace(/[^0-9]/g, '') || 0);

  const handleSubmit = async () => {
    Keyboard.dismiss();
    const effectiveWallet = targetWallet || wallet;
    if (!effectiveWallet) return;
    const amount = Number(amountStr.replace(/[^0-9]/g, ''));
    if (!amount || amount <= 0) return setError('Vui lòng nhập số tiền hợp lệ (> 0 đ).');
    if (amount > AMOUNT_MAX) return setError('Mỗi lần nạp tối đa 100.000.000 đ.');
    if (needsNote && !note.trim())
      return setError('Vui lòng nhập ghi chú khi chọn danh mục "Khác".');

    const cat = options.find((o) => o.label === selected)?.cat;
    setSubmitting(true);
    setError('');
    try {
      const res = await walletApi.topupWallet(
        token,
        (effectiveWallet._id || effectiveWallet.id) as string,
        {
          amount,
          categoryId: cat ? cat.id : undefined, // không chọn -> server dùng "Lương"
          note: note.trim() || undefined,
        }
      );
      if (res.success) {
        const newBalance = res.data?.wallet?.balance ?? effectiveWallet.balance + amount;
        onSuccess(newBalance);
      } else {
        if (isAuthExpiredMessage(res.message)) {
          onClose();
          await useAuthStore.getState().logout();
          useFinanceStore.getState().setActiveScreen('02_login');
          useFinanceStore.getState().setField('validationPopup', {
            title: 'Phiên đăng nhập đã hết hạn',
            message: 'Token cũ không còn hợp lệ. Vui lòng đăng nhập lại để nạp tiền.',
          });
          return;
        }
        setError(res.message || 'Không thể nạp tiền.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const displayWallet = targetWallet || wallet;

  return (
    <ModalSheetFrame
      visible={visible}
      title="Nạp tiền vào ví"
      subtitle={
        displayWallet
          ? `${displayWallet.name} • Số dư hiện tại ${formatBalanceWithUnit(
              displayWallet.balance || 0,
              privacyHideBalances,
              'đ'
            )}`
          : undefined
      }
      onClose={onClose}
      footer={
        <View style={styles.actionRow}>
          <View style={styles.cancelWrap}>
            <TactileButton
              label="Hủy"
              variant="secondary"
              size="md"
              fullWidth
              disabled={submitting}
              onPress={onClose}
            />
          </View>
          <View style={styles.submitWrap}>
            <TactileButton
              label="Nạp tiền (+)"
              variant="primary"
              size="md"
              fullWidth
              loading={submitting}
              disabled={submitting}
              onPress={handleSubmit}
            />
          </View>
        </View>
      }
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.kavWrap}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {activeWallets.length > 1 && (
            <>
              <Text style={styles.label}>Chọn ví nhận tiền</Text>
              <View style={styles.chipRow}>
                {activeWallets.map((w) => {
                  const wId = w._id || w.id;
                  const active = wId === (displayWallet?._id || displayWallet?.id);
                  return (
                    <TactilePressable
                      key={wId}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        setTargetWallet(w);
                        setError('');
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn ví ${w.name}`}
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {w.name}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </View>
            </>
          )}

          <Text style={styles.label}>Số tiền (VNĐ)</Text>
          <View style={styles.amountInputWrap}>
            <TextInput
              style={[styles.amountInput, TYPOGRAPHY.tabularNum]}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={COLORS.placeholder}
              value={amountStr}
              onChangeText={(t) => {
                const num = t.replace(/[^0-9]/g, '');
                setAmountStr(num ? Number(num).toLocaleString('vi-VN') : '');
                setError('');
              }}
            />
            <Text style={styles.amountUnitText}>₫</Text>
          </View>

          <View style={styles.presetRow}>
            {PRESET_AMOUNTS.map((preset) => {
              const active = currentNumericAmount === preset.value;
              return (
                <TactilePressable
                  key={preset.value}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => {
                    setAmountStr(preset.value.toLocaleString('vi-VN'));
                    setError('');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Chọn ${preset.label}`}
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      TYPOGRAPHY.tabularNum,
                      active && styles.presetChipTextActive,
                    ]}
                  >
                    {preset.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </View>

          <Text style={styles.label}>Danh mục</Text>
          <View style={styles.chipRow}>
            {options.map(({ label }) => {
              const active = selected === label;
              return (
                <TactilePressable
                  key={label}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    setSelected(label);
                    setError('');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                </TactilePressable>
              );
            })}
          </View>

          <Text style={styles.label}>Ghi chú{needsNote ? ' *' : ' (tuỳ chọn)'}</Text>
          <TextInput
            style={[styles.noteInput, needsNote && !note.trim() && error ? styles.inputError : null]}
            placeholder="Nhập nội dung ghi chú..."
            placeholderTextColor={COLORS.placeholder}
            value={note}
            maxLength={NOTE_MAX}
            onChangeText={(t) => {
              setNote(t);
              setError('');
            }}
          />

          {!!error && <Text style={styles.errorText}>{error}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </ModalSheetFrame>
  );
}

const styles = StyleSheet.create({
  kavWrap: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textBody,
    marginBottom: SPACING.sm,
    marginTop: SPACING.xs,
  },
  amountInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1.5,
    borderColor: COLORS.plumAccent,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  amountInput: {
    flex: 1,
    paddingVertical: SPACING.md,
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  amountUnitText: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.plumAccent,
    marginLeft: SPACING.xs,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  presetChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgChip,
  },
  presetChipActive: {
    backgroundColor: COLORS.plumTintStrong,
    borderColor: COLORS.plumAccent,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  presetChipTextActive: {
    color: COLORS.plumAccent,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
  },
  chipActive: {
    backgroundColor: COLORS.plumTintStrong,
    borderColor: COLORS.plumAccent,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.plumAccent,
    fontWeight: '700',
  },
  noteInput: {
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  inputError: {
    borderColor: COLORS.red,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 13,
    marginBottom: SPACING.sm,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  cancelWrap: {
    flex: 1,
  },
  submitWrap: {
    flex: 2,
  },
});

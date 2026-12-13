import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Banknote, MessageSquare, RotateCcw } from 'lucide-react-native';
import { TactilePressable } from '../../components/Motion';
import { ModalSheetFrame, TactileButton } from '../../components/ui/Primitives';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';

export interface DynamicQRModalProps {
  visible: boolean;
  initialAmount?: number;
  initialNote?: string;
  onClose: () => void;
  onSubmit: (data: { amount: number; note: string }) => void;
}

const QUICK_AMOUNTS = [
  { label: '+50k', value: 50000 },
  { label: '+100k', value: 100000 },
  { label: '+200k', value: 200000 },
  { label: '+500k', value: 500000 },
];

export default function DynamicQRModal({
  visible,
  initialAmount,
  initialNote,
  onClose,
  onSubmit,
}: DynamicQRModalProps) {
  const [amountStr, setAmountStr] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (visible) {
      if (initialAmount && initialAmount > 0) {
        setAmountStr(initialAmount.toLocaleString('vi-VN'));
      } else {
        setAmountStr('');
      }
      setNote(initialNote || '');
      setError('');
    }
  }, [visible, initialAmount, initialNote]);

  const handleAmountChange = (text: string) => {
    const raw = text.replace(/[^0-9]/g, '');
    setError('');
    if (!raw) {
      setAmountStr('');
      return;
    }
    const num = parseInt(raw, 10);
    setAmountStr(num.toLocaleString('vi-VN'));
  };

  const handleAddQuickAmount = (val: number) => {
    setError('');
    const currentNum = parseInt(amountStr.replace(/[^0-9]/g, '') || '0', 10);
    const newTotal = currentNum + val;
    setAmountStr(newTotal.toLocaleString('vi-VN'));
  };

  const handleClearAmount = () => {
    setAmountStr('');
    setError('');
  };

  const handleSubmit = () => {
    const rawNum = parseInt(amountStr.replace(/[^0-9]/g, '') || '0', 10);
    if (!rawNum || rawNum < 1000) {
      setError('Vui lòng nhập số tiền từ 1.000 đ trở lên.');
      return;
    }
    if (rawNum > 100000000) {
      setError('Số tiền tối đa là 100.000.000 đ.');
      return;
    }

    onSubmit({
      amount: rawNum,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <ModalSheetFrame
      visible={visible}
      title="Tạo mã QR có số tiền"
      subtitle="Người quét mã sẽ được điền sẵn số tiền và nội dung chuyển tiền này."
      onClose={onClose}
      footer={
        <View style={styles.actions}>
          <View style={styles.cancelWrap}>
            <TactileButton
              label="Hủy"
              variant="secondary"
              size="md"
              fullWidth
              onPress={onClose}
            />
          </View>
          <View style={styles.submitWrap}>
            <TactileButton
              label="Tạo mã QR"
              variant="primary"
              size="md"
              fullWidth
              onPress={handleSubmit}
            />
          </View>
        </View>
      }
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Amount input */}
          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <View style={styles.labelWithIconInline}>
                <Banknote size={16} color={COLORS.plumAccent} />
                <Text style={styles.label}>Số tiền nhận (VND)</Text>
              </View>
              {amountStr ? (
                <TactilePressable
                  onPress={handleClearAmount}
                  style={styles.clearBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Đặt lại số tiền"
                >
                  <RotateCcw size={13} color={COLORS.textMuted} />
                  <Text style={styles.clearBtnText}>Đặt lại</Text>
                </TactilePressable>
              ) : null}
            </View>
            <View style={[styles.inputWrapper, !!error && styles.inputWrapperError]}>
              <TextInput
                style={styles.amountInput}
                keyboardType="numeric"
                value={amountStr}
                onChangeText={handleAmountChange}
                placeholder="0"
                placeholderTextColor={COLORS.placeholder}
              />
              <Text style={styles.currencyBadge}>đ</Text>
            </View>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>

          {/* Quick amount chips */}
          <View style={styles.quickChipsRow}>
            {QUICK_AMOUNTS.map((item) => (
              <View key={item.label} style={styles.chipCol}>
                <TactilePressable
                  style={styles.chip}
                  onPress={() => handleAddQuickAmount(item.value)}
                  accessibilityRole="button"
                  accessibilityLabel={`Cộng ${item.label}`}
                >
                  <Text style={styles.chipText}>{item.label}</Text>
                </TactilePressable>
              </View>
            ))}
          </View>

          {/* Note input */}
          <View style={styles.inputGroup}>
            <View style={styles.labelWithIcon}>
              <MessageSquare size={16} color={COLORS.plumAccent} />
              <Text style={styles.label}>Nội dung chuyển tiền (Tùy chọn)</Text>
            </View>
            <TextInput
              style={styles.noteInput}
              value={note}
              onChangeText={setNote}
              placeholder="VD: Tiền ăn tối, Cafe, Tiền phòng..."
              placeholderTextColor={COLORS.placeholder}
              maxLength={50}
            />
            <Text style={styles.charCount}>{note.length}/50 ký tự</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ModalSheetFrame>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  inputGroup: {
    marginBottom: SPACING.lg,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  labelWithIconInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  labelWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  clearBtnText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    backgroundColor: COLORS.bgSoft,
  },
  inputWrapperError: {
    borderColor: COLORS.red,
    backgroundColor: COLORS.redSoft,
  },
  amountInput: {
    flex: 1,
    height: 48,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  currencyBadge: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.plumAccent,
    marginLeft: 6,
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    color: COLORS.red,
  },
  quickChipsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: 18,
  },
  chipCol: {
    flex: 1,
  },
  chip: {
    minHeight: 38,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.bgChip,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  noteInput: {
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.bgSoft,
  },
  charCount: {
    textAlign: 'right',
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  cancelWrap: {
    flex: 1,
  },
  submitWrap: {
    flex: 1.5,
  },
});

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronLeft, CircleAlert, ShieldCheck } from 'lucide-react-native';
import { securityApi } from '../api/security';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import { TactilePressable } from './Motion';
import { ModalSheetFrame } from './ui/Primitives';
import { NumericKeypad, PinDots } from './PinInputModal';

export interface ChangePinModalProps {
  visible: boolean;
  token?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

type ChangeStep = 'old_pin' | 'new_pin' | 'confirm_pin';

export default function ChangePinModal({
  visible,
  token,
  onSuccess,
  onCancel,
}: ChangePinModalProps) {
  const [step, setStep] = useState<ChangeStep>('old_pin');
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setStep('old_pin');
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
      setErrorMessage('');
      setLoading(false);
    }
  }, [visible]);

  const currentPin = step === 'old_pin' ? oldPin : step === 'new_pin' ? newPin : confirmPin;

  const handleKeyPress = (digit: string) => {
    if (loading || currentPin.length >= 6) return;
    setErrorMessage('');
    const next = currentPin + digit;

    if (step === 'old_pin') {
      setOldPin(next);
      if (next.length === 6) {
        setTimeout(() => setStep('new_pin'), 150);
      }
      return;
    }

    if (step === 'new_pin') {
      setNewPin(next);
      if (next.length === 6) {
        if (next === oldPin) {
          setErrorMessage('Mã PIN mới không được trùng với mã PIN hiện tại.');
          setTimeout(() => setNewPin(''), 350);
          return;
        }
        setTimeout(() => setStep('confirm_pin'), 150);
      }
      return;
    }

    setConfirmPin(next);
    if (next.length === 6) {
      if (next !== newPin) {
        setErrorMessage('Mã PIN xác nhận không khớp. Vui lòng nhập lại.');
        setTimeout(() => setConfirmPin(''), 350);
        return;
      }
      void submitChange(oldPin, newPin, next);
    }
  };

  const handleBackspace = () => {
    if (loading) return;
    setErrorMessage('');
    if (step === 'old_pin') setOldPin((p) => p.slice(0, -1));
    else if (step === 'new_pin') setNewPin((p) => p.slice(0, -1));
    else setConfirmPin((p) => p.slice(0, -1));
  };

  const handleBackStep = () => {
    if (loading) return;
    setErrorMessage('');
    if (step === 'confirm_pin') {
      setConfirmPin('');
      setStep('new_pin');
    } else if (step === 'new_pin') {
      setNewPin('');
      setStep('old_pin');
    } else {
      onCancel();
    }
  };

  const submitChange = async (curOld: string, curNew: string, curConfirm: string) => {
    setLoading(true);
    try {
      const res = await securityApi.changePin(token, curOld, curNew, curConfirm);
      if (res.success) {
        const existingBio = await AsyncStorage.getItem('@financeflow_biometric_pin');
        if (existingBio) {
          await AsyncStorage.setItem('@financeflow_biometric_pin', curNew);
        }
        onSuccess();
      } else {
        setErrorMessage(res.message || 'Không thể đổi mã PIN.');
        if (res.message?.toLowerCase().includes('cũ')) {
          setOldPin('');
          setNewPin('');
          setConfirmPin('');
          setStep('old_pin');
        } else {
          setConfirmPin('');
        }
      }
    } catch {
      setErrorMessage('Không thể kết nối máy chủ để đổi mã PIN.');
      setConfirmPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalSheetFrame
      visible={visible}
      title="Đổi mã PIN giao dịch"
      onClose={onCancel}
    >
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.sheetScroll}
      >
        <View style={styles.header}>
          {step !== 'old_pin' ? (
            <TactilePressable
              minTouchTarget
              style={styles.iconBtn}
              onPress={handleBackStep}
              accessibilityRole="button"
              accessibilityLabel="Quay lại bước trước"
            >
              <ChevronLeft size={20} color={COLORS.textPrimary} />
            </TactilePressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}

          <View style={styles.badge}>
            <ShieldCheck size={14} color={COLORS.plumAccent} />
            <Text style={styles.badgeText}>
              {step === 'old_pin'
                ? 'Bước 1/3: Mã PIN cũ'
                : step === 'new_pin'
                ? 'Bước 2/3: Mã PIN mới'
                : 'Bước 3/3: Xác nhận'}
            </Text>
          </View>

          <View style={styles.headerSpacer} />
        </View>

        <Text style={styles.title}>
          {step === 'old_pin'
            ? 'Nhập mã PIN hiện tại'
            : step === 'new_pin'
            ? 'Nhập mã PIN mới (6 số)'
            : 'Xác nhận mã PIN mới'}
        </Text>
        <Text style={styles.subtitle}>
          {step === 'old_pin'
            ? 'Xác minh mã PIN đang dùng trước khi đặt mã mới'
            : step === 'new_pin'
            ? 'Chọn 6 chữ số khác với mã PIN hiện tại'
            : 'Nhập lại 6 chữ số vừa chọn để hoàn tất'}
        </Text>

        <View style={styles.dotsWrap}>
          <PinDots value={currentPin} hasError={!!errorMessage} />
        </View>

        {errorMessage ? (
          <View style={styles.errorRow}>
            <CircleAlert size={14} color={COLORS.red} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : (
          <View style={styles.errorPlaceholder} />
        )}

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={COLORS.plumAccent} />
            <Text style={styles.loadingText}>Đang cập nhật mã PIN...</Text>
          </View>
        ) : (
          <NumericKeypad onPressDigit={handleKeyPress} onPressDelete={handleBackspace} />
        )}
      </ScrollView>
    </ModalSheetFrame>
  );
}

const styles = StyleSheet.create({
  sheetScroll: {
    alignItems: 'center',
    paddingBottom: SPACING.sm,
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgChip,
    borderColor: COLORS.bgBorderStrong,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  dotsWrap: {
    marginBottom: SPACING.sm,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 22,
    marginBottom: 6,
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  errorPlaceholder: {
    height: 22,
    marginBottom: 6,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: '600',
  },
  loadingWrap: {
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
});

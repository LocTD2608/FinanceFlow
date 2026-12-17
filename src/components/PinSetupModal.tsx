import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  ChevronLeft,
  Fingerprint,
  ScanFace,
  CircleAlert,
  ShieldCheck,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { securityApi } from '../api/security';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import { TactilePressable } from './Motion';
import { ModalSheetFrame, TactileButton } from './ui/Primitives';
import { PinDots, NumericKeypad } from './PinInputModal';

export interface PinSetupModalProps {
  visible: boolean;
  token?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

type SetupStep = 'enter_pin' | 'confirm_pin' | 'biometric_prompt';

export default function PinSetupModal({
  visible,
  token,
  onSuccess,
  onCancel,
}: PinSetupModalProps) {
  const [step, setStep] = useState<SetupStep>('enter_pin');
  const [firstPin, setFirstPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [biometricType, setBiometricType] = useState<'fingerprint' | 'face'>('fingerprint');

  // Reset state whenever modal is opened
  useEffect(() => {
    if (visible) {
      setStep('enter_pin');
      setFirstPin('');
      setConfirmPin('');
      setErrorMessage('');
      setLoading(false);
    }
  }, [visible]);

  const handleDigitPress = (digit: string) => {
    if (loading) return;

    if (step === 'enter_pin') {
      if (firstPin.length >= 6) return;
      const nextPin = firstPin + digit;
      setFirstPin(nextPin);
      setErrorMessage('');

      if (nextPin.length === 6) {
        // Transition to confirm pin
        setTimeout(() => {
          setStep('confirm_pin');
        }, 150);
      }
    } else if (step === 'confirm_pin') {
      if (confirmPin.length >= 6) return;
      const nextConfirm = confirmPin + digit;
      setConfirmPin(nextConfirm);
      setErrorMessage('');

      if (nextConfirm.length === 6) {
        // Compare with firstPin
        if (nextConfirm !== firstPin) {
          setErrorMessage('Mã PIN xác nhận không khớp. Vui lòng thiết lập lại.');
          setTimeout(() => {
            setFirstPin('');
            setConfirmPin('');
            setStep('enter_pin');
          }, 600);
        } else {
          // Both match: Call setupPin API
          handlePinSubmit(firstPin, nextConfirm);
        }
      }
    }
  };

  const handleDeletePress = () => {
    if (loading) return;
    if (step === 'enter_pin') {
      setFirstPin((prev) => prev.slice(0, -1));
    } else if (step === 'confirm_pin') {
      setConfirmPin((prev) => prev.slice(0, -1));
    }
  };

  const handlePinSubmit = async (pin: string, cPin: string) => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await securityApi.setupPin(token, pin, cPin);
      if (!res.success) {
        setErrorMessage(res.message || 'Không thể thiết lập mã PIN.');
        setFirstPin('');
        setConfirmPin('');
        setStep('enter_pin');
        setLoading(false);
        return;
      }

      // Check device biometrics capability
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHw && isEnrolled) {
        const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
        const isFace = types.includes(
          LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION
        );
        setBiometricType(isFace ? 'face' : 'fingerprint');
        setLoading(false);
        setStep('biometric_prompt');
      } else {
        setLoading(false);
        onSuccess();
      }
    } catch {
      setErrorMessage('Đã xảy ra lỗi kết nối. Vui lòng thử lại.');
      setFirstPin('');
      setConfirmPin('');
      setStep('enter_pin');
      setLoading(false);
    }
  };

  const handleEnableBiometric = async () => {
    setLoading(true);
    try {
      await AsyncStorage.setItem('@financeflow_biometric_pin', confirmPin || firstPin);
      await securityApi.toggleBiometric(token, true);
    } catch {
      // ignore error, pin is already set
    } finally {
      setLoading(false);
      onSuccess();
    }
  };

  const handleSkipBiometric = () => {
    onSuccess();
  };

  const handleBackToStep1 = () => {
    setConfirmPin('');
    setErrorMessage('');
    setStep('enter_pin');
  };

  const currentPinValue = step === 'enter_pin' ? firstPin : confirmPin;
  const isFace = biometricType === 'face';
  const sheetTitle =
    step === 'biometric_prompt'
      ? isFace
        ? 'Bật xác thực FaceID?'
        : 'Bật xác thực Vân tay?'
      : 'Thiết lập mã PIN';

  return (
    <ModalSheetFrame
      visible={visible}
      title={sheetTitle}
      onClose={onCancel}
    >
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.sheetScroll}
      >
        {/* Biometric Prompt View */}
        {step === 'biometric_prompt' ? (
          <View style={styles.bioContainer}>
            <View style={styles.bioIconBadge}>
              {isFace ? (
                <ScanFace size={54} color={COLORS.plumAccent} />
              ) : (
                <Fingerprint size={54} color={COLORS.plumAccent} />
              )}
            </View>

            <Text style={styles.bioTitle}>
              {isFace ? 'Bật xác thực FaceID?' : 'Bật xác thực Vân tay?'}
            </Text>
            <Text style={styles.bioSubtitle}>
              Sử dụng {isFace ? 'khuôn mặt (FaceID)' : 'vân tay'} để xác thực và thực hiện các
              giao dịch ví nhanh chóng, an toàn hơn mà không cần nhập mã PIN mỗi lần.
            </Text>

            <View style={styles.bioActions}>
              <TactileButton
                label="Kích hoạt ngay"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                disabled={loading}
                onPress={handleEnableBiometric}
              />

              <TactilePressable
                minTouchTarget
                style={styles.bioSkipButton}
                onPress={handleSkipBiometric}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel="Để sau"
              >
                <Text style={styles.bioSkipButtonText}>Để sau</Text>
              </TactilePressable>
            </View>
          </View>
        ) : (
          /* PIN Setup Steps */
          <>
            {/* Sub-header with optional back + step indicator */}
            <View style={styles.stepRow}>
              {step === 'confirm_pin' ? (
                <TactilePressable
                  minTouchTarget
                  style={styles.backButton}
                  onPress={handleBackToStep1}
                  accessibilityRole="button"
                  accessibilityLabel="Quay lại bước 1"
                >
                  <ChevronLeft size={20} color={COLORS.textPrimary} />
                </TactilePressable>
              ) : (
                <View style={styles.stepSpacer} />
              )}

              <View style={styles.stepIndicatorBadge}>
                <ShieldCheck size={14} color={COLORS.plumAccent} />
                <Text style={styles.stepIndicatorText}>
                  {step === 'enter_pin' ? 'Bước 1/2: Tạo mã PIN mới' : 'Bước 2/2: Xác nhận mã PIN'}
                </Text>
              </View>

              <View style={styles.stepSpacer} />
            </View>

            <Text style={styles.instructionTitle}>
              {step === 'enter_pin'
                ? 'Thiết lập mã PIN giao dịch'
                : 'Xác nhận mã PIN của bạn'}
            </Text>
            <Text style={styles.subtitle}>
              {step === 'enter_pin'
                ? 'Nhập 6 chữ số để bảo vệ ví và xác thực giao dịch'
                : 'Vui lòng nhập lại 6 chữ số vừa tạo để xác nhận'}
            </Text>

            {/* Error Banner */}
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <CircleAlert size={16} color={COLORS.red} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* PIN Dots or Loading */}
            <View style={styles.dotsSection}>
              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={COLORS.plumAccent} />
                  <Text style={styles.loadingText}>Đang khởi tạo mã PIN...</Text>
                </View>
              ) : (
                <PinDots value={currentPinValue} hasError={Boolean(errorMessage)} />
              )}
            </View>

            {/* Numeric Keypad */}
            <NumericKeypad
              onPressDigit={handleDigitPress}
              onPressDelete={handleDeletePress}
              disabled={loading}
            />
          </>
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
  stepRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  stepSpacer: {
    width: 44,
    height: 44,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepIndicatorBadge: {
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
  stepIndicatorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  instructionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginTop: 6,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.xs,
    marginBottom: 6,
    paddingHorizontal: SPACING.lg,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: 6,
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.xs,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.red,
    fontWeight: '500',
  },
  dotsSection: {
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.plumAccent,
    fontWeight: '500',
  },
  bioContainer: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
  },
  bioIconBadge: {
    width: 96,
    height: 96,
    borderRadius: 48, // /* circle */
    backgroundColor: COLORS.bgChip,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
    borderWidth: 2,
    borderColor: COLORS.bgBorderStrong,
  },
  bioTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  bioSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.xxl,
  },
  bioActions: {
    width: '100%',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  bioSkipButton: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bioSkipButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});

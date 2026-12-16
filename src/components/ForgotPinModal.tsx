import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ChevronLeft,
  Mail,
  CircleAlert,
  CircleCheck,
  KeyRound,
} from 'lucide-react-native';
import { securityApi } from '../api/security';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import { TactilePressable } from './Motion';
import { ModalSheetFrame, TactileButton } from './ui/Primitives';
import { PinDots, NumericKeypad } from './PinInputModal';

export interface ForgotPinModalProps {
  visible: boolean;
  token?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

type ForgotStep =
  | 'request_otp'
  | 'enter_otp'
  | 'enter_new_pin'
  | 'confirm_new_pin'
  | 'success';

export default function ForgotPinModal({
  visible,
  token,
  onSuccess,
  onCancel,
}: ForgotPinModalProps) {
  const [step, setStep] = useState<ForgotStep>('request_otp');
  const [targetEmail, setTargetEmail] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [otp, setOtp] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);

  // Reset state on open
  useEffect(() => {
    if (visible) {
      setStep('request_otp');
      setTargetEmail('');
      setDevOtp('');
      setOtp('');
      setNewPin('');
      setConfirmNewPin('');
      setErrorMessage('');
      setLoading(false);
      setResendCountdown(0);
    }
  }, [visible]);

  // Resend countdown timer
  useEffect(() => {
    if (resendCountdown <= 0) return;
    const interval = setInterval(() => {
      setResendCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCountdown]);

  // Step 1: Request OTP
  const handleRequestOtp = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await securityApi.forgotPin(token);
      if (res.success) {
        setTargetEmail(res.email || 'email tài khoản');
        if (res.devOtp) {
          setDevOtp(res.devOtp);
        }
        setResendCountdown(60);
        setStep('enter_otp');
      } else {
        setErrorMessage(res.message || 'Không thể gửi mã OTP.');
      }
    } catch {
      setErrorMessage('Đã xảy ra lỗi kết nối. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (resendCountdown > 0 || loading) return;
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await securityApi.forgotPin(token);
      if (res.success) {
        if (res.devOtp) setDevOtp(res.devOtp);
        setResendCountdown(60);
      } else {
        setErrorMessage(res.message || 'Không thể gửi lại mã OTP.');
      }
    } catch {
      setErrorMessage('Không thể gửi lại mã OTP. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Keypad inputs across different steps
  const handleDigitPress = async (digit: string) => {
    if (loading) return;

    if (step === 'enter_otp') {
      if (otp.length >= 6) return;
      const nextOtp = otp + digit;
      setOtp(nextOtp);
      setErrorMessage('');

      if (nextOtp.length === 6) {
        setLoading(true);
        try {
          const res = await securityApi.verifyPinResetOtp(token, nextOtp);
          if (!res.success) {
            setErrorMessage(res.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
            setOtp('');
            return;
          }
          setStep('enter_new_pin');
        } catch {
          setErrorMessage('Không thể xác thực mã OTP. Vui lòng thử lại.');
          setOtp('');
        } finally {
          setLoading(false);
        }
      }
    } else if (step === 'enter_new_pin') {
      if (newPin.length >= 6) return;
      const nextPin = newPin + digit;
      setNewPin(nextPin);
      setErrorMessage('');

      if (nextPin.length === 6) {
        setTimeout(() => {
          setStep('confirm_new_pin');
        }, 150);
      }
    } else if (step === 'confirm_new_pin') {
      if (confirmNewPin.length >= 6) return;
      const nextConfirm = confirmNewPin + digit;
      setConfirmNewPin(nextConfirm);
      setErrorMessage('');

      if (nextConfirm.length === 6) {
        if (nextConfirm !== newPin) {
          setErrorMessage('Mã PIN xác nhận không khớp. Vui lòng thử lại.');
          setTimeout(() => {
            setNewPin('');
            setConfirmNewPin('');
            setStep('enter_new_pin');
          }, 600);
        } else {
          handleResetPinSubmit(otp, newPin, nextConfirm);
        }
      }
    }
  };

  const handleDeletePress = () => {
    if (loading) return;
    if (step === 'enter_otp') {
      setOtp((prev) => prev.slice(0, -1));
    } else if (step === 'enter_new_pin') {
      setNewPin((prev) => prev.slice(0, -1));
    } else if (step === 'confirm_new_pin') {
      setConfirmNewPin((prev) => prev.slice(0, -1));
    }
  };

  const handleResetPinSubmit = async (
    codeOtp: string,
    pin: string,
    confirmPin: string
  ) => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await securityApi.resetPinWithOtp(token, codeOtp, pin, confirmPin);
      if (res.success) {
        setStep('success');
      } else {
        setErrorMessage(res.message || 'Đặt lại mã PIN thất bại.');
        // If OTP expired or invalid, return to OTP step
        if (res.code === 'OTP_INVALID' || (res.message && res.message.includes('OTP'))) {
          setOtp('');
          setStep('enter_otp');
        } else {
          setNewPin('');
          setConfirmNewPin('');
          setStep('enter_new_pin');
        }
      }
    } catch {
      setErrorMessage('Đã xảy ra lỗi kết nối. Vui lòng thử lại.');
      setNewPin('');
      setConfirmNewPin('');
      setStep('enter_new_pin');
    } finally {
      setLoading(false);
    }
  };

  const handleBackStep = () => {
    setErrorMessage('');
    if (step === 'enter_otp') {
      setStep('request_otp');
    } else if (step === 'enter_new_pin') {
      setStep('enter_otp');
    } else if (step === 'confirm_new_pin') {
      setConfirmNewPin('');
      setStep('enter_new_pin');
    }
  };

  const getCurrentValue = () => {
    if (step === 'enter_otp') return otp;
    if (step === 'enter_new_pin') return newPin;
    if (step === 'confirm_new_pin') return confirmNewPin;
    return '';
  };

  const sheetTitle =
    step === 'request_otp'
      ? 'Quên mã PIN'
      : step === 'success'
      ? 'Đặt lại mã PIN'
      : 'Khôi phục mã PIN';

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
        {/* Step 1: Request OTP */}
        {step === 'request_otp' && (
          <View style={styles.contentBox}>
            <View style={styles.iconCircleBadge}>
              <Mail size={48} color={COLORS.plumAccent} />
            </View>

            <Text style={styles.mainTitle}>Khôi phục mã PIN giao dịch</Text>
            <Text style={styles.mainSubtitle}>
              Để đảm bảo an toàn cho ví của bạn, hệ thống sẽ gửi mã xác thực OTP gồm 6 chữ số đến
              email tài khoản đã đăng ký.
            </Text>

            {errorMessage ? (
              <View style={styles.errorBanner}>
                <CircleAlert size={16} color={COLORS.red} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.buttonWrap}>
              <TactileButton
                label="Gửi mã OTP qua Email"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                disabled={loading}
                onPress={handleRequestOtp}
              />
            </View>
          </View>
        )}

        {/* Step 5: Success Screen */}
        {step === 'success' && (
          <View style={styles.contentBox}>
            <View style={styles.successIconBadge}>
              <CircleCheck size={56} color={COLORS.green} />
            </View>

            <Text style={styles.mainTitle}>Đặt lại mã PIN thành công!</Text>
            <Text style={styles.mainSubtitle}>
              Mã PIN mới của bạn đã được cập nhật thành công và tài khoản ví đã được mở khóa.
              Hãy ghi nhớ mã PIN này cho các giao dịch chuyển tiền và bảo mật tiếp theo.
            </Text>

            <View style={styles.buttonWrap}>
              <TactileButton
                label="Hoàn tất"
                variant="primary"
                size="lg"
                fullWidth
                onPress={onSuccess}
              />
            </View>
          </View>
        )}

        {/* Steps 2, 3, 4: OTP & New PIN keypad flows */}
        {(step === 'enter_otp' ||
          step === 'enter_new_pin' ||
          step === 'confirm_new_pin') && (
          <>
            {/* Sub-header with Back + Step Badge */}
            <View style={styles.stepRow}>
              <TactilePressable
                minTouchTarget
                style={styles.backButton}
                onPress={handleBackStep}
                accessibilityRole="button"
                accessibilityLabel="Quay lại bước trước"
              >
                <ChevronLeft size={20} color={COLORS.textPrimary} />
              </TactilePressable>

              <View style={styles.stepBadge}>
                <KeyRound size={14} color={COLORS.plumAccent} />
                <Text style={styles.stepBadgeText}>
                  {step === 'enter_otp' && 'Bước 1/3: Nhập mã OTP từ Email'}
                  {step === 'enter_new_pin' && 'Bước 2/3: Thiết lập mã PIN mới'}
                  {step === 'confirm_new_pin' && 'Bước 3/3: Xác nhận mã PIN mới'}
                </Text>
              </View>

              <View style={styles.stepSpacer} />
            </View>

            {/* Instructions */}
            <Text style={styles.instructionTitle}>
              {step === 'enter_otp' && 'Nhập mã xác thực OTP'}
              {step === 'enter_new_pin' && 'Nhập mã PIN mới'}
              {step === 'confirm_new_pin' && 'Xác nhận mã PIN mới'}
            </Text>

            <Text style={styles.subtitle}>
              {step === 'enter_otp' &&
                `Mã OTP đã được gửi đến ${targetEmail}. Vui lòng nhập 6 chữ số:`}
              {step === 'enter_new_pin' && 'Nhập 6 chữ số cho mã PIN bảo mật mới của bạn:'}
              {step === 'confirm_new_pin' && 'Nhập lại đúng 6 chữ số vừa tạo để hoàn tất:'}
            </Text>

            {/* Dev OTP Helper */}
            {step === 'enter_otp' && devOtp ? (
              <View style={styles.devOtpBadge}>
                <Text style={styles.devOtpText}>Mã thử nghiệm (Dev): {devOtp}</Text>
              </View>
            ) : null}

            {/* Error Banner */}
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <CircleAlert size={16} color={COLORS.red} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Dots or Loading */}
            <View style={styles.dotsSection}>
              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={COLORS.plumAccent} />
                  <Text style={styles.loadingText}>Đang xử lý đặt lại mã PIN...</Text>
                </View>
              ) : (
                <PinDots value={getCurrentValue()} hasError={Boolean(errorMessage)} />
              )}
            </View>

            {/* Numeric Keypad */}
            <NumericKeypad
              onPressDigit={handleDigitPress}
              onPressDelete={handleDeletePress}
              disabled={loading}
            />

            {/* Resend OTP button when in enter_otp step */}
            {step === 'enter_otp' ? (
              <View style={styles.resendRow}>
                {resendCountdown > 0 ? (
                  <Text style={styles.resendCountdownText}>
                    Gửi lại mã sau {resendCountdown}s
                  </Text>
                ) : (
                  <TactilePressable
                    minTouchTarget
                    onPress={handleResendOtp}
                    disabled={loading}
                    style={styles.resendBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Gửi lại mã OTP"
                  >
                    <Text style={styles.resendButtonText}>Gửi lại mã OTP</Text>
                  </TactilePressable>
                )}
              </View>
            ) : null}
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
  contentBox: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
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
  iconCircleBadge: {
    width: 90,
    height: 90,
    borderRadius: 45, // /* circle */
    backgroundColor: COLORS.bgChip,
    borderWidth: 2,
    borderColor: COLORS.bgBorderStrong,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  successIconBadge: {
    width: 96,
    height: 96,
    borderRadius: 48, // /* circle */
    backgroundColor: COLORS.greenSoft,
    borderWidth: 2,
    borderColor: COLORS.greenBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  mainTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  mainSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.xl,
  },
  buttonWrap: {
    width: '100%',
    marginTop: SPACING.xs,
  },
  stepBadge: {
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
  stepBadgeText: {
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
    marginBottom: SPACING.xs,
    paddingHorizontal: SPACING.lg,
  },
  devOtpBadge: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
    marginTop: 6,
    marginBottom: 2,
  },
  devOtpText: {
    fontSize: 12,
    color: COLORS.amber,
    fontWeight: '600',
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
    marginTop: 6,
    marginBottom: SPACING.sm,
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
  resendRow: {
    marginTop: SPACING.md,
    paddingVertical: SPACING.xs,
    alignItems: 'center',
  },
  resendCountdownText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  resendBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
  },
  resendButtonText: {
    fontSize: 13,
    color: COLORS.plumAccent,
    fontWeight: '600',
  },
});

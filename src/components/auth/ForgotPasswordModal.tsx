import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CheckCircle2, Eye, EyeOff, KeyRound, Mail } from 'lucide-react-native';
import { authApi } from '../../api/auth';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';
import { TactilePressable } from '../Motion';
import { ModalSheetFrame, TactileButton } from '../ui/Primitives';

interface Props {
  visible: boolean;
  initialEmail?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

type Step = 'email' | 'verify' | 'done';

export default function ForgotPasswordModal({ visible, initialEmail = '', onClose, onSuccess }: Props) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (visible) {
      setStep('email');
      setEmail(initialEmail || '');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setDevOtpHint('');
      setErrorMsg('');
      setCountdown(0);
      setLoading(false);
    }
  }, [visible, initialEmail]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleRequestOtp = async () => {
    setErrorMsg('');
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }

    setLoading(true);
    const res = await authApi.forgotPassword(trimmed);
    setLoading(false);

    if (res.success) {
      setMaskedEmail(res.email || trimmed);
      setDevOtpHint(res.devOtp || '');
      setCountdown(60);
      setStep('verify');
    } else {
      setErrorMsg(res.message || 'Không thể gửi mã OTP.');
      if (res.retryAfter) setCountdown(res.retryAfter);
    }
  };

  const handleReset = async () => {
    setErrorMsg('');
    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMsg('Mã OTP phải gồm đúng 6 chữ số.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.');
      return;
    }

    setLoading(true);
    const res = await authApi.resetPassword({
      email: email.trim(),
      otp: otp.trim(),
      newPassword,
      confirmPassword,
    });
    setLoading(false);

    if (res.success) {
      setStep('done');
      if (onSuccess) onSuccess();
    } else {
      setErrorMsg(res.message || 'Không thể đặt lại mật khẩu.');
    }
  };

  return (
    <ModalSheetFrame
      visible={visible}
      title="Quên mật khẩu"
      onClose={onClose}
    >
      <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
        <View style={styles.badgeRow}>
          <View style={styles.iconPill}>
            <KeyRound size={15} color={COLORS.plumAccent} />
            <Text style={styles.iconPillText}>Khôi phục mật khẩu qua OTP</Text>
          </View>
        </View>

        {step === 'email' && (
          <>
            <Text style={styles.desc}>
              Nhập địa chỉ email đã đăng ký. Hệ thống sẽ gửi mã OTP gồm 6 chữ số (hiệu lực 5 phút).
            </Text>
            <View style={styles.inputWrap}>
              <Mail size={18} color={COLORS.textSecondary} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="example@gmail.com"
                placeholderTextColor={COLORS.placeholder}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}
            <TactileButton
              label="Gửi mã OTP"
              variant="primary"
              size="lg"
              fullWidth
              loading={loading}
              disabled={loading}
              onPress={handleRequestOtp}
            />
          </>
        )}

        {step === 'verify' && (
          <>
            <Text style={styles.desc}>
              Mã OTP đã gửi đến <Text style={styles.bold}>{maskedEmail}</Text>.
            </Text>
            {__DEV__ && devOtpHint ? (
              <View style={styles.devBanner}>
                <Text style={styles.devText}>[DEV OTP thử nghiệm]: {devOtpHint}</Text>
              </View>
            ) : null}

            <TextInput
              style={styles.plainInput}
              value={otp}
              onChangeText={setOtp}
              placeholder="Nhập mã OTP 6 chữ số"
              placeholderTextColor={COLORS.placeholder}
              keyboardType="number-pad"
              maxLength={6}
            />

            <View style={styles.inputWrap}>
              <TextInput
                style={styles.input}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Mật khẩu mới (>= 6 ký tự)"
                placeholderTextColor={COLORS.placeholder}
                secureTextEntry={!showPw}
              />
              <TactilePressable
                minTouchTarget
                style={styles.eyeBtn}
                onPress={() => setShowPw((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPw ? (
                  <EyeOff size={18} color={COLORS.textSecondary} />
                ) : (
                  <Eye size={18} color={COLORS.textSecondary} />
                )}
              </TactilePressable>
            </View>

            <TextInput
              style={styles.plainInput}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Xác nhận mật khẩu mới"
              placeholderTextColor={COLORS.placeholder}
              secureTextEntry={!showPw}
            />

            {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

            <TactileButton
              label="Xác nhận đổi mật khẩu"
              variant="primary"
              size="lg"
              fullWidth
              loading={loading}
              disabled={loading}
              onPress={handleReset}
            />

            <TactilePressable
              minTouchTarget
              style={styles.resendBtn}
              onPress={handleRequestOtp}
              disabled={countdown > 0 || loading}
              accessibilityRole="button"
              accessibilityLabel="Gửi lại mã OTP"
            >
              <Text style={[styles.resendText, countdown > 0 && styles.resendTextMuted]}>
                {countdown > 0 ? `Gửi lại OTP sau ${countdown}s` : 'Gửi lại mã OTP'}
              </Text>
            </TactilePressable>
          </>
        )}

        {step === 'done' && (
          <View style={styles.doneWrap}>
            <View style={styles.doneCircle}>
              <CheckCircle2 size={46} color={COLORS.green} />
            </View>
            <Text style={styles.doneTitle}>Đặt lại mật khẩu thành công!</Text>
            <Text style={styles.doneDesc}>Bạn có thể đăng nhập ngay bằng mật khẩu mới.</Text>
            <TactileButton
              label="Quay lại đăng nhập"
              variant="primary"
              size="lg"
              fullWidth
              onPress={onClose}
            />
          </View>
        )}
      </ScrollView>
    </ModalSheetFrame>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    marginBottom: SPACING.md,
  },
  iconPill: {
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
  iconPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  desc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginBottom: SPACING.md,
  },
  bold: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  devBanner: {
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
    marginBottom: SPACING.sm,
  },
  devText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.amber,
    textAlign: 'center',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    height: 48,
    marginBottom: SPACING.sm,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  eyeBtn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  plainInput: {
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    height: 48,
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  error: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: SPACING.sm,
  },
  resendBtn: {
    marginTop: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  resendTextMuted: {
    color: COLORS.textMuted,
  },
  doneWrap: {
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  doneCircle: {
    width: 80,
    height: 80,
    borderRadius: 40, // /* circle */
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1.5,
    borderColor: COLORS.greenBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.green,
    textAlign: 'center',
  },
  doneDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
});

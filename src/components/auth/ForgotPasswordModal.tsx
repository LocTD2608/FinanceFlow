import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CheckCircle2, Eye, EyeOff, KeyRound, Mail, X } from 'lucide-react-native';
import { authApi } from '../../api/auth';
import { COLORS } from '../../constants/theme';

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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <KeyRound size={20} color={COLORS.plumAccent} />
              <Text style={styles.title}>Quên mật khẩu</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {step === 'email' && (
            <>
              <Text style={styles.desc}>
                Nhập địa chỉ email đã đăng ký. Hệ thống sẽ gửi mã OTP gồm 6 chữ số (hiệu lực 5 phút).
              </Text>
              <View style={styles.inputWrap}>
                <Mail size={18} color="#64748B" />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="example@gmail.com"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
              {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.disabled]}
                onPress={handleRequestOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.primaryText}>Gửi mã OTP</Text>
                )}
              </TouchableOpacity>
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
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
                maxLength={6}
              />

              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.input}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Mật khẩu mới (>= 6 ký tự)"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={!showPw}
                />
                <TouchableOpacity onPress={() => setShowPw((v) => !v)}>
                  {showPw ? <EyeOff size={18} color="#64748B" /> : <Eye size={18} color="#64748B" />}
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.plainInput}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Xác nhận mật khẩu mới"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPw}
              />

              {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.disabled]}
                onPress={handleReset}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.primaryText}>Xác nhận đổi mật khẩu</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.resendBtn}
                onPress={handleRequestOtp}
                disabled={countdown > 0 || loading}
              >
                <Text style={[styles.resendText, countdown > 0 && { color: '#94A3B8' }]}>
                  {countdown > 0 ? `Gửi lại OTP sau ${countdown}s` : 'Gửi lại mã OTP'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'done' && (
            <View style={styles.doneWrap}>
              <CheckCircle2 size={46} color={COLORS.plumAccent} />
              <Text style={styles.doneTitle}>Đặt lại mật khẩu thành công!</Text>
              <Text style={styles.desc}>Bạn có thể đăng nhập ngay bằng mật khẩu mới.</Text>
              <TouchableOpacity style={[styles.primaryBtn, { width: '100%' }]} onPress={onClose}>
                <Text style={styles.primaryText}>Quay lại đăng nhập</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 4,
  },
  desc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 14,
  },
  bold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  devBanner: {
    backgroundColor: '#FEF3C7',
    padding: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  devText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
    textAlign: 'center',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  plainInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 10,
  },
  error: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: COLORS.plumDark,
    borderRadius: 12,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  resendBtn: {
    marginTop: 12,
    alignItems: 'center',
  },
  resendText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  disabled: {
    opacity: 0.65,
  },
  doneWrap: {
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  doneTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.plumAccent,
  },
});

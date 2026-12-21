import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { Check, Eye, EyeOff, Shuffle } from 'lucide-react-native';
import { authApi } from '../../api/auth';
import { isMockToken } from '../../api/config';
import { walletApi } from '../../api/wallet';
import { AuthUnderlineField } from '../../components/AuthUnderlineField';
import { AuthWaveLandscape } from '../../components/AuthWaveLandscape';
import ForgotPasswordModal from '../../components/auth/ForgotPasswordModal';
import { FieldError } from '../../components/FieldError';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { TactilePressable } from '../../components/Motion';
import { TactileButton } from '../../components/ui/Primitives';
import { COLORS, fmtVND, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import {
  BiometricSession,
  getBiometricSession,
  useAuthStore,
} from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  generateRandomStk,
  generateStkWithPrefix,
  STK_PREFIX_PRESETS,
} from '../../utils/stkGenerator';

const MASCOT_MONEY = require('../../../assets/mascot_money.webp');

export const WelcomeScreen: React.FC = () => {
  const elevated = useFinanceStore((s) => s.elevated);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const { width } = useWindowDimensions();
  const mascotSize = Math.min(width * 0.66, 248);
  const frameSize = mascotSize + 24;

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />
      <SafeAreaView style={styles.welcomeSafeArea}>
        <View style={styles.welcomeContent}>
          <View
            style={[
              styles.welcomeIllustrationCircle,
              {
                width: frameSize,
                height: frameSize,
                borderRadius: frameSize / 2,
              },
              elevated && SHADOWS.glassOrb,
            ]}
          >
            <Image
              source={MASCOT_MONEY}
              style={{ width: mascotSize, height: mascotSize }}
              resizeMode="contain"
              accessibilityLabel="Mascot FinanceFlow"
            />
          </View>

          <View style={styles.welcomeTextContainer}>
            <Text style={styles.welcomeTitle}>Quản lí tài chính</Text>
            <Text style={styles.welcomeSubtitle}>Tiền của bạn là tiền của chúng tôi</Text>
          </View>

          <View style={styles.welcomeStartBtnWrap}>
            <TactileButton
              label="Bắt đầu"
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => setActiveScreen('02_login')}
              style={[styles.welcomeStartBtn, elevated && SHADOWS.plumCta]}
            />
          </View>

          <TactilePressable
            onPress={() => setActiveScreen('03_register')}
            hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}
            style={styles.welcomeRegisterLink}
            accessibilityRole="button"
            accessibilityLabel="Chưa có tài khoản? Đăng ký ngay"
          >
            <Text style={styles.welcomeRegisterText}>
              Chưa có tài khoản?{' '}
              <Text style={styles.welcomeRegisterAccent}>Đăng ký ngay</Text>
            </Text>
          </TactilePressable>
        </View>
      </SafeAreaView>
    </View>
  );
};

export const LoginScreen: React.FC = () => {
  const elevated = useFinanceStore((s) => s.elevated);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const setField = useFinanceStore((s) => s.setField);
  const triggerSuccessPopup = useFinanceStore((s) => s.triggerSuccessPopup);
  const syncCategoriesFromBackend = useFinanceStore((s) => s.syncCategoriesFromBackend);
  const syncGoalsFromBackend = useFinanceStore((s) => s.syncGoalsFromBackend);
  const setUser = useAuthStore((s) => s.setUser);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotPwVisible, setForgotPwVisible] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});

  const identifierRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const [bioSession, setBioSession] = useState<BiometricSession | null>(null);
  const [bioLoading, setBioLoading] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void getBiometricSession().then((saved) => {
      if (active && saved) {
        setBioSession(saved);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleBiometricLogin = async () => {
    if (!bioSession || Platform.OS === 'web' || bioLoading) return;
    setBioLoading(true);
    try {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !isEnrolled) {
        setField('validationPopup', {
          title: 'Thiết bị chưa hỗ trợ sinh trắc học',
          message: 'Vui lòng kích hoạt FaceID hoặc vân tay trong cài đặt thiết bị.',
        });
        return;
      }
      const authRes = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Đăng nhập FinanceFlow',
      });
      if (!authRes.success) return;

      const meRes = await authApi.me(bioSession.token);
      if (meRes.success && meRes.user) {
        await setUser(meRes.user, bioSession.token);
        await Promise.all([
          syncCategoriesFromBackend(bioSession.token),
          syncGoalsFromBackend(bioSession.token),
        ]);
        setActiveScreen('05_home');
      } else {
        setField('validationPopup', {
          title: 'Phiên đăng nhập đã hết hạn',
          message: meRes.message || 'Vui lòng đăng nhập lại bằng mật khẩu.',
        });
      }
    } finally {
      setBioLoading(false);
    }
  };

  const isEmailValid = identifier.trim().length >= 5;
  const isPassValid = password.trim().length >= 6;

  const handleFillDemoAccount = () => {
    setIdentifier('demo@financeflow.vn');
    setPassword('Demo@1234');
    setErrors({});
  };

  const handleLogin = async () => {
    const nextErrors: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) {
      nextErrors.identifier = 'Vui lòng nhập Email hoặc Số điện thoại.';
    }
    if (!password.trim()) {
      nextErrors.password = 'Vui lòng nhập mật khẩu.';
    } else if (password.trim().length < 6) {
      nextErrors.password = 'Mật khẩu tối thiểu 6 ký tự.';
    }

    if (nextErrors.identifier || nextErrors.password) {
      setErrors(nextErrors);
      if (nextErrors.identifier) identifierRef.current?.focus?.();
      else if (nextErrors.password) passwordRef.current?.focus?.();
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await authApi.login(identifier.trim(), password);
      if (res.success && res.token && isMockToken(res.token)) {
        setErrors({
          identifier: 'Không kết nối được máy chủ FinanceFlow — vui lòng kiểm tra server.',
        });
        return;
      }
      if (res.success && res.user && res.token) {
        await setUser(res.user, res.token);
        await Promise.all([
          syncCategoriesFromBackend(res.token),
          syncGoalsFromBackend(res.token),
        ]);
        setActiveScreen('05_home');
      } else {
        const msg = res.message || 'Email/SĐT hoặc mật khẩu không chính xác.';
        const lower = msg.toLowerCase();
        if (
          lower.includes('không tồn tại') ||
          lower.includes('not found') ||
          lower.includes('chưa đăng ký') ||
          lower.includes('tài khoản')
        ) {
          setErrors({ identifier: 'Tài khoản không tồn tại.' });
          identifierRef.current?.focus?.();
        } else {
          setErrors({ password: msg });
          passwordRef.current?.focus?.();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}
    >
      <AuthWaveLandscape
        variant="login"
        title="Login"
        onClose={() => setActiveScreen('01_welcome')}
      />
      <ScrollView
        contentContainerStyle={styles.formScroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View>
          <Text style={styles.greetingTitle}>Welcome back!</Text>

          <View style={styles.fieldsStack}>
            <AuthUnderlineField
              inputRef={identifierRef}
              label="Email / Số điện thoại"
              value={identifier}
              onChangeText={(text) => {
                setIdentifier(text);
                if (errors.identifier) setErrors((prev) => ({ ...prev, identifier: undefined }));
              }}
              placeholder="Nhập email hoặc số điện thoại"
              isValid={isEmailValid}
              error={errors.identifier}
            />

            <AuthUnderlineField
              inputRef={passwordRef}
              label="Password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="••••••••••••"
              secureTextEntry={!showPass}
              isValid={isPassValid}
              error={errors.password}
              rightSlot={
                <TactilePressable
                  onPress={() => setShowPass((v) => !v)}
                  style={{ padding: 4 }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPass ? (
                    <EyeOff size={15} color={COLORS.textMuted} />
                  ) : (
                    <Eye size={15} color={COLORS.textMuted} />
                  )}
                </TactilePressable>
              }
            />

            <View style={styles.authLinksRow}>
              <TactilePressable
                onPress={() => setActiveScreen('03_register')}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <Text style={styles.linkMuted}>Chưa có tài khoản? Đăng ký</Text>
              </TactilePressable>
              <TactilePressable
                onPress={() => setForgotPwVisible(true)}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <Text style={styles.linkAccent}>Quên mật khẩu?</Text>
              </TactilePressable>
            </View>

            <View style={{ alignItems: 'flex-start', paddingTop: 2 }}>
              <TactilePressable
                onPress={handleFillDemoAccount}
                style={styles.demoFillBtn}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <Text style={styles.demoFillText}>Điền tài khoản demo</Text>
              </TactilePressable>
            </View>
          </View>
        </View>

        <View style={{ paddingTop: 24, gap: SPACING.sm }}>
          <TactileButton
            label="Đăng nhập"
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            onPress={() => void handleLogin()}
            style={elevated ? SHADOWS.plumCta : undefined}
          />
          {Platform.OS !== 'web' && bioSession ? (
            <TactileButton
              label="Đăng nhập bằng FaceID / Vân tay"
              variant="outline"
              size="lg"
              fullWidth
              loading={bioLoading}
              onPress={() => void handleBiometricLogin()}
            />
          ) : null}
        </View>
      </ScrollView>

      <ForgotPasswordModal
        visible={forgotPwVisible}
        initialEmail={identifier.includes('@') ? identifier.trim() : ''}
        onClose={() => setForgotPwVisible(false)}
      />
    </KeyboardAvoidingView>
  );
};

export const RegisterScreen: React.FC = () => {
  const elevated = useFinanceStore((s) => s.elevated);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const setField = useFinanceStore((s) => s.setField);
  const syncCategoriesFromBackend = useFinanceStore((s) => s.syncCategoriesFromBackend);
  const syncGoalsFromBackend = useFinanceStore((s) => s.syncGoalsFromBackend);
  const setUser = useAuthStore((s) => s.setUser);

  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{
    username?: string;
    phone?: string;
    email?: string;
    password?: string;
  }>({});

  const usernameRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const phoneRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const emailRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const regPasswordRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const cleanPhone = phone.replace(/[^\d]/g, '');
  const isNameValid = username.trim().length >= 2;
  const isPhoneValid = /^\d{9,10}$/.test(cleanPhone);
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const isPassValid = password.trim().length >= 6;

  const handleRegister = async () => {
    const nextErrors: {
      username?: string;
      phone?: string;
      email?: string;
      password?: string;
    } = {};

    if (!username.trim()) {
      nextErrors.username = 'Vui lòng nhập tên hiển thị.';
    } else if (!isNameValid) {
      nextErrors.username = 'Tên hiển thị phải có ít nhất 2 ký tự.';
    }

    if (!cleanPhone) {
      nextErrors.phone = 'Vui lòng nhập số điện thoại.';
    } else if (!isPhoneValid) {
      nextErrors.phone = 'Số điện thoại phải gồm 9–10 chữ số.';
    }

    if (!email.trim()) {
      nextErrors.email = 'Vui lòng nhập email.';
    } else if (!isEmailValid) {
      nextErrors.email = 'Email không đúng định dạng.';
    }

    if (!password.trim()) {
      nextErrors.password = 'Vui lòng nhập mật khẩu.';
    } else if (!isPassValid) {
      nextErrors.password = 'Mật khẩu tối thiểu 6 ký tự.';
    }

    if (
      nextErrors.username ||
      nextErrors.phone ||
      nextErrors.email ||
      nextErrors.password
    ) {
      setErrors(nextErrors);
      if (nextErrors.username) usernameRef.current?.focus?.();
      else if (nextErrors.phone) phoneRef.current?.focus?.();
      else if (nextErrors.email) emailRef.current?.focus?.();
      else if (nextErrors.password) regPasswordRef.current?.focus?.();
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await authApi.register(
        username.trim(),
        cleanPhone,
        email.trim(),
        password
      );
      if (res.success && res.token && isMockToken(res.token)) {
        setErrors({
          email: 'Không kết nối được máy chủ FinanceFlow — vui lòng kiểm tra server.',
        });
        return;
      }
      if (res.success && res.user && res.token) {
        await setUser(res.user, res.token);
        useAuthStore.getState().setCustomStk('');
        await Promise.all([
          syncCategoriesFromBackend(res.token),
          syncGoalsFromBackend(res.token),
        ]);
        setActiveScreen('04_setup');
      } else {
        const msg = res.message || 'Không thể tạo tài khoản lúc này.';
        const lower = msg.toLowerCase();
        if (lower.includes('điện thoại') || lower.includes('phone') || lower.includes('sđt')) {
          setErrors({ phone: msg });
          phoneRef.current?.focus?.();
        } else if (lower.includes('email')) {
          setErrors({ email: msg });
          emailRef.current?.focus?.();
        } else if (lower.includes('mật khẩu') || lower.includes('password')) {
          setErrors({ password: msg });
          regPasswordRef.current?.focus?.();
        } else {
          setErrors({ email: msg });
          emailRef.current?.focus?.();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}
    >
      <AuthWaveLandscape
        variant="signup"
        title="Sign up"
        onClose={() => setActiveScreen('01_welcome')}
      />
      <ScrollView
        contentContainerStyle={styles.formScroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View>
          <Text style={styles.greetingTitle}>Hello!</Text>

          <View style={styles.fieldsStackCompact}>
            <AuthUnderlineField
              inputRef={usernameRef}
              label="Username"
              value={username}
              onChangeText={(text) => {
                setUsername(text);
                if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
              }}
              placeholder="Nhập tên hiển thị"
              isValid={isNameValid}
              error={errors.username}
            />

            <AuthUnderlineField
              inputRef={phoneRef}
              label="Số điện thoại"
              value={phone}
              onChangeText={(text) => {
                const digitsOnly = text.replace(/[^\d]/g, '').slice(0, 10);
                setPhone(digitsOnly);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              placeholder="Nhập số điện thoại"
              keyboardType="phone-pad"
              maxLength={10}
              isValid={isPhoneValid}
              error={errors.phone}
            />

            <AuthUnderlineField
              inputRef={emailRef}
              label="Email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="Nhập địa chỉ email"
              keyboardType="email-address"
              isValid={isEmailValid}
              error={errors.email}
            />

            <AuthUnderlineField
              inputRef={regPasswordRef}
              label="Password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="••••••••••••"
              secureTextEntry={!showPass}
              isValid={isPassValid}
              error={errors.password}
              rightSlot={
                <TactilePressable
                  onPress={() => setShowPass((v) => !v)}
                  style={{ padding: 4 }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPass ? (
                    <EyeOff size={15} color={COLORS.textMuted} />
                  ) : (
                    <Eye size={15} color={COLORS.textMuted} />
                  )}
                </TactilePressable>
              }
            />

            <View style={{ alignItems: 'flex-end', paddingTop: 2 }}>
              <TactilePressable
                onPress={() => setActiveScreen('02_login')}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <Text style={styles.linkMuted}>Đã có tài khoản? Đăng nhập</Text>
              </TactilePressable>
            </View>
          </View>
        </View>

        <View style={{ paddingTop: 20 }}>
          <TactileButton
            label="Tạo tài khoản"
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            onPress={() => void handleRegister()}
            style={elevated ? SHADOWS.plumCta : undefined}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export const WalletSetupScreen: React.FC = () => {
  const elevated = useFinanceStore((s) => s.elevated);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const setField = useFinanceStore((s) => s.setField);
  const triggerSuccessPopup = useFinanceStore((s) => s.triggerSuccessPopup);
  const hydrateFinanceData = useFinanceStore((s) => s.hydrateFinanceData);
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const setCustomStk = useAuthStore((s) => s.setCustomStk);

  const [stkInput, setStkInput] = useState('');
  const [setupVirtualInit, setSetupVirtualInit] = useState('0');
  const [setupCashInit, setSetupCashInit] = useState('0');
  const [savingSetup, setSavingSetup] = useState(false);
  const [stkError, setStkError] = useState('');
  const stkInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  useEffect(() => {
    setCustomStk('');
  }, [setCustomStk]);

  const cleanStk = stkInput.replace(/\s+/g, '');
  const hasInvalidStkChar = /[^\d\s]/.test(stkInput);
  const isStkValid = /^\d{10}$/.test(cleanStk);
  const parsedVirtualInit = parseInt(setupVirtualInit.replace(/[^\d]/g, ''), 10) || 0;
  const parsedCashInit = parseInt(setupCashInit.replace(/[^\d]/g, ''), 10) || 0;

  const handleRandomStk = () => {
    setStkInput(generateRandomStk(stkInput));
    setStkError('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}
    >
      <AuthWaveLandscape
        variant="setup"
        title="Wallet Setup"
        subtitle={`Xin chào ${user?.username || 'bạn'} • Bước 2/2 hoàn tất hồ sơ`}
        onClose={() => setActiveScreen('03_register')}
      />
      <ScrollView
        contentContainerStyle={[styles.formScroll, { paddingHorizontal: 28 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 16 }}>
          <View>
            <View style={styles.stkLabelRow}>
              <Text style={styles.fieldLabelSmall}>Số tài khoản định danh (STK)</Text>
              <TactilePressable
                onPress={handleRandomStk}
                style={styles.randomBtn}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Shuffle size={12} color={COLORS.plumAccent} />
                <Text style={styles.randomBtnText}>Ngẫu nhiên</Text>
              </TactilePressable>
            </View>

            <View style={[styles.stkInputWrap, !!stkError && { borderBottomColor: COLORS.red }]}>
              <TextInput
                ref={stkInputRef}
                value={stkInput}
                onChangeText={(t) => {
                  setStkInput(t);
                  if (stkError) setStkError('');
                }}
                placeholder="Nhập đúng 10 chữ số..."
                placeholderTextColor={COLORS.placeholder}
                style={styles.stkBigInput}
              />
              <Check
                size={15}
                strokeWidth={2.6}
                color={isStkValid ? COLORS.green : COLORS.placeholder}
              />
            </View>
            <FieldError message={stkError} />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, marginTop: 8 }}
            >
              {STK_PREFIX_PRESETS.map((item) => {
                const active = cleanStk.length === 10 && cleanStk.startsWith(item.prefix);
                return (
                  <TactilePressable
                    key={item.id}
                    onPress={() => {
                      setStkInput(generateStkWithPrefix(item.prefix, stkInput));
                      setStkError('');
                    }}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                  >
                    <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                      {item.label} • {item.prefix}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          </View>

          <AuthUnderlineField
            label="Số dư Ví ngân hàng khởi tạo (₫)"
            value={fmtVND(parsedVirtualInit)}
            onChangeText={(t) => setSetupVirtualInit(t.replace(/[^\d]/g, ''))}
            keyboardType="numeric"
            isValid={parsedVirtualInit >= 0}
            rightSlot={
              <View style={styles.tagVirtual}>
                <Text style={styles.tagVirtualText}>Ngân hàng</Text>
              </View>
            }
          />

          <AuthUnderlineField
            label="Số dư Sổ tiền mặt bóp (₫)"
            value={fmtVND(parsedCashInit)}
            onChangeText={(t) => setSetupCashInit(t.replace(/[^\d]/g, ''))}
            keyboardType="numeric"
            isValid={parsedCashInit >= 0}
            rightSlot={
              <View style={styles.tagCash}>
                <Text style={styles.tagCashText}>Tiền mặt</Text>
              </View>
            }
          />

          <View style={styles.summaryStrip}>
            <Text style={styles.summaryLabel}>Tổng tài sản khởi tạo</Text>
            <Text style={styles.summaryVal}>
              {fmtVND(parsedVirtualInit + parsedCashInit)} ₫
            </Text>
          </View>
        </View>

        <View style={{ paddingTop: 20 }}>
          <TactileButton
            label="Hoàn tất thiết lập"
            variant="primary"
            size="lg"
            fullWidth
            loading={savingSetup}
            onPress={async () => {
              if (!isStkValid) {
                if (!cleanStk) {
                  setStkError('Vui lòng nhập số tài khoản gồm 10 chữ số.');
                } else if (hasInvalidStkChar) {
                  setStkError('Số tài khoản chỉ được chứa chữ số, không gồm chữ hay ký tự đặc biệt.');
                } else {
                  setStkError('Số tài khoản định danh phải gồm đúng 10 chữ số.');
                }
                stkInputRef.current?.focus?.();
                return;
              }

              setStkError('');
              if (token) {
                setSavingSetup(true);
                try {
                  const checkRes = await walletApi.checkAccount(token, cleanStk);
                  const checkAny = checkRes as Record<string, any>;
                  if (checkAny.available === false || checkAny.exists === true || checkRes.success === false) {
                    const msg =
                      checkRes.message || 'Số tài khoản này đã được sử dụng, vui lòng chọn STK khác.';
                    setStkError(msg);
                    stkInputRef.current?.focus?.();
                    return;
                  }

                  const listRes = await walletApi.getWallets(token);
                  const existingWallets = Array.isArray(listRes?.data) ? listRes.data : [];
                  const existingCash = existingWallets.find((w: any) => !w.isArchived && w.type === 'cash');

                  // 1. Tạo Ví ngân hàng mang STK định danh 10 số
                  const bankRes = await walletApi.createWallet(token, {
                    name: 'Ví ngân hàng',
                    type: 'bank',
                    balance: parsedVirtualInit,
                    accountNumber: cleanStk,
                  });
                  if (!bankRes.success) {
                    setStkError(
                      bankRes.message || 'Số tài khoản này đã được sử dụng, vui lòng chọn STK khác.'
                    );
                    stkInputRef.current?.focus?.();
                    return;
                  }
                  setCustomStk(stkInput);

                  // 2. Cập nhật hoặc tạo Sổ tiền mặt
                  if (existingCash) {
                    if (parsedCashInit > 0) {
                      await walletApi.updateWallet(
                        token,
                        String(existingCash._id || existingCash.id),
                        { balance: parsedCashInit }
                      );
                    }
                  } else {
                    await walletApi.createWallet(token, {
                      name: 'Ví tiền mặt',
                      type: 'cash',
                      balance: parsedCashInit,
                    });
                  }

                  await hydrateFinanceData(token);
                } finally {
                  setSavingSetup(false);
                }
              } else {
                setField('virtualBalance', parsedVirtualInit);
                setField('cashBalance', parsedCashInit);
              }

              setActiveScreen('05_home');
              triggerSuccessPopup({
                badge: 'Kích hoạt tài khoản',
                tagLeft: `STK ${cleanStk.slice(0, 4)}`,
                tagRight: 'Đa ví',
                title: 'Thiết lập ví hoàn tất',
                amountText: `${fmtVND(parsedVirtualInit + parsedCashInit)} ₫`,
                detail: `Ví ngân hàng ${fmtVND(parsedVirtualInit)} ₫ • Tiền mặt ${fmtVND(
                  parsedCashInit
                )} ₫`,
              });
            }}
            style={elevated ? SHADOWS.plumCta : undefined}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
  },
  welcomeSafeArea: {
    flex: 1,
  },
  welcomeContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  welcomeIllustrationCircle: {
    marginBottom: 28,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.surfaceGlassBorder,
    overflow: 'hidden',
  },
  welcomeTextContainer: {
    alignItems: 'center',
    marginBottom: 38,
  },
  welcomeTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.plumDeep,
    marginBottom: 8,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  welcomeSubtitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  welcomeStartBtnWrap: {
    width: '68%',
    maxWidth: 248,
    alignSelf: 'center',
  },
  welcomeStartBtn: {
    borderRadius: RADIUS.pill,
  },
  welcomeRegisterLink: {
    marginTop: 18,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  welcomeRegisterText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  welcomeRegisterAccent: {
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  formScroll: {
    flexGrow: 1,
    paddingHorizontal: 32,
    paddingTop: 8,
    paddingBottom: 36,
    justifyContent: 'space-between',
  },
  greetingTitle: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  fieldsStack: {
    marginTop: 28,
    gap: 20,
  },
  fieldsStackCompact: {
    marginTop: 20,
    gap: 14,
  },
  authLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  linkMuted: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  linkAccent: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  stkLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabelSmall: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  randomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  randomBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  stkInputWrap: {
    marginTop: 4,
    paddingBottom: 8,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.bgBorderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stkErrorText: {
    marginTop: SPACING.xs,
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.red,
  },
  stkBigInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
    paddingVertical: 2,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
  },
  presetChipActive: {
    backgroundColor: COLORS.plumDark,
  },
  presetChipText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  presetChipTextActive: {
    color: COLORS.white,
  },
  tagVirtual: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
  },
  tagVirtualText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  tagCash: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.greenSoft,
  },
  tagCashText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.green,
  },
  summaryStrip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  summaryVal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.plumDark,
    fontVariant: ['tabular-nums'],
  },
  demoFillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
  },
  demoFillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
});

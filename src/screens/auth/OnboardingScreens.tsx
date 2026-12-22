import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Check, Eye, EyeOff, Shuffle } from 'lucide-react-native';
import { authApi, type SocialLoginPayload, type User } from '../../api/auth';
import { isMockToken } from '../../api/config';
import { walletApi } from '../../api/wallet';
import { AuthUnderlineField } from '../../components/AuthUnderlineField';
import { AuthWaveLandscape } from '../../components/AuthWaveLandscape';
import ForgotPasswordModal from '../../components/auth/ForgotPasswordModal';
import {
  GlassAuthInput,
  GlassAuthShell,
  PurpleGradientButton,
} from '../../components/auth/GlassAuthShell';
import { SocialAuthModal } from '../../components/auth/SocialAuthModal';
import { FacebookIcon, GoogleIcon } from '../../components/auth/SocialIcons';
import { FieldError } from '../../components/FieldError';
import { KeyboardScreenRoot, scheduleScrollTo } from '../../components/KeyboardScreenRoot';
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
import { useKeyboardInset } from '../../utils/useKeyboardInset';

function computePasswordStrength(val: string): {
  pct: number;
  label: string;
  color: string;
  textColor: string;
} {
  let score = 0;
  if (val.length >= 6) score++;
  if (val.length >= 9 && /[A-Z]/.test(val)) score++;
  if (/[0-9]/.test(val) && /[^A-Za-z0-9]/.test(val)) score++;
  if (score <= 1) {
    return { pct: 34, label: 'Yếu', color: COLORS.redBorder, textColor: COLORS.redBorder };
  }
  if (score === 2) {
    return { pct: 68, label: 'Khá', color: COLORS.amberBorder, textColor: COLORS.amberBorder };
  }
  return { pct: 100, label: 'Mạnh', color: COLORS.greenBorder, textColor: COLORS.greenBorder };
}

const WelcomeOverlayContent: React.FC = () => {
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);

  return (
    <>
      <Text style={styles.welcomeHeadline}>
        Quản Lý Dòng Tiền{'\n'}Nhẹ Nhàng &amp; Tinh Tế
      </Text>
      <Text style={styles.welcomeSubcopy}>
        Theo dõi thu chi, kiểm soát ngân sách và tích lũy mục tiêu mỗi ngày cùng FinanceFlow.
      </Text>
      <View style={styles.welcomeCtaWrap}>
        <PurpleGradientButton
          label="Bắt đầu ngay"
          height={52}
          width={230}
          onPress={() => setActiveScreen('02_login')}
        />
      </View>
    </>
  );
};

export const WelcomeScreen: React.FC = () => (
  <GlassAuthShell mode="welcome" welcomeContent={<WelcomeOverlayContent />} />
);

export const AuthFlowContainer: React.FC<{
  activeScreen: '01_welcome' | '02_login' | '03_register';
}> = ({ activeScreen }) => {
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const mode =
    activeScreen === '02_login'
      ? 'signin'
      : activeScreen === '03_register'
      ? 'signup'
      : 'welcome';

  return (
    <GlassAuthShell
      mode={mode}
      onSelectMode={(next) => {
        if (next === 'welcome') setActiveScreen('01_welcome');
        else if (next === 'signin') setActiveScreen('02_login');
        else setActiveScreen('03_register');
      }}
      welcomeContent={<WelcomeOverlayContent />}
    >
      {mode === 'signin' ? <LoginScreen embedded /> : null}
      {mode === 'signup' ? <RegisterScreen embedded /> : null}
    </GlassAuthShell>
  );
};

export const LoginScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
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
  const [socialProvider, setSocialProvider] = useState<'google' | 'facebook' | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});

  const completeAuthenticatedUser = async (user: User, token: string) => {
    setSocialLoading(true);
    try {
      await setUser(user, token);
      await Promise.all([
        syncCategoriesFromBackend(token),
        syncGoalsFromBackend(token),
      ]);
      setSocialProvider(null);
      setActiveScreen('05_home');
    } finally {
      setSocialLoading(false);
    }
  };

  const handleSocialLogin = async (payload: SocialLoginPayload) => {
    setSocialLoading(true);
    try {
      const res = await authApi.socialLogin(payload);
      if (res.success && res.token && isMockToken(res.token)) {
        setErrors({
          identifier: 'Không kết nối được máy chủ FinanceFlow — vui lòng kiểm tra server.',
        });
        setSocialProvider(null);
        return;
      }
      if (res.success && res.user && res.token) {
        await setUser(res.user, res.token);
        await Promise.all([
          syncCategoriesFromBackend(res.token),
          syncGoalsFromBackend(res.token),
        ]);
        setSocialProvider(null);
        setActiveScreen('05_home');
      } else {
        setErrors({ identifier: res.message || 'Đăng nhập Google thất bại.' });
        setSocialProvider(null);
      }
    } finally {
      setSocialLoading(false);
    }
  };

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

  const loginFormNode = (
    <>
      <View style={styles.glassFormStack}>
        <GlassAuthInput
          inputRef={identifierRef}
          value={identifier}
          onChangeText={(text) => {
            setIdentifier(text);
            if (errors.identifier) setErrors((prev) => ({ ...prev, identifier: undefined }));
          }}
          placeholder="Email của bạn"
          keyboardType="email-address"
          error={errors.identifier}
        />

        <GlassAuthInput
          inputRef={passwordRef}
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
          }}
          placeholder="Mật khẩu"
          secureTextEntry={!showPass}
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
                <Eye size={18} color="rgba(255, 255, 255, 0.85)" />
              ) : (
                <EyeOff size={18} color="rgba(255, 255, 255, 0.78)" />
              )}
            </TactilePressable>
          }
        />

        <View style={styles.glassLinksRow}>
          <TactilePressable
            onPress={handleFillDemoAccount}
            style={styles.glassDemoChip}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <Text style={styles.glassDemoText}>Điền tài khoản demo</Text>
          </TactilePressable>
          <TactilePressable
            onPress={() => setForgotPwVisible(true)}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <Text style={styles.glassLinkGold}>Quên mật khẩu?</Text>
          </TactilePressable>
        </View>

        <PurpleGradientButton
          label="Đăng nhập"
          loading={submitting}
          onPress={() => void handleLogin()}
        />

        {Platform.OS !== 'web' && bioSession ? (
          <TactilePressable
            onPress={() => void handleBiometricLogin()}
            disabled={bioLoading}
            style={styles.glassSocialBtn}
            accessibilityRole="button"
            accessibilityLabel="Đăng nhập bằng FaceID / Vân tay"
          >
            <Text style={styles.glassSocialText}>
              {bioLoading ? 'Đang xác thực...' : 'Đăng nhập bằng FaceID / Vân tay'}
            </Text>
          </TactilePressable>
        ) : null}

        <View style={styles.glassSwitchRow}>
          <Text style={styles.glassSwitchMuted}>Chưa có tài khoản FinanceFlow? </Text>
          <TactilePressable
            onPress={() => setActiveScreen('03_register')}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <Text style={styles.glassSwitchGold}>Đăng ký</Text>
          </TactilePressable>
        </View>

        <View style={styles.glassDividerRow}>
          <View style={styles.glassDividerLine} />
          <Text style={styles.glassDividerText}>Hoặc tiếp tục với</Text>
          <View style={styles.glassDividerLine} />
        </View>

        <View style={styles.glassSocialRow}>
          <TactilePressable
            onPress={() => setSocialProvider('google')}
            style={[styles.glassSocialBtn, styles.glassSocialBtnHalf]}
            accessibilityRole="button"
            accessibilityLabel="Tiếp tục với Google"
          >
            <GoogleIcon size={18} />
            <Text style={styles.glassSocialText}>Google</Text>
          </TactilePressable>

          <TactilePressable
            onPress={() => setSocialProvider('facebook')}
            style={[styles.glassSocialBtn, styles.glassSocialBtnHalf]}
            accessibilityRole="button"
            accessibilityLabel="Tiếp tục với Facebook"
          >
            <FacebookIcon size={18} color={COLORS.white} />
            <Text style={styles.glassSocialText}>Facebook</Text>
          </TactilePressable>
        </View>
      </View>

      <ForgotPasswordModal
        visible={forgotPwVisible}
        initialEmail={identifier.includes('@') ? identifier.trim() : ''}
        onClose={() => setForgotPwVisible(false)}
      />
      <SocialAuthModal
        visible={!!socialProvider}
        provider={socialProvider}
        loading={socialLoading}
        onClose={() => setSocialProvider(null)}
        onSelectAccount={(payload) => void handleSocialLogin(payload)}
        onAuthenticated={(user, token) => void completeAuthenticatedUser(user, token)}
      />
    </>
  );

  if (embedded) return loginFormNode;

  return (
    <GlassAuthShell
      mode="signin"
      onSelectMode={(next) => {
        if (next === 'welcome') setActiveScreen('01_welcome');
        else if (next === 'signup') setActiveScreen('03_register');
      }}
    >
      {loginFormNode}
    </GlassAuthShell>
  );
};

export const RegisterScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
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
  const [socialProvider, setSocialProvider] = useState<'google' | 'facebook' | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [errors, setErrors] = useState<{
    username?: string;
    phone?: string;
    email?: string;
    password?: string;
  }>({});

  const strength = password ? computePasswordStrength(password) : null;

  const completeAuthenticatedRegister = async (user: User, token: string) => {
    setSocialLoading(true);
    try {
      await setUser(user, token);
      await Promise.all([
        syncCategoriesFromBackend(token),
        syncGoalsFromBackend(token),
      ]);
      setSocialProvider(null);
      setActiveScreen('05_home');
    } finally {
      setSocialLoading(false);
    }
  };

  const handleSocialRegister = async (payload: SocialLoginPayload) => {
    setSocialLoading(true);
    try {
      const res = await authApi.socialLogin(payload);
      if (res.success && res.token && isMockToken(res.token)) {
        setErrors({
          email: 'Không kết nối được máy chủ FinanceFlow — vui lòng kiểm tra server.',
        });
        setSocialProvider(null);
        return;
      }
      if (res.success && res.user && res.token) {
        await setUser(res.user, res.token);
        await Promise.all([
          syncCategoriesFromBackend(res.token),
          syncGoalsFromBackend(res.token),
        ]);
        setSocialProvider(null);
        setActiveScreen('05_home');
      } else {
        setErrors({ email: res.message || 'Đăng ký Google thất bại.' });
        setSocialProvider(null);
      }
    } finally {
      setSocialLoading(false);
    }
  };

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

  const registerFormNode = (
    <>
      <View style={styles.glassFormStackCompact}>
        <GlassAuthInput
          compact
          inputRef={usernameRef}
          value={username}
          onChangeText={(text) => {
            setUsername(text);
            if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
          }}
          placeholder="Họ và tên"
          autoCapitalize="words"
          error={errors.username}
        />

        <GlassAuthInput
          compact
          inputRef={phoneRef}
          value={phone}
          onChangeText={(text) => {
            const digitsOnly = text.replace(/[^\d]/g, '').slice(0, 10);
            setPhone(digitsOnly);
            if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
          }}
          placeholder="Số điện thoại (9–10 số)"
          keyboardType="phone-pad"
          maxLength={10}
          error={errors.phone}
        />

        <GlassAuthInput
          compact
          inputRef={emailRef}
          value={email}
          scrollOffsetOnFocus={110}
          onChangeText={(text) => {
            setEmail(text);
            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
          }}
          placeholder="Email"
          keyboardType="email-address"
          error={errors.email}
        />

        <View>
          <GlassAuthInput
            compact
            inputRef={regPasswordRef}
            value={password}
            scrollOffsetOnFocus={170}
            onChangeText={(text) => {
              setPassword(text);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            placeholder="Mật khẩu"
            secureTextEntry={!showPass}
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
                  <Eye size={17} color="rgba(255, 255, 255, 0.85)" />
                ) : (
                  <EyeOff size={17} color="rgba(255, 255, 255, 0.78)" />
                )}
              </TactilePressable>
            }
          />

          {strength && (
            <View style={styles.strengthRow}>
              <View style={styles.strengthTrack}>
                <View
                  style={[
                    styles.strengthFill,
                    { width: `${strength.pct}%`, backgroundColor: strength.color },
                  ]}
                />
              </View>
              <Text style={[styles.strengthLabel, { color: strength.textColor }]}>
                {strength.label}
              </Text>
            </View>
          )}
        </View>

        <View style={{ paddingTop: 2 }}>
          <PurpleGradientButton
            label="Tạo tài khoản"
            height={46}
            loading={submitting}
            onPress={() => void handleRegister()}
          />
        </View>

        <View style={styles.glassSwitchRow}>
          <Text style={styles.glassSwitchMuted}>Đã có tài khoản? </Text>
          <TactilePressable
            onPress={() => setActiveScreen('02_login')}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            <Text style={styles.glassSwitchGold}>Đăng nhập</Text>
          </TactilePressable>
        </View>

        <View style={styles.glassSocialRow}>
          <TactilePressable
            onPress={() => setSocialProvider('google')}
            style={[styles.glassSocialBtn, styles.glassSocialBtnHalf, { height: 44 }]}
            accessibilityRole="button"
            accessibilityLabel="Tiếp tục với Google"
          >
            <GoogleIcon size={18} />
            <Text style={styles.glassSocialText}>Google</Text>
          </TactilePressable>

          <TactilePressable
            onPress={() => setSocialProvider('facebook')}
            style={[styles.glassSocialBtn, styles.glassSocialBtnHalf, { height: 44 }]}
            accessibilityRole="button"
            accessibilityLabel="Tiếp tục với Facebook"
          >
            <FacebookIcon size={18} color={COLORS.white} />
            <Text style={styles.glassSocialText}>Facebook</Text>
          </TactilePressable>
        </View>
      </View>

      <SocialAuthModal
        visible={!!socialProvider}
        provider={socialProvider}
        loading={socialLoading}
        onClose={() => setSocialProvider(null)}
        onSelectAccount={(payload) => void handleSocialRegister(payload)}
        onAuthenticated={(user, token) => void completeAuthenticatedRegister(user, token)}
      />
    </>
  );

  if (embedded) return registerFormNode;

  return (
    <GlassAuthShell
      mode="signup"
      onSelectMode={(next) => {
        if (next === 'welcome') setActiveScreen('01_welcome');
        else if (next === 'signin') setActiveScreen('02_login');
      }}
    >
      {registerFormNode}
    </GlassAuthShell>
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
  const setupScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();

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
    <KeyboardScreenRoot keyboardHeight={keyboardHeight} style={styles.root}>
      <AuthWaveLandscape
        variant="setup"
        title="Wallet Setup"
        subtitle={`Xin chào ${user?.username || 'bạn'} • Bước 2/2 hoàn tất hồ sơ`}
        onClose={() => setActiveScreen('03_register')}
      />
      <ScrollView
        ref={setupScrollRef}
        contentContainerStyle={[
          styles.formScroll,
          { paddingHorizontal: 28, paddingBottom: keyboardVisible ? 24 : 32 },
        ]}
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
            onFocus={() => scheduleScrollTo(setupScrollRef, 140)}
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
            onFocus={() => scheduleScrollTo(setupScrollRef, 'end')}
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
    </KeyboardScreenRoot>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
  },
  welcomeHeadline: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: COLORS.white,
    textAlign: 'center',
    textShadowColor: 'rgba(45, 34, 53, 0.55)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 16,
  },
  welcomeSubcopy: {
    marginTop: 12,
    maxWidth: 275,
    fontSize: 13.5,
    lineHeight: 21,
    fontWeight: '500',
    color: COLORS.bgBorder,
    textAlign: 'center',
  },
  welcomeCtaWrap: {
    marginTop: 24,
  },
  glassFormStack: {
    gap: 13,
  },
  glassFormStackCompact: {
    gap: 10,
  },
  glassLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  glassDemoChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  glassDemoText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.white,
  },
  glassLinkGold: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.amberBorder,
  },
  glassSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
  },
  glassSwitchMuted: {
    fontSize: 12.5,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.82)',
  },
  glassSwitchGold: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.amberBorder,
  },
  glassDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  glassDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  glassDividerText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.78)',
  },
  glassSocialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  glassSocialBtnHalf: {
    flex: 1,
  },
  glassSocialBtn: {
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.26)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  glassSocialText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.white,
  },
  strengthRow: {
    marginTop: 6,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  strengthTrack: {
    flex: 1,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
  strengthLabel: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  formScroll: {
    flexGrow: 1,
    paddingHorizontal: 32,
    paddingTop: 8,
    paddingBottom: 36,
    justifyContent: 'space-between',
  },
  loginFormScroll: {
    flexGrow: 1,
    paddingHorizontal: 32,
    paddingTop: 12,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  signupFormScroll: {
    flexGrow: 1,
    paddingHorizontal: 32,
    paddingTop: 10,
    paddingBottom: 24,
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
  loginFieldsStack: {
    marginTop: 18,
    gap: 16,
  },
  signupFieldsStack: {
    marginTop: 14,
    gap: 12,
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

import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Eye, EyeOff, Shuffle } from 'lucide-react-native';
import { authApi } from '../../api/auth';
import { isMockToken } from '../../api/config';
import { walletApi } from '../../api/wallet';
import { AuthUnderlineField } from '../../components/AuthUnderlineField';
import { AuthWaveLandscape } from '../../components/AuthWaveLandscape';
import ForgotPasswordModal from '../../components/auth/ForgotPasswordModal';
import { COLORS, fmtVND, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';

export const WelcomeScreen: React.FC = () => {
  const elevated = useFinanceStore((s) => s.elevated);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);

  return (
    <View style={styles.root}>
      <AuthWaveLandscape variant="welcome" title="Welcome" />
      <View style={styles.welcomeBody}>
        <Text style={styles.welcomeDesc}>
          Theo dõi ví chính, sổ tiền mặt và quỹ tích lũy trên một giao diện thống nhất
        </Text>

        <View style={styles.welcomeBtns}>
          <Pressable
            onPress={() => setActiveScreen('03_register')}
            style={[styles.primaryBtn, elevated && SHADOWS.plumCta]}
          >
            <Text style={styles.primaryBtnText}>Đăng ký tài khoản</Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveScreen('02_login')}
            style={[styles.secondaryOutlineBtn, elevated && SHADOWS.glassOrb]}
          >
            <Text style={styles.secondaryOutlineText}>Đăng nhập</Text>
          </Pressable>
        </View>
      </View>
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

  const isEmailValid = identifier.trim().length >= 5;
  const isPassValid = password.trim().length >= 6;

  const handleFillDemoAccount = () => {
    setIdentifier('demo@financeflow.vn');
    setPassword('Demo@1234');
  };

  const handleLogin = async () => {
    if (!isEmailValid || !isPassValid) {
      setField('validationPopup', {
        title: 'Thông tin đăng nhập chưa đủ',
        message: 'Vui lòng nhập đầy đủ Email/SĐT và mật khẩu tối thiểu 6 ký tự.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.login(identifier.trim(), password);
      if (res.success && res.token && isMockToken(res.token)) {
        setField('validationPopup', {
          title: 'Không kết nối được máy chủ',
          message:
            'Không kết nối được máy chủ FinanceFlow — kiểm tra server trước khi đăng nhập (không dùng dữ liệu giả ngầm).',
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
        setField('validationPopup', {
          title: 'Đăng nhập thất bại',
          message: res.message || 'Email/SĐT hoặc mật khẩu không chính xác.',
        });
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
              label="Email / Số điện thoại"
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="lien.nguyen@financeflow.vn"
              isValid={isEmailValid}
            />

            <AuthUnderlineField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••••••"
              secureTextEntry={!showPass}
              isValid={isPassValid}
              rightSlot={
                <Pressable onPress={() => setShowPass((v) => !v)} style={{ padding: 4 }}>
                  {showPass ? (
                    <EyeOff size={15} color={COLORS.textMuted} />
                  ) : (
                    <Eye size={15} color={COLORS.textMuted} />
                  )}
                </Pressable>
              }
            />

            <View style={styles.authLinksRow}>
              <Pressable onPress={() => setActiveScreen('03_register')}>
                <Text style={styles.linkMuted}>Chưa có tài khoản? Đăng ký</Text>
              </Pressable>
              <Pressable onPress={() => setForgotPwVisible(true)}>
                <Text style={styles.linkAccent}>Quên mật khẩu?</Text>
              </Pressable>
            </View>

            <View style={{ alignItems: 'flex-start', paddingTop: 2 }}>
              <Pressable onPress={handleFillDemoAccount} style={styles.demoFillBtn}>
                <Text style={styles.demoFillText}>Điền tài khoản demo</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={{ paddingTop: 24 }}>
          <Pressable
            onPress={handleLogin}
            disabled={submitting}
            style={[styles.primaryBtn, elevated && SHADOWS.plumCta]}
          >
            {submitting ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Đăng nhập</Text>
            )}
          </Pressable>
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

  const isNameValid = username.trim().length >= 2;
  const isPhoneValid = phone.replace(/\s+/g, '').length >= 9;
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const isPassValid = password.trim().length >= 6;

  const handleRegister = async () => {
    if (!isNameValid || !isPhoneValid || !isEmailValid || !isPassValid) {
      setField('validationPopup', {
        title: 'Thông tin đăng ký chưa hợp lệ',
        message:
          'Vui lòng nhập tên hiển thị, số điện thoại, email đúng định dạng và mật khẩu tối thiểu 6 ký tự.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.register(
        username.trim(),
        phone.replace(/\s+/g, ''),
        email.trim(),
        password
      );
      if (res.success && res.token && isMockToken(res.token)) {
        setField('validationPopup', {
          title: 'Không kết nối được máy chủ',
          message:
            'Không kết nối được máy chủ FinanceFlow — kiểm tra server trước khi đăng nhập (không dùng dữ liệu giả ngầm).',
        });
        return;
      }
      if (res.success && res.user && res.token) {
        await setUser(res.user, res.token);
        await Promise.all([
          syncCategoriesFromBackend(res.token),
          syncGoalsFromBackend(res.token),
        ]);
        setActiveScreen('04_setup');
      } else {
        setField('validationPopup', {
          title: 'Đăng ký thất bại',
          message: res.message || 'Không thể tạo tài khoản lúc này.',
        });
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
              label="Username"
              value={username}
              onChangeText={setUsername}
              placeholder="Nguyễn Liên"
              isValid={isNameValid}
            />

            <AuthUnderlineField
              label="Số điện thoại"
              value={phone}
              onChangeText={setPhone}
              placeholder="0908886688"
              keyboardType="phone-pad"
              isValid={isPhoneValid}
            />

            <AuthUnderlineField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="lien.nguyen@financeflow.vn"
              keyboardType="email-address"
              isValid={isEmailValid}
            />

            <AuthUnderlineField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••••••"
              secureTextEntry={!showPass}
              isValid={isPassValid}
              rightSlot={
                <Pressable onPress={() => setShowPass((v) => !v)} style={{ padding: 4 }}>
                  {showPass ? (
                    <EyeOff size={15} color={COLORS.textMuted} />
                  ) : (
                    <Eye size={15} color={COLORS.textMuted} />
                  )}
                </Pressable>
              }
            />

            <View style={{ alignItems: 'flex-end', paddingTop: 2 }}>
              <Pressable onPress={() => setActiveScreen('02_login')}>
                <Text style={styles.linkMuted}>Đã có tài khoản? Đăng nhập</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={{ paddingTop: 20 }}>
          <Pressable
            onPress={handleRegister}
            disabled={submitting}
            style={[styles.primaryBtn, elevated && SHADOWS.plumCta]}
          >
            {submitting ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Tạo tài khoản</Text>
            )}
          </Pressable>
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
  const customStk = useAuthStore((s) => s.customStk);
  const setCustomStk = useAuthStore((s) => s.setCustomStk);

  const [setupVirtualInit, setSetupVirtualInit] = useState('0');
  const [setupCashInit, setSetupCashInit] = useState('0');
  const [savingSetup, setSavingSetup] = useState(false);

  const cleanStk = customStk.replace(/\s+/g, '');
  const isStkValid = /^\d{10}$/.test(cleanStk);
  const parsedVirtualInit = parseInt(setupVirtualInit.replace(/[^\d]/g, ''), 10) || 0;
  const parsedCashInit = parseInt(setupCashInit.replace(/[^\d]/g, ''), 10) || 0;

  const stkPresets = [
    { label: 'Lộc phát', value: '8888 6688 99' },
    { label: 'Thần tài', value: '7979 3939 68' },
    { label: 'Tứ quý 9', value: '9999 1234 88' },
  ];

  const handleRandomStk = () => {
    const p1 = Math.floor(1000 + Math.random() * 9000);
    const p2 = Math.floor(1000 + Math.random() * 9000);
    const p3 = Math.floor(10 + Math.random() * 90);
    setCustomStk(`${p1} ${p2} ${p3}`);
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
              <Pressable onPress={handleRandomStk} style={styles.randomBtn}>
                <Shuffle size={12} color={COLORS.plumAccent} />
                <Text style={styles.randomBtnText}>Ngẫu nhiên</Text>
              </Pressable>
            </View>

            <View style={styles.stkInputWrap}>
              <TextInput
                value={customStk}
                onChangeText={setCustomStk}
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

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, marginTop: 8 }}
            >
              {stkPresets.map((item) => {
                const active = customStk === item.value;
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => setCustomStk(item.value)}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                  >
                    <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>
                      {item.label} • {item.value.slice(0, 4)}
                    </Text>
                  </Pressable>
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
          <Pressable
            disabled={savingSetup}
            onPress={async () => {
              if (!isStkValid) {
                setField('validationPopup', {
                  title: 'Số tài khoản chưa hợp lệ',
                  message: 'Vui lòng nhập hoặc chọn số tài khoản định danh gồm đúng 10 chữ số.',
                });
                return;
              }

              if (token) {
                setSavingSetup(true);
                try {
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
                    setField('validationPopup', {
                      title: 'Không thể lưu Số tài khoản',
                      message: bankRes.message || 'Số tài khoản này đã được sử dụng, vui lòng chọn STK khác.',
                    });
                    return;
                  }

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
            style={[styles.primaryBtn, elevated && SHADOWS.plumCta]}
          >
            {savingSetup ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Hoàn tất thiết lập</Text>
            )}
          </Pressable>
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
  welcomeBody: {
    flex: 1,
    paddingHorizontal: 32,
    paddingTop: 16,
    paddingBottom: 48,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  welcomeDesc: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 256,
  },
  welcomeBtns: {
    width: '100%',
    maxWidth: 248,
    gap: 12,
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.white,
  },
  secondaryOutlineBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: 'rgba(45, 34, 53, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryOutlineText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.plumDark,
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
    borderRadius: 999,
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
    borderRadius: 999,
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
    borderRadius: 999,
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
    borderRadius: 16,
    backgroundColor: 'rgba(242, 238, 247, 0.85)',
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
    borderRadius: 999,
    backgroundColor: COLORS.bgPill,
  },
  demoFillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
});

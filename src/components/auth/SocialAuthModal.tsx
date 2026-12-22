import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  authApi,
  type OAuthProvidersStatus,
  type SocialLoginPayload,
  type User,
} from '../../api/auth';
import { getApiOrigin } from '../../api/config';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import {
  reopenOAuthUrl,
  startSocialOAuthSession,
  type StartedOAuthSession,
} from '../../utils/socialOAuth';
import { TactilePressable } from '../Motion';
import { ModalSheetFrame, TactileButton } from '../ui/Primitives';
import { AppleIcon, FacebookIcon, GoogleIcon } from './SocialIcons';

const POLL_INTERVAL_MS = 2500;

interface Props {
  visible: boolean;
  provider: 'google' | 'apple' | 'facebook' | null;
  loading: boolean;
  onClose: () => void;
  onSelectAccount: (payload: SocialLoginPayload) => void;
  onAuthenticated?: (user: User, token: string) => void;
}

export function SocialAuthModal({
  visible,
  provider,
  loading,
  onClose,
  onSelectAccount,
  onAuthenticated,
}: Props) {
  const [customMode, setCustomMode] = useState(false);
  const [showDevSamples, setShowDevSamples] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [validationError, setValidationError] = useState('');
  const [realOAuthLoading, setRealOAuthLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [oauthError, setOauthError] = useState('');
  const [providersStatus, setProvidersStatus] = useState<OAuthProvidersStatus | null>(null);
  const [providersError, setProvidersError] = useState('');
  const [activeSession, setActiveSession] = useState<StartedOAuthSession | null>(null);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const exchangeInFlightRef = useRef(false);
  const activeStateRef = useRef<string | null>(null);
  const isDevMode = typeof __DEV__ !== 'undefined' && __DEV__;

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const resetOAuthState = useCallback(() => {
    stopPolling();
    activeStateRef.current = null;
    exchangeInFlightRef.current = false;
    setActiveSession(null);
    setRealOAuthLoading(false);
    setCheckingStatus(false);
    setOauthError('');
  }, [stopPolling]);

  const checkProviderStatus = useCallback(async () => {
    setProvidersError('');
    const res = await authApi.getOAuthProviders();
    if (res.success && res.data) {
      setProvidersStatus(res.data);
    } else {
      setProvidersStatus(null);
      setProvidersError(res.message || 'Không thể kiểm tra trạng thái đăng nhập.');
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      resetOAuthState();
      setCustomMode(false);
      setShowDevSamples(false);
      setValidationError('');
      return;
    }
    if (provider === 'google' || provider === 'facebook') {
      void checkProviderStatus();
    }
  }, [visible, provider, resetOAuthState, checkProviderStatus]);

  const pollExchangeOnce = useCallback(
    async (stateToCheck: string, isManual = false) => {
      if (exchangeInFlightRef.current || activeStateRef.current !== stateToCheck) {
        return;
      }
      exchangeInFlightRef.current = true;
      if (isManual) setCheckingStatus(true);
      try {
        const res = await authApi.exchangeOAuthSession(stateToCheck);
        if (activeStateRef.current !== stateToCheck) return;

        if (res.success && res.status === 'completed' && res.token && res.user) {
          stopPolling();
          activeStateRef.current = null;
          setActiveSession(null);
          setRealOAuthLoading(false);
          if (onAuthenticated) {
            onAuthenticated(res.user, res.token);
          } else {
            onSelectAccount({
              provider: res.user.authProvider === 'facebook' ? 'facebook' : 'google',
              oauthId: res.user.id,
              email: res.user.email,
              username: res.user.username,
              avatar: res.user.avatar || undefined,
            });
          }
          return;
        }

        if (res.status === 'pending') {
          if (isManual) {
            setOauthError(
              'Chưa nhận được xác nhận từ trình duyệt. Hãy hoàn tất đăng nhập rồi thử lại.'
            );
          }
          return;
        }

        if (res.code === 'NETWORK_ERROR') {
          if (isManual) {
            setOauthError(res.message || 'Không thể kết nối máy chủ.');
          }
          return;
        }

        // Terminal failure (cancelled, expired, locked, consumed)
        stopPolling();
        activeStateRef.current = null;
        setActiveSession(null);
        setRealOAuthLoading(false);
        setOauthError(res.message || 'Phiên đăng nhập chưa hoàn tất. Vui lòng thử lại.');
      } finally {
        exchangeInFlightRef.current = false;
        if (isManual) setCheckingStatus(false);
      }
    },
    [stopPolling, onAuthenticated, onSelectAccount]
  );

  // Check immediately when the user returns from system browser (Android APK / iOS Expo Go)
  useEffect(() => {
    if (!activeSession) return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && activeStateRef.current === activeSession.state) {
        void pollExchangeOnce(activeSession.state, false);
      }
    });
    return () => sub.remove();
  }, [activeSession, pollExchangeOnce]);

  // Listen to Web popup postMessage notifications
  useEffect(() => {
    if (Platform.OS !== 'web' || !activeSession || typeof window === 'undefined') {
      return;
    }
    const handleMessage = (event: MessageEvent) => {
      let apiOrigin = '';
      try {
        apiOrigin = new URL(getApiOrigin()).origin;
      } catch {
        apiOrigin = '';
      }
      if (!apiOrigin || event.origin !== apiOrigin) return;
      const data = event.data as { type?: string; provider?: string } | null;
      if (data?.type === 'financeflow_oauth_done' && activeStateRef.current === activeSession.state) {
        void pollExchangeOnce(activeSession.state, false);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeSession, pollExchangeOnce]);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  if (!provider) return null;

  const isRealOAuthProvider = provider === 'google' || provider === 'facebook';
  const providerReady =
    provider === 'google'
      ? providersStatus?.google !== false
      : provider === 'facebook'
      ? providersStatus?.facebook !== false
      : false;
  const providerExplicitlyUnconfigured =
    isRealOAuthProvider && providersStatus !== null && providersStatus[provider] === false;

  const getProviderInfo = () => {
    switch (provider) {
      case 'google':
        return {
          title: 'Đăng nhập bằng Google',
          sub: 'Xác thực an toàn OAuth 2.0 qua máy chủ FinanceFlow',
          color: COLORS.brandGoogle,
          icon: <GoogleIcon size={24} />,
          btnLabel: 'Tiếp tục với tài khoản Google',
          samples: [
            {
              name: 'Nguyễn Văn An',
              email: 'an.nguyen.google@gmail.com',
              avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80',
              oauthId: 'g_sub_1092837419',
            },
            {
              name: 'Trần Minh Quang',
              email: 'quang.tran.dev@gmail.com',
              avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&q=80',
              oauthId: 'g_sub_2847192847',
            },
          ],
        };
      case 'apple':
        return {
          title: 'Sign in with Apple',
          sub: 'Apple ID Authentication (iOS & Web)',
          color: COLORS.brandApple,
          icon: <AppleIcon size={24} color={COLORS.white} />,
          btnLabel: 'Tiếp tục với Apple',
          samples: [
            {
              name: 'Trần Thị Mai',
              email: 'tran.thi.mai@icloud.com',
              avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&q=80',
              oauthId: 'apple_sub_9928172635',
            },
          ],
        };
      case 'facebook':
        return {
          title: 'Đăng nhập bằng Facebook',
          sub: 'Xác thực an toàn Meta OAuth 2.0 qua máy chủ FinanceFlow',
          color: COLORS.brandFacebook,
          icon: <FacebookIcon size={24} color={COLORS.white} />,
          btnLabel: 'Tiếp tục với tài khoản Facebook',
          samples: [
            {
              name: 'Lê Hoàng Long',
              email: 'long.le.fb@facebook.com',
              avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&q=80',
              oauthId: 'fb_id_8172635489',
            },
          ],
        };
    }
  };

  const info = getProviderInfo();

  const handleStartRealOAuth = async () => {
    if (!isRealOAuthProvider) return;
    stopPolling();
    setOauthError('');
    setRealOAuthLoading(true);
    try {
      const session = await startSocialOAuthSession(provider);
      activeStateRef.current = session.state;
      setActiveSession(session);
      pollTimerRef.current = setInterval(() => {
        if (activeStateRef.current === session.state) {
          void pollExchangeOnce(session.state, false);
        }
      }, POLL_INTERVAL_MS);
    } catch (err: any) {
      setRealOAuthLoading(false);
      setOauthError(err?.message || `Không thể mở trang đăng nhập ${info.title}.`);
    }
  };

  const handleCustomSubmit = () => {
    setValidationError('');
    if (!customEmail.trim() || !customEmail.includes('@')) {
      setValidationError('Vui lòng nhập định dạng email hợp lệ.');
      return;
    }
    onSelectAccount({
      provider,
      oauthId: `${provider}_custom_${Date.now()}`,
      email: customEmail.trim(),
      username: customName.trim() || customEmail.split('@')[0],
      avatar: undefined,
    });
  };

  const handleClose = () => {
    resetOAuthState();
    onClose();
  };

  return (
    <ModalSheetFrame
      visible={visible}
      title={info.title}
      subtitle={info.sub}
      onClose={handleClose}
      footer={
        <TactileButton
          label={activeSession ? 'Hủy phiên đăng nhập' : 'Đóng'}
          variant="secondary"
          size="md"
          fullWidth
          disabled={loading}
          onPress={handleClose}
        />
      }
    >
      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
        <View style={[styles.headerBadge, { backgroundColor: info.color }]}>
          {info.icon}
          <Text style={styles.headerBadgeText}>{info.title}</Text>
        </View>

        {isRealOAuthProvider && (
          <View style={styles.realOAuthContainer}>
            {activeSession ? (
              <View style={styles.waitingBox}>
                <ActivityIndicator size="large" color={COLORS.plumAccent} />
                <Text style={styles.waitingTitle}>
                  Đang chờ xác nhận từ {provider === 'facebook' ? 'Facebook' : 'Google'}...
                </Text>
                <Text style={styles.waitingSub}>
                  Hãy hoàn tất đăng nhập trên trình duyệt vừa mở, sau đó quay lại ứng dụng FinanceFlow.
                </Text>

                <View style={styles.waitingActions}>
                  <TactileButton
                    label="Tôi đã đăng nhập xong — Kiểm tra ngay"
                    variant="primary"
                    size="md"
                    fullWidth
                    loading={checkingStatus}
                    onPress={() => void pollExchangeOnce(activeSession.state, true)}
                  />
                  <TactilePressable
                    minTouchTarget
                    style={styles.reopenBtn}
                    onPress={() => void reopenOAuthUrl(activeSession.authUrl)}
                    accessibilityRole="button"
                    accessibilityLabel="Mở lại trình duyệt đăng nhập"
                  >
                    <Text style={styles.reopenBtnText}>Mở lại trang đăng nhập</Text>
                  </TactilePressable>
                </View>
              </View>
            ) : (
              <>
                <TactilePressable
                  style={[
                    styles.realOAuthBtn,
                    provider === 'facebook'
                      ? styles.realFacebookBtn
                      : styles.realGoogleBtn,
                    providerExplicitlyUnconfigured && styles.disabledBtn,
                    SHADOWS.glassOrb,
                  ]}
                  onPress={() => void handleStartRealOAuth()}
                  disabled={
                    realOAuthLoading || loading || providerExplicitlyUnconfigured
                  }
                  accessibilityRole="button"
                  accessibilityLabel={info.btnLabel}
                >
                  {realOAuthLoading ? (
                    <View style={styles.realOAuthLoadingRow}>
                      <ActivityIndicator
                        size="small"
                        color={provider === 'facebook' ? COLORS.white : COLORS.textPrimary}
                      />
                      <Text
                        style={[
                          styles.realOAuthBtnText,
                          provider === 'facebook' && styles.realFacebookBtnText,
                        ]}
                      >
                        Đang mở trình duyệt...
                      </Text>
                    </View>
                  ) : (
                    <>
                      {provider === 'facebook' ? (
                        <FacebookIcon size={20} color={COLORS.white} />
                      ) : (
                        <GoogleIcon size={20} />
                      )}
                      <Text
                        style={[
                          styles.realOAuthBtnText,
                          provider === 'facebook' && styles.realFacebookBtnText,
                        ]}
                      >
                        {info.btnLabel}
                      </Text>
                    </>
                  )}
                </TactilePressable>

                {providerExplicitlyUnconfigured && (
                  <View style={styles.warnNoticeBox}>
                    <Text style={styles.warnNoticeText}>
                      {provider === 'facebook'
                        ? 'Đăng nhập Facebook đang chờ cấu hình FACEBOOK_APP_ID / FACEBOOK_APP_SECRET trên máy chủ Railway.'
                        : 'Đăng nhập Google chưa được cấu hình đầy đủ trên máy chủ Railway.'}
                    </Text>
                    <TactilePressable
                      minTouchTarget
                      style={styles.retryLink}
                      onPress={() => void checkProviderStatus()}
                    >
                      <Text style={styles.retryLinkText}>Kiểm tra lại trạng thái</Text>
                    </TactilePressable>
                  </View>
                )}

                {providersError ? (
                  <View style={styles.warnNoticeBox}>
                    <Text style={styles.warnNoticeText}>{providersError}</Text>
                  </View>
                ) : null}

                {!providerExplicitlyUnconfigured && providerReady && (
                  <Text style={styles.note}>
                    Ứng dụng sẽ mở trình duyệt hệ thống an toàn để bạn chọn tài khoản thật. Mật khẩu của bạn không bao giờ đi qua FinanceFlow.
                  </Text>
                )}
              </>
            )}

            {oauthError ? (
              <View style={styles.errorNoticeBox}>
                <Text style={styles.errorNoticeText}>{oauthError}</Text>
              </View>
            ) : null}
          </View>
        )}

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.plumAccent} />
            <Text style={styles.loadingText}>Đang hoàn tất đăng nhập...</Text>
          </View>
        )}

        {isDevMode && !activeSession && !loading && (
          <View style={styles.devSection}>
            <TactilePressable
              minTouchTarget
              style={styles.customToggleBtn}
              onPress={() => setShowDevSamples((prev) => !prev)}
            >
              <Text style={styles.customToggleText}>
                {showDevSamples
                  ? 'Ẩn tài khoản mẫu kiểm thử (dev)'
                  : 'Mở tài khoản mẫu kiểm thử (dev)'}
              </Text>
            </TactilePressable>

            {showDevSamples &&
              (customMode ? (
                <View style={styles.customForm}>
                  <Text style={styles.formLabel}>Tên hiển thị:</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Ví dụ: Nguyễn Văn Tester"
                    placeholderTextColor={COLORS.placeholder}
                    value={customName}
                    onChangeText={setCustomName}
                  />
                  <Text style={styles.formLabel}>Email tài khoản:</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Ví dụ: tester.demo@gmail.com"
                    placeholderTextColor={COLORS.placeholder}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={customEmail}
                    onChangeText={setCustomEmail}
                  />
                  {validationError ? <Text style={styles.errText}>{validationError}</Text> : null}
                  <View style={styles.customSubmitWrap}>
                    <TactileButton
                      label="Đăng nhập ngay (dev)"
                      variant="primary"
                      size="lg"
                      fullWidth
                      onPress={handleCustomSubmit}
                    />
                  </View>
                  <TactilePressable
                    minTouchTarget
                    style={styles.textBtn}
                    onPress={() => setCustomMode(false)}
                  >
                    <Text style={styles.textBtnTitle}>Quay lại danh sách mẫu</Text>
                  </TactilePressable>
                </View>
              ) : (
                <View style={styles.sampleList}>
                  {info.samples.map((acc, index) => (
                    <TactilePressable
                      key={index}
                      style={styles.accountItem}
                      onPress={() =>
                        onSelectAccount({
                          provider,
                          oauthId: acc.oauthId,
                          email: acc.email,
                          username: acc.name,
                          avatar: acc.avatar || undefined,
                        })
                      }
                    >
                      <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarLetter}>{acc.name.charAt(0)}</Text>
                      </View>
                      <View style={styles.accountTextWrap}>
                        <Text style={styles.accName}>{acc.name}</Text>
                        <Text style={styles.accEmail}>{acc.email}</Text>
                      </View>
                      <Text style={styles.arrowIcon}>→</Text>
                    </TactilePressable>
                  ))}
                  <TactilePressable
                    minTouchTarget
                    style={styles.customToggleBtn}
                    onPress={() => setCustomMode(true)}
                  >
                    <Text style={styles.customToggleText}>Nhập tài khoản tùy chỉnh khác...</Text>
                  </TactilePressable>
                </View>
              ))}
          </View>
        )}
      </ScrollView>
    </ModalSheetFrame>
  );
}

const styles = StyleSheet.create({
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
  },
  headerBadgeText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
    marginLeft: SPACING.sm,
  },
  realOAuthContainer: {
    marginBottom: SPACING.md,
  },
  realOAuthBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    gap: SPACING.sm,
  },
  realGoogleBtn: {
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1.5,
    borderColor: COLORS.brandGoogle,
  },
  realFacebookBtn: {
    backgroundColor: COLORS.brandFacebook,
    borderWidth: 1.5,
    borderColor: COLORS.brandFacebook,
  },
  disabledBtn: {
    opacity: 0.55,
  },
  realOAuthLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  realOAuthBtnText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  realFacebookBtnText: {
    color: COLORS.white,
  },
  waitingBox: {
    alignItems: 'center',
    backgroundColor: COLORS.bgChip,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  waitingTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  waitingSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  waitingActions: {
    width: '100%',
    marginTop: SPACING.sm,
    gap: SPACING.xs,
  },
  reopenBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
  },
  reopenBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  warnNoticeBox: {
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    marginTop: SPACING.sm,
  },
  warnNoticeText: {
    color: COLORS.amber,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  retryLink: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  retryLinkText: {
    color: COLORS.plumAccent,
    fontSize: 12,
    fontWeight: '700',
  },
  errorNoticeBox: {
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    marginTop: SPACING.sm,
  },
  errorNoticeText: {
    color: COLORS.red,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  note: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.md,
    lineHeight: 17,
    backgroundColor: COLORS.bgChip,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  loadingBox: {
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: SPACING.md,
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  devSection: {
    borderTopWidth: 1,
    borderTopColor: COLORS.bgBorder,
    paddingTop: SPACING.xs,
  },
  sampleList: {
    paddingBottom: SPACING.sm,
  },
  accountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    padding: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.bgSoft,
  },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18, // /* circle */
    backgroundColor: COLORS.plumAccent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  accountTextWrap: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  accName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  accEmail: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  arrowIcon: {
    fontSize: 16,
    color: COLORS.textMuted,
    fontWeight: '700',
  },
  customToggleBtn: {
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  customToggleText: {
    fontSize: 12.5,
    color: COLORS.plumAccent,
    fontWeight: '600',
  },
  customForm: {
    paddingVertical: 6,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textBody,
    marginBottom: SPACING.xs,
    marginTop: 6,
  },
  formInput: {
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.bgSoft,
  },
  errText: {
    color: COLORS.red,
    fontSize: 12,
    marginTop: 6,
  },
  customSubmitWrap: {
    marginTop: SPACING.md,
  },
  textBtn: {
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  textBtnTitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
});

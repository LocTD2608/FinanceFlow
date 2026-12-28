import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  ArrowLeft,
  Bell,
  Calendar,
  Camera,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  Target,
  User,
  Wallet,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { securityApi } from '../../api/security';
import { resolveAssetUrl, UploadMimeType } from '../../api/upload';
import ChangePinModal from '../../components/ChangePinModal';
import PinSetupModal from '../../components/PinSetupModal';
import ChangePasswordModal from '../../components/profile/ChangePasswordModal';
import { KeyboardScreenRoot, scheduleScrollTo } from '../../components/KeyboardScreenRoot';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { useKeyboardInset } from '../../utils/useKeyboardInset';
import { MoneyFigure } from '../../components/MoneyFigure';
import { PopInView, TactilePressable } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { TactileToggleSwitch } from '../../components/TactileToggleSwitch';
import { TactileButton } from '../../components/ui/Primitives';
import {
  AURORA_PALETTE,
  BUDGET_COLOR_POOL,
  COLORS,
  fmtVND,
  getInitials,
  RADIUS,
  SHADOWS,
  SPACING,
} from '../../constants/theme';
import {
  clearBiometricSession,
  saveBiometricSession,
  useAuthStore,
} from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { checkAndApplyOtaUpdate, getAppBuildInfo } from '../../utils/appUpdates';
import { copyTextToClipboard } from '../../utils/clipboard';
import { toggleBiometricPreference, uploadAvatarAndSync } from '../../utils/profileSecurity';

const AVATAR_SANTA_HAT = require('../../../assets/avatar-santa-hat.png');

const AVATAR_GRADIENTS = [
  { id: 'plum', label: 'Tím trầm', c1: COLORS.plumDark, c2: COLORS.plumSoft },
  { id: 'sky', label: 'Xanh pastel', c1: COLORS.info, c2: AURORA_PALETTE.blobs.periwinkleMist },
  { id: 'rose', label: 'Hồng phấn', c1: BUDGET_COLOR_POOL[5].hex, c2: AURORA_PALETTE.authWaves.signupOrb },
  { id: 'mint', label: 'Ngọc bích', c1: BUDGET_COLOR_POOL[3].hex, c2: COLORS.green },
];

interface ProfileDraft {
  userName: string;
  financeFlowId: string;
  userEmail: string;
  userPhone: string;
  userDob: string;
  userGoalFocus: string;
  customStk: string;
  avatarGradientIdx: number;
  avatarPhoto: string | null;
}

const GradientAvatar: React.FC<{
  size: number;
  initials: string;
  photo: string | null;
  gradientIdx: number;
  fontSize?: number;
}> = ({ size, initials, photo, gradientIdx, fontSize = 22 }) => {
  const grad = AVATAR_GRADIENTS[gradientIdx] || AVATAR_GRADIENTS[0];

  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2.5,
          borderColor: COLORS.white,
        }}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        borderWidth: 2.5,
        borderColor: COLORS.white,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`avGrad_${grad.id}_${size}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={grad.c1} />
            <Stop offset="100%" stopColor={grad.c2} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={size} height={size} fill={`url(#avGrad_${grad.id}_${size})`} />
      </Svg>
      <Text style={{ fontSize, fontWeight: '700', color: COLORS.white }}>{initials}</Text>
    </View>
  );
};

export const ProfileScreen: React.FC = () => {
  const s = useFinanceStore();
  const {
    user,
    token,
    customStk,
    faceIdEnabled,
    twoFactorEnabled,
    financeFlowId,
    userDob,
    userGoalFocus,
    avatarGradientIdx,
    avatarPhoto,
    privacyHideBalances,
    instantAlerts,
    setFaceIdEnabled,
    setTwoFactorEnabled,
    setProfileExtras,
    logout,
  } = useAuthStore();
  const insets = useSafeAreaInsets();

  const [copiedStk, setCopiedStk] = useState(false);
  const [devUiMapUnlocked, setDevUiMapUnlocked] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [changePwVisible, setChangePwVisible] = useState(false);
  const [pinSetupVisible, setPinSetupVisible] = useState(false);
  const [changePinVisible, setChangePinVisible] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateFeedback, setUpdateFeedback] = useState('');
  const buildInfo = useMemo(() => getAppBuildInfo(), []);
  const successPopupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showUiMapButton =
    (typeof __DEV__ !== 'undefined' && __DEV__) || devUiMapUnlocked;

  useEffect(() => {
    return () => {
      if (successPopupTimerRef.current) {
        clearTimeout(successPopupTimerRef.current);
        successPopupTimerRef.current = null;
      }
    };
  }, []);

  // Wait for SpringSheetModal close animation so iOS does not stack two <Modal>s and freeze touches.
  const scheduleSuccessPopup = useCallback(
    (payload: Parameters<typeof s.triggerSuccessPopup>[0]) => {
      if (successPopupTimerRef.current) {
        clearTimeout(successPopupTimerRef.current);
      }
      successPopupTimerRef.current = setTimeout(() => {
        successPopupTimerRef.current = null;
        s.triggerSuccessPopup(payload);
      }, 320);
    },
    [s]
  );

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    setUpdateFeedback('Đang kiểm tra bản cập nhật...');
    try {
      const result = await checkAndApplyOtaUpdate({ reloadImmediately: true });
      setUpdateFeedback(result.message);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const refreshSecurityStatus = useCallback(async () => {
    try {
      const res = await securityApi.getPinStatus(token || undefined);
      if (res.success && res.data) {
        setHasPin(Boolean(res.data.hasPin));
        setFaceIdEnabled(Boolean(res.data.biometricEnabled));
        if (typeof res.data.twoFactorEnabled === 'boolean') {
          setTwoFactorEnabled(Boolean(res.data.twoFactorEnabled));
        }
      }
    } catch {
      // ignore security status fetch errors
    }
  }, [token, setFaceIdEnabled, setTwoFactorEnabled]);

  useEffect(() => {
    void refreshSecurityStatus();
  }, [refreshSecurityStatus]);

  const resolvedAvatarPhoto = useMemo(
    () => resolveAssetUrl(user?.avatar || avatarPhoto),
    [user?.avatar, avatarPhoto]
  );

  const handleToggleBiometric = async () => {
    if (biometricBusy) return;
    const nextVal = !faceIdEnabled;
    setBiometricBusy(true);
    try {
      if (nextVal && Platform.OS !== 'web') {
        const hasHw = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        if (!hasHw || !isEnrolled) {
          s.setField('validationPopup', {
            title: 'Thiết bị chưa hỗ trợ sinh trắc học',
            message: 'Vui lòng kích hoạt FaceID hoặc vân tay trong cài đặt thiết bị trước.',
          });
          return;
        }
        const authRes = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Xác thực sinh trắc học FinanceFlow',
        });
        if (!authRes.success) {
          return;
        }
      }

      const res = await toggleBiometricPreference(token || undefined, nextVal);
      if (res.success) {
        const enabled = Boolean(res.enabled);
        setFaceIdEnabled(enabled);
        if (enabled && token) {
          await saveBiometricSession({
            token,
            username: user?.username || '',
            email: user?.email || '',
          });
        } else if (!enabled) {
          await clearBiometricSession();
        }
      } else {
        s.setField('validationPopup', {
          title: 'Không thể cập nhật sinh trắc học',
          message: res.message || 'Vui lòng thiết lập mã PIN trước khi bật sinh trắc học.',
        });
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleToggleInstantAlerts = () => {
    const next = !instantAlerts;
    setProfileExtras({ instantAlerts: next });
    void useSettingsStore.getState().setToastEnabled(next);
    void useSettingsStore.getState().setSoundEnabled(next);
  };

  const handleToggleTwoFactor = async () => {
    if (twoFactorBusy) return;
    const next = !twoFactorEnabled;
    setTwoFactorBusy(true);
    try {
      if (token) {
        const res = await securityApi.toggleTwoFactor(token, next);
        if (res.success) {
          const resolved =
            typeof res.twoFactorEnabled === 'boolean' ? res.twoFactorEnabled : next;
          setTwoFactorEnabled(resolved);
        } else {
          s.setField('validationPopup', {
            title: 'Không thể cập nhật 2FA',
            message: res.message || 'Vui lòng thử lại sau.',
          });
        }
      } else {
        setTwoFactorEnabled(next);
      }
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const userName = user?.username || 'Hoàng Ngọc Liên';
  const userEmail = user?.email || 'lien.hn@financeflow.vn';
  const userPhone = user?.phone || '0908 886 688';
  const userInitials = useMemo(() => getInitials(userName), [userName]);

  const formatBalanceDisplay = (amount: number) => {
    if (privacyHideBalances) return '••••••••';
    return fmtVND(amount);
  };

  const handleCopyStk = () => {
    const cleanStk = customStk.replace(/\s+/g, '');
    void copyTextToClipboard(cleanStk);
    setCopiedStk(true);
    setTimeout(() => setCopiedStk(false), 1800);
  };

  const handleLogout = async () => {
    await logout();
    s.setActiveScreen('01_welcome');
  };

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 16) + 8 }]}>
        <View style={styles.topLeft}>
          <TactilePressable
            minTouchTarget
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Trang chủ"
          >
            <ArrowLeft size={16} color={COLORS.plumDark} />
          </TactilePressable>
          <Text style={styles.topAccountLabel}>Tài khoản</Text>
        </View>

        <View style={styles.topRight}>
          <TactilePressable
            minTouchTarget
            onPress={() => setProfileExtras({ privacyHideBalances: !privacyHideBalances })}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            accessibilityRole="button"
            accessibilityLabel={privacyHideBalances ? 'Hiện số dư' : 'Ẩn số dư'}
          >
            {privacyHideBalances ? (
              <EyeOff size={15} color={COLORS.plumDark} />
            ) : (
              <Eye size={15} color={COLORS.plumDark} />
            )}
          </TactilePressable>
          <TactilePressable
            onPress={() => s.setActiveScreen('23_profile_edit')}
            style={[styles.editPillBtn, s.elevated && SHADOWS.glassOrb]}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Chỉnh sửa hồ sơ"
          >
            <Pencil size={12} color={COLORS.plumDark} />
            <Text style={styles.editPillText}>Sửa</Text>
          </TactilePressable>
        </View>
      </View>

      {/* Open Portrait Identity */}
      <View style={styles.portraitSection}>
        <Pressable
          onLongPress={() => setDevUiMapUnlocked((v) => !v)}
          delayLongPress={600}
          style={styles.avatarWrap}
        >
          <GradientAvatar
            size={72}
            initials={userInitials}
            photo={resolvedAvatarPhoto}
            gradientIdx={avatarGradientIdx}
            fontSize={22}
          />
          <Image
            source={AVATAR_SANTA_HAT}
            pointerEvents="none"
            style={styles.profileSantaHat}
            resizeMode="contain"
            accessible={false}
          />
          <TactilePressable
            onPress={() => s.setActiveScreen('23_profile_edit')}
            style={styles.cameraBadge}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Đổi ảnh đại diện"
          >
            <Camera size={11} color={COLORS.white} />
          </TactilePressable>
        </Pressable>

        <Text style={styles.portraitName}>{userName}</Text>
        <Text style={styles.portraitId}>{financeFlowId}</Text>

        {/* Compact Translucent Account Bar */}
        <View style={[styles.accountBar, s.elevated && SHADOWS.glassCard]}>
          <View>
            <Text style={styles.accountBarLabel}>Tổng số dư khả dụng</Text>
            <MoneyFigure
              value={formatBalanceDisplay(s.virtualBalance + s.cashBalance)}
              unit="₫"
              fontSize={17}
            />
          </View>

          <View style={styles.accountDivider} />

          <TactilePressable
            onPress={handleCopyStk}
            style={{ alignItems: 'flex-end' }}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel="Sao chép số tài khoản"
          >
            <View style={styles.stkCopyRow}>
              {copiedStk ? (
                <Text style={[styles.stkCopyLabel, { color: COLORS.green, fontWeight: '700' }]}>
                  Đã chép STK
                </Text>
              ) : (
                <>
                  <Text style={styles.stkCopyLabel}>STK</Text>
                  <Copy size={10} color={COLORS.textSubtle} />
                </>
              )}
            </View>
            <Text style={styles.stkNum}>{customStk}</Text>
          </TactilePressable>
        </View>
      </View>

      {/* Clean Hairline Ledger Bottom Sheet */}
      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={styles.sheetContent}
      >
        {/* Wallet Breakdown Strip */}
        <View style={styles.walletStrip}>
          <View style={styles.walletStripHalf}>
            <Wallet size={14} color={COLORS.plumSoft} />
            <View style={{ flex: 1 }}>
              <Text style={styles.walletStripLabel}>Ví chính</Text>
              <Text numberOfLines={1} style={styles.walletStripVal}>
                {formatBalanceDisplay(s.virtualBalance)} ₫
              </Text>
            </View>
          </View>
          {(token
            ? s.wallets.length > 0
              ? s.wallets.some((w) => !w.isArchived && w.type === 'cash')
              : Boolean(s.cashWalletId)
            : true) && (
            <>
              <View style={styles.walletStripDivider} />
              <View style={styles.walletStripHalf}>
                <Wallet size={14} color={COLORS.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.walletStripLabel}>Tiền mặt</Text>
                  <Text numberOfLines={1} style={styles.walletStripVal}>
                    {formatBalanceDisplay(s.cashBalance)} ₫
                  </Text>
                </View>
              </View>
            </>
          )}
        </View>

        {/* Section 1: Thông tin cá nhân */}
        <View>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitleUpper}>Thông tin cá nhân</Text>
            <TactilePressable
              onPress={() => s.setActiveScreen('23_profile_edit')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Cập nhật thông tin cá nhân"
            >
              <Text style={styles.updateLink}>Cập nhật</Text>
            </TactilePressable>
          </View>

          <View style={styles.ledgerBlock}>
            <View style={styles.ledgerRow}>
              <View style={styles.ledgerKeyWrap}>
                <Phone size={13} color={COLORS.textMuted} />
                <Text style={styles.ledgerKey}>Điện thoại</Text>
              </View>
              <Text style={styles.ledgerVal}>{userPhone}</Text>
            </View>

            <View style={[styles.ledgerRow, styles.hairlineTop]}>
              <View style={styles.ledgerKeyWrap}>
                <Mail size={13} color={COLORS.textMuted} />
                <Text style={styles.ledgerKey}>Email</Text>
              </View>
              <Text numberOfLines={1} style={[styles.ledgerVal, { maxWidth: 210 }]}>
                {userEmail}
              </Text>
            </View>

            <View style={[styles.ledgerRow, styles.hairlineTop]}>
              <View style={styles.ledgerKeyWrap}>
                <Calendar size={13} color={COLORS.textMuted} />
                <Text style={styles.ledgerKey}>Ngày sinh</Text>
              </View>
              <Text style={styles.ledgerVal}>{userDob}</Text>
            </View>

            <View style={[styles.ledgerRow, styles.hairlineTop]}>
              <View style={styles.ledgerKeyWrap}>
                <Target size={13} color={COLORS.textMuted} />
                <Text style={styles.ledgerKey}>Mục tiêu</Text>
              </View>
              <Text numberOfLines={1} style={[styles.ledgerVal, { maxWidth: 215 }]}>
                {userGoalFocus}
              </Text>
            </View>
          </View>
        </View>

        {/* Section 2: Thiết lập & Quyền riêng tư */}
        <View>
          <Text style={[styles.sectionTitleUpper, { marginBottom: 6, paddingHorizontal: 4 }]}>
            Thiết lập &amp; Quyền riêng tư
          </Text>

          <View style={styles.ledgerBlock}>
            <TactilePressable
              onPress={() => s.setActiveScreen('23_profile_edit')}
              style={styles.ledgerRow}
              accessibilityRole="button"
              accessibilityLabel="Chỉnh sửa hồ sơ và ảnh đại diện"
            >
              <View style={styles.ledgerKeyWrap}>
                <User size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>Chỉnh sửa hồ sơ &amp; ảnh đại diện</Text>
              </View>
              <ChevronRight size={15} color={COLORS.textMuted} />
            </TactilePressable>

            <View style={[styles.ledgerRow, styles.hairlineTop]}>
              <View style={styles.ledgerKeyWrap}>
                <ShieldCheck size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>Ẩn số dư mặc định</Text>
              </View>
              <TactileToggleSwitch
                checked={privacyHideBalances}
                onChange={() => setProfileExtras({ privacyHideBalances: !privacyHideBalances })}
                label="Ẩn số dư mặc định"
              />
            </View>

            <View style={[styles.ledgerRow, styles.hairlineTop]}>
              <View style={styles.ledgerKeyWrap}>
                <Bell size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>Thông báo biến động giao dịch</Text>
              </View>
              <TactileToggleSwitch
                checked={instantAlerts}
                onChange={handleToggleInstantAlerts}
                label="Thông báo biến động giao dịch"
              />
            </View>

            <TactilePressable
              onPress={() => setChangePwVisible(true)}
              style={[styles.ledgerRow, styles.hairlineTop]}
              accessibilityRole="button"
              accessibilityLabel="Đổi mật khẩu"
            >
              <View style={styles.ledgerKeyWrap}>
                <Lock size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>Đổi mật khẩu</Text>
              </View>
              <ChevronRight size={15} color={COLORS.textMuted} />
            </TactilePressable>

            <TactilePressable
              onPress={() => (hasPin ? setChangePinVisible(true) : setPinSetupVisible(true))}
              style={[styles.ledgerRow, styles.hairlineTop]}
              accessibilityRole="button"
              accessibilityLabel={hasPin ? 'Đổi mã PIN giao dịch' : 'Thiết lập mã PIN giao dịch'}
            >
              <View style={styles.ledgerKeyWrap}>
                <KeyRound size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>
                  {hasPin ? 'Đổi mã PIN giao dịch' : 'Thiết lập mã PIN giao dịch'}
                </Text>
              </View>
              <ChevronRight size={15} color={COLORS.textMuted} />
            </TactilePressable>

            <View style={[styles.ledgerRow, styles.hairlineTop]}>
              <View style={styles.ledgerKeyWrap}>
                <Lock size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>Đăng nhập bằng FaceID / Vân tay</Text>
              </View>
              <TactileToggleSwitch
                checked={faceIdEnabled}
                onChange={() => void handleToggleBiometric()}
                label="Đăng nhập bằng FaceID / Vân tay"
              />
            </View>

            <View style={[styles.ledgerRow, styles.hairlineTop]}>
              <View style={styles.ledgerKeyWrap}>
                <ShieldCheck size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>Xác thực 2 lớp (2FA OTP)</Text>
              </View>
              <TactileToggleSwitch
                checked={twoFactorEnabled}
                onChange={() => void handleToggleTwoFactor()}
                label="Xác thực 2 lớp"
              />
            </View>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <View style={styles.otaCard}>
            <View style={styles.otaMetaCol}>
              <Text style={styles.otaTitle}>Phiên bản &amp; Cập nhật OTA</Text>
              <Text style={styles.otaMetaText}>
                v{buildInfo.appVersion} • {buildInfo.buildTag}
              </Text>
              <Text style={styles.otaMetaSub}>
                Channel: {buildInfo.channel} • Bản: {buildInfo.shortUpdateId}
              </Text>
              {!!updateFeedback && <Text style={styles.otaFeedback}>{updateFeedback}</Text>}
            </View>
            <TactilePressable
              onPress={() => void handleCheckUpdate()}
              disabled={checkingUpdate}
              style={[styles.otaBtn, checkingUpdate && styles.otaBtnBusy]}
              accessibilityRole="button"
              accessibilityLabel="Kiểm tra cập nhật OTA"
            >
              <RefreshCw size={13} color={COLORS.plumAccent} />
              <Text style={styles.otaBtnText}>
                {checkingUpdate ? 'Đang kiểm...' : 'Kiểm tra cập nhật'}
              </Text>
            </TactilePressable>
          </View>

          {showUiMapButton && (
            <TactilePressable
              onPress={() => s.setField('showFlowMapModal', true)}
              style={styles.flowMapBtn}
              accessibilityRole="button"
              accessibilityLabel="Mở bản đồ 27 màn hình"
            >
              <LayoutGrid size={15} color={COLORS.plumAccent} />
              <Text style={styles.flowMapBtnText}>Mở bản đồ 27 màn hình (UI Map)</Text>
            </TactilePressable>
          )}

          <TactilePressable
            onPress={() => void handleLogout()}
            style={styles.logoutBtn}
            accessibilityRole="button"
            accessibilityLabel="Đăng xuất tài khoản"
          >
            <LogOut size={15} color={COLORS.red} />
            <Text style={styles.logoutText}>Đăng xuất tài khoản</Text>
          </TactilePressable>
        </View>
      </ScrollableBottomSheet>

      <ChangePasswordModal
        visible={changePwVisible}
        token={token || undefined}
        onClose={() => setChangePwVisible(false)}
        onSuccess={() => {
          setChangePwVisible(false);
          scheduleSuccessPopup({
            badge: 'Bảo mật tài khoản',
            tagLeft: '#MậtKhẩu',
            tagRight: '#ĐãCậpNhật',
            title: 'Đổi mật khẩu thành công!',
            detail: 'Mật khẩu đăng nhập mới của bạn đã được lưu an toàn.',
          });
        }}
      />

      <PinSetupModal
        visible={pinSetupVisible}
        token={token || undefined}
        onCancel={() => setPinSetupVisible(false)}
        onSuccess={() => {
          setPinSetupVisible(false);
          void refreshSecurityStatus();
          scheduleSuccessPopup({
            badge: 'Bảo mật PIN',
            tagLeft: '#MãPIN',
            tagRight: '#ĐãThiếtLập',
            title: 'Thiết lập mã PIN thành công!',
            detail: 'Mã PIN 6 chữ số đã sẵn sàng bảo vệ giao dịch của bạn.',
          });
        }}
      />

      <ChangePinModal
        visible={changePinVisible}
        token={token || undefined}
        onCancel={() => setChangePinVisible(false)}
        onSuccess={() => {
          setChangePinVisible(false);
          void refreshSecurityStatus();
          scheduleSuccessPopup({
            badge: 'Bảo mật PIN',
            tagLeft: '#MãPIN',
            tagRight: '#ĐãĐổi',
            title: 'Đổi mã PIN thành công!',
            detail: 'Mã PIN giao dịch mới đã được cập nhật.',
          });
        }}
      />
    </View>
  );
};

export const ProfileEditScreen: React.FC = () => {
  const s = useFinanceStore();
  const {
    user,
    token,
    customStk,
    financeFlowId,
    userDob,
    userGoalFocus,
    avatarGradientIdx,
    avatarPhoto,
    setCustomStk,
    setProfileExtras,
    updateProfile,
  } = useAuthStore();
  const insets = useSafeAreaInsets();
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();
  const editScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const savedSnapshot: ProfileDraft = useMemo(
    () => ({
      userName: user?.username || 'Hoàng Ngọc Liên',
      financeFlowId,
      userEmail: user?.email || 'lien.hn@financeflow.vn',
      userPhone: user?.phone || '0908 886 688',
      userDob,
      userGoalFocus,
      customStk,
      avatarGradientIdx,
      avatarPhoto: user?.avatar || avatarPhoto,
    }),
    [user, financeFlowId, userDob, userGoalFocus, customStk, avatarGradientIdx, avatarPhoto]
  );

  const [draft, setDraft] = useState<ProfileDraft>(savedSnapshot);
  const [confirmDialog, setConfirmDialog] = useState<'discard' | 'save' | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const draftInitials = useMemo(() => getInitials(draft.userName || 'NL'), [draft.userName]);
  const resolvedDraftAvatar = useMemo(
    () => resolveAssetUrl(draft.avatarPhoto),
    [draft.avatarPhoto]
  );
  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedSnapshot),
    [draft, savedSnapshot]
  );

  const handlePhotoUpload = async () => {
    if (uploadingAvatar) return;
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          s.setField('validationPopup', {
            title: 'Chưa cấp quyền thư viện ảnh',
            message: 'Vui lòng cấp quyền truy cập thư viện ảnh để đổi ảnh đại diện.',
          });
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.75,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const base64Payload =
        asset.base64 ||
        (typeof asset.uri === 'string' && asset.uri.startsWith('data:image/')
          ? asset.uri
          : '');
      if (!base64Payload) {
        s.setField('validationPopup', {
          title: 'Không đọc được dữ liệu ảnh',
          message: 'Vui lòng chọn ảnh JPG, PNG hoặc WebP.',
        });
        return;
      }

      const mimeType: UploadMimeType =
        asset.mimeType === 'image/png' || asset.mimeType === 'image/webp'
          ? asset.mimeType
          : 'image/jpeg';

      setUploadingAvatar(true);
      // Chỉ tải ảnh lên để xem trước trong draft; chỉ lưu chính thức khi người dùng bấm "Lưu thay đổi".
      const res = await uploadAvatarAndSync(
        token || undefined,
        {
          imageBase64: base64Payload,
          mimeType,
        },
        { syncProfile: false }
      );

      if (res.success && res.rawUrl) {
        setDraft((prev) => ({ ...prev, avatarPhoto: res.rawUrl! }));
      } else {
        s.setField('validationPopup', {
          title: 'Tải ảnh đại diện thất bại',
          message: res.message || 'Không thể tải ảnh lên máy chủ.',
        });
      }
    } catch {
      s.setField('validationPopup', {
        title: 'Lỗi chọn ảnh',
        message: 'Không thể mở thư viện ảnh trên thiết bị lúc này.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const requestCancelEdit = () => {
    if (isDirty) {
      setConfirmDialog('discard');
    } else {
      s.setActiveScreen('22_profile');
    }
  };

  const confirmDiscardEdit = () => {
    setDraft(savedSnapshot);
    setConfirmDialog(null);
    s.setActiveScreen('22_profile');
  };

  const confirmSaveProfile = async () => {
    const finalName = draft.userName.trim() || savedSnapshot.userName;
    const finalHandle = draft.financeFlowId.trim() || savedSnapshot.financeFlowId;

    setConfirmDialog(null);

    const updateRes = await updateProfile({
      username: finalName,
      email: draft.userEmail.trim() || savedSnapshot.userEmail,
      phone: draft.userPhone.trim() || savedSnapshot.userPhone,
      avatar: draft.avatarPhoto,
    });
    if (token && !updateRes.success) {
      s.setField('validationPopup', {
        title: 'Lưu hồ sơ thất bại',
        message: updateRes.message || 'Không thể cập nhật thông tin hồ sơ. Vui lòng thử lại.',
      });
      return;
    }

    setCustomStk(draft.customStk.trim() || savedSnapshot.customStk);
    setProfileExtras({
      financeFlowId: finalHandle,
      userDob: draft.userDob.trim() || savedSnapshot.userDob,
      userGoalFocus: draft.userGoalFocus.trim() || savedSnapshot.userGoalFocus,
      avatarGradientIdx: draft.avatarGradientIdx,
      avatarPhoto: draft.avatarPhoto,
    });

    s.setActiveScreen('22_profile');
    // Spotlight Arch Success Pop-up with SnoweMascot (chú chó Snowe)
    s.triggerSuccessPopup({
      badge: 'Cập nhật hồ sơ',
      tagLeft: '#HồSơ',
      tagRight: '#ĐãLưu',
      title: 'Cập nhật thông tin hồ sơ thành công!',
      detail: `${finalName} (${finalHandle}) • ${draft.userPhone}`,
    });
  };

  return (
    <KeyboardScreenRoot keyboardHeight={keyboardHeight} style={styles.root}>
      <LavenderAuroraBackdrop />

      {/* Header */}
      <View style={[styles.editHeader, { paddingTop: Math.max(insets.top, 16) + 8 }]}>
        <TactilePressable
          minTouchTarget
          onPress={requestCancelEdit}
          style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
          accessibilityRole="button"
          accessibilityLabel="Quay lại hồ sơ"
        >
          <ArrowLeft size={15} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.editHeaderTitle}>Chỉnh sửa hồ sơ</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Compact Horizontal Avatar Card (tạm thu gọn khi bàn phím mở để nhường không gian cho form) */}
      {!keyboardVisible && (
        <View style={styles.avatarCardWrap}>
        <View style={[styles.avatarCard, s.elevated && SHADOWS.glassCard]}>
          <View style={styles.avatarWrap}>
            <GradientAvatar
              size={58}
              initials={draftInitials}
              photo={resolvedDraftAvatar}
              gradientIdx={draft.avatarGradientIdx}
              fontSize={18}
            />
            <TactilePressable
              onPress={() => void handlePhotoUpload()}
              disabled={uploadingAvatar}
              style={styles.cameraBadgeSmall}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Tải ảnh đại diện mới"
            >
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Camera size={11} color={COLORS.white} />
              )}
            </TactilePressable>
          </View>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={styles.draftNamePreview}>
              {draft.userName || 'Chưa nhập tên'}
            </Text>
            <Text style={styles.draftHint}>Chọn màu nền hoặc tải ảnh mới</Text>
            <View style={styles.swatchRow}>
              {AVATAR_GRADIENTS.map((g, idx) => {
                const picked = !draft.avatarPhoto && draft.avatarGradientIdx === idx;
                return (
                  <TactilePressable
                    key={g.id}
                    onPress={() =>
                      setDraft((prev) => ({ ...prev, avatarPhoto: null, avatarGradientIdx: idx }))
                    }
                    style={[styles.swatchDot, picked && styles.swatchDotActive]}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Màu nền ${g.label}`}
                  >
                    <Svg width={20} height={20}>
                      <Defs>
                        <LinearGradient id={`sw_${g.id}`} x1="0" y1="0" x2="1" y2="1">
                          <Stop offset="0%" stopColor={g.c1} />
                          <Stop offset="100%" stopColor={g.c2} />
                        </LinearGradient>
                      </Defs>
                      <Rect x={0} y={0} width={20} height={20} rx={10} fill={`url(#sw_${g.id})`} />
                    </Svg>
                  </TactilePressable>
                );
              })}
              <TactilePressable
                onPress={() => void handlePhotoUpload()}
                disabled={uploadingAvatar}
                style={styles.uploadChip}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Tải ảnh"
              >
                <Text style={styles.uploadChipText}>
                  {uploadingAvatar ? 'Đang tải...' : 'Tải ảnh'}
                </Text>
              </TactilePressable>
            </View>
          </View>
        </View>
        </View>
      )}

      {/* Hairline Ledger Form Sheet */}
      <View style={[styles.editSheet, s.elevated && SHADOWS.bottomSheet]}>
        <ScrollView
          ref={editScrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 20 }}
        >
          {/* Group 1: Thông tin cơ bản */}
          <View>
            <Text style={[styles.sectionTitleUpper, { marginBottom: 6, paddingHorizontal: 4 }]}>
              Thông tin cơ bản
            </Text>
            <View style={styles.ledgerBlock}>
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>Họ và tên</Text>
                <TextInput
                  value={draft.userName}
                  onChangeText={(t) => setDraft({ ...draft, userName: t })}
                  placeholder="Nhập họ tên"
                  placeholderTextColor={COLORS.placeholder}
                  style={styles.formInputRight}
                />
              </View>

              <View style={[styles.formRow, styles.hairlineTop]}>
                <Text style={styles.formLabel}>FinanceFlow ID</Text>
                <TextInput
                  value={draft.financeFlowId}
                  onChangeText={(t) => setDraft({ ...draft, financeFlowId: t })}
                  placeholder="@username"
                  placeholderTextColor={COLORS.placeholder}
                  autoCapitalize="none"
                  style={[styles.formInputRight, { color: COLORS.plumAccent }]}
                />
              </View>

              <View style={[styles.formRow, styles.hairlineTop]}>
                <Text style={styles.formLabel}>Ngày sinh</Text>
                <TextInput
                  value={draft.userDob}
                  onChangeText={(t) => setDraft({ ...draft, userDob: t })}
                  onFocus={() => scheduleScrollTo(editScrollRef, 110)}
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor={COLORS.placeholder}
                  style={styles.formInputRight}
                />
              </View>

              <View style={[styles.formRow, styles.hairlineTop]}>
                <View style={styles.stkLockLabel}>
                  <Text style={styles.formLabel}>Số tài khoản</Text>
                  <Lock size={10} color={COLORS.textSubtle} />
                </View>
                <TextInput
                  value={draft.customStk}
                  onChangeText={(t) => setDraft({ ...draft, customStk: t })}
                  onFocus={() => scheduleScrollTo(editScrollRef, 150)}
                  style={[styles.formInputRight, { fontWeight: '700' }]}
                />
              </View>
            </View>
          </View>

          {/* Group 2: Liên hệ & Mục tiêu */}
          <View>
            <Text style={[styles.sectionTitleUpper, { marginBottom: 6, paddingHorizontal: 4 }]}>
              Liên hệ &amp; Mục tiêu
            </Text>
            <View style={styles.ledgerBlock}>
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>Điện thoại</Text>
                <TextInput
                  value={draft.userPhone}
                  onChangeText={(t) => setDraft({ ...draft, userPhone: t })}
                  onFocus={() => scheduleScrollTo(editScrollRef, 'end')}
                  keyboardType="phone-pad"
                  style={styles.formInputRight}
                />
              </View>

              <View style={[styles.formRow, styles.hairlineTop]}>
                <Text style={styles.formLabel}>Email</Text>
                <TextInput
                  value={draft.userEmail}
                  onChangeText={(t) => setDraft({ ...draft, userEmail: t })}
                  onFocus={() => scheduleScrollTo(editScrollRef, 'end')}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={styles.formInputRight}
                />
              </View>

              <View style={[styles.goalInputWrap, styles.hairlineTop]}>
                <Text style={[styles.formLabel, { marginBottom: 4 }]}>Mục tiêu tài chính</Text>
                <TextInput
                  value={draft.userGoalFocus}
                  onChangeText={(t) => setDraft({ ...draft, userGoalFocus: t })}
                  onFocus={() => scheduleScrollTo(editScrollRef, 'end')}
                  style={styles.goalInput}
                />
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Bottom Action Bar (above floating nav) */}
        <View
          style={[
            styles.stickyActionBar,
            { paddingBottom: keyboardVisible ? 12 : Math.max(insets.bottom, 12) + 104 },
          ]}
        >
          <View style={styles.flexAction}>
            <TactileButton
              label="Hủy"
              variant="secondary"
              size="md"
              fullWidth
              onPress={requestCancelEdit}
            />
          </View>
          <View style={styles.flexAction}>
            <TactileButton
              label="Lưu thay đổi"
              variant="primary"
              size="md"
              fullWidth
              disabled={!isDirty}
              onPress={() => isDirty && setConfirmDialog('save')}
              style={isDirty && s.elevated ? SHADOWS.plumCta : undefined}
            />
          </View>
        </View>
      </View>

      {/* Confirmation Modal (Discard / Save) */}
      <Modal
        visible={!!confirmDialog}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDialog(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setConfirmDialog(null)}>
          <PopInView style={[styles.confirmCard, SHADOWS.aiCard]}>
            <Pressable onPress={(e) => e.stopPropagation()}>
              <Text style={styles.confirmTitle}>
                {confirmDialog === 'discard' ? 'Hủy bỏ thay đổi?' : 'Lưu cập nhật hồ sơ?'}
              </Text>
              <Text style={styles.confirmDesc}>
                {confirmDialog === 'discard'
                  ? 'Các thông tin bạn vừa chỉnh sửa sẽ không được lưu lại.'
                  : 'Thông tin cá nhân mới của bạn sẽ được cập nhật trên toàn hệ thống.'}
              </Text>

              <View style={styles.confirmBtns}>
                <View style={styles.flexAction}>
                  <TactileButton
                    label={confirmDialog === 'discard' ? 'Tiếp tục sửa' : 'Xem lại'}
                    variant="secondary"
                    size="md"
                    fullWidth
                    onPress={() => setConfirmDialog(null)}
                  />
                </View>
                <View style={styles.flexAction}>
                  <TactileButton
                    label={confirmDialog === 'discard' ? 'Hủy thay đổi' : 'Xác nhận lưu'}
                    variant={confirmDialog === 'discard' ? 'danger' : 'primary'}
                    size="md"
                    fullWidth
                    onPress={
                      confirmDialog === 'discard' ? confirmDiscardEdit : () => void confirmSaveProfile()
                    }
                  />
                </View>
              </View>
            </Pressable>
          </PopInView>
        </Pressable>
      </Modal>
    </KeyboardScreenRoot>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  topBar: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  headerSpacer: { width: 44 },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topAccountLabel: { fontSize: 12.5, fontWeight: '600', color: COLORS.textSecondary },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  orbBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  editPillText: { fontSize: 11.5, fontWeight: '700', color: COLORS.plumDark },
  portraitSection: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.lg,
    alignItems: 'center',
    zIndex: 10,
  },
  avatarWrap: { position: 'relative' },
  profileSantaHat: {
    position: 'absolute',
    top: -24,
    left: -15,
    width: 48,
    height: 35,
    transform: [{ rotate: '-26deg' }],
    zIndex: 5,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumDark,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadgeSmall: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumDark,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  portraitName: {
    marginTop: 10,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  portraitId: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  accountBar: {
    width: '100%',
    marginTop: 14,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  accountBarLabel: { fontSize: 10.5, fontWeight: '500', color: COLORS.textSubtle, marginBottom: 2 },
  accountDivider: { height: 28, width: 1, backgroundColor: COLORS.plumTintStrong },
  stkCopyRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  stkCopyLabel: { fontSize: 10, fontWeight: '500', color: COLORS.textSubtle },
  stkNum: { fontSize: 12, fontWeight: '700', color: COLORS.plumDark, fontVariant: ['tabular-nums'] },
  sheetContent: { paddingHorizontal: SPACING.xl, paddingTop: SPACING.lg, paddingBottom: 112, gap: SPACING.xl },
  walletStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
  },
  walletStripHalf: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  walletStripDivider: { width: 1, height: '65%', backgroundColor: COLORS.bgBorder },
  walletStripLabel: { fontSize: 10, color: COLORS.textMuted },
  walletStripVal: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, fontVariant: ['tabular-nums'] },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: SPACING.xs,
  },
  sectionTitleUpper: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: COLORS.textMuted,
  },
  updateLink: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumAccent },
  ledgerBlock: {
    borderTopWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: COLORS.plumTint,
  },
  ledgerRow: {
    paddingVertical: 11,
    paddingHorizontal: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.plumTint },
  ledgerKeyWrap: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flexShrink: 1 },
  ledgerKey: { fontSize: 12, color: COLORS.textSubtle },
  ledgerVal: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary, textAlign: 'right' },
  settingLabel: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary },
  flowMapBtn: {
    minHeight: 44,
    paddingVertical: SPACING.md,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  flowMapBtnText: { fontSize: 12.5, fontWeight: '600', color: COLORS.plumAccent },
  logoutBtn: {
    width: '100%',
    minHeight: 48,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.redSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  logoutText: { fontSize: 13, fontWeight: '600', color: COLORS.red },
  editHeader: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  editHeaderTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  avatarCardWrap: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.lg, zIndex: 10 },
  avatarCard: {
    padding: 14,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  draftNamePreview: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  draftHint: { fontSize: 11, color: COLORS.textSubtle, marginTop: 2 },
  swatchRow: { marginTop: SPACING.sm, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  swatchDot: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.78,
  },
  swatchDotActive: {
    opacity: 1,
    borderWidth: 2,
    borderColor: COLORS.plumDark,
    transform: [{ scale: 1.1 }],
  },
  uploadChip: {
    marginLeft: SPACING.xs,
    paddingHorizontal: 10,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumTint,
  },
  uploadChipText: { fontSize: 10.5, fontWeight: '600', color: COLORS.plumDark },
  editSheet: {
    flex: 1,
    backgroundColor: COLORS.surfaceGlassStrong,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    overflow: 'hidden',
    zIndex: 10,
  },
  formRow: {
    paddingVertical: 10,
    paddingHorizontal: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  formLabel: { fontSize: 12, fontWeight: '500', color: COLORS.textSubtle },
  stkLockLabel: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  formInputRight: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingVertical: 2,
  },
  goalInputWrap: { paddingVertical: 10, paddingHorizontal: SPACING.xs },
  goalInput: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary, paddingVertical: 2 },
  stickyActionBar: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: 94,
    backgroundColor: COLORS.white,
    borderTopWidth: 0.75,
    borderTopColor: COLORS.plumTint,
    flexDirection: 'row',
    gap: 10,
  },
  flexAction: { flex: 1 },
  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.white,
    padding: SPACING.xl,
  },
  confirmTitle: { fontSize: 15.5, fontWeight: '700', color: COLORS.textPrimary },
  confirmDesc: { marginTop: 6, fontSize: 12.5, color: COLORS.textSecondary, lineHeight: 18 },
  confirmBtns: { marginTop: SPACING.lg, flexDirection: 'row', gap: SPACING.sm },
  otaCard: {
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  otaMetaCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  otaTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  otaMetaText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  otaMetaSub: {
    fontSize: 10.5,
    color: COLORS.textMuted,
  },
  otaFeedback: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  otaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  otaBtnBusy: {
    opacity: 0.65,
  },
  otaBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
});

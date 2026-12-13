import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure } from '../../components/MoneyFigure';
import { PopInView } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { TactileToggleSwitch } from '../../components/TactileToggleSwitch';
import { COLORS, fmtVND, getInitials, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import { toggleBiometricPreference, uploadAvatarAndSync } from '../../utils/profileSecurity';

const AVATAR_GRADIENTS = [
  { id: 'plum', label: 'Tím trầm', c1: '#2D2235', c2: '#6E4B8E' },
  { id: 'sky', label: 'Xanh pastel', c1: '#3B6E9C', c2: '#7EA6E0' },
  { id: 'rose', label: 'Hồng phấn', c1: '#9D4E6E', c2: '#E598B3' },
  { id: 'mint', label: 'Ngọc bích', c1: '#1E6B5C', c2: '#5EB59E' },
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
  const showUiMapButton =
    (typeof __DEV__ !== 'undefined' && __DEV__) || devUiMapUnlocked;

  const refreshSecurityStatus = useCallback(async () => {
    try {
      const res = await securityApi.getPinStatus(token || undefined);
      if (res.success && res.data) {
        setHasPin(Boolean(res.data.hasPin));
        setFaceIdEnabled(Boolean(res.data.biometricEnabled));
      }
    } catch {
      // ignore security status fetch errors
    }
  }, [token, setFaceIdEnabled]);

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
        setFaceIdEnabled(Boolean(res.enabled));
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
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(cleanStk).catch(() => {});
    }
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
          <Pressable
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
          >
            <ArrowLeft size={16} color={COLORS.plumDark} />
          </Pressable>
          <Text style={styles.topAccountLabel}>Tài khoản</Text>
        </View>

        <View style={styles.topRight}>
          <Pressable
            onPress={() => setProfileExtras({ privacyHideBalances: !privacyHideBalances })}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            accessibilityLabel={privacyHideBalances ? 'Hiện số dư' : 'Ẩn số dư'}
          >
            {privacyHideBalances ? (
              <EyeOff size={15} color={COLORS.plumDark} />
            ) : (
              <Eye size={15} color={COLORS.plumDark} />
            )}
          </Pressable>
          <Pressable
            onPress={() => s.setActiveScreen('23_profile_edit')}
            style={[styles.editPillBtn, s.elevated && SHADOWS.glassOrb]}
          >
            <Pencil size={12} color={COLORS.plumDark} />
            <Text style={styles.editPillText}>Sửa</Text>
          </Pressable>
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
          <Pressable
            onPress={() => s.setActiveScreen('23_profile_edit')}
            style={styles.cameraBadge}
          >
            <Camera size={11} color={COLORS.white} />
          </Pressable>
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

          <Pressable onPress={handleCopyStk} style={{ alignItems: 'flex-end' }}>
            <View style={styles.stkCopyRow}>
              {copiedStk ? (
                <Text style={[styles.stkCopyLabel, { color: COLORS.green, fontWeight: '700' }]}>
                  Đã chép STK
                </Text>
              ) : (
                <>
                  <Text style={styles.stkCopyLabel}>STK</Text>
                  <Copy size={10} color="#7B7487" />
                </>
              )}
            </View>
            <Text style={styles.stkNum}>{customStk}</Text>
          </Pressable>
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
        </View>

        {/* Section 1: Thông tin cá nhân */}
        <View>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitleUpper}>Thông tin cá nhân</Text>
            <Pressable onPress={() => s.setActiveScreen('23_profile_edit')}>
              <Text style={styles.updateLink}>Cập nhật</Text>
            </Pressable>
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
            <Pressable
              onPress={() => s.setActiveScreen('23_profile_edit')}
              style={styles.ledgerRow}
            >
              <View style={styles.ledgerKeyWrap}>
                <User size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>Chỉnh sửa hồ sơ &amp; ảnh đại diện</Text>
              </View>
              <ChevronRight size={15} color={COLORS.textMuted} />
            </Pressable>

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
                onChange={() => setProfileExtras({ instantAlerts: !instantAlerts })}
                label="Thông báo biến động giao dịch"
              />
            </View>

            <Pressable
              onPress={() => setChangePwVisible(true)}
              style={[styles.ledgerRow, styles.hairlineTop]}
            >
              <View style={styles.ledgerKeyWrap}>
                <Lock size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>Đổi mật khẩu</Text>
              </View>
              <ChevronRight size={15} color={COLORS.textMuted} />
            </Pressable>

            <Pressable
              onPress={() => (hasPin ? setChangePinVisible(true) : setPinSetupVisible(true))}
              style={[styles.ledgerRow, styles.hairlineTop]}
            >
              <View style={styles.ledgerKeyWrap}>
                <KeyRound size={15} color={COLORS.plumDark} />
                <Text style={styles.settingLabel}>
                  {hasPin ? 'Đổi mã PIN giao dịch' : 'Thiết lập mã PIN giao dịch'}
                </Text>
              </View>
              <ChevronRight size={15} color={COLORS.textMuted} />
            </Pressable>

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
                onChange={() => setTwoFactorEnabled(!twoFactorEnabled)}
                label="Xác thực 2 lớp"
              />
            </View>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          {showUiMapButton && (
            <Pressable
              onPress={() => s.setField('showFlowMapModal', true)}
              style={styles.flowMapBtn}
            >
              <LayoutGrid size={15} color={COLORS.plumAccent} />
              <Text style={styles.flowMapBtnText}>Mở bản đồ 27 màn hình (UI Map)</Text>
            </Pressable>
          )}

          <Pressable onPress={() => void handleLogout()} style={styles.logoutBtn}>
            <LogOut size={15} color={COLORS.red} />
            <Text style={styles.logoutText}>Đăng xuất tài khoản</Text>
          </Pressable>
        </View>
      </ScrollableBottomSheet>

      <ChangePasswordModal
        visible={changePwVisible}
        token={token || undefined}
        onClose={() => setChangePwVisible(false)}
        onSuccess={() => {
          setChangePwVisible(false);
          s.triggerSuccessPopup({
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
          s.triggerSuccessPopup({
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
          s.triggerSuccessPopup({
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
    setUser,
    setCustomStk,
    setProfileExtras,
    updateProfile,
  } = useAuthStore();
  const insets = useSafeAreaInsets();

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
      if (!asset.base64) {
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
      const res = await uploadAvatarAndSync(token || undefined, {
        imageBase64: asset.base64,
        mimeType,
      });

      if (res.success && res.rawUrl) {
        setDraft((prev) => ({ ...prev, avatarPhoto: res.rawUrl! }));
        setProfileExtras({ avatarPhoto: res.rawUrl });
        if (res.user && token) {
          await setUser(res.user, token);
        }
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

    await updateProfile({
      username: finalName,
      email: draft.userEmail.trim() || savedSnapshot.userEmail,
      phone: draft.userPhone.trim() || savedSnapshot.userPhone,
      avatar: draft.avatarPhoto,
    });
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
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      {/* Header */}
      <View style={[styles.editHeader, { paddingTop: Math.max(insets.top, 16) + 8 }]}>
        <Pressable
          onPress={requestCancelEdit}
          style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
        >
          <ArrowLeft size={15} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.editHeaderTitle}>Chỉnh sửa hồ sơ</Text>
        <View style={{ width: 34 }} />
      </View>

      {/* Compact Horizontal Avatar Card */}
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
            <Pressable
              onPress={() => void handlePhotoUpload()}
              disabled={uploadingAvatar}
              style={styles.cameraBadgeSmall}
            >
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Camera size={11} color={COLORS.white} />
              )}
            </Pressable>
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
                  <Pressable
                    key={g.id}
                    onPress={() =>
                      setDraft((prev) => ({ ...prev, avatarPhoto: null, avatarGradientIdx: idx }))
                    }
                    style={[styles.swatchDot, picked && styles.swatchDotActive]}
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
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => void handlePhotoUpload()}
                disabled={uploadingAvatar}
                style={styles.uploadChip}
              >
                <Text style={styles.uploadChipText}>
                  {uploadingAvatar ? 'Đang tải...' : 'Tải ảnh'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* Hairline Ledger Form Sheet */}
      <View style={[styles.editSheet, s.elevated && SHADOWS.bottomSheet]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 20 }}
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
                  placeholderTextColor="#B5AFBF"
                  style={styles.formInputRight}
                />
              </View>

              <View style={[styles.formRow, styles.hairlineTop]}>
                <Text style={styles.formLabel}>FinanceFlow ID</Text>
                <TextInput
                  value={draft.financeFlowId}
                  onChangeText={(t) => setDraft({ ...draft, financeFlowId: t })}
                  placeholder="@username"
                  placeholderTextColor="#B5AFBF"
                  autoCapitalize="none"
                  style={[styles.formInputRight, { color: COLORS.plumAccent }]}
                />
              </View>

              <View style={[styles.formRow, styles.hairlineTop]}>
                <Text style={styles.formLabel}>Ngày sinh</Text>
                <TextInput
                  value={draft.userDob}
                  onChangeText={(t) => setDraft({ ...draft, userDob: t })}
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor="#B5AFBF"
                  style={styles.formInputRight}
                />
              </View>

              <View style={[styles.formRow, styles.hairlineTop]}>
                <View style={styles.stkLockLabel}>
                  <Text style={styles.formLabel}>Số tài khoản</Text>
                  <Lock size={10} color="#7B7487" />
                </View>
                <TextInput
                  value={draft.customStk}
                  onChangeText={(t) => setDraft({ ...draft, customStk: t })}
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
                  keyboardType="phone-pad"
                  style={styles.formInputRight}
                />
              </View>

              <View style={[styles.formRow, styles.hairlineTop]}>
                <Text style={styles.formLabel}>Email</Text>
                <TextInput
                  value={draft.userEmail}
                  onChangeText={(t) => setDraft({ ...draft, userEmail: t })}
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
                  style={styles.goalInput}
                />
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Bottom Action Bar (above floating nav) */}
        <View style={styles.stickyActionBar}>
          <Pressable onPress={requestCancelEdit} style={styles.cancelBtn}>
            <Text style={styles.cancelBtnText}>Hủy</Text>
          </Pressable>
          <Pressable
            disabled={!isDirty}
            onPress={() => isDirty && setConfirmDialog('save')}
            style={[
              styles.saveBtn,
              isDirty ? styles.saveBtnActive : styles.saveBtnDisabled,
              isDirty && s.elevated && SHADOWS.plumCta,
            ]}
          >
            <Text style={[styles.saveBtnText, !isDirty && { color: COLORS.textMuted }]}>
              Lưu thay đổi
            </Text>
          </Pressable>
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
                <Pressable onPress={() => setConfirmDialog(null)} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnText}>
                    {confirmDialog === 'discard' ? 'Tiếp tục sửa' : 'Xem lại'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={
                    confirmDialog === 'discard' ? confirmDiscardEdit : () => void confirmSaveProfile()
                  }
                  style={[
                    styles.saveBtn,
                    { backgroundColor: confirmDialog === 'discard' ? '#E11D48' : COLORS.plumDark },
                  ]}
                >
                  <Text style={styles.saveBtnText}>
                    {confirmDialog === 'discard' ? 'Hủy thay đổi' : 'Xác nhận lưu'}
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </PopInView>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  topBar: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topAccountLabel: { fontSize: 12.5, fontWeight: '600', color: 'rgba(92, 85, 102, 0.85)' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  orbBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.84)',
    borderWidth: 1,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  editPillText: { fontSize: 11.5, fontWeight: '700', color: COLORS.plumDark },
  portraitSection: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 16,
    alignItems: 'center',
    zIndex: 10,
  },
  avatarWrap: { position: 'relative' },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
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
    borderRadius: 12,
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  accountBarLabel: { fontSize: 10.5, fontWeight: '500', color: '#7B7487', marginBottom: 2 },
  accountDivider: { height: 28, width: 1, backgroundColor: 'rgba(45, 34, 53, 0.1)' },
  stkCopyRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stkCopyLabel: { fontSize: 10, fontWeight: '500', color: '#7B7487' },
  stkNum: { fontSize: 12, fontWeight: '700', color: COLORS.plumDark, fontVariant: ['tabular-nums'] },
  sheetContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 112, gap: 20 },
  walletStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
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
    paddingHorizontal: 4,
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
    borderColor: 'rgba(45, 34, 53, 0.07)',
  },
  ledgerRow: {
    paddingVertical: 11,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: 'rgba(45, 34, 53, 0.06)' },
  ledgerKeyWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  ledgerKey: { fontSize: 12, color: '#7B7487' },
  ledgerVal: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary, textAlign: 'right' },
  settingLabel: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary },
  flowMapBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  flowMapBtnText: { fontSize: 12.5, fontWeight: '600', color: COLORS.plumAccent },
  logoutBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: COLORS.redSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { fontSize: 13, fontWeight: '600', color: COLORS.red },
  editHeader: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  editHeaderTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  avatarCardWrap: { paddingHorizontal: 20, paddingBottom: 16, zIndex: 10 },
  avatarCard: {
    padding: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  draftNamePreview: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  draftHint: { fontSize: 11, color: '#7B7487', marginTop: 2 },
  swatchRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatchDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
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
    marginLeft: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(45, 34, 53, 0.07)',
  },
  uploadChipText: { fontSize: 10.5, fontWeight: '600', color: COLORS.plumDark },
  editSheet: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    zIndex: 10,
  },
  formRow: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  formLabel: { fontSize: 12, fontWeight: '500', color: '#7B7487' },
  stkLockLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  formInputRight: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingVertical: 2,
  },
  goalInputWrap: { paddingVertical: 10, paddingHorizontal: 4 },
  goalInput: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary, paddingVertical: 2 },
  stickyActionBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 94,
    backgroundColor: COLORS.white,
    borderTopWidth: 0.75,
    borderTopColor: 'rgba(45, 34, 53, 0.065)',
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.bgPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.plumDark },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnActive: { backgroundColor: COLORS.plumDark },
  saveBtnDisabled: { backgroundColor: '#E5DFEE' },
  saveBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.white },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(24, 20, 30, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 24,
    backgroundColor: COLORS.white,
    padding: 20,
  },
  confirmTitle: { fontSize: 15.5, fontWeight: '700', color: COLORS.textPrimary },
  confirmDesc: { marginTop: 6, fontSize: 12.5, color: '#6E677A', lineHeight: 18 },
  confirmBtns: { marginTop: 16, flexDirection: 'row', gap: 8 },
});

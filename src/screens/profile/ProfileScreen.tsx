import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  Alert,
  StatusBar,
  ActivityIndicator,
  Switch,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ChevronLeft,
  Edit3,
  Mail,
  Phone,
  Camera,
  Check,
  Wallet,
  Plus,
  Bookmark,
  BarChart2,
  Settings,
  ShieldCheck,
  KeyRound,
  Fingerprint,
} from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { securityApi, PinStatus } from '../../api/security';
import { uploadApi, resolveAssetUrl, UploadMimeType } from '../../api/upload';
import PinSetupModal from '../../components/PinSetupModal';
import ChangePinModal from '../../components/ChangePinModal';
import ForgotPinModal from '../../components/ForgotPinModal';
import PinInputModal from '../../components/PinInputModal';
import ChangePasswordModal from '../../components/profile/ChangePasswordModal';

interface Props {
  onBack?: () => void;
  onLogout?: () => void;
  onNavigateToTab?: (tab: 'finance' | 'payment' | 'cash' | 'save' | 'chart' | 'settings') => void;
  hideBottomBar?: boolean;
}

export default function ProfileScreen({
  onBack,
  onLogout,
  onNavigateToTab,
  hideBottomBar,
}: Props) {
  const { user, token, updateProfile, logout } = useAuthStore();

  const [pinStatus, setPinStatus] = useState<PinStatus>({
    hasPin: false,
    isLocked: false,
    lockRemainingSeconds: 0,
    biometricEnabled: false,
  });
  const [isPinSetupOpen, setIsPinSetupOpen] = useState(false);
  const [isChangePinOpen, setIsChangePinOpen] = useState(false);
  const [isForgotPinOpen, setIsForgotPinOpen] = useState(false);
  const [isBioPinVerifyOpen, setIsBioPinVerifyOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [bioPinError, setBioPinError] = useState('');
  const [bioPinLoading, setBioPinLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const loadPinStatus = useCallback(async () => {
    const res = await securityApi.getPinStatus(token || undefined);
    if (res?.success && res.data) {
      setPinStatus(res.data);
    }
  }, [token]);

  useEffect(() => {
    void loadPinStatus();
  }, [loadPinStatus]);

  const avatarDisplayUri = resolveAssetUrl(user?.avatar);

  const handlePickAvatar = async () => {
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Thiếu quyền', 'Vui lòng cấp quyền truy cập thư viện ảnh để đổi ảnh đại diện.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (!asset.base64) {
        Alert.alert('Lỗi', 'Không đọc được dữ liệu ảnh đã chọn.');
        return;
      }

      const rawMime = (asset.mimeType || '').toLowerCase();
      const mimeType: UploadMimeType =
        rawMime === 'image/png' || rawMime === 'image/webp' ? rawMime : 'image/jpeg';

      setIsUploadingAvatar(true);
      const uploaded = await uploadApi.uploadImage(token || undefined, {
        imageBase64: asset.base64,
        mimeType,
        folder: 'avatars',
      });
      if (!uploaded.success || !(uploaded.rawUrl || uploaded.url)) {
        Alert.alert('Thất bại', uploaded.message || 'Không thể tải ảnh đại diện.');
        return;
      }

      const saveRes = await updateProfile({ avatar: uploaded.rawUrl || uploaded.url });
      if (saveRes.success) {
        Alert.alert('Thành công', 'Đã cập nhật ảnh đại diện!');
      } else {
        Alert.alert('Thông báo', saveRes.message || 'Không thể lưu ảnh đại diện.');
      }
    } catch {
      Alert.alert('Lỗi', 'Không thể mở thư viện ảnh lúc này.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleToggleBiometric = async (nextEnabled: boolean) => {
    if (!nextEnabled) {
      await AsyncStorage.removeItem('@financeflow_biometric_pin');
      const res = await securityApi.toggleBiometric(token || undefined, false);
      if (res?.success) {
        setPinStatus((prev) => ({ ...prev, biometricEnabled: false }));
      }
      return;
    }

    if (!pinStatus.hasPin) {
      Alert.alert(
        'Chưa có mã PIN',
        'Vui lòng thiết lập mã PIN 6 chữ số trước khi bật xác thực sinh trắc học.',
        [{ text: 'Thiết lập ngay', onPress: () => setIsPinSetupOpen(true) }, { text: 'Đóng', style: 'cancel' }]
      );
      return;
    }

    if (Platform.OS !== 'web') {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !isEnrolled) {
        Alert.alert('Không khả dụng', 'Thiết bị chưa bật FaceID hoặc vân tay.');
        return;
      }
      const authRes = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Xác thực để bật mở khóa sinh trắc học',
      });
      if (!authRes.success) return;
    }

    const savedBioPin = await AsyncStorage.getItem('@financeflow_biometric_pin');
    if (savedBioPin && /^\d{6}$/.test(savedBioPin)) {
      const res = await securityApi.toggleBiometric(token || undefined, true);
      if (res?.success) {
        setPinStatus((prev) => ({ ...prev, biometricEnabled: true }));
      }
      return;
    }

    setBioPinError('');
    setIsBioPinVerifyOpen(true);
  };

  const handleConfirmBioPin = async (pin: string) => {
    setBioPinLoading(true);
    setBioPinError('');
    try {
      const verifyRes = await securityApi.verifyPin(token || undefined, pin);
      if (!verifyRes?.success) {
        setBioPinError(verifyRes?.message || 'Mã PIN không chính xác.');
        return;
      }
      await AsyncStorage.setItem('@financeflow_biometric_pin', pin);
      await securityApi.toggleBiometric(token || undefined, true);
      setIsBioPinVerifyOpen(false);
      setPinStatus((prev) => ({ ...prev, biometricEnabled: true }));
      Alert.alert('Thành công', 'Đã kích hoạt xác thực sinh trắc học!');
    } finally {
      setBioPinLoading(false);
    }
  };

  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.username || user?.nickname || 'Người dùng');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [salaryDayStr, setSalaryDayStr] = useState(String(user?.salaryDay || 5));
  const [startOfWeek, setStartOfWeek] = useState<'monday' | 'sunday'>(user?.startOfWeek || 'monday');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.username) setFullName(user.username);
      if (user.email) setEmail(user.email);
      if (user.phone) setPhone(user.phone);
      if (user.salaryDay) setSalaryDayStr(String(user.salaryDay));
      if (user.startOfWeek) setStartOfWeek(user.startOfWeek);
    }
  }, [user]);

  const initials = useMemo(() => {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return (fullName.slice(0, 2) || 'FF').toUpperCase();
  }, [fullName]);

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      Alert.alert('Lỗi', 'Họ và tên không được để trống.');
      return;
    }
    const parsedSalaryDay = parseInt(salaryDayStr.replace(/[^0-9]/g, ''), 10);
    if (!Number.isInteger(parsedSalaryDay) || parsedSalaryDay < 1 || parsedSalaryDay > 31) {
      Alert.alert('Lỗi', 'Ngày nhận lương phải là số từ 1 đến 31.');
      return;
    }
    setIsSaving(true);
    try {
      const res = await updateProfile({
        username: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        salaryDay: parsedSalaryDay,
        startOfWeek,
      });
      if (res.success) {
        setIsEditing(false);
        Alert.alert('Thành công', res.message || 'Đã lưu thay đổi thông tin cá nhân!');
      } else {
        Alert.alert('Thông báo', res.message || 'Không thể lưu thông tin.');
      }
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Có lỗi xảy ra khi lưu.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoutPress = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          await logout();
          if (onLogout) onLogout();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Header */}
        <View style={styles.topHeader}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (isEditing) {
                setIsEditing(false);
              } else if (onBack) {
                onBack();
              }
            }}
            activeOpacity={0.7}
          >
            <ChevronLeft size={20} color="#0F172A" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {isEditing ? 'Chỉnh sửa hồ sơ' : 'Hồ sơ cá nhân'}
          </Text>
        </View>

        {/* ════════════════════════════════════════════════════════════════
            MÀN HÌNH 3A: HỒ SƠ CÁ NHÂN (VIEW MODE)
        ════════════════════════════════════════════════════════════════ */}
        {!isEditing ? (
          <View>
            {/* Avatar & Name Card */}
            <View style={styles.profileHeaderCard}>
              <View style={styles.avatarCircle}>
                {avatarDisplayUri ? (
                  <Image source={{ uri: avatarDisplayUri }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarText}>{initials}</Text>
                )}
              </View>

              <Text style={styles.profileName}>{fullName}</Text>
              <Text style={styles.profileRole}>Tài khoản cá nhân</Text>

              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => setIsEditing(true)}
                activeOpacity={0.8}
              >
                <Edit3 size={16} color="#FFFFFF" />
                <Text style={styles.editBtnText}>Chỉnh sửa thông tin</Text>
              </TouchableOpacity>
            </View>

            {/* Thẻ 1: Thông tin liên hệ */}
            <View style={styles.infoCard}>
              <Text style={styles.cardHeading}>Thông tin liên hệ</Text>

              <View style={styles.infoRow}>
                <View style={styles.infoIconBox}>
                  <Mail size={18} color="#64748B" />
                </View>
                <View>
                  <Text style={styles.infoLabel}>Email</Text>
                  <Text style={styles.infoValue}>
                    {email.trim() ? email : 'Chưa cập nhật'}
                  </Text>
                </View>
              </View>

              <View style={styles.infoRow}>
                <View style={styles.infoIconBox}>
                  <Phone size={18} color="#64748B" />
                </View>
                <View>
                  <Text style={styles.infoLabel}>Số điện thoại</Text>
                  <Text style={styles.infoValue}>
                    {phone.trim() ? phone : 'Chưa cập nhật'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Thẻ 2: Thông tin tài khoản */}
            <View style={styles.infoCard}>
              <Text style={styles.cardHeading}>Thông tin tài khoản</Text>

              <View style={styles.propRow}>
                <Text style={styles.propLabel}>Loại tài khoản</Text>
                <Text style={styles.propValue}>Cá nhân</Text>
              </View>

              <View style={styles.propRow}>
                <Text style={styles.propLabel}>Ngôn ngữ</Text>
                <Text style={styles.propValue}>Tiếng Việt</Text>
              </View>

              <View style={styles.propRow}>
                <Text style={styles.propLabel}>Đơn vị tiền tệ</Text>
                <Text style={styles.propValue}>VND • Việt Nam đồng</Text>
              </View>

              <View style={styles.propRow}>
                <Text style={styles.propLabel}>Ngày nhận lương hàng tháng</Text>
                <Text style={styles.propValue}>Ngày {salaryDayStr || '5'}</Text>
              </View>

              <View style={styles.propRow}>
                <Text style={styles.propLabel}>Ngày bắt đầu tuần</Text>
                <Text style={styles.propValue}>
                  {startOfWeek === 'sunday' ? 'Chủ Nhật' : 'Thứ Hai'}
                </Text>
              </View>
            </View>

            {/* Thẻ 4: Bảo mật & Mã PIN giao dịch (KAN-82) */}
            <View style={styles.infoCard}>
              <View style={styles.securityHeaderRow}>
                <Text style={styles.cardHeading}>Bảo mật & Giao dịch</Text>
                <View
                  style={[
                    styles.pinBadge,
                    pinStatus.hasPin ? styles.pinBadgeSet : styles.pinBadgeUnset,
                  ]}
                >
                  <Text
                    style={[
                      styles.pinBadgeText,
                      pinStatus.hasPin ? styles.pinBadgeTextSet : styles.pinBadgeTextUnset,
                    ]}
                  >
                    {pinStatus.hasPin ? 'Đã có mã PIN' : 'Chưa có PIN'}
                  </Text>
                </View>
              </View>

              {!pinStatus.hasPin ? (
                <TouchableOpacity
                  style={styles.securityActionRow}
                  onPress={() => setIsPinSetupOpen(true)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.settingIconBox, { backgroundColor: '#E0F2FE' }]}>
                    <ShieldCheck size={18} color="#0284C7" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingTitle}>Thiết lập mã PIN 6 số</Text>
                    <Text style={styles.settingDesc}>Bảo vệ chuyển tiền QR và ví cá nhân</Text>
                  </View>
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.securityActionRow}
                    onPress={() => setIsChangePinOpen(true)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.settingIconBox, { backgroundColor: '#E0F2FE' }]}>
                      <KeyRound size={18} color="#0284C7" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.settingTitle}>Đổi mã PIN giao dịch</Text>
                      <Text style={styles.settingDesc}>Cập nhật mã PIN 6 chữ số hiện tại</Text>
                    </View>
                  </TouchableOpacity>

                  <View style={styles.separator} />

                  <TouchableOpacity
                    style={styles.securityActionRow}
                    onPress={() => setIsForgotPinOpen(true)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.settingIconBox, { backgroundColor: '#FEF3C7' }]}>
                      <ShieldCheck size={18} color="#D97706" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.settingTitle}>Quên / Khôi phục mã PIN</Text>
                      <Text style={styles.settingDesc}>Đặt lại mã PIN bằng OTP gửi qua Email</Text>
                    </View>
                  </TouchableOpacity>
                </>
              )}

              <View style={styles.separator} />

              <View style={styles.settingRow}>
                <View style={styles.settingIconTitle}>
                  <View style={[styles.settingIconBox, { backgroundColor: '#F3E8FF' }]}>
                    <Fingerprint size={18} color="#7C3AED" />
                  </View>
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={styles.settingTitle}>Sinh trắc học (FaceID / Vân tay)</Text>
                    <Text style={styles.settingDesc}>
                      Xác nhận nhanh giao dịch P2P mà không cần nhập lại PIN
                    </Text>
                  </View>
                </View>
                <Switch
                  value={Boolean(pinStatus.biometricEnabled)}
                  onValueChange={handleToggleBiometric}
                  trackColor={{ false: '#E2E8F0', true: '#C4B5FD' }}
                  thumbColor={pinStatus.biometricEnabled ? '#7C3AED' : '#94A3B8'}
                />
              </View>

              <View style={styles.separator} />

              <TouchableOpacity
                style={styles.securityActionRow}
                onPress={() => setIsChangePasswordOpen(true)}
                activeOpacity={0.75}
              >
                <View style={[styles.settingIconBox, { backgroundColor: '#ECFDF5' }]}>
                  <KeyRound size={18} color="#059669" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingTitle}>Đổi mật khẩu đăng nhập</Text>
                  <Text style={styles.settingDesc}>Cập nhật mật khẩu tài khoản FinanceFlow</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Nút Đăng xuất */}
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={handleLogoutPress}
              activeOpacity={0.7}
            >
              <Text style={styles.logoutBtnText}>Đăng xuất tài khoản</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* ════════════════════════════════════════════════════════════════
             MÀN HÌNH 3B: CHỈNH SỬA HỒ SƠ (EDIT MODE)
          ════════════════════════════════════════════════════════════════ */
          <View>
            {/* Avatar Edit Card */}
            <View style={styles.avatarEditCard}>
              <View style={styles.avatarRow}>
                <View style={styles.avatarCircleSmall}>
                  {avatarDisplayUri ? (
                    <Image source={{ uri: avatarDisplayUri }} style={styles.avatarImageSmall} />
                  ) : (
                    <Text style={styles.avatarTextSmall}>{initials}</Text>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.changeAvatarBtn}
                  onPress={handlePickAvatar}
                  disabled={isUploadingAvatar}
                  activeOpacity={0.7}
                >
                  {isUploadingAvatar ? (
                    <ActivityIndicator size="small" color="#0284C7" />
                  ) : (
                    <Camera size={16} color="#0284C7" />
                  )}
                  <Text style={styles.changeAvatarText}>
                    {isUploadingAvatar ? 'Đang tải lên...' : 'Thay ảnh đại diện'}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.avatarFootnote}>
                {avatarDisplayUri ? 'Đã cập nhật ảnh đại diện.' : 'Chưa cập nhật ảnh đại diện.'}
              </Text>
            </View>

            {/* Form Thông tin cá nhân */}
            <View style={styles.infoCard}>
              <Text style={styles.cardHeading}>Thông tin cá nhân</Text>

              {/* Họ và tên */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Họ và tên *</Text>
                <TextInput
                  style={styles.textInput}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Nhập họ và tên..."
                  placeholderTextColor="#94A3B8"
                />
              </View>

              {/* Email */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Email</Text>
                <TextInput
                  style={styles.textInput}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Nhập địa chỉ email"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              {/* Số điện thoại */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Số điện thoại</Text>
                <TextInput
                  style={styles.textInput}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Nhập số điện thoại"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                />
              </View>

              {/* Ngày nhận lương (1-31) */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Ngày nhận lương hàng tháng (1 - 31)</Text>
                <TextInput
                  style={styles.textInput}
                  value={salaryDayStr}
                  onChangeText={(t) => setSalaryDayStr(t.replace(/[^0-9]/g, ''))}
                  placeholder="VD: 5, 10, 25..."
                  placeholderTextColor="#94A3B8"
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>

              {/* Ngày bắt đầu tuần */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Ngày bắt đầu tuần</Text>
                <View style={styles.weekToggleRow}>
                  <TouchableOpacity
                    style={[
                      styles.weekOptionBtn,
                      startOfWeek === 'monday' && styles.weekOptionBtnActive,
                    ]}
                    onPress={() => setStartOfWeek('monday')}
                  >
                    <Text
                      style={[
                        styles.weekOptionText,
                        startOfWeek === 'monday' && styles.weekOptionTextActive,
                      ]}
                    >
                      Thứ Hai
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.weekOptionBtn,
                      startOfWeek === 'sunday' && styles.weekOptionBtnActive,
                    ]}
                    onPress={() => setStartOfWeek('sunday')}
                  >
                    <Text
                      style={[
                        styles.weekOptionText,
                        startOfWeek === 'sunday' && styles.weekOptionTextActive,
                      ]}
                    >
                      Chủ Nhật
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.inputFootnote}>
                * Thông tin bắt buộc. Email và số điện thoại hiện chưa được cập nhật.
              </Text>
            </View>

            {/* Nút Lưu thay đổi */}
            <TouchableOpacity
              style={[styles.saveBtn, isSaving && { opacity: 0.7 }]}
              onPress={handleSaveProfile}
              disabled={isSaving}
              activeOpacity={0.8}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Check size={18} color="#FFFFFF" strokeWidth={3} />
                  <Text style={styles.saveBtnText}>Lưu thay đổi</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Link Hủy */}
            <TouchableOpacity
              style={styles.cancelLink}
              onPress={() => setIsEditing(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelLinkText}>Hủy</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* BOTTOM NAVIGATION BAR */}
      {!hideBottomBar && (
        <View style={styles.bottomNavContainer}>
          <View style={styles.bottomNavBar}>
            <TouchableOpacity
              style={styles.navItem}
              onPress={() => onNavigateToTab && onNavigateToTab('finance')}
              activeOpacity={0.7}
            >
              <View style={styles.navIconCircle}>
                <Wallet size={20} color="#64748B" />
              </View>
              <Text style={styles.navLabel}>Tài chính</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navItem}
              onPress={() => onNavigateToTab && onNavigateToTab('cash')}
              activeOpacity={0.7}
            >
              <View style={styles.navIconCircle}>
                <Plus size={20} color="#64748B" />
              </View>
              <Text style={styles.navLabel}>Thêm</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navItem}
              onPress={() => onNavigateToTab && onNavigateToTab('save')}
              activeOpacity={0.7}
            >
              <View style={styles.navIconCircle}>
                <Bookmark size={20} color="#64748B" />
              </View>
              <Text style={styles.navLabel}>Lưu</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navItem}
              onPress={() => onNavigateToTab && onNavigateToTab('chart')}
              activeOpacity={0.7}
            >
              <View style={styles.navIconCircle}>
                <BarChart2 size={20} color="#64748B" />
              </View>
              <Text style={styles.navLabel}>Biểu đồ</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navItem}
              onPress={() => setIsEditing(false)}
              activeOpacity={0.7}
            >
              <View style={[styles.navIconCircle, styles.navIconCircleActive]}>
                <Settings size={20} color="#0F172A" />
                {/* Blue dot indicator for Cài đặt */}
                <View style={styles.activeDot} />
              </View>
              <Text style={[styles.navLabel, styles.navLabelActive]}>Cài đặt</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      <PinSetupModal
        visible={isPinSetupOpen}
        token={token || undefined}
        onSuccess={() => {
          setIsPinSetupOpen(false);
          void loadPinStatus();
          Alert.alert('Thành công', 'Đã thiết lập mã PIN 6 số.');
        }}
        onCancel={() => setIsPinSetupOpen(false)}
      />

      <ChangePinModal
        visible={isChangePinOpen}
        token={token || undefined}
        onSuccess={() => {
          setIsChangePinOpen(false);
          void loadPinStatus();
          Alert.alert('Thành công', 'Đã đổi mã PIN thành công.');
        }}
        onCancel={() => setIsChangePinOpen(false)}
      />

      <ForgotPinModal
        visible={isForgotPinOpen}
        token={token || undefined}
        onSuccess={() => {
          setIsForgotPinOpen(false);
          void loadPinStatus();
          Alert.alert('Thành công', 'Đã khôi phục mã PIN.');
        }}
        onCancel={() => setIsForgotPinOpen(false)}
      />

      <PinInputModal
        visible={isBioPinVerifyOpen}
        title="Xác minh mã PIN"
        subtitle="Nhập mã PIN hiện tại một lần để liên kết Sinh trắc học"
        onConfirm={handleConfirmBioPin}
        onCancel={() => setIsBioPinVerifyOpen(false)}
        errorMessage={bioPinError}
        isLoading={bioPinLoading}
      />

      <ChangePasswordModal
        visible={isChangePasswordOpen}
        token={token || undefined}
        onClose={() => setIsChangePasswordOpen(false)}
        onSuccess={() => {
          setIsChangePasswordOpen(false);
          Alert.alert('Thành công', 'Đã đổi mật khẩu đăng nhập thành công!');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#BAE6FD',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 4 : 0,
  },
  scrollContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 110,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  profileHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0284C7',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 2,
  },
  profileRole: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 14,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0084FF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 16,
    width: '100%',
    justifyContent: 'center',
  },
  editBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  infoIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 1,
  },
  propRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  propLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  propValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  avatarEditCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 8,
  },
  avatarCircleSmall: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTextSmall: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0284C7',
  },
  changeAvatarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  changeAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284C7',
  },
  avatarFootnote: {
    fontSize: 11,
    color: '#64748B',
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  inputFootnote: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 14,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0084FF',
    borderRadius: 20,
    paddingVertical: 16,
    shadowColor: '#0084FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cancelLink: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  cancelLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  logoutBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    backgroundColor: '#FEE2E2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: 8,
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#DC2626',
  },
  bottomNavContainer: {
    position: 'absolute',
    bottom: 12,
    left: 20,
    right: 20,
  },
  bottomNavBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 36,
    paddingVertical: 8,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 8,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  navIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  navIconCircleActive: {
    backgroundColor: '#BAE6FD',
  },
  activeDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0284C7',
  },
  navLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  navLabelActive: {
    color: '#0284C7',
    fontWeight: '800',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  settingIconTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  settingDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 15,
  },
  separator: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  testChimeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 12,
    gap: 8,
  },
  testChimeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  avatarImageSmall: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  securityHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  pinBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pinBadgeSet: {
    backgroundColor: '#DCFCE7',
  },
  pinBadgeUnset: {
    backgroundColor: '#FEF3C7',
  },
  pinBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pinBadgeTextSet: {
    color: '#15803D',
  },
  pinBadgeTextUnset: {
    color: '#B45309',
  },
  securityActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  weekToggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  weekOptionBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  weekOptionBtnActive: {
    borderColor: '#0284C7',
    backgroundColor: '#E0F2FE',
  },
  weekOptionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  weekOptionTextActive: {
    color: '#0284C7',
    fontWeight: '800',
  },
});
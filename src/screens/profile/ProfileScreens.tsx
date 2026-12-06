import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, LayoutGrid, LogOut } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TactileToggleSwitch } from '../../components/TactileToggleSwitch';
import { COLORS, getInitials, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';

export const ProfileScreen: React.FC = () => {
  const s = useFinanceStore();
  const { user, customStk, faceIdEnabled, twoFactorEnabled, setFaceIdEnabled, setTwoFactorEnabled, logout } =
    useAuthStore();
  const insets = useSafeAreaInsets();

  const userName = user?.username || 'Nguyễn Liên';
  const userEmail = user?.email || 'lien.nguyen@financeflow.vn';
  const userPhone = user?.phone || '0908 886 688';

  const handleLogout = async () => {
    await logout();
    s.setActiveScreen('01_welcome');
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('05_home')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Hồ sơ & Bảo mật</Text>
        <Pressable onPress={() => s.setActiveScreen('23_profile_edit')}>
          <Text style={styles.editLink}>Sửa</Text>
        </Pressable>
      </View>

      <View style={styles.whiteSheet}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 20 }}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(userName)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{userName}</Text>
              <Text style={styles.userEmail}>{userEmail}</Text>
              <View style={styles.stkPill}>
                <Text style={styles.stkText}>STK: {customStk}</Text>
              </View>
            </View>
          </View>

          <View style={styles.table}>
            <View style={styles.tableRow}>
              <Text style={styles.rowLabel}>Số điện thoại</Text>
              <Text style={styles.rowValue}>{userPhone}</Text>
            </View>
            <View style={[styles.tableRow, styles.hairlineTop]}>
              <Text style={styles.rowLabel}>Đăng nhập bằng FaceID</Text>
              <TactileToggleSwitch
                checked={faceIdEnabled}
                onChange={() => setFaceIdEnabled(!faceIdEnabled)}
                label="Đăng nhập bằng FaceID"
              />
            </View>
            <View style={[styles.tableRow, styles.hairlineTop]}>
              <Text style={styles.rowLabel}>Xác thực 2 lớp (2FA OTP)</Text>
              <TactileToggleSwitch
                checked={twoFactorEnabled}
                onChange={() => setTwoFactorEnabled(!twoFactorEnabled)}
                label="Xác thực 2 lớp"
              />
            </View>
            <View style={[styles.tableRow, styles.hairlineTop]}>
              <Text style={styles.rowLabel}>Hiệu ứng đổ bóng thẻ</Text>
              <TactileToggleSwitch
                checked={s.elevated}
                onChange={() => s.setField('elevated', !s.elevated)}
                label="Hiệu ứng đổ bóng thẻ"
              />
            </View>
          </View>

          <Pressable
            onPress={() => s.setField('showFlowMapModal', true)}
            style={styles.flowMapBtn}
          >
            <LayoutGrid size={15} color={COLORS.plumAccent} />
            <Text style={styles.flowMapBtnText}>Mở bản đồ 27 màn hình (UI Map)</Text>
          </Pressable>
        </ScrollView>

        <Pressable onPress={() => void handleLogout()} style={styles.logoutBtn}>
          <LogOut size={15} color={COLORS.red} />
          <Text style={styles.logoutText}>Đăng xuất tài khoản</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const ProfileEditScreen: React.FC = () => {
  const s = useFinanceStore();
  const { user, token, setUser } = useAuthStore();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState(user?.username || 'Nguyễn Liên');
  const [email, setEmail] = useState(user?.email || 'lien.nguyen@financeflow.vn');
  const [phone, setPhone] = useState(user?.phone || '0908 886 688');

  const handleSave = async () => {
    if (user) {
      await setUser({ ...user, username: name.trim(), email: email.trim(), phone: phone.trim() }, token);
    }
    s.setActiveScreen('22_profile');
    s.triggerSuccessPopup({
      badge: 'Cập nhật hồ sơ',
      tagLeft: '#TàiKhoản',
      tagRight: '#ĐãLưu',
      title: 'Đã lưu thông tin cá nhân!',
      detail: `${name} • ${phone}`,
    });
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('22_profile')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Chỉnh sửa hồ sơ</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <View style={{ gap: 16 }}>
          <View>
            <Text style={styles.inputLabel}>Họ và tên hiển thị</Text>
            <TextInput value={name} onChangeText={setName} style={styles.softInput} />
          </View>
          <View>
            <Text style={styles.inputLabel}>Email liên kết</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.softInput}
            />
          </View>
          <View>
            <Text style={styles.inputLabel}>Số điện thoại OTP</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              style={styles.softInput}
            />
          </View>
        </View>

        <Pressable
          onPress={() => void handleSave()}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Lưu thông tin</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  headerRow: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  whiteBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  editLink: { fontSize: 12, fontWeight: '600', color: COLORS.plumAccent },
  whiteSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: 8,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 104,
    justifyContent: 'space-between',
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 17, fontWeight: '700', color: COLORS.white },
  userName: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  userEmail: { fontSize: 12, color: COLORS.textMuted },
  stkPill: {
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: COLORS.bgPill,
  },
  stkText: { fontSize: 10.5, fontWeight: '700', color: COLORS.plumAccent },
  table: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.bgBorder },
  tableRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  rowLabel: { fontSize: 13, color: COLORS.textSecondary },
  rowValue: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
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
  inputLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted, marginBottom: 6 },
  softInput: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: COLORS.bgSoft,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '600', color: COLORS.white },
});

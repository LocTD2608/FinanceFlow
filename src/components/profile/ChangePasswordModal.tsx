import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Eye, EyeOff, Lock } from 'lucide-react-native';
import { authApi } from '../../api/auth';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';
import { TactilePressable } from '../Motion';
import { ModalSheetFrame, TactileButton } from '../ui/Primitives';

interface Props {
  visible: boolean;
  token?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ChangePasswordModal({ visible, token, onClose, onSuccess }: Props) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (visible) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg('');
      setLoading(false);
    }
  }, [visible]);

  const handleSubmit = async () => {
    setErrorMsg('');
    if (!currentPassword) {
      setErrorMsg('Vui lòng nhập mật khẩu hiện tại.');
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
    const res = await authApi.changePassword(token, {
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setLoading(false);

    if (res.success) {
      onSuccess();
    } else {
      setErrorMsg(res.message || 'Không thể đổi mật khẩu.');
    }
  };

  return (
    <ModalSheetFrame
      visible={visible}
      title="Đổi mật khẩu đăng nhập"
      onClose={onClose}
    >
      <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
        <View style={styles.badgeRow}>
          <View style={styles.badge}>
            <Lock size={14} color={COLORS.plumAccent} />
            <Text style={styles.badgeText}>Bảo mật tài khoản</Text>
          </View>
        </View>

        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Mật khẩu hiện tại"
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
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="Mật khẩu mới (>= 6 ký tự)"
          placeholderTextColor={COLORS.placeholder}
          secureTextEntry={!showPw}
        />

        <TextInput
          style={styles.plainInput}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Xác nhận mật khẩu mới"
          placeholderTextColor={COLORS.placeholder}
          secureTextEntry={!showPw}
        />

        {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

        <View style={styles.submitWrap}>
          <TactileButton
            label="Lưu mật khẩu mới"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            disabled={loading}
            onPress={handleSubmit}
          />
        </View>
      </ScrollView>
    </ModalSheetFrame>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    marginBottom: SPACING.md,
  },
  badge: {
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
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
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
  submitWrap: {
    marginTop: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
});

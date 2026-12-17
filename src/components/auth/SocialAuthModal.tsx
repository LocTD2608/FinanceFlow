import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { SocialLoginPayload } from '../../api/auth';
import { TactilePressable } from '../Motion';
import { ModalSheetFrame, TactileButton } from '../ui/Primitives';
import { GoogleIcon, AppleIcon, FacebookIcon } from './SocialIcons';
import { startGoogleOAuthFlow } from '../../utils/googleAuth';

interface Props {
  visible: boolean;
  provider: 'google' | 'apple' | 'facebook' | null;
  loading: boolean;
  onClose: () => void;
  onSelectAccount: (payload: SocialLoginPayload) => void;
}

export function SocialAuthModal({ visible, provider, loading, onClose, onSelectAccount }: Props) {
  const [customMode, setCustomMode] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [validationError, setValidationError] = useState('');
  const [realOAuthLoading, setRealOAuthLoading] = useState(false);
  const [oauthError, setOauthError] = useState('');

  if (!provider) return null;

  const getProviderInfo = () => {
    switch (provider) {
      case 'google':
        return {
          title: 'Đăng nhập bằng Google',
          sub: 'Google Identity Services (OAuth 2.0)',
          color: COLORS.brandGoogle,
          icon: <GoogleIcon size={24} />,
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
          samples: [
            {
              name: 'Trần Thị Mai',
              email: 'tran.thi.mai@icloud.com',
              avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&q=80',
              oauthId: 'apple_sub_9928172635',
            },
            {
              name: 'Apple User (Ẩn email)',
              email: 'user.private89f@privaterelay.appleid.com',
              avatar: null,
              oauthId: 'apple_sub_privaterelay_89f',
            },
          ],
        };
      case 'facebook':
        return {
          title: 'Đăng nhập bằng Facebook',
          sub: 'Meta Login for Developers',
          color: COLORS.brandFacebook,
          icon: <FacebookIcon size={24} color={COLORS.white} />,
          samples: [
            {
              name: 'Lê Hoàng Long',
              email: 'long.le.fb@facebook.com',
              avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&q=80',
              oauthId: 'fb_id_8172635489',
            },
            {
              name: 'Phạm Thu Thảo',
              email: 'thao.pham.fb@facebook.com',
              avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&q=80',
              oauthId: 'fb_id_9988776655',
            },
          ],
        };
    }
  };

  const info = getProviderInfo();

  const handleRealGoogleLogin = async () => {
    setOauthError('');
    setRealOAuthLoading(true);
    try {
      const payload = await startGoogleOAuthFlow();
      onSelectAccount(payload);
    } catch (err: any) {
      setOauthError(err.message || 'Không thể đăng nhập tài khoản Google.');
    } finally {
      setRealOAuthLoading(false);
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

  return (
    <ModalSheetFrame
      visible={visible}
      title={info.title}
      subtitle={info.sub}
      onClose={onClose}
      footer={
        <TactileButton
          label="Hủy bỏ"
          variant="secondary"
          size="md"
          fullWidth
          disabled={loading || realOAuthLoading}
          onPress={onClose}
        />
      }
    >
      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
        {/* Provider Identity Badge */}
        <View style={[styles.headerBadge, { backgroundColor: info.color }]}>
          {info.icon}
          <Text style={styles.headerBadgeText}>{info.title}</Text>
        </View>

        {/* Nút đăng nhập thật với Google nếu trên Web */}
        {provider === 'google' && Platform.OS === 'web' && (
          <View style={styles.realOAuthContainer}>
            <TactilePressable
              style={[styles.realGoogleBtn, SHADOWS.glassOrb]}
              onPress={handleRealGoogleLogin}
              disabled={realOAuthLoading || loading}
              accessibilityRole="button"
              accessibilityLabel="Đăng nhập tài khoản Google thật"
            >
              {realOAuthLoading ? (
                <View style={styles.realOAuthLoadingRow}>
                  <ActivityIndicator size="small" color={COLORS.textPrimary} />
                  <Text style={styles.realGoogleBtnText}>Đang kết nối Google...</Text>
                </View>
              ) : (
                <>
                  <GoogleIcon size={20} />
                  <Text style={styles.realGoogleBtnText}>Đăng nhập tài khoản Google thật</Text>
                </>
              )}
            </TactilePressable>
            {oauthError ? (
              <View style={styles.errorNoticeBox}>
                <Text style={styles.errorNoticeText}>⚠️ {oauthError}</Text>
                <Text style={styles.errorNoticeSub}>
                  Gợi ý: Hãy đảm bảo email của bạn đã được thêm vào mục &quot;Người dùng thử nghiệm&quot; trên Google Cloud Console.
                </Text>
              </View>
            ) : null}
          </View>
        )}

        <Text style={styles.note}>
          ⚡ Hoặc chọn tài khoản mẫu đại diện để kiểm thử nhanh vào Cloud MongoDB:
        </Text>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.plumAccent} />
            <Text style={styles.loadingText}>Đang xác thực với {info.title}...</Text>
          </View>
        ) : customMode ? (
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
                label="Đăng nhập ngay"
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
              accessibilityRole="button"
              accessibilityLabel="Quay lại danh sách mẫu"
            >
              <Text style={styles.textBtnTitle}>← Quay lại danh sách mẫu</Text>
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
                accessibilityRole="button"
                accessibilityLabel={`Đăng nhập ${acc.name}`}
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
              accessibilityRole="button"
              accessibilityLabel="Nhập tài khoản tùy chỉnh khác"
            >
              <Text style={styles.customToggleText}>✏️ Nhập tài khoản tùy chỉnh khác...</Text>
            </TactilePressable>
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
  realGoogleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1.5,
    borderColor: COLORS.brandGoogle,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    gap: SPACING.sm,
  },
  realOAuthLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  realGoogleBtnText: {
    color: COLORS.textPrimary,
    fontSize: 14,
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
    fontSize: 12,
    fontWeight: '600',
  },
  errorNoticeSub: {
    color: COLORS.red,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  note: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md,
    lineHeight: 17,
    backgroundColor: COLORS.bgChip,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  loadingBox: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: SPACING.md,
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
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
    fontSize: 13,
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

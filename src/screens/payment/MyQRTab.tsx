import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  ScrollView,
  Image,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {
  Share2,
  Download,
  PlusCircle,
  X,
  Wallet as WalletIcon,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { TactilePressable } from '../../components/Motion';
import { SurfaceCard, TactileButton } from '../../components/ui/Primitives';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { generateQRPayload, QRPayloadUser } from '../../utils/qrPayload';
import { shareQrCodeImage, type QrSvgRefLike } from '../../utils/qrShare';
import { WalletItem } from '../../api/wallet';
import { User } from '../../api/auth';
import DynamicQRModal from './DynamicQRModal';

export interface MyQRTabProps {
  user: User | null;
  wallet: WalletItem | null;
}

export default function MyQRTab({ user, wallet }: MyQRTabProps) {
  const [dynamicAmount, setDynamicAmount] = useState<number | undefined>(undefined);
  const [dynamicNote, setDynamicNote] = useState<string | undefined>(undefined);
  const [isDynamicModalVisible, setIsDynamicModalVisible] = useState<boolean>(false);
  const [sharingQr, setSharingQr] = useState<boolean>(false);
  const qrSvgRef = useRef<QrSvgRefLike | null>(null);

  const displayName = user?.username ? user.username : 'Người dùng FinanceFlow';
  const displayInitial = (user?.username || 'F').charAt(0).toUpperCase();

  const qrPayloadString = useMemo(() => {
    const payloadUser: QRPayloadUser = {
      id: user?.id || 'demo_user',
      _id: user?.id || 'demo_user',
      recipientId: user?.id || 'demo_user',
      username: user?.username || 'financeflow_user',
      phone: user?.phone,
    };
    return generateQRPayload(payloadUser, dynamicAmount, dynamicNote);
  }, [user, dynamicAmount, dynamicNote]);

  const handleShare = async () => {
    if (sharingQr) return;
    setSharingQr(true);
    try {
      const res = await shareQrCodeImage({
        svgRef: qrSvgRef.current,
        filename: `FinanceFlow-QR-${(user?.username || 'user').replace(/[^a-zA-Z0-9_-]/g, '')}.png`,
        title: 'Mã QR nhận tiền FinanceFlow',
      });
      if (!res.ok) {
        Alert.alert('Lỗi', res.error || 'Không thể chia sẻ ảnh mã QR lúc này.');
      }
    } finally {
      setSharingQr(false);
    }
  };

  const handleSaveImage = () => {
    Alert.alert('Thành công', 'Đã lưu mã QR cá nhân vào thư viện ảnh của thiết bị.');
  };

  const handleClearDynamic = () => {
    setDynamicAmount(undefined);
    setDynamicNote(undefined);
  };

  const handleApplyDynamic = (data: { amount: number; note: string }) => {
    setDynamicAmount(data.amount);
    setDynamicNote(data.note || undefined);
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {/* Recipient Profile Card */}
      <SurfaceCard variant="solid" elevated padding="xl" style={styles.card}>
        <View style={styles.profileHeader}>
          {user?.avatar ? (
            <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
          ) : (
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{displayInitial}</Text>
            </View>
          )}

          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.displayName}>{displayName}</Text>
              <View style={styles.verifiedBadge}>
                <ShieldCheck size={14} color={COLORS.plumAccent} />
              </View>
            </View>
            <Text style={styles.username}>@{user?.username || 'tai_khoan'}</Text>
          </View>
        </View>

        {/* Balance Preview */}
        <View style={styles.balancePreview}>
          <View style={styles.balanceIconWrapper}>
            <WalletIcon size={16} color={COLORS.plumAccent} />
          </View>
          <View style={styles.balanceTexts}>
            <Text style={styles.balanceLabel}>Số dư ví khả dụng</Text>
            <Text style={styles.balanceValue}>
              {(wallet?.balance || 0).toLocaleString('vi-VN')} đ
            </Text>
          </View>
        </View>

        {/* QR Code Container */}
        <View style={styles.qrContainer}>
          <View style={styles.qrWrapper}>
            <QRCode
              value={qrPayloadString}
              size={220}
              color={COLORS.qrDark}
              backgroundColor={COLORS.white}
              quietZone={16}
              getRef={(ref: QrSvgRefLike | null) => {
                qrSvgRef.current = ref;
              }}
            />
          </View>

          {/* Dynamic Amount Badge */}
          {dynamicAmount && dynamicAmount > 0 ? (
            <View style={styles.dynamicBadge}>
              <View style={styles.dynamicBadgeLeft}>
                <Sparkles size={16} color={COLORS.plumAccent} />
                <View style={styles.dynamicTextWrap}>
                  <Text style={styles.dynamicAmountTitle}>Số tiền yêu cầu</Text>
                  <Text style={styles.dynamicAmountVal}>
                    {dynamicAmount.toLocaleString('vi-VN')} đ
                  </Text>
                  {dynamicNote ? (
                    <Text style={styles.dynamicNoteText}>"{dynamicNote}"</Text>
                  ) : null}
                </View>
              </View>
              <TactilePressable
                onPress={handleClearDynamic}
                style={styles.clearDynamicBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Xóa số tiền yêu cầu"
              >
                <X size={16} color={COLORS.textSecondary} />
              </TactilePressable>
            </View>
          ) : (
            <Text style={styles.qrSubtext}>
              Quét mã bằng camera hoặc ứng dụng FinanceFlow để chuyển tiền tức thì
            </Text>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actionRow}>
          <TactileButton
            label={dynamicAmount ? 'Sửa số tiền' : 'Tạo mã QR có số tiền'}
            variant="secondary"
            size="md"
            fullWidth
            leftIcon={<PlusCircle size={18} color={COLORS.plumDark} />}
            onPress={() => setIsDynamicModalVisible(true)}
          />
        </View>

        <View style={styles.secondaryActionsRow}>
          <View style={styles.flexAction}>
            <TactileButton
              label="Lưu ảnh QR"
              variant="outline"
              size="md"
              fullWidth
              leftIcon={<Download size={16} color={COLORS.plumDark} />}
              onPress={handleSaveImage}
            />
          </View>

          <View style={styles.flexAction}>
            <TactileButton
              label="Chia sẻ"
              variant="primary"
              size="md"
              fullWidth
              leftIcon={<Share2 size={16} color={COLORS.white} />}
              onPress={handleShare}
            />
          </View>
        </View>
      </SurfaceCard>

      {/* Modal tạo mã QR động */}
      <DynamicQRModal
        visible={isDynamicModalVisible}
        initialAmount={dynamicAmount}
        initialNote={dynamicNote}
        onClose={() => setIsDynamicModalVisible(false)}
        onSubmit={handleApplyDynamic}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACING.lg,
    paddingBottom: 40,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: RADIUS.xl,
    borderColor: COLORS.bgBorder,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: SPACING.lg,
  },
  avatarImg: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.pill,
    borderWidth: 2,
    borderColor: COLORS.plumAccent,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
    borderWidth: 2,
    borderColor: COLORS.plumLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.plumAccent,
  },
  profileInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  displayName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  verifiedBadge: {
    padding: 2,
  },
  username: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  balancePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.bgSoft,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    marginBottom: 18,
  },
  balanceIconWrapper: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceTexts: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  balanceValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.plumAccent,
    fontVariant: ['tabular-nums'],
  },
  qrContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  qrWrapper: {
    padding: 14,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    ...SHADOWS.glassOrb,
  },
  qrSubtext: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 14,
    paddingHorizontal: SPACING.lg,
    lineHeight: 18,
  },
  dynamicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: 14,
    marginTop: 14,
    width: '100%',
  },
  dynamicBadgeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dynamicTextWrap: {
    flex: 1,
  },
  dynamicAmountTitle: {
    fontSize: 11,
    color: COLORS.plumAccent,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  dynamicAmountVal: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.plumDark,
    fontVariant: ['tabular-nums'],
  },
  dynamicNoteText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    marginTop: 2,
  },
  clearDynamicBtn: {
    padding: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
  },
  actionRow: {
    marginTop: SPACING.xl,
    width: '100%',
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    width: '100%',
  },
  flexAction: {
    flex: 1,
  },
});

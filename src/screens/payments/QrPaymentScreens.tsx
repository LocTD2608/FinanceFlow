import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import QRCode from 'react-native-qrcode-svg';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Camera,
  Image as ImageIcon,
  KeyRound,
  Landmark,
  Mail,
  QrCode,
  Share2,
  X,
  Zap,
  ZapOff,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { paymentApi } from '../../api/payment';
import { securityApi } from '../../api/security';
import ForgotPinModal from '../../components/ForgotPinModal';
import { KeyboardScreenRoot, scheduleScrollTo } from '../../components/KeyboardScreenRoot';
import { MoneyFigure } from '../../components/MoneyFigure';
import { TactilePressable } from '../../components/Motion';
import { NumericKeypad, PinDots } from '../../components/PinInputModal';
import PinSetupModal from '../../components/PinSetupModal';
import { AnimatedSegmentedTabs } from '../../components/ui/AnimatedSegmentedTabs';
import { SurfaceCard, TactileButton } from '../../components/ui/Primitives';
import { AURORA_PALETTE, COLORS, fmtVND, RADIUS, resolveIcon, SHADOWS, SPACING } from '../../constants/theme';
import {
  buildPaymentCategoryOptions,
  normalizePaymentCategoryName,
} from '../../utils/paymentCategories';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import { decodeQrFromImageUri } from '../../utils/qrImageDecoder';
import { generateQRPayload } from '../../utils/qrPayload';
import { shareQrCodeImage, type QrSvgRefLike } from '../../utils/qrShare';
import { useKeyboardInset } from '../../utils/useKeyboardInset';
import DynamicQRModal from '../payment/DynamicQRModal';

export const QrScanScreen: React.FC = () => {
  const s = useFinanceStore();
  const user = useAuthStore((st) => st.user);
  const customStk = useAuthStore((st) => st.customStk);
  const insets = useSafeAreaInsets();
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();

  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [scanLocked, setScanLocked] = useState(false);
  const [decodingImage, setDecodingImage] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [scanError, setScanError] = useState('');
  const [scanMode, setScanMode] = useState<'scan' | 'my_qr'>('scan');
  const [myQrBankId, setMyQrBankId] = useState<string>('');
  const [dynamicAmount, setDynamicAmount] = useState<number>(0);
  const [dynamicNote, setDynamicNote] = useState<string>('');
  const [showDynamicModal, setShowDynamicModal] = useState<boolean>(false);
  const [sharingQr, setSharingQr] = useState<boolean>(false);
  const qrSvgRef = useRef<QrSvgRefLike | null>(null);

  const selectedMyBank = useMemo(() => {
    const preferredId = myQrBankId || s.selectedBankWalletId || '';
    return (
      s.bankWallets.find((w) => String(w._id || w.id) === preferredId) || s.bankWallets[0] || null
    );
  }, [myQrBankId, s.selectedBankWalletId, s.bankWallets]);

  const myQrPayload = useMemo(
    () =>
      generateQRPayload(
        {
          id: user?.id || 'local_user',
          _id: user?.id || 'local_user',
          recipientId: user?.id || 'local_user',
          username: user?.username || 'financeflow_user',
          nickname: user?.username || 'Người dùng FinanceFlow',
          phone: user?.phone,
          recipientWalletId: selectedMyBank ? String(selectedMyBank._id || selectedMyBank.id) : undefined,
          bankName: selectedMyBank?.name || undefined,
        },
        dynamicAmount > 0 ? dynamicAmount : undefined,
        dynamicNote.trim() || undefined
      ),
    [user, selectedMyBank, dynamicAmount, dynamicNote]
  );

  const processRawQr = async (rawData: string) => {
    if (scanLocked) return;
    setScanLocked(true);
    setScanError('');
    try {
      const res = await s.handleScannedQrPayload(rawData);
      if (!res.valid) {
        setScanError(res.message || 'Mã QR không hợp lệ.');
        setScanLocked(false);
      }
    } catch {
      setScanError('Không thể xử lý dữ liệu mã QR này.');
      setScanLocked(false);
    }
  };

  const handlePickQrFromGallery = async () => {
    setScanError('');
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setScanError('Vui lòng cấp quyền thư viện ảnh để quét mã QR từ ảnh.');
          return;
        }
      }

      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (picked.canceled || !picked.assets?.length) return;

      setDecodingImage(true);
      setScanLocked(false);
      const rawQr = await decodeQrFromImageUri(picked.assets[0].uri, scanFromURLAsync);
      if (rawQr) {
        await processRawQr(rawQr);
      } else {
        setScanError('Không phát hiện mã QR trong ảnh đã chọn. Hãy chọn ảnh rõ nét hơn.');
      }
    } catch {
      setScanError('Không thể đọc ảnh từ thư viện lúc này.');
    } finally {
      setDecodingImage(false);
    }
  };

  return (
    <KeyboardScreenRoot
      keyboardHeight={keyboardHeight}
      style={[styles.darkRoot, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('05_home')}
          style={styles.darkBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại Trang chủ"
        >
          <ArrowLeft size={17} color={COLORS.white} />
        </TactilePressable>
        <Text style={styles.darkHeaderTitle}>
          {scanMode === 'scan' ? 'Quét mã QR' : 'Mã QR của tôi'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.modeSwitchWrap}>
        <AnimatedSegmentedTabs
          options={[
            { key: 'scan', label: 'Quét mã QR' },
            { key: 'my_qr', label: 'QR của tôi' },
          ]}
          value={scanMode}
          onChange={(mode) => {
            setScanError('');
            setScanMode(mode);
          }}
          variant="dark"
        />
      </View>

      {scanMode === 'scan' ? (
        <View style={[styles.scanCenter, keyboardVisible && { paddingBottom: 12, gap: 10 }]}>
          <View style={[styles.cameraCard, keyboardVisible && { height: 140 }]}>
            {!permission?.granted ? (
              <View style={styles.permissionBox}>
                <Camera size={34} color={AURORA_PALETTE.blobs.lilacPearl} />
                <Text style={styles.permissionTitle}>Cấp quyền Camera để quét QR</Text>
                <Text style={styles.permissionSub}>
                  Hoặc chọn ảnh chứa mã QR từ thư viện thiết bị ở bên dưới
                </Text>
                <TactilePressable
                  onPress={requestPermission}
                  style={styles.grantBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Cho phép Camera"
                >
                  <Text style={styles.grantBtnText}>Cho phép Camera</Text>
                </TactilePressable>
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  enableTorch={torchOn}
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={(event) => {
                    if (!scanLocked && event.data) {
                      void processRawQr(event.data);
                    }
                  }}
                />
                <View style={styles.cameraOverlay}>
                  <View style={styles.cutoutBox}>
                    <View style={[styles.corner, styles.cTL]} />
                    <View style={[styles.corner, styles.cTR]} />
                    <View style={[styles.corner, styles.cBL]} />
                    <View style={[styles.corner, styles.cBR]} />
                  </View>
                  <Text style={styles.scanHint}>Đưa mã QR FinanceFlow hoặc VietQR vào khung</Text>
                </View>
              </View>
            )}
          </View>

          {/* Thanh công cụ: Đèn Flash, Chọn Ảnh Thư Viện, Mã QR của tôi */}
          <View style={styles.toolsRow}>
            {permission?.granted && (
              <TactilePressable
                onPress={() => setTorchOn((v) => !v)}
                style={[styles.toolPill, torchOn && styles.toolPillActive]}
                accessibilityRole="button"
                accessibilityLabel={torchOn ? 'Tắt đèn' : 'Đèn Flash'}
              >
                {torchOn ? (
                  <Zap size={15} color={COLORS.plumDark} />
                ) : (
                  <ZapOff size={15} color={COLORS.white} />
                )}
                <Text style={[styles.toolPillText, torchOn && { color: COLORS.plumDark }]}>
                  {torchOn ? 'Tắt đèn' : 'Đèn Flash'}
                </Text>
              </TactilePressable>
            )}

            <TactilePressable
              onPress={() => void handlePickQrFromGallery()}
              disabled={decodingImage}
              style={styles.toolPill}
              accessibilityRole="button"
              accessibilityLabel="Chọn ảnh QR"
            >
              {decodingImage ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <ImageIcon size={15} color={COLORS.white} />
              )}
              <Text style={styles.toolPillText}>Chọn ảnh QR</Text>
            </TactilePressable>

            <TactilePressable
              onPress={() => setScanMode('my_qr')}
              style={styles.toolPill}
              accessibilityRole="button"
              accessibilityLabel="Mã QR của tôi"
            >
              <QrCode size={15} color={COLORS.white} />
              <Text style={styles.toolPillText}>Mã QR của tôi</Text>
            </TactilePressable>
          </View>

          {!!scanError && <Text style={styles.scanErrorText}>{scanError}</Text>}

          {/* Nhập nhanh STK / Username hoặc dán chuỗi QR */}
          <View style={styles.manualBox}>
            <TextInput
              value={manualInput}
              onChangeText={setManualInput}
              placeholder="Nhập nhanh STK, SĐT, @username hoặc dán QR..."
              placeholderTextColor="rgba(255,255,255,0.5)"
              autoCapitalize="none"
              returnKeyType="go"
              onSubmitEditing={() => {
                if (manualInput.trim()) {
                  setScanLocked(false);
                  void processRawQr(manualInput.trim());
                }
              }}
              style={styles.manualInput}
            />
            <TactilePressable
              onPress={() => {
                if (manualInput.trim()) {
                  setScanLocked(false);
                  void processRawQr(manualInput.trim());
                }
              }}
              style={styles.manualGoBtn}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Xử lý mã vừa nhập"
            >
              <ArrowRight size={16} color={COLORS.plumDark} />
            </TactilePressable>
          </View>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.myQrScroll}
        >
          <SurfaceCard variant="solid" elevated padding="xl" style={styles.myQrCard}>
            <Text style={styles.myQrTitle}>Mã QR nhận tiền của tôi</Text>
            <Text style={styles.myQrUser}>{user?.username || 'Người dùng FinanceFlow'}</Text>
            <Text style={styles.myQrStk}>
              STK định danh: {customStk || 'Chưa gắn STK'}
              {selectedMyBank ? ` • ${selectedMyBank.name}` : ''}
            </Text>

            {s.bankWallets.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.myQrWalletRow}
                style={styles.myQrWalletScroll}
              >
                {s.bankWallets.map((bw) => {
                  const bwId = String(bw._id || bw.id || '');
                  const active =
                    selectedMyBank && String(selectedMyBank._id || selectedMyBank.id) === bwId;
                  return (
                    <TactilePressable
                      key={bwId}
                      onPress={() => setMyQrBankId(bwId)}
                      style={[styles.walletChip, active && styles.walletChipActive]}
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn ví ${bw.name}`}
                    >
                      <Landmark size={12} color={active ? COLORS.white : COLORS.plumAccent} />
                      <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                        {bw.name}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={styles.noBankWarn}>
                Bạn chưa mở Ví ngân hàng để nhận chuyển khoản qua QR.
              </Text>
            )}

            <View style={styles.qrSvgWrap}>
              <QRCode
                value={myQrPayload}
                size={196}
                quietZone={16}
                color={COLORS.qrDark}
                backgroundColor={COLORS.white}
                getRef={(ref: QrSvgRefLike | null) => {
                  qrSvgRef.current = ref;
                }}
              />
            </View>

            {dynamicAmount > 0 && (
              <View style={styles.dynamicPill}>
                <Text style={styles.dynamicPillText} numberOfLines={2}>
                  {`Yêu cầu: ${fmtVND(dynamicAmount)} ₫`}
                  {dynamicNote.trim() ? ` • ${dynamicNote.trim()}` : ''}
                </Text>
                <TactilePressable
                  onPress={() => {
                    setDynamicAmount(0);
                    setDynamicNote('');
                  }}
                  style={styles.dynamicClearBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Xóa số tiền QR động"
                >
                  <X size={13} color={COLORS.plumAccent} />
                </TactilePressable>
              </View>
            )}

            <TactileButton
              label="Nhập số tiền & lời nhắn"
              variant="secondary"
              size="md"
              fullWidth
              leftIcon={<Banknote size={15} color={COLORS.plumAccent} />}
              onPress={() => setShowDynamicModal(true)}
            />

            <TactileButton
              label="Chia sẻ mã QR"
              variant="primary"
              size="md"
              fullWidth
              loading={sharingQr}
              disabled={sharingQr}
              leftIcon={<Share2 size={15} color={COLORS.white} />}
              onPress={() => {
                if (sharingQr) return;
                setSharingQr(true);
                void shareQrCodeImage({
                  svgRef: qrSvgRef.current,
                  filename: `FinanceFlow-QR-${(customStk || user?.username || 'user').replace(/[^a-zA-Z0-9_-]/g, '')}.png`,
                  title: 'Mã QR nhận tiền FinanceFlow',
                })
                  .then((res) => {
                    if (!res.ok) {
                      s.setField('validationPopup', {
                        title: 'Không thể chia sẻ ảnh QR',
                        message: res.error || 'Vui lòng thử lại sau.',
                      });
                    }
                  })
                  .finally(() => {
                    setSharingQr(false);
                  });
              }}
            />
          </SurfaceCard>
        </ScrollView>
      )}

      <DynamicQRModal
        visible={showDynamicModal}
        initialAmount={dynamicAmount}
        initialNote={dynamicNote}
        onClose={() => setShowDynamicModal(false)}
        onSubmit={({ amount, note }) => {
          setDynamicAmount(amount);
          setDynamicNote(note);
        }}
      />
    </KeyboardScreenRoot>
  );
};

export const QrAmountScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const categoryOptions = useMemo(
    () => buildPaymentCategoryOptions(s.expenseCategories, s.budgets),
    [s.expenseCategories, s.budgets]
  );

  const activeBankWallet =
    s.bankWallets.find((w) => String(w._id || w.id) === s.selectedBankWalletId) ||
    s.bankWallets[0];
  const displayBalance =
    token && s.bankWallets.length > 0
      ? Number(activeBankWallet?.balance ?? 0)
      : s.virtualBalance;

  const handleNext = () => {
    const val = parseInt(String(s.qrAmount).replace(/[^\d]/g, ''), 10) || 0;
    if (
      s.qrP2pRecipient &&
      Array.isArray(s.qrP2pRecipient.bankWallets) &&
      s.qrP2pRecipient.bankWallets.length === 0
    ) {
      s.setField('validationPopup', {
        title: 'Người nhận chưa có Ví ngân hàng',
        message: 'Người nhận chưa mở Ví ngân hàng nên chưa thể nhận chuyển khoản qua QR.',
      });
      return;
    }
    if (val <= 0) {
      setAmountError('Vui lòng nhập số tiền thanh toán QR lớn hơn 0 ₫.');
      return;
    }
    if (val > displayBalance) {
      setAmountError(`Số dư không đủ: Ví ngân hàng hiện chỉ còn ${fmtVND(displayBalance)} ₫.`);
      return;
    }
    setAmountError(null);
    s.setActiveScreen('10_qr_confirm');
  };

  return (
    <KeyboardScreenRoot
      keyboardHeight={keyboardHeight}
      style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('08_qr_scan')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại quét QR"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>Thanh toán {s.qrRail}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View
        style={[
          styles.whiteSheet,
          { paddingBottom: keyboardVisible ? 12 : Math.max(insets.bottom, 12) + 104 },
          keyboardVisible && { paddingTop: 14 },
        ]}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
        >
          <View style={{ alignItems: 'center' }}>
            <View style={styles.railBadge}>
              <Text style={styles.railBadgeText}>
                {s.qrRail} • {activeBankWallet?.name || 'Ví ngân hàng'}
              </Text>
            </View>
            <Text style={styles.merchantTitle}>{s.qrMerchant}</Text>
            <Text style={styles.balanceSub}>
              Số dư khả dụng: {fmtVND(displayBalance)} ₫
            </Text>
          </View>

          {s.qrP2pRecipient && Array.isArray(s.qrP2pRecipient.bankWallets) && (
            <View>
              <Text style={styles.sectionLabel}>Ngân hàng nhận của {s.qrMerchant}</Text>
              {s.qrP2pRecipient.bankWallets.length === 0 ? (
                <View style={styles.noBankBox}>
                  <Text style={styles.noBankText}>
                    Người nhận chưa mở Ví ngân hàng nên chưa thể nhận chuyển khoản.
                  </Text>
                </View>
              ) : s.qrP2pRecipient.bankWallets.length === 1 ? (
                <View style={styles.singleBankPill}>
                  <Landmark size={13} color={COLORS.plumAccent} />
                  <Text style={styles.singleBankText}>
                    {s.qrP2pRecipient.bankWallets[0].name}
                  </Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {s.qrP2pRecipient.bankWallets.map((rb) => {
                    const active = s.qrRecipientBankId === rb.id;
                    return (
                      <TactilePressable
                        key={rb.id}
                        onPress={() => s.setField('qrRecipientBankId', rb.id)}
                        style={[styles.walletChip, active && styles.walletChipActive]}
                        accessibilityRole="button"
                        accessibilityLabel={`Chọn ngân hàng nhận ${rb.name}`}
                      >
                        <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                        <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                          {rb.name}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          )}

          {s.bankWallets.length > 1 && (
            <View>
              <Text style={styles.sectionLabel}>Chọn Ví ngân hàng thanh toán</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {s.bankWallets.map((bw) => {
                  const bwId = String(bw._id || bw.id || '');
                  const active =
                    activeBankWallet && String(activeBankWallet._id || activeBankWallet.id) === bwId;
                  return (
                    <TactilePressable
                      key={bwId}
                      onPress={() => {
                        setAmountError(null);
                        s.setField('selectedBankWalletId', bwId);
                      }}
                      style={[styles.walletChip, active && styles.walletChipActive]}
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn ví ${bw.name}`}
                    >
                      <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                      <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                        {bw.name} ({fmtVND(bw.balance)} ₫)
                      </Text>
                    </TactilePressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <View>
            <View style={styles.amountBox}>
              <Text style={styles.amountLabel}>Số tiền thanh toán (₫)</Text>
              <TextInput
                keyboardType="numeric"
                value={s.qrAmount}
                placeholder="0"
                placeholderTextColor={COLORS.placeholder}
                onChangeText={(t) => {
                  setAmountError(null);
                  s.setField('qrAmount', t.replace(/[^\d]/g, ''));
                }}
                style={styles.amountInput}
              />
            </View>
            {!!amountError && <Text style={styles.inlineErrorText}>{amountError}</Text>}
          </View>

          {!s.qrP2pRecipient && (
            <View>
              <Text style={styles.sectionLabel}>Danh mục ngân sách</Text>
              <View style={styles.chipWrap}>
                {categoryOptions.map((cat) => {
                  const active =
                    (!!cat.id && s.qrCategoryId === cat.id) ||
                    normalizePaymentCategoryName(s.qrCategory) ===
                      normalizePaymentCategoryName(cat.name);
                  const CatIcon = resolveIcon(cat.iconKey);
                  return (
                    <TactilePressable
                      key={cat.key}
                      onPress={() => {
                        s.setField('qrCategory', cat.name);
                        s.setField('qrCategoryId', cat.id || null);
                      }}
                      style={[
                        styles.catChip,
                        cat.hasBudget && !active && styles.catChipBudgeted,
                        active && styles.catChipActive,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Danh mục ${cat.name}`}
                    >
                      <CatIcon
                        size={13}
                        color={active ? COLORS.white : cat.color || COLORS.plumAccent}
                      />
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                        {cat.name}
                      </Text>
                      {cat.hasBudget && (
                        <View
                          style={[
                            styles.budgetDot,
                            active && styles.budgetDotActive,
                          ]}
                        />
                      )}
                    </TactilePressable>
                  );
                })}
              </View>
            </View>
          )}

          <View>
            <Text style={styles.sectionLabel}>Nội dung / Ghi chú</Text>
            <TextInput
              value={s.qrNote}
              onFocus={() => scheduleScrollTo(scrollRef, 'end')}
              onChangeText={(t) => s.setField('qrNote', t)}
              placeholder="Nhập lời nhắn hoặc ghi chú hóa đơn..."
              placeholderTextColor={COLORS.placeholder}
              style={styles.noteInput}
            />
          </View>
        </ScrollView>

        <TactileButton
          label="Tiếp tục xác nhận"
          variant="primary"
          size="lg"
          fullWidth
          onPress={handleNext}
          style={s.elevated ? SHADOWS.plumCta : undefined}
        />
      </View>
    </KeyboardScreenRoot>
  );
};

export const QrConfirmScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();
  const amt = parseInt(String(s.qrAmount).replace(/[^\d]/g, ''), 10) || 0;
  const activeBankWallet =
    s.bankWallets.find((w) => String(w._id || w.id) === s.selectedBankWalletId) ||
    s.bankWallets[0];
  const sourceLabel = activeBankWallet?.name || 'Ví ngân hàng';
  const available =
    token && s.bankWallets.length > 0
      ? Number(activeBankWallet?.balance ?? 0)
      : s.virtualBalance;
  const recipientBankWallets = s.qrP2pRecipient?.bankWallets;
  const selectedRecipientBank = Array.isArray(recipientBankWallets)
    ? recipientBankWallets.find((b) => b.id === s.qrRecipientBankId) || recipientBankWallets[0]
    : null;

  const handleConfirmToPin = () => {
    if (
      s.qrP2pRecipient &&
      Array.isArray(recipientBankWallets) &&
      recipientBankWallets.length === 0
    ) {
      s.setField('validationPopup', {
        title: 'Người nhận chưa có Ví ngân hàng',
        message: 'Người nhận chưa mở Ví ngân hàng nên chưa thể nhận chuyển khoản.',
      });
      return;
    }
    if (amt <= 0) {
      s.setActiveScreen('09_qr_amount');
      return;
    }
    if (amt > available) {
      s.setField('validationPopup', {
        title: 'Số dư ví không đủ',
        message: `${sourceLabel} hiện chỉ có ${fmtVND(available)} ₫.`,
      });
      return;
    }
    s.setActiveScreen('11_qr_otp');
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('09_qr_amount')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại nhập số tiền"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>Xác nhận thanh toán QR</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={[styles.whiteSheet, { paddingBottom: Math.max(insets.bottom, 12) + 104 }]}>
        <View style={{ gap: 16 }}>
          <View style={{ alignItems: 'center', paddingVertical: 10 }}>
            <Text style={styles.amountLabel}>Tổng thanh toán {s.qrRail}</Text>
            <View style={{ marginTop: 4 }}>
              <MoneyFigure value={fmtVND(amt)} unit="₫" fontSize={28} />
            </View>
          </View>

          {s.bankWallets.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {s.bankWallets.map((bw) => {
                const bwId = String(bw._id || bw.id || '');
                const active =
                  activeBankWallet && String(activeBankWallet._id || activeBankWallet.id) === bwId;
                return (
                  <TactilePressable
                    key={bwId}
                    onPress={() => s.setField('selectedBankWalletId', bwId)}
                    style={[styles.walletChip, active && styles.walletChipActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Chọn ví ${bw.name}`}
                  >
                    <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                    <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                      {bw.name} • {fmtVND(bw.balance)} ₫
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          )}

          {s.qrP2pRecipient && Array.isArray(recipientBankWallets) && (
            <View>
              <Text style={styles.sectionLabel}>Ngân hàng nhận của {s.qrMerchant}</Text>
              {recipientBankWallets.length === 0 ? (
                <View style={styles.noBankBox}>
                  <Text style={styles.noBankText}>
                    Người nhận chưa mở Ví ngân hàng nên chưa thể nhận chuyển khoản.
                  </Text>
                </View>
              ) : recipientBankWallets.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {recipientBankWallets.map((rb) => {
                    const active = (selectedRecipientBank?.id || '') === rb.id;
                    return (
                      <TactilePressable
                        key={rb.id}
                        onPress={() => s.setField('qrRecipientBankId', rb.id)}
                        style={[styles.walletChip, active && styles.walletChipActive]}
                        accessibilityRole="button"
                        accessibilityLabel={`Chọn ngân hàng nhận ${rb.name}`}
                      >
                        <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                        <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                          {rb.name}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
          )}

          <View style={styles.detailTable}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Người thụ hưởng</Text>
              <Text style={styles.detailVal}>{s.qrMerchant}</Text>
            </View>
            {s.qrP2pRecipient && (
              <View style={[styles.detailRow, styles.hairlineTop]}>
                <Text style={styles.detailKey}>Ngân hàng nhận</Text>
                <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>
                  {selectedRecipientBank?.name || 'Ví ngân hàng'}
                </Text>
              </View>
            )}
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Phương thức</Text>
              <Text style={styles.detailVal}>{s.qrRail}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Ví nguồn</Text>
              <Text style={styles.detailVal}>{sourceLabel}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Danh mục</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>{s.qrCategory}</Text>
            </View>
            {!!s.qrNote && (
              <View style={[styles.detailRow, styles.hairlineTop]}>
                <Text style={styles.detailKey}>Nội dung</Text>
                <Text numberOfLines={1} style={[styles.detailVal, { maxWidth: 190 }]}>
                  {s.qrNote}
                </Text>
              </View>
            )}
          </View>
        </View>

        <TactileButton
          label="Nhập mã PIN thanh toán"
          variant="primary"
          size="lg"
          fullWidth
          onPress={handleConfirmToPin}
          style={s.elevated ? SHADOWS.plumCta : undefined}
        />
      </View>
    </View>
  );
};

export const QrOtpScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();
  const isP2p = Boolean(s.qrP2pRecipient);

  const [authMode, setAuthMode] = useState<'pin' | 'email_otp'>('pin');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [showForgotPin, setShowForgotPin] = useState(false);

  const [emailOtp, setEmailOtp] = useState('');
  const [emailOtpError, setEmailOtpError] = useState('');
  const [intentId, setIntentId] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [p2pEmailNotice, setP2pEmailNotice] = useState(false);

  useEffect(() => {
    setAuthMode('pin');
    setPin('');
    setPinError('');
    setEmailOtp('');
    setEmailOtpError('');
    setIntentId('');
    setMaskedEmail('');
    setDevOtp('');
    setP2pEmailNotice(false);
    if (!token) return;
    let mounted = true;
    securityApi.getPinStatus(token).then((res) => {
      if (!mounted) return;
      if (res.success && res.data) {
        if (!res.data.hasPin) {
          setShowPinSetup(true);
        } else if (res.data.isLocked) {
          setPinError(
            `Mã PIN đang tạm khóa. Vui lòng thử lại sau ${res.data.lockRemainingSeconds}s hoặc khôi phục qua OTP Email.`
          );
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [token]);

  const handleSelectAuthMode = (mode: 'pin' | 'email_otp') => {
    if (mode === 'email_otp' && isP2p) {
      setP2pEmailNotice(true);
      return;
    }
    setP2pEmailNotice(false);
    setAuthMode(mode);
    setPinError('');
    setEmailOtpError('');
  };

  const handleRequestEmailOtp = async () => {
    if (sendingOtp || submitting) return;
    setSendingOtp(true);
    setEmailOtpError('');
    setEmailOtp('');
    try {
      const res = await s.requestQrEmailOtp();
      if (!res.success || !res.intentId) {
        setEmailOtpError(res.message || 'Không thể gửi mã OTP qua Email.');
        return;
      }
      setIntentId(res.intentId);
      setMaskedEmail(res.email || '');
      setDevOtp(res.devOtp || '');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleResendEmailOtp = async () => {
    if (!token || !intentId || sendingOtp || submitting) return;
    setSendingOtp(true);
    setEmailOtpError('');
    setEmailOtp('');
    try {
      const res = await paymentApi.resendOtp(token, intentId);
      if (!res.success) {
        setEmailOtpError(res.message || 'Không thể gửi lại mã OTP lúc này.');
        return;
      }
      if (res.data?.email) setMaskedEmail(res.data.email);
      setDevOtp(res.data?.devOtp || '');
    } finally {
      setSendingOtp(false);
    }
  };

  const submitPin = async (pinCode: string) => {
    if (pinCode.length !== 6 || submitting) return;
    setSubmitting(true);
    setPinError('');
    try {
      const res = await s.submitQrPaymentWithPin(pinCode);
      if (!res.success) {
        if (res.code === 'PIN_NOT_SET') {
          setShowPinSetup(true);
          setPin('');
          return;
        }
        setPinError(res.message || 'Mã PIN không chính xác.');
        setPin('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submitEmailOtp = async (code: string) => {
    if (code.length !== 6 || submitting || !intentId) return;
    setSubmitting(true);
    setEmailOtpError('');
    try {
      const res = await s.confirmQrEmailOtp(intentId, code);
      if (!res.success) {
        setEmailOtpError(res.message || 'Mã OTP không chính xác.');
        setEmailOtp('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePressDigit = (d: string) => {
    if (authMode === 'pin') {
      if (submitting || pin.length >= 6) return;
      const next = pin + d;
      setPin(next);
      setPinError('');
      if (next.length === 6) {
        void submitPin(next);
      }
      return;
    }

    if (submitting || !intentId || emailOtp.length >= 6) return;
    const next = emailOtp + d;
    setEmailOtp(next);
    setEmailOtpError('');
    if (next.length === 6) {
      void submitEmailOtp(next);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('10_qr_confirm')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại xác nhận"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>
          {authMode === 'pin' ? 'PIN Thanh toán QR' : 'OTP Email Thanh toán QR'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View
        style={[
          styles.whiteSheet,
          { justifyContent: 'flex-start', paddingTop: 14, paddingBottom: 16 },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 16) + 24,
            gap: 14,
          }}
        >
          <AnimatedSegmentedTabs
            options={[
              { key: 'pin', label: 'Mã PIN 6 số' },
              { key: 'email_otp', label: 'OTP Email' },
            ]}
            value={authMode}
            onChange={handleSelectAuthMode}
            variant="pill"
          />

          {isP2p && (
            <Text style={styles.p2pPinOnlyNote}>
              {p2pEmailNotice
                ? 'Giao dịch chuyển khoản P2P giữa người dùng bắt buộc xác thực bằng Mã PIN 6 số.'
                : 'Chuyển khoản P2P yêu cầu xác thực bằng Mã PIN 6 số.'}
            </Text>
          )}

          {authMode === 'pin' ? (
            <>
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.otpTitle}>Nhập mã PIN 6 chữ số</Text>
                <Text style={styles.otpSub}>
                  Xác thực thanh toán {fmtVND(parseInt(s.qrAmount || '0', 10))} ₫ cho{' '}
                  {s.qrMerchant}
                </Text>

                <View style={{ marginTop: 6 }}>
                  <PinDots value={pin} hasError={!!pinError} />
                </View>

                {submitting && (
                  <ActivityIndicator
                    size="small"
                    color={COLORS.plumAccent}
                    style={{ marginTop: 6 }}
                  />
                )}

                {!!pinError && <Text style={styles.pinErrorText}>{pinError}</Text>}

                <TactilePressable
                  onPress={() => setShowForgotPin(true)}
                  style={[styles.forgotPinBtn, { marginTop: 8 }]}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel="Quên mã PIN? Nhận OTP qua Email"
                >
                  <KeyRound size={13} color={COLORS.plumAccent} />
                  <Text style={styles.forgotPinText}>Quên mã PIN? Nhận OTP qua Email</Text>
                </TactilePressable>
              </View>

              <NumericKeypad
                compact
                onPressDigit={handlePressDigit}
                onPressDelete={() => {
                  if (!submitting) setPin((p) => p.slice(0, -1));
                }}
                disabled={submitting}
              />
            </>
          ) : (
            <>
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.otpTitle}>Xác thực OTP qua Email</Text>
                <Text style={styles.otpSub}>
                  Thanh toán {fmtVND(parseInt(s.qrAmount || '0', 10))} ₫ cho {s.qrMerchant}
                </Text>

                {!intentId ? (
                  <TactileButton
                    label={sendingOtp ? 'Đang gửi mã OTP...' : 'Gửi mã OTP qua Email'}
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={sendingOtp}
                    leftIcon={<Mail size={15} color={COLORS.white} />}
                    onPress={handleRequestEmailOtp}
                    style={styles.emailOtpBtn}
                  />
                ) : (
                  <>
                    <Text style={styles.emailSentHint}>
                      Đã gửi mã 6 chữ số tới {maskedEmail || 'email của bạn'}
                    </Text>

                    {!!devOtp && (
                      <View style={styles.devOtpBadge}>
                        <Text style={styles.devOtpText}>Dev OTP: {devOtp}</Text>
                      </View>
                    )}

                    <View style={{ marginTop: 8 }}>
                      <PinDots value={emailOtp} hasError={!!emailOtpError} />
                    </View>

                    {submitting && (
                      <ActivityIndicator
                        size="small"
                        color={COLORS.plumAccent}
                        style={{ marginTop: 6 }}
                      />
                    )}

                    {!!emailOtpError && <Text style={styles.pinErrorText}>{emailOtpError}</Text>}

                    <TactilePressable
                      onPress={handleResendEmailOtp}
                      disabled={sendingOtp || submitting}
                      style={[styles.forgotPinBtn, { marginTop: 10 }]}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      accessibilityRole="button"
                      accessibilityLabel="Gửi lại OTP"
                    >
                      <Mail size={13} color={COLORS.plumAccent} />
                      <Text style={styles.forgotPinText}>
                        {sendingOtp ? 'Đang gửi lại...' : 'Gửi lại OTP'}
                      </Text>
                    </TactilePressable>
                  </>
                )}

                {!intentId && !!emailOtpError && (
                  <Text style={styles.pinErrorText}>{emailOtpError}</Text>
                )}
              </View>

              {!!intentId && (
                <NumericKeypad
                  compact
                  onPressDigit={handlePressDigit}
                  onPressDelete={() => {
                    if (!submitting) setEmailOtp((p) => p.slice(0, -1));
                  }}
                  disabled={submitting}
                />
              )}
            </>
          )}
        </ScrollView>
      </View>

      <PinSetupModal
        visible={showPinSetup}
        token={token || undefined}
        onSuccess={() => {
          setShowPinSetup(false);
          setPinError('');
        }}
        onCancel={() => {
          setShowPinSetup(false);
          s.setActiveScreen('10_qr_confirm');
        }}
      />

      <ForgotPinModal
        visible={showForgotPin}
        token={token || undefined}
        onSuccess={() => {
          setShowForgotPin(false);
          setPin('');
          setPinError('');
        }}
        onCancel={() => setShowForgotPin(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  darkRoot: { flex: 1, backgroundColor: COLORS.qrDark },
  headerRow: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: { width: 44 },
  modeSwitchWrap: {
    paddingHorizontal: SPACING.xl,
    marginBottom: SPACING.sm,
  },
  darkBackBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceDarkBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkHeaderTitle: { fontSize: 15, fontWeight: '700', color: COLORS.white },
  whiteBackBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  scanCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingBottom: 96,
    gap: 14,
  },
  cameraCard: {
    width: '100%',
    maxWidth: 330,
    height: 300,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  permissionBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
    gap: 10,
  },
  permissionTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.white, textAlign: 'center' },
  permissionSub: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'center',
    lineHeight: 17,
  },
  grantBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: AURORA_PALETTE.blobs.lilacPearl,
  },
  grantBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.plumDark },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 12, 24, 0.28)',
    gap: 14,
  },
  cutoutBox: {
    width: 196,
    height: 196,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderColor: AURORA_PALETTE.blobs.lilacPearl,
  },
  cTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: RADIUS.md },
  cTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: RADIUS.md },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: RADIUS.md },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: RADIUS.md },
  scanHint: { fontSize: 11, fontWeight: '500', color: 'rgba(255,255,255,0.88)' },
  toolsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, justifyContent: 'center' },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  toolPillActive: { backgroundColor: AURORA_PALETTE.blobs.lilacPearl },
  toolPillText: { fontSize: 11.5, fontWeight: '600', color: COLORS.white },
  scanErrorText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.redBorder,
    textAlign: 'center',
    paddingHorizontal: SPACING.md,
  },
  manualBox: {
    width: '100%',
    maxWidth: 330,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  manualInput: {
    flex: 1,
    fontSize: 12,
    color: COLORS.white,
    paddingVertical: SPACING.xs,
  },
  manualGoBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    backgroundColor: AURORA_PALETTE.blobs.lilacPearl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myQrScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingBottom: 96,
  },
  myQrCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: RADIUS.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  myQrTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  myQrUser: { fontSize: 16, fontWeight: '700', color: COLORS.plumDark, marginTop: SPACING.xs },
  myQrStk: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  myQrWalletScroll: { maxHeight: 38 },
  myQrWalletRow: { gap: 6, marginTop: 6 },
  noBankWarn: { fontSize: 11, color: COLORS.red, textAlign: 'center', marginTop: SPACING.xs },
  qrSvgWrap: {
    marginVertical: 14,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  dynamicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    maxWidth: '100%',
    marginBottom: SPACING.xs,
  },
  dynamicPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumAccent,
    flexShrink: 1,
  },
  dynamicClearBtn: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whiteSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xxl,
    paddingTop: SPACING.xxl,
    paddingBottom: 104,
    justifyContent: 'space-between',
  },
  railBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
  },
  railBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.plumAccent },
  merchantTitle: { marginTop: SPACING.sm, fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  balanceSub: { marginTop: 2, fontSize: 11, color: COLORS.textMuted, fontVariant: ['tabular-nums'] },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  walletChipActive: { backgroundColor: COLORS.plumDark, borderColor: COLORS.plumDark },
  walletChipText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumDark },
  singleBankPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgPill,
    alignSelf: 'flex-start',
  },
  singleBankText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumDark },
  noBankBox: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
  },
  noBankText: { fontSize: 11.5, fontWeight: '600', color: COLORS.red },
  amountBox: {
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.bgBorder,
    alignItems: 'center',
  },
  amountLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, marginBottom: SPACING.xs },
  amountInput: {
    width: '100%',
    textAlign: 'center',
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  sectionLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted, marginBottom: SPACING.sm },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs + 2 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  catChipBudgeted: {
    backgroundColor: COLORS.bgChip,
    borderColor: COLORS.bgBorderStrong,
  },
  catChipActive: { backgroundColor: COLORS.plumDark, borderColor: COLORS.plumDark },
  catChipText: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary },
  catChipTextActive: { color: COLORS.white },
  budgetDot: {
    width: 5,
    height: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumAccent,
  },
  budgetDotActive: {
    backgroundColor: COLORS.white,
  },
  noteInput: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  emailOtpBtn: {
    marginTop: 14,
  },
  detailTable: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.bgBorder,
  },
  detailRow: {
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  detailKey: { fontSize: 13, color: COLORS.textMuted },
  detailVal: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  otpTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  otpSub: { marginTop: SPACING.xs, fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  pinErrorText: {
    marginTop: 10,
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.red,
    textAlign: 'center',
  },
  inlineErrorText: {
    color: COLORS.red,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 6,
  },
  forgotPinBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
  },
  forgotPinText: { fontSize: 11.5, fontWeight: '700', color: COLORS.plumAccent },
  p2pPinOnlyNote: {
    fontSize: 11.5,
    color: COLORS.plumAccent,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  emailSentHint: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumDark,
    textAlign: 'center',
  },
  devOtpBadge: {
    marginTop: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
  },
  devOtpText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
});

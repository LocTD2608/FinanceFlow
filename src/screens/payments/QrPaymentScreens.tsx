import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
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
import { MoneyFigure } from '../../components/MoneyFigure';
import { NumericKeypad, PinDots } from '../../components/PinInputModal';
import PinSetupModal from '../../components/PinSetupModal';
import { COLORS, fmtVND, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import { decodeQrFromImageUri } from '../../utils/qrImageDecoder';
import { generateQRPayload } from '../../utils/qrPayload';

export const QrScanScreen: React.FC = () => {
  const s = useFinanceStore();
  const user = useAuthStore((st) => st.user);
  const customStk = useAuthStore((st) => st.customStk);
  const insets = useSafeAreaInsets();

  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [scanLocked, setScanLocked] = useState(false);
  const [decodingImage, setDecodingImage] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [scanError, setScanError] = useState('');
  const [showMyQrModal, setShowMyQrModal] = useState(false);
  const [myQrBankId, setMyQrBankId] = useState<string>('');

  const selectedMyBank = useMemo(() => {
    const preferredId = myQrBankId || s.selectedBankWalletId || '';
    return (
      s.bankWallets.find((w) => String(w._id || w.id) === preferredId) || s.bankWallets[0] || null
    );
  }, [myQrBankId, s.selectedBankWalletId, s.bankWallets]);

  const myQrPayload = useMemo(
    () =>
      generateQRPayload({
        id: user?.id || 'local_user',
        _id: user?.id || 'local_user',
        recipientId: user?.id || 'local_user',
        username: user?.username || 'financeflow_user',
        nickname: user?.username || 'Người dùng FinanceFlow',
        phone: user?.phone,
        recipientWalletId: selectedMyBank ? String(selectedMyBank._id || selectedMyBank.id) : undefined,
        bankName: selectedMyBank?.name || undefined,
      }),
    [user, selectedMyBank]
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
    <View style={[styles.darkRoot, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('05_home')} style={styles.darkBackBtn}>
          <ArrowLeft size={17} color={COLORS.white} />
        </Pressable>
        <Text style={styles.darkHeaderTitle}>Quét mã QR</Text>
        <Pressable onPress={() => setShowMyQrModal(true)} style={styles.myQrHeaderBtn}>
          <QrCode size={15} color={COLORS.white} />
          <Text style={styles.myQrHeaderText}>QR của tôi</Text>
        </Pressable>
      </View>

      <View style={styles.scanCenter}>
        <View style={styles.cameraCard}>
          {!permission?.granted ? (
            <View style={styles.permissionBox}>
              <Camera size={34} color="#C7B8EA" />
              <Text style={styles.permissionTitle}>Cấp quyền Camera để quét QR</Text>
              <Text style={styles.permissionSub}>
                Hoặc chọn ảnh chứa mã QR từ thư viện thiết bị ở bên dưới
              </Text>
              <Pressable onPress={requestPermission} style={styles.grantBtn}>
                <Text style={styles.grantBtnText}>Cho phép Camera</Text>
              </Pressable>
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
            <Pressable
              onPress={() => setTorchOn((v) => !v)}
              style={[styles.toolPill, torchOn && styles.toolPillActive]}
            >
              {torchOn ? (
                <Zap size={15} color={COLORS.plumDark} />
              ) : (
                <ZapOff size={15} color={COLORS.white} />
              )}
              <Text style={[styles.toolPillText, torchOn && { color: COLORS.plumDark }]}>
                {torchOn ? 'Tắt đèn' : 'Đèn Flash'}
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => void handlePickQrFromGallery()}
            disabled={decodingImage}
            style={styles.toolPill}
          >
            {decodingImage ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <ImageIcon size={15} color={COLORS.white} />
            )}
            <Text style={styles.toolPillText}>Chọn ảnh QR</Text>
          </Pressable>

          <Pressable onPress={() => setShowMyQrModal(true)} style={styles.toolPill}>
            <QrCode size={15} color={COLORS.white} />
            <Text style={styles.toolPillText}>Mã QR của tôi</Text>
          </Pressable>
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
          <Pressable
            onPress={() => {
              if (manualInput.trim()) {
                setScanLocked(false);
                void processRawQr(manualInput.trim());
              }
            }}
            style={styles.manualGoBtn}
          >
            <ArrowRight size={16} color={COLORS.plumDark} />
          </Pressable>
        </View>
      </View>

      {/* Modal Mã QR Của Tôi */}
      <Modal
        visible={showMyQrModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMyQrModal(false)}
      >
        <View style={styles.myQrBackdrop}>
          <View style={styles.myQrCard}>
            <View style={styles.myQrTopRow}>
              <Text style={styles.myQrTitle}>Mã QR nhận tiền của tôi</Text>
              <Pressable onPress={() => setShowMyQrModal(false)} style={styles.closeOrb}>
                <X size={16} color={COLORS.textPrimary} />
              </Pressable>
            </View>
            <Text style={styles.myQrUser}>{user?.username || 'Người dùng FinanceFlow'}</Text>
            <Text style={styles.myQrStk}>
              STK định danh: {customStk || 'Chưa gắn STK'}
              {selectedMyBank ? ` • ${selectedMyBank.name}` : ''}
            </Text>

            {s.bankWallets.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, marginTop: 6 }}
                style={{ maxHeight: 38 }}
              >
                {s.bankWallets.map((bw) => {
                  const bwId = String(bw._id || bw.id || '');
                  const active =
                    selectedMyBank && String(selectedMyBank._id || selectedMyBank.id) === bwId;
                  return (
                    <Pressable
                      key={bwId}
                      onPress={() => setMyQrBankId(bwId)}
                      style={[styles.walletChip, active && styles.walletChipActive]}
                    >
                      <Landmark size={12} color={active ? COLORS.white : COLORS.plumAccent} />
                      <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                        {bw.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={{ fontSize: 11, color: COLORS.red, textAlign: 'center', marginTop: 4 }}>
                Bạn chưa mở Ví ngân hàng để nhận chuyển khoản qua QR.
              </Text>
            )}

            <View style={styles.qrSvgWrap}>
              <QRCode value={myQrPayload} size={196} />
            </View>

            <Pressable
              onPress={() => {
                void Share.share({
                  title: 'Mã QR nhận tiền FinanceFlow',
                  message: `Mã QR FinanceFlow của ${user?.username || ''} (STK: ${customStk}):\n${myQrPayload}`,
                });
              }}
              style={[styles.primaryBtn, { flexDirection: 'row', justifyContent: 'center', gap: 8 }]}
            >
              <Share2 size={15} color={COLORS.white} />
              <Text style={styles.primaryBtnText}>Chia sẻ mã QR</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export const QrAmountScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();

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
      s.setField('validationPopup', {
        title: 'Số tiền chưa hợp lệ',
        message: 'Vui lòng nhập số tiền thanh toán QR lớn hơn 0 ₫.',
      });
      return;
    }
    if (val > displayBalance) {
      s.setField('validationPopup', {
        title: 'Số dư không đủ',
        message: `${activeBankWallet?.name || 'Ví ngân hàng'} hiện chỉ còn ${fmtVND(
          displayBalance
        )} ₫.`,
      });
      return;
    }
    s.setActiveScreen('10_qr_confirm');
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('08_qr_scan')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Thanh toán {s.qrRail}</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <ScrollView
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
                      <Pressable
                        key={rb.id}
                        onPress={() => s.setField('qrRecipientBankId', rb.id)}
                        style={[styles.walletChip, active && styles.walletChipActive]}
                      >
                        <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                        <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                          {rb.name}
                        </Text>
                      </Pressable>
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
                    <Pressable
                      key={bwId}
                      onPress={() => s.setField('selectedBankWalletId', bwId)}
                      style={[styles.walletChip, active && styles.walletChipActive]}
                    >
                      <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                      <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                        {bw.name} ({fmtVND(bw.balance)} ₫)
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>Số tiền thanh toán (₫)</Text>
            <TextInput
              keyboardType="numeric"
              value={s.qrAmount}
              placeholder="0"
              placeholderTextColor={COLORS.placeholder}
              onChangeText={(t) => s.setField('qrAmount', t.replace(/[^\d]/g, ''))}
              style={styles.amountInput}
            />
          </View>

          {!s.qrP2pRecipient && (
            <View>
              <Text style={styles.sectionLabel}>Danh mục ngân sách</Text>
              <View style={styles.chipWrap}>
                {['Mua sắm', 'Ăn uống', 'Di chuyển', 'Hóa đơn', 'Khác'].map((cat) => {
                  const active = s.qrCategory === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => s.setField('qrCategory', cat)}
                      style={[styles.catChip, active && styles.catChipActive]}
                    >
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <View>
            <Text style={styles.sectionLabel}>Nội dung / Ghi chú</Text>
            <TextInput
              value={s.qrNote}
              onChangeText={(t) => s.setField('qrNote', t)}
              placeholder="Nhập lời nhắn hoặc ghi chú hóa đơn..."
              placeholderTextColor={COLORS.placeholder}
              style={styles.noteInput}
            />
          </View>
        </ScrollView>

        <Pressable
          onPress={handleNext}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Tiếp tục xác nhận</Text>
        </Pressable>
      </View>
    </View>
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
        <Pressable onPress={() => s.setActiveScreen('09_qr_amount')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Xác nhận thanh toán QR</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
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
                  <Pressable
                    key={bwId}
                    onPress={() => s.setField('selectedBankWalletId', bwId)}
                    style={[styles.walletChip, active && styles.walletChipActive]}
                  >
                    <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                    <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                      {bw.name} • {fmtVND(bw.balance)} ₫
                    </Text>
                  </Pressable>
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
                      <Pressable
                        key={rb.id}
                        onPress={() => s.setField('qrRecipientBankId', rb.id)}
                        style={[styles.walletChip, active && styles.walletChipActive]}
                      >
                        <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                        <Text style={[styles.walletChipText, active && { color: COLORS.white }]}>
                          {rb.name}
                        </Text>
                      </Pressable>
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

        <Pressable
          onPress={handleConfirmToPin}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Nhập mã PIN thanh toán</Text>
        </Pressable>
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
        <Pressable onPress={() => s.setActiveScreen('10_qr_confirm')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {authMode === 'pin' ? 'PIN Thanh toán QR' : 'OTP Email Thanh toán QR'}
        </Text>
        <View style={{ width: 36 }} />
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
          <View style={styles.authToggleWrap}>
            <Pressable
              onPress={() => handleSelectAuthMode('pin')}
              style={[styles.authToggleBtn, authMode === 'pin' && styles.authToggleBtnActive]}
            >
              <KeyRound
                size={13}
                color={authMode === 'pin' ? COLORS.white : COLORS.plumDark}
              />
              <Text
                style={[styles.authToggleText, authMode === 'pin' && styles.authToggleTextActive]}
              >
                Mã PIN 6 số
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleSelectAuthMode('email_otp')}
              style={[
                styles.authToggleBtn,
                authMode === 'email_otp' && styles.authToggleBtnActive,
                isP2p && styles.authToggleBtnDisabled,
              ]}
            >
              <Mail
                size={13}
                color={
                  isP2p
                    ? COLORS.textMuted
                    : authMode === 'email_otp'
                    ? COLORS.white
                    : COLORS.plumDark
                }
              />
              <Text
                style={[
                  styles.authToggleText,
                  authMode === 'email_otp' && styles.authToggleTextActive,
                  isP2p && { color: COLORS.textMuted },
                ]}
              >
                OTP Email
              </Text>
            </Pressable>
          </View>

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

                <Pressable
                  onPress={() => setShowForgotPin(true)}
                  style={[styles.forgotPinBtn, { marginTop: 8 }]}
                >
                  <KeyRound size={13} color={COLORS.plumAccent} />
                  <Text style={styles.forgotPinText}>Quên mã PIN? Nhận OTP qua Email</Text>
                </Pressable>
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
                  <Pressable
                    onPress={handleRequestEmailOtp}
                    disabled={sendingOtp}
                    style={[
                      styles.primaryBtn,
                      { marginTop: 14, flexDirection: 'row', justifyContent: 'center', gap: 8 },
                      sendingOtp && { opacity: 0.7 },
                    ]}
                  >
                    {sendingOtp ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <Mail size={15} color={COLORS.white} />
                    )}
                    <Text style={styles.primaryBtnText}>
                      {sendingOtp ? 'Đang gửi mã OTP...' : 'Gửi mã OTP qua Email'}
                    </Text>
                  </Pressable>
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

                    <Pressable
                      onPress={handleResendEmailOtp}
                      disabled={sendingOtp || submitting}
                      style={[styles.forgotPinBtn, { marginTop: 10 }]}
                    >
                      <Mail size={13} color={COLORS.plumAccent} />
                      <Text style={styles.forgotPinText}>
                        {sendingOtp ? 'Đang gửi lại...' : 'Gửi lại OTP'}
                      </Text>
                    </Pressable>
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
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  darkBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkHeaderTitle: { fontSize: 15, fontWeight: '700', color: COLORS.white },
  myQrHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  myQrHeaderText: { fontSize: 11, fontWeight: '600', color: COLORS.white },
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
  scanCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingBottom: 96,
    gap: 14,
  },
  cameraCard: {
    width: '100%',
    maxWidth: 330,
    height: 300,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  permissionBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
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
    borderRadius: 999,
    backgroundColor: '#C7B8EA',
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
    borderColor: '#C7B8EA',
  },
  cTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 14 },
  cTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 14 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 14 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 14 },
  scanHint: { fontSize: 11, fontWeight: '500', color: 'rgba(255,255,255,0.88)' },
  toolsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  toolPillActive: { backgroundColor: '#C7B8EA' },
  toolPillText: { fontSize: 11.5, fontWeight: '600', color: COLORS.white },
  scanErrorText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FCA5A5',
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  manualBox: {
    width: '100%',
    maxWidth: 330,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  manualInput: {
    flex: 1,
    fontSize: 12,
    color: COLORS.white,
    paddingVertical: 4,
  },
  manualGoBtn: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: '#C7B8EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  myQrBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 10, 22, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  myQrCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 28,
    backgroundColor: COLORS.white,
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  myQrTopRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  myQrTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  closeOrb: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myQrUser: { fontSize: 16, fontWeight: '700', color: COLORS.plumDark, marginTop: 4 },
  myQrStk: { fontSize: 12, color: COLORS.textMuted },
  qrSvgWrap: {
    marginVertical: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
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
  railBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.bgPill,
  },
  railBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.plumAccent },
  merchantTitle: { marginTop: 8, fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  balanceSub: { marginTop: 2, fontSize: 11, color: COLORS.textMuted, fontVariant: ['tabular-nums'] },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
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
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: COLORS.bgPill,
    alignSelf: 'flex-start',
  },
  singleBankText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumDark },
  noBankBox: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  noBankText: { fontSize: 11.5, fontWeight: '600', color: COLORS.red },
  amountBox: {
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.bgBorder,
    alignItems: 'center',
  },
  amountLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, marginBottom: 4 },
  amountInput: {
    width: '100%',
    textAlign: 'center',
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  sectionLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted, marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.bgPill,
  },
  catChipActive: { backgroundColor: COLORS.plumDark },
  catChipText: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary },
  catChipTextActive: { color: COLORS.white },
  noteInput: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: COLORS.bgSoft,
    fontSize: 13,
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
  detailTable: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.bgBorder,
  },
  detailRow: {
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  detailKey: { fontSize: 13, color: COLORS.textMuted },
  detailVal: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  otpTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  otpSub: { marginTop: 4, fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  pinErrorText: {
    marginTop: 10,
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.red,
    textAlign: 'center',
  },
  forgotPinBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: COLORS.bgSoft,
  },
  forgotPinText: { fontSize: 11.5, fontWeight: '700', color: COLORS.plumAccent },
  authToggleWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    backgroundColor: COLORS.bgSoft,
    gap: 6,
  },
  authToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
  },
  authToggleBtnActive: {
    backgroundColor: COLORS.plumDark,
  },
  authToggleBtnDisabled: {
    opacity: 0.55,
  },
  authToggleText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  authToggleTextActive: {
    color: COLORS.white,
  },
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
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.bgPill,
  },
  devOtpText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
});

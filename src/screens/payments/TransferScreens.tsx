import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, Download, Send } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  AnimatedReceiptCheck,
  OnigiriStageEffects,
  SnoweReceiptWaving,
} from '../../components/Mascots';
import { MoneyFigure } from '../../components/MoneyFigure';
import { COLORS, fmtVND, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';

export const TransferInputScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('05_home')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Chuyển Ví tiền ảo</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 16, paddingBottom: 20 }}
        >
          <View>
            <View style={styles.labelRow}>
              <Text style={styles.stepLabel}>1. Số tài khoản người nhận</Text>
              <Text style={styles.balanceHint}>Ví ảo: {fmtVND(s.virtualBalance)} ₫</Text>
            </View>

            <View style={styles.stkInputRow}>
              <TextInput
                value={s.recipientStkInput}
                onChangeText={(t) => {
                  s.setField('recipientStkInput', t);
                  s.setField('verifiedRecipient', null);
                  s.setField('recipientError', '');
                }}
                placeholder="Nhập STK (VD: 8888 1122)..."
                placeholderTextColor={COLORS.placeholder}
                style={styles.stkInput}
              />
              <Pressable onPress={() => s.verifyRecipientAccount()} style={styles.checkStkBtn}>
                <Text style={styles.checkStkText}>Kiểm tra STK</Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 16, marginTop: 12 }}
            >
              {s.quickContacts.slice(0, 4).map((c) => {
                const isPicked = s.verifiedRecipient?.stk === c.handle;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      s.setField('recipientStkInput', c.handle);
                      s.setField('verifiedRecipient', { name: c.name, stk: c.handle, tag: c.tag });
                      s.setField('recipientError', '');
                    }}
                    style={styles.avatarItem}
                  >
                    <View style={[styles.avatarCircle, isPicked && styles.avatarPicked]}>
                      <Text style={[styles.avatarInitials, isPicked && { color: COLORS.white }]}>
                        {c.initials}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.avatarName,
                        isPicked && { fontWeight: '700', color: COLORS.plumDark },
                      ]}
                    >
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {s.verifiedRecipient ? (
              <View style={styles.verifiedBox}>
                <Text style={styles.verifiedName}>
                  ✓ {s.verifiedRecipient.name} ({s.verifiedRecipient.tag})
                </Text>
                <Text style={styles.verifiedStk}>{s.verifiedRecipient.stk}</Text>
              </View>
            ) : s.recipientError ? (
              <Text style={styles.errorText}>{s.recipientError}</Text>
            ) : (
              <Text style={styles.hintText}>
                Cần kiểm tra & xác nhận tài khoản tồn tại trước khi nhập số tiền.
              </Text>
            )}
          </View>

          <View style={[styles.amountSection, !s.verifiedRecipient && { opacity: 0.45 }]}>
            <Text style={styles.amountTitle}>2. Số tiền chuyển (₫)</Text>
            <TextInput
              editable={!!s.verifiedRecipient}
              keyboardType="numeric"
              value={s.transferAmount}
              onChangeText={(t) => s.setField('transferAmount', t.replace(/[^\d]/g, ''))}
              placeholder={s.verifiedRecipient ? '0' : 'Xác nhận STK trước'}
              placeholderTextColor={COLORS.placeholder}
              style={styles.bigAmountInput}
            />
          </View>

          <View>
            <Text style={styles.stepLabel}>
              3. Danh mục giao dịch <Text style={{ color: COLORS.red }}>*</Text>
            </Text>
            <View style={[styles.chipWrap, { marginTop: 8 }]}>
              {['Ăn uống', 'Mua sắm', 'Di chuyển', 'Hóa đơn', 'Chuyển khoản', 'Khác'].map((cat) => {
                const active = s.transferCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => s.setField('transferCategory', cat)}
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

          <View>
            <Text style={styles.stepLabel}>
              4. Ghi chú giao dịch{' '}
              {s.transferCategory === 'Khác' && (
                <Text style={{ color: COLORS.red }}>(Bắt buộc khi chọn Khác)</Text>
              )}
            </Text>
            <TextInput
              value={s.transferNote}
              onChangeText={(t) => s.setField('transferNote', t)}
              placeholder={
                s.transferCategory === 'Khác'
                  ? 'Nhập lý do cụ thể (bắt buộc)...'
                  : 'Nhập lời nhắn chuyển tiền...'
              }
              placeholderTextColor={COLORS.placeholder}
              style={[
                styles.noteInput,
                s.transferCategory === 'Khác' &&
                  !s.transferNote.trim() && { borderColor: '#F59E0B', borderWidth: 1 },
              ]}
            />
          </View>
        </ScrollView>

        <Pressable
          onPress={s.proceedTransfer}
          style={[styles.primaryBtnRow, s.elevated && SHADOWS.plumCta]}
        >
          <Send size={15} color={COLORS.white} />
          <Text style={styles.primaryBtnText}>Tiếp tục xác nhận</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const TransferConfirmScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const amt = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('12_transfer')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Xác nhận chuyển tiền</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <View style={{ gap: 18 }}>
          <View style={{ alignItems: 'center', paddingVertical: 12 }}>
            <Text style={styles.hintText}>Số tiền chuyển từ Ví tiền ảo</Text>
            <View style={{ marginTop: 4 }}>
              <MoneyFigure value={fmtVND(amt)} unit="₫" fontSize={28} />
            </View>
          </View>

          <View style={styles.detailTable}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Người nhận</Text>
              <Text style={styles.detailVal}>
                {s.verifiedRecipient ? s.verifiedRecipient.name : 'Người nhận'}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Số tài khoản</Text>
              <Text style={styles.detailVal}>
                {s.verifiedRecipient ? s.verifiedRecipient.stk : s.recipientStkInput}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Danh mục</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>
                {s.transferCategory}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Ghi chú</Text>
              <Text style={styles.detailVal}>
                {s.transferNote.trim() || 'Chuyển tiền Ví tiền ảo'}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => s.setActiveScreen('13b_transfer_otp')}
          style={[styles.primaryBtnRow, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Xác thực OTP chuyển tiền</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const TransferOtpScreen: React.FC = () => {
  const s = useFinanceStore();
  const user = useAuthStore((st) => st.user);
  const insets = useSafeAreaInsets();
  const userPhone = user?.phone || '0908 886 688';

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => s.setActiveScreen('13_transfer_confirm')}
          style={styles.whiteBackBtn}
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Xác thực OTP</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <View style={{ alignItems: 'center', paddingTop: 14 }}>
          <View style={styles.railBadge}>
            <Text style={styles.railBadgeText}>Bảo mật 2 lớp FinanceFlow</Text>
          </View>
          <Text style={[styles.otpTitle, { marginTop: 12 }]}>Nhập mã OTP 6 chữ số</Text>
          <Text style={styles.otpSub}>
            Mã xác thực đã được gửi tới số điện thoại {userPhone}
          </Text>

          <View style={styles.otpBoxesRow}>
            {s.transferOtpDigits.map((digit, idx) => (
              <View key={idx} style={styles.otpBox}>
                <Text style={styles.otpDigit}>{digit}</Text>
              </View>
            ))}
          </View>
        </View>

        <Pressable
          onPress={s.confirmTransferAfterOtp}
          style={[styles.primaryBtnRow, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Xác nhận & Hoàn tất</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const TransferSuccessScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const sentVal = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;
  const recipientLabel = s.verifiedRecipient ? s.verifiedRecipient.name : 'Người nhận';
  const recipientStk = s.verifiedRecipient ? s.verifiedRecipient.stk : s.recipientStkInput;

  return (
    <View style={styles.root}>
      <Svg width="100%" height={340} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="receiptBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#C9B9EC" />
            <Stop offset="34%" stopColor="#DFD3F2" />
            <Stop offset="70%" stopColor="#F7EFF2" />
            <Stop offset="100%" stopColor="#FFFFFF" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#receiptBg)" />
      </Svg>

      <View style={[styles.receiptStage, { paddingTop: Math.max(insets.top, 14) + 10 }]}>
        <OnigiriStageEffects burst />
        <View style={styles.receiptTopBar}>
          <Pressable onPress={() => s.setActiveScreen('05_home')} style={styles.whiteBackBtn}>
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </Pressable>
          <View style={styles.successPill}>
            <Text style={styles.successPillText}>Chuyển tiền thành công</Text>
          </View>
          <View style={{ width: 36 }} />
        </View>
        <View style={{ marginBottom: -22, zIndex: 10 }}>
          <SnoweReceiptWaving />
        </View>
      </View>

      <View style={[styles.receiptSheet, s.elevated && SHADOWS.aiCard]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
          <View style={{ alignItems: 'center' }}>
            <AnimatedReceiptCheck />
            <Text style={[styles.hintText, { marginTop: 10 }]}>Số tiền đã chuyển</Text>
            <View style={{ marginTop: 2 }}>
              <MoneyFigure sign="-" value={fmtVND(sentVal)} unit="₫" fontSize={28} />
            </View>
          </View>

          <View style={styles.detailTable}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Người nhận</Text>
              <Text style={[styles.detailVal, { fontWeight: '700' }]}>{recipientLabel}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Số tài khoản</Text>
              <Text style={styles.detailVal}>{recipientStk}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Nguồn tiền & Danh mục</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>
                Ví tiền ảo • {s.transferCategory || 'Chuyển khoản'}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Nội dung</Text>
              <Text numberOfLines={1} style={[styles.detailVal, { maxWidth: 185 }]}>
                {s.transferNote.trim() || 'Chuyển tiền Ví tiền ảo'}
              </Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.receiptActions}>
          <Pressable
            onPress={() => {
              s.setActiveScreen('05_home');
              s.triggerSuccessPopup({
                badge: 'Lưu biên lai thành công',
                tagLeft: '#BiênLai',
                tagRight: '#ẢnhPNG',
                title: 'Đã lưu ảnh biên lai vào máy!',
                amountText: `${fmtVND(sentVal)} ₫`,
                detail: `Người nhận: ${recipientLabel} (${recipientStk})`,
              });
            }}
            style={styles.receiptGhostBtn}
          >
            <Download size={14} color={COLORS.plumDark} />
            <Text style={styles.receiptGhostText}>Lưu biên lai</Text>
          </Pressable>
          <Pressable
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.receiptPrimaryBtn, s.elevated && SHADOWS.plumCta]}
          >
            <Text style={styles.primaryBtnText}>Về Trang chủ</Text>
          </Pressable>
        </View>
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
  whiteSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: 8,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 104,
    justifyContent: 'space-between',
  },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  stepLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary },
  balanceHint: { fontSize: 10.5, color: COLORS.textMuted, fontVariant: ['tabular-nums'] },
  stkInputRow: { flexDirection: 'row', gap: 8 },
  stkInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  checkStkBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: COLORS.plumDark,
    justifyContent: 'center',
  },
  checkStkText: { fontSize: 12, fontWeight: '600', color: COLORS.white },
  avatarItem: { alignItems: 'center', gap: 6 },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPicked: {
    backgroundColor: COLORS.plumDark,
    borderWidth: 2,
    borderColor: 'rgba(110, 75, 142, 0.35)',
  },
  avatarInitials: { fontSize: 12, fontWeight: '700', color: COLORS.plumDark },
  avatarName: { fontSize: 11.5, fontWeight: '500', color: COLORS.textBody },
  verifiedBox: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: COLORS.greenSoft,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  verifiedName: { fontSize: 12, fontWeight: '700', color: COLORS.green },
  verifiedStk: { fontSize: 12, fontWeight: '600', color: COLORS.green },
  errorText: { marginTop: 8, fontSize: 11.5, fontWeight: '600', color: COLORS.red },
  hintText: { marginTop: 8, fontSize: 11, color: COLORS.textMuted },
  amountSection: {
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.bgBorder,
    alignItems: 'center',
  },
  amountTitle: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, marginBottom: 4 },
  bigAmountInput: {
    width: '100%',
    textAlign: 'center',
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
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
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: COLORS.bgSoft,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  primaryBtnRow: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.plumDark,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '600', color: COLORS.white },
  detailTable: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.bgBorder },
  detailRow: { paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  detailKey: { fontSize: 12.5, color: COLORS.textMuted },
  detailVal: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary },
  railBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.bgPill,
  },
  railBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.plumAccent },
  otpTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  otpSub: { marginTop: 4, fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  otpBoxesRow: { marginTop: 28, flexDirection: 'row', gap: 8 },
  otpBox: {
    width: 44,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpDigit: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  receiptStage: {
    height: 224,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  receiptTopBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  successPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  successPillText: { fontSize: 11, fontWeight: '700', color: COLORS.green },
  receiptSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 104,
    justifyContent: 'space-between',
    zIndex: 20,
  },
  receiptActions: { marginTop: 14, flexDirection: 'row', gap: 10 },
  receiptGhostBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  receiptGhostText: { fontSize: 12.5, fontWeight: '700', color: COLORS.plumDark },
  receiptPrimaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

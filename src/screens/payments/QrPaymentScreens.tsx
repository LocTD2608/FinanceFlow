import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, QrCode } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MoneyFigure } from '../../components/MoneyFigure';
import { COLORS, fmtVND, SHADOWS } from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';

export const QrScanScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.darkRoot, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('05_home')} style={styles.darkBackBtn}>
          <ArrowLeft size={17} color={COLORS.white} />
        </Pressable>
        <Text style={styles.darkHeaderTitle}>Quét mã QR</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.scanCenter}>
        <View style={styles.scanOuterFrame}>
          <View style={styles.scanInnerFrame}>
            <QrCode size={68} strokeWidth={1.5} color={COLORS.bgBorderStrong} />
            <Text style={styles.scanHint}>Đưa mã QR vào khung</Text>
          </View>
        </View>

        <View style={styles.sampleRow}>
          {[
            { rail: 'VietQR', merchant: 'ShopeePay Mall', amount: '738000', cat: 'Mua sắm' },
            { rail: 'Momo QR', merchant: 'Highlands Coffee', amount: '85000', cat: 'Ăn uống' },
            { rail: 'ZaloPay', merchant: 'WinMart+', amount: '240000', cat: 'Mua sắm' },
          ].map((sample) => (
            <Pressable
              key={sample.rail}
              onPress={() => {
                s.setField('qrRail', sample.rail);
                s.setField('qrMerchant', sample.merchant);
                s.setField('qrAmount', sample.amount);
                s.setField('qrCategory', sample.cat);
                s.setActiveScreen('09_qr_amount');
              }}
              style={styles.sampleBtn}
            >
              <Text style={styles.sampleBtnText}>Quét {sample.rail}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
};

export const QrAmountScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();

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
          contentContainerStyle={{ gap: 18, paddingBottom: 24 }}
        >
          <View style={{ alignItems: 'center' }}>
            <View style={styles.railBadge}>
              <Text style={styles.railBadgeText}>{s.qrRail} • Nguồn: Ví tiền ảo</Text>
            </View>
            <Text style={styles.merchantTitle}>{s.qrMerchant}</Text>
            <Text style={styles.balanceSub}>
              Số dư Ví tiền ảo: {fmtVND(s.virtualBalance)} ₫
            </Text>
          </View>

          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>Số tiền thanh toán (₫)</Text>
            <TextInput
              keyboardType="numeric"
              value={s.qrAmount}
              onChangeText={(t) => s.setField('qrAmount', t.replace(/[^\d]/g, ''))}
              style={styles.amountInput}
            />
          </View>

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
        </ScrollView>

        <Pressable
          onPress={() => s.setActiveScreen('10_qr_confirm')}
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
  const insets = useSafeAreaInsets();
  const amt = parseInt(String(s.qrAmount).replace(/[^\d]/g, ''), 10) || 0;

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
        <View style={{ gap: 18 }}>
          <View style={{ alignItems: 'center', paddingVertical: 12 }}>
            <Text style={styles.amountLabel}>Tổng thanh toán {s.qrRail}</Text>
            <View style={{ marginTop: 4 }}>
              <MoneyFigure value={fmtVND(amt)} unit="₫" fontSize={28} />
            </View>
          </View>

          <View style={styles.detailTable}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Đơn vị thụ hưởng</Text>
              <Text style={styles.detailVal}>{s.qrMerchant}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Cổng thanh toán</Text>
              <Text style={styles.detailVal}>{s.qrRail}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Nguồn tiền</Text>
              <Text style={styles.detailVal}>Ví tiền ảo</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Danh mục</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>{s.qrCategory}</Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => s.setActiveScreen('11_qr_otp')}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Xác thực OTP thanh toán</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const QrOtpScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('10_qr_confirm')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>OTP Thanh toán QR</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <View style={{ alignItems: 'center', paddingTop: 14 }}>
          <Text style={styles.otpTitle}>Nhập mã xác thực 6 số</Text>
          <Text style={styles.otpSub}>
            Xác thực thanh toán {s.qrMerchant} qua {s.qrRail}
          </Text>

          <View style={styles.otpBoxesRow}>
            {['8', '4', '1', '9', '0', '5'].map((d, idx) => (
              <View key={idx} style={styles.otpBox}>
                <Text style={styles.otpDigit}>{d}</Text>
              </View>
            ))}
          </View>
        </View>

        <Pressable
          onPress={s.confirmQrPayment}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Hoàn tất thanh toán QR</Text>
        </Pressable>
      </View>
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
    paddingHorizontal: 24,
    paddingBottom: 80,
  },
  scanOuterFrame: {
    width: 240,
    height: 240,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanInnerFrame: {
    width: 176,
    height: 176,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#C7B8EA',
    backgroundColor: 'rgba(45, 34, 53, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  scanHint: { fontSize: 10.5, color: 'rgba(255,255,255,0.75)' },
  sampleRow: { marginTop: 24, flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  sampleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  sampleBtnText: { fontSize: 11, fontWeight: '600', color: COLORS.white },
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
  amountBox: {
    paddingVertical: 16,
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
  },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  detailKey: { fontSize: 13, color: COLORS.textMuted },
  detailVal: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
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
});

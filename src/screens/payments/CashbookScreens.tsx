import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ArrowLeft, ImagePlus, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveAssetUrl, uploadApi, UploadMimeType } from '../../api/upload';
import { KeyboardScreenRoot, scheduleScrollTo } from '../../components/KeyboardScreenRoot';
import { TactilePressable } from '../../components/Motion';
import { TactileButton } from '../../components/ui/Primitives';
import { COLORS, fmtVND, RADIUS, resolveIcon, SHADOWS, SPACING } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import { formatBalanceWithUnit } from '../../utils/balanceMask';
import {
  buildPaymentCategoryOptions,
  normalizePaymentCategoryName,
} from '../../utils/paymentCategories';
import { useKeyboardInset } from '../../utils/useKeyboardInset';

export const CashbookScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const privacyHideBalances = useAuthStore((st) => st.privacyHideBalances);
  const insets = useSafeAreaInsets();
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    setAmountError(null);
    setCategoryError(null);
    setNoteError(null);
    setSubmitting(true);
    try {
      const res = await s.commitCash(false, { inlineValidation: true });
      if (res && !res.ok) {
        if (res.field === 'amount') setAmountError(res.message || null);
        else if (res.field === 'category') setCategoryError(res.message || null);
        else if (res.field === 'note') setNoteError(res.message || null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePickReceipt = async () => {
    if (uploadingReceipt) return;
    setReceiptError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.7,
      });
      if (result.canceled || !result.assets || result.assets.length === 0) return;

      const asset = result.assets[0];
      if (!asset.base64) {
        setReceiptError('Không đọc được dữ liệu ảnh đã chọn.');
        return;
      }

      const cleanBase64 = asset.base64.replace(/^data:image\/\w+;base64,/i, '').trim();
      const rawMime = (asset.mimeType || '').toLowerCase();
      const mimeType: UploadMimeType =
        rawMime === 'image/png'
          ? 'image/png'
          : rawMime === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';

      setUploadingReceipt(true);
      const uploaded = await uploadApi.uploadImage(token || undefined, {
        imageBase64: cleanBase64,
        mimeType,
        folder: 'receipts',
      });
      if (uploaded.success && (uploaded.rawUrl || uploaded.url)) {
        s.setField('cashReceiptUrl', uploaded.rawUrl || uploaded.url || null);
      } else {
        setReceiptError(uploaded.message || 'Không thể tải ảnh hóa đơn lên.');
      }
    } catch {
      setReceiptError('Không thể mở thư viện ảnh. Vui lòng thử lại.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const receiptPreviewUri = resolveAssetUrl(s.cashReceiptUrl);

  const options = useMemo(
    () => buildPaymentCategoryOptions(s.expenseCategories, s.budgets),
    [s.expenseCategories, s.budgets]
  );
  const picked = s.cashCategory;

  return (
    <KeyboardScreenRoot
      keyboardHeight={keyboardHeight}
      style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('05_home')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại Trang chủ"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>- Chi tiền mặt bóp</Text>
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
          contentContainerStyle={{ gap: 18, paddingBottom: 24 }}
        >
          <Text style={styles.balanceSub}>
            Số dư tiền mặt hiện tại: {formatBalanceWithUnit(s.cashBalance, privacyHideBalances)}
          </Text>

          <View>
            <View style={styles.amountBox}>
              <Text style={styles.amountLabel}>Số tiền mặt (₫)</Text>
              <TextInput
                keyboardType="numeric"
                value={s.cashAmount}
                onChangeText={(t) => {
                  setAmountError(null);
                  s.setField('cashAmount', t.replace(/[^\d]/g, ''));
                }}
                style={styles.amountInput}
              />
            </View>
            {!!amountError && <Text style={styles.inlineErrorText}>{amountError}</Text>}
          </View>

          <View>
            <Text style={styles.sectionLabel}>
              Danh mục chi tiêu <Text style={{ color: COLORS.red }}>*</Text>
            </Text>
            <View style={styles.chipWrap}>
              {options.map((opt) => {
                const active =
                  (!!opt.id && s.cashCategoryId === opt.id) ||
                  normalizePaymentCategoryName(picked) === normalizePaymentCategoryName(opt.name);
                const CatIcon = resolveIcon(opt.iconKey);
                return (
                  <TactilePressable
                    key={opt.key}
                    onPress={() => {
                      setCategoryError(null);
                      if (opt.name !== 'Khác') setNoteError(null);
                      s.setField('cashCategory', opt.name);
                      s.setField('cashCategoryId', opt.id || null);
                    }}
                    style={[
                      styles.catChip,
                      opt.hasBudget && !active && styles.catChipBudgeted,
                      active && styles.catChipActive,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={opt.name}
                  >
                    <CatIcon size={13} color={active ? COLORS.white : opt.color || COLORS.plumAccent} />
                    <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                      {opt.name}
                    </Text>
                    {opt.hasBudget && (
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
            {!!categoryError && <Text style={styles.inlineErrorText}>{categoryError}</Text>}
          </View>

          <View>
            <Text style={styles.sectionLabel}>
              Ghi chú giao dịch{' '}
              {picked === 'Khác' && (
                <Text style={{ color: COLORS.red }}>(Bắt buộc khi chọn Khác)</Text>
              )}
            </Text>
            <TextInput
              value={s.cashNote}
              onFocus={() => scheduleScrollTo(scrollRef, 220)}
              onChangeText={(t) => {
                setNoteError(null);
                s.setField('cashNote', t);
              }}
              placeholder={
                picked === 'Khác'
                  ? 'Nhập nội dung cụ thể (bắt buộc)...'
                  : 'Ví dụ: Ăn trưa bún chả, tiền lương...'
              }
              placeholderTextColor={COLORS.placeholder}
              style={[
                styles.noteInput,
                picked === 'Khác' && !s.cashNote.trim() && { borderColor: COLORS.amber, borderWidth: 1 },
                !!noteError && { borderColor: COLORS.red, borderWidth: 1 },
              ]}
            />
            {!!noteError && <Text style={styles.inlineErrorText}>{noteError}</Text>}
          </View>

          <View>
            <Text style={styles.sectionLabel}>Đính kèm ảnh hóa đơn (tuỳ chọn)</Text>
            {receiptPreviewUri ? (
              <View style={styles.receiptPreviewWrap}>
                <Image
                  source={{ uri: receiptPreviewUri }}
                  style={styles.receiptPreviewImg}
                  resizeMode="cover"
                />
                <TactilePressable
                  onPress={() => {
                    s.setField('cashReceiptUrl', null);
                    setReceiptError(null);
                  }}
                  style={styles.receiptRemoveBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Xóa ảnh hóa đơn"
                >
                  <X size={14} color={COLORS.white} />
                </TactilePressable>
              </View>
            ) : (
              <TactilePressable
                onPress={handlePickReceipt}
                disabled={uploadingReceipt}
                style={styles.receiptPickerBtn}
                accessibilityRole="button"
                accessibilityLabel="Chọn ảnh hóa đơn từ thư viện"
              >
                {uploadingReceipt ? (
                  <>
                    <ActivityIndicator size="small" color={COLORS.plumDark} />
                    <Text style={styles.receiptPickerText}>Đang tải ảnh hóa đơn...</Text>
                  </>
                ) : (
                  <>
                    <ImagePlus size={16} color={COLORS.plumDark} />
                    <Text style={styles.receiptPickerText}>Chọn ảnh hóa đơn từ thư viện</Text>
                  </>
                )}
              </TactilePressable>
            )}
            {!!receiptError && <Text style={styles.receiptErrorText}>{receiptError}</Text>}
          </View>
        </ScrollView>

        <TactileButton
          label={submitting ? 'Đang ghi nhận...' : 'Xác nhận trừ tiền mặt'}
          variant="primary"
          size="lg"
          fullWidth
          loading={submitting}
          disabled={submitting}
          onPress={() => void handleSubmit()}
          style={s.elevated ? SHADOWS.plumCta : undefined}
        />
      </View>
    </KeyboardScreenRoot>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  headerRow: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: { width: 44 },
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
  balanceSub: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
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
  sectionLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary, marginBottom: SPACING.sm },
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
  receiptPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingVertical: SPACING.md,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
  },
  receiptPickerText: { fontSize: 12.5, fontWeight: '600', color: COLORS.plumDark },
  receiptPreviewWrap: {
    position: 'relative',
    alignSelf: 'flex-start',
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  receiptPreviewImg: {
    width: 112,
    height: 112,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
  },
  receiptRemoveBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.overlayStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptErrorText: {
    marginTop: 6,
    fontSize: 11.5,
    color: COLORS.red,
    fontWeight: '500',
  },
  inlineErrorText: {
    color: COLORS.red,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 6,
  },
});

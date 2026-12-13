import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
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
import { COLORS, fmtVND, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';

export const CashbookScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();
  const isIncome = s.activeScreen === '15_cash_in';
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);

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

  const options = isIncome
    ? ['Lương thưởng', 'Bán đồ cũ', 'Rút từ ATM', 'Được hoàn tiền', 'Khác']
    : ['Ăn uống', 'Mua sắm', 'Di chuyển', 'Hóa đơn', 'Khác'];
  const picked = isIncome ? s.cashSource : s.cashCategory;

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('05_home')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {isIncome ? '+ Thu tiền mặt bóp' : '- Chi tiền mặt bóp'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 18, paddingBottom: 20 }}
        >
          <Text style={styles.balanceSub}>
            Số dư tiền mặt hiện tại: {fmtVND(s.cashBalance)} ₫
          </Text>

          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>Số tiền mặt (₫)</Text>
            <TextInput
              keyboardType="numeric"
              value={s.cashAmount}
              onChangeText={(t) => s.setField('cashAmount', t.replace(/[^\d]/g, ''))}
              style={styles.amountInput}
            />
          </View>

          <View>
            <Text style={styles.sectionLabel}>
              {isIncome ? 'Nguồn thu tiền mặt' : 'Danh mục chi tiêu'}{' '}
              <Text style={{ color: COLORS.red }}>*</Text>
            </Text>
            <View style={styles.chipWrap}>
              {options.map((opt) => {
                const active = picked === opt;
                return (
                  <Pressable
                    key={opt}
                    onPress={() => s.setField(isIncome ? 'cashSource' : 'cashCategory', opt)}
                    style={[styles.catChip, active && styles.catChipActive]}
                  >
                    <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                      {opt}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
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
              onChangeText={(t) => s.setField('cashNote', t)}
              placeholder={
                picked === 'Khác'
                  ? 'Nhập nội dung cụ thể (bắt buộc)...'
                  : 'Ví dụ: Ăn trưa bún chả, tiền lương...'
              }
              placeholderTextColor={COLORS.placeholder}
              style={[
                styles.noteInput,
                picked === 'Khác' && !s.cashNote.trim() && { borderColor: '#F59E0B', borderWidth: 1 },
              ]}
            />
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
                <Pressable
                  onPress={() => {
                    s.setField('cashReceiptUrl', null);
                    setReceiptError(null);
                  }}
                  style={styles.receiptRemoveBtn}
                  accessibilityLabel="Xóa ảnh hóa đơn"
                >
                  <X size={14} color={COLORS.white} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={handlePickReceipt}
                disabled={uploadingReceipt}
                style={styles.receiptPickerBtn}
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
              </Pressable>
            )}
            {!!receiptError && <Text style={styles.receiptErrorText}>{receiptError}</Text>}
          </View>
        </ScrollView>

        <Pressable
          onPress={() => s.commitCash(isIncome)}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>
            {isIncome ? 'Xác nhận cộng tiền mặt' : 'Xác nhận trừ tiền mặt'}
          </Text>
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
  amountLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, marginBottom: 4 },
  amountInput: {
    width: '100%',
    textAlign: 'center',
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  sectionLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 8 },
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
  receiptPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
  },
  receiptPickerText: { fontSize: 12.5, fontWeight: '600', color: COLORS.plumDark },
  receiptPreviewWrap: {
    position: 'relative',
    alignSelf: 'flex-start',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  receiptPreviewImg: {
    width: 112,
    height: 112,
    borderRadius: 14,
    backgroundColor: COLORS.bgSoft,
  },
  receiptRemoveBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptErrorText: {
    marginTop: 6,
    fontSize: 11.5,
    color: COLORS.red,
    fontWeight: '500',
  },
});

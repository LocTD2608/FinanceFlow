import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, fmtVND, SHADOWS } from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';

export const CashbookScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const isIncome = s.activeScreen === '15_cash_in';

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
});

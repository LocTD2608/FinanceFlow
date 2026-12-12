import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MoneyFigure } from '../../components/MoneyFigure';
import { BUDGET_COLOR_POOL, BUDGET_ICON_POOL, COLORS, fmtVND, resolveIcon, SHADOWS } from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';

export const BudgetFormScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const parsedLimitVal = parseInt(String(s.draftBudgetLimit).replace(/[^\d]/g, ''), 10) || 0;
  const PreviewIcon = resolveIcon(s.draftBudgetIcon);

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('20_budget_limits')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Thêm danh mục mới</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 20, paddingBottom: 20 }}
        >
          <View style={styles.amountSection}>
            <Text style={styles.fieldLabel}>Hạn mức chi tiêu tháng</Text>
            <View style={styles.amountInputRow}>
              <TextInput
                keyboardType="numeric"
                value={parsedLimitVal > 0 ? fmtVND(parsedLimitVal) : ''}
                onChangeText={(t) => s.setField('draftBudgetLimit', t.replace(/[^\d]/g, ''))}
                placeholder="0"
                placeholderTextColor={COLORS.placeholder}
                style={styles.amountBigInput}
              />
              <Text style={styles.unitLabel}>₫</Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, marginTop: 12 }}
            >
              {[
                { label: '500k', val: 500000 },
                { label: '1 triệu', val: 1000000 },
                { label: '1,5 triệu', val: 1500000 },
                { label: '3 triệu', val: 3000000 },
                { label: '5 triệu', val: 5000000 },
              ].map((preset) => {
                const active = parsedLimitVal === preset.val;
                return (
                  <Pressable
                    key={preset.val}
                    onPress={() => s.setField('draftBudgetLimit', String(preset.val))}
                    style={[styles.presetBtn, active && styles.presetBtnActive]}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={{ gap: 8 }}>
            <View style={styles.nameRow}>
              <View style={[styles.previewOrb, { backgroundColor: `${s.draftBudgetColor}18` }]}>
                <PreviewIcon size={18} strokeWidth={2} color={s.draftBudgetColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Tên danh mục chi tiêu</Text>
                <TextInput
                  value={s.draftBudgetName}
                  onChangeText={(t) => s.setField('draftBudgetName', t)}
                  placeholder="Ví dụ: Ăn uống, Mua sắm, Đi lại..."
                  placeholderTextColor={COLORS.placeholder}
                  style={styles.nameInput}
                />
              </View>
            </View>

            {s.budgets.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, paddingTop: 2 }}
              >
                {s.budgets.map((b) => {
                  const active =
                    s.draftBudgetName.trim().toLowerCase() === b.name.trim().toLowerCase();
                  return (
                    <Pressable
                      key={b.id}
                      onPress={() => {
                        s.setField('draftBudgetName', b.name);
                        s.setField('draftBudgetIcon', b.iconKey);
                        s.setField('draftBudgetColor', b.color);
                        if (b.limit > 0) {
                          s.setField('draftBudgetLimit', String(b.limit));
                        }
                      }}
                      style={[styles.presetBtn, active && styles.presetBtnActive]}
                    >
                      <Text style={[styles.presetText, active && styles.presetTextActive]}>
                        {b.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          <View style={{ gap: 12 }}>
            <View style={styles.colorRow}>
              <Text style={styles.sectionLabel}>Màu & Biểu tượng</Text>
              <View style={styles.swatches}>
                {BUDGET_COLOR_POOL.map((c) => {
                  const isPicked = s.draftBudgetColor === c.hex;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => s.setField('draftBudgetColor', c.hex)}
                      style={[
                        styles.swatchCircle,
                        { backgroundColor: c.hex },
                        isPicked && styles.swatchPicked,
                      ]}
                    >
                      {isPicked && <Check size={12} strokeWidth={3} color={COLORS.white} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.iconGrid}>
              {BUDGET_ICON_POOL.map((item) => {
                const Ico = item.icon;
                const active = s.draftBudgetIcon === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => s.setField('draftBudgetIcon', item.id)}
                    style={[styles.iconCell, active && styles.iconCellActive]}
                  >
                    <Ico size={17} strokeWidth={2} color={active ? COLORS.white : COLORS.textSecondary} />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View>
            <Text style={[styles.sectionLabel, { marginBottom: 8 }]}>Nguồn áp dụng</Text>
            <View style={styles.segmentWrap}>
              {['Tất cả ví', 'Ví ngân hàng', 'Sổ tiền mặt bóp'].map((src) => {
                const active = s.draftBudgetSource === src;
                return (
                  <Pressable
                    key={src}
                    onPress={() => s.setField('draftBudgetSource', src)}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.segmentText, active && styles.segmentTextActive]}
                    >
                      {src}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>

        <Pressable
          onPress={() => s.setActiveScreen('07_budget_confirm')}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Tiếp tục xác nhận</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const BudgetConfirmScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const PickedIcon = resolveIcon(s.draftBudgetIcon);
  const limitNum = parseInt(String(s.draftBudgetLimit).replace(/[^\d]/g, ''), 10) || 1000000;

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('06_budget_form')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitle}>Xác nhận ngân sách</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <View style={{ gap: 20 }}>
          <View style={styles.confirmHero}>
            <View style={[styles.confirmIcon, { backgroundColor: `${s.draftBudgetColor}18` }]}>
              <PickedIcon size={24} color={s.draftBudgetColor} />
            </View>
            <Text style={styles.confirmName}>{s.draftBudgetName || 'Danh mục mới'}</Text>
            <View style={{ marginTop: 4 }}>
              <MoneyFigure value={fmtVND(limitNum)} unit="₫ / tháng" fontSize={24} />
            </View>
          </View>

          <View style={styles.detailTable}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Nguồn áp dụng</Text>
              <Text style={styles.detailVal}>{s.draftBudgetSource}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Cảnh báo tự động</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>
                Khi đạt 85% hạn mức
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => void s.commitBudget()}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
        >
          <Text style={styles.primaryBtnText}>Lưu & Áp dụng ngay</Text>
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
  amountSection: {
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgBorder,
  },
  fieldLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  amountInputRow: { marginTop: 6, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  amountBigInput: {
    flex: 1,
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  unitLabel: { fontSize: 16, fontWeight: '600', color: COLORS.textMuted },
  presetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: COLORS.bgPill,
  },
  presetBtnActive: { backgroundColor: COLORS.plumDark },
  presetText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  presetTextActive: { color: COLORS.white },
  nameRow: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewOrb: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameInput: {
    marginTop: 2,
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  colorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted },
  swatches: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatchCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchPicked: {
    transform: [{ scale: 1.12 }],
    borderWidth: 2,
    borderColor: COLORS.plumDark,
  },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconCell: {
    width: '18%',
    height: 44,
    borderRadius: 13,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCellActive: { backgroundColor: COLORS.plumDark },
  segmentWrap: {
    padding: 4,
    borderRadius: 13,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: COLORS.plumDark },
  segmentText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  segmentTextActive: { color: COLORS.white },
  primaryBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '600', color: COLORS.white },
  confirmHero: { alignItems: 'center', paddingVertical: 12 },
  confirmIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  confirmName: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  detailTable: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.bgBorder },
  detailRow: { paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between' },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  detailKey: { fontSize: 13, color: COLORS.textMuted },
  detailVal: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
});

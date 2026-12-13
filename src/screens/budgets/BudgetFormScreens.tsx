import React from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MoneyFigure } from '../../components/MoneyFigure';
import { TactilePressable } from '../../components/Motion';
import { TactileButton } from '../../components/ui/Primitives';
import {
  BUDGET_COLOR_POOL,
  BUDGET_ICON_POOL,
  COLORS,
  fmtVND,
  RADIUS,
  resolveIcon,
  SHADOWS,
  SPACING,
} from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';

export const BudgetFormScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const parsedLimitVal = parseInt(String(s.draftBudgetLimit).replace(/[^\d]/g, ''), 10) || 0;
  const PreviewIcon = resolveIcon(s.draftBudgetIcon);

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('20_budget_limits')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại hạn mức ngân sách"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>Thêm danh mục mới</Text>
        <View style={styles.headerSpacer} />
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
                  <TactilePressable
                    key={preset.val}
                    onPress={() => s.setField('draftBudgetLimit', String(preset.val))}
                    style={[styles.presetBtn, active && styles.presetBtnActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Chọn hạn mức ${preset.label}`}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {preset.label}
                    </Text>
                  </TactilePressable>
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
                    <TactilePressable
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
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn danh mục ${b.name}`}
                    >
                      <Text style={[styles.presetText, active && styles.presetTextActive]}>
                        {b.name}
                      </Text>
                    </TactilePressable>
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
                    <TactilePressable
                      key={c.id}
                      onPress={() => s.setField('draftBudgetColor', c.hex)}
                      style={[
                        styles.swatchCircle,
                        { backgroundColor: c.hex },
                        isPicked && styles.swatchPicked,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Màu ${c.label}`}
                    >
                      {isPicked && <Check size={12} strokeWidth={3} color={COLORS.white} />}
                    </TactilePressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.iconGrid}>
              {BUDGET_ICON_POOL.map((item) => {
                const Ico = item.icon;
                const active = s.draftBudgetIcon === item.id;
                return (
                  <TactilePressable
                    key={item.id}
                    onPress={() => s.setField('draftBudgetIcon', item.id)}
                    style={[styles.iconCell, active && styles.iconCellActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Biểu tượng ${item.label}`}
                  >
                    <Ico size={17} strokeWidth={2} color={active ? COLORS.white : COLORS.textSecondary} />
                  </TactilePressable>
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
                  <View key={src} style={styles.flexSegment}>
                    <TactilePressable
                      onPress={() => s.setField('draftBudgetSource', src)}
                      style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      accessibilityRole="button"
                      accessibilityLabel={src}
                    >
                      <Text
                        numberOfLines={1}
                        style={[styles.segmentText, active && styles.segmentTextActive]}
                      >
                        {src}
                      </Text>
                    </TactilePressable>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>

        <TactileButton
          label="Tiếp tục xác nhận"
          variant="primary"
          size="lg"
          fullWidth
          onPress={() => s.setActiveScreen('07_budget_confirm')}
          style={s.elevated ? SHADOWS.plumCta : undefined}
        />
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
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('06_budget_form')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại biểu mẫu"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>Xác nhận ngân sách</Text>
        <View style={styles.headerSpacer} />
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

        <TactileButton
          label="Lưu & Áp dụng ngay"
          variant="primary"
          size="lg"
          fullWidth
          onPress={() => void s.commitBudget()}
          style={s.elevated ? SHADOWS.plumCta : undefined}
        />
      </View>
    </View>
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
  amountSection: {
    paddingBottom: SPACING.lg,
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
    borderRadius: RADIUS.sm,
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
    gap: SPACING.md,
  },
  previewOrb: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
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
  swatches: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  swatchCircle: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchPicked: {
    transform: [{ scale: 1.12 }],
    borderWidth: 2,
    borderColor: COLORS.plumDark,
  },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  iconCell: {
    width: '18%',
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCellActive: { backgroundColor: COLORS.plumDark },
  segmentWrap: {
    padding: SPACING.xs,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  flexSegment: { flex: 1 },
  segmentBtn: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: 6,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: COLORS.plumDark },
  segmentText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  segmentTextActive: { color: COLORS.white },
  confirmHero: { alignItems: 'center', paddingVertical: SPACING.md },
  confirmIcon: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  confirmName: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  detailTable: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.bgBorder },
  detailRow: { paddingVertical: SPACING.md, flexDirection: 'row', justifyContent: 'space-between' },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  detailKey: { fontSize: 13, color: COLORS.textMuted },
  detailVal: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
});

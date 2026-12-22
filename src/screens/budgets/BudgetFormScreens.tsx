import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FieldError } from '../../components/FieldError';
import { KeyboardScreenRoot, scheduleScrollTo } from '../../components/KeyboardScreenRoot';
import { MoneyFigure } from '../../components/MoneyFigure';
import { TactilePressable } from '../../components/Motion';
import { TactileButton } from '../../components/ui/Primitives';
import { DEFAULT_EXPENSE_CATEGORIES } from '../../constants/seedData';
import {
  BUDGET_COLOR_POOL,
  CATEGORY_ICON_POOL,
  COLORS,
  fmtVND,
  RADIUS,
  resolveIcon,
  SHADOWS,
  SPACING,
} from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';
import type { BudgetItem, ExpenseCategoryOption, IconKey } from '../../types/finance';
import { useKeyboardInset } from '../../utils/useKeyboardInset';

export interface BudgetCategoryChip {
  id: string;
  name: string;
  iconKey: IconKey;
  color: string;
  isDefault: boolean;
  limit: number;
}

export const buildBudgetCategoryChips = (
  expenseCategories: ExpenseCategoryOption[],
  budgets: BudgetItem[]
): BudgetCategoryChip[] => {
  const baseList =
    expenseCategories && expenseCategories.length > 0
      ? expenseCategories
      : DEFAULT_EXPENSE_CATEGORIES;

  const budgetByKey = new Map<string, BudgetItem>();
  budgets.forEach((b) => {
    budgetByKey.set(b.name.trim().toLowerCase(), b);
  });

  const seen = new Set<string>();
  const chips: BudgetCategoryChip[] = [];

  baseList.forEach((cat) => {
    const key = cat.name.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    const matchingBudget = budgetByKey.get(key);
    chips.push({
      id: cat.id,
      name: cat.name,
      iconKey: cat.iconKey,
      color: cat.color,
      isDefault: !!cat.isDefault,
      limit: matchingBudget?.limit ?? 0,
    });
  });

  budgets.forEach((b) => {
    const key = b.name.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    chips.push({
      id: b.id,
      name: b.name,
      iconKey: b.iconKey,
      color: b.color,
      isDefault: !!b.isDefault,
      limit: b.limit ?? 0,
    });
  });

  return chips.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
};

export const BudgetFormScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [limitError, setLimitError] = useState('');
  const [nameError, setNameError] = useState('');
  const parsedLimitVal = parseInt(String(s.draftBudgetLimit).replace(/[^\d]/g, ''), 10) || 0;
  const PreviewIcon = resolveIcon(s.draftBudgetIcon);
  const categoryChips = useMemo(
    () => buildBudgetCategoryChips(s.expenseCategories, s.budgets),
    [s.expenseCategories, s.budgets]
  );

  const handleContinue = () => {
    const nextLimitErr =
      parsedLimitVal <= 0 ? 'Vui lòng nhập hạn mức chi tiêu lớn hơn 0 ₫.' : '';
    const nextNameErr = !s.draftBudgetName.trim()
      ? 'Vui lòng nhập hoặc chọn tên danh mục chi tiêu.'
      : '';
    setLimitError(nextLimitErr);
    setNameError(nextNameErr);
    if (nextLimitErr || nextNameErr) return;
    s.setActiveScreen('07_budget_confirm');
  };

  return (
    <KeyboardScreenRoot
      keyboardHeight={keyboardHeight}
      style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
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

      <View style={[styles.whiteSheet, { paddingBottom: 0 }]}>
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            gap: 20,
            paddingBottom: keyboardVisible ? 24 : Math.max(insets.bottom, 12) + 108,
          }}
        >
          <View style={styles.amountSection}>
            <Text style={styles.fieldLabel}>Hạn mức chi tiêu tháng</Text>
            <View style={styles.amountInputRow}>
              <TextInput
                keyboardType="numeric"
                value={parsedLimitVal > 0 ? fmtVND(parsedLimitVal) : ''}
                onChangeText={(t) => {
                  s.setField('draftBudgetLimit', t.replace(/[^\d]/g, ''));
                  if (limitError) setLimitError('');
                }}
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
                    onPress={() => {
                      s.setField('draftBudgetLimit', String(preset.val));
                      if (limitError) setLimitError('');
                    }}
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
            <FieldError message={limitError} />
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
                  onFocus={() => scheduleScrollTo(scrollRef, 140)}
                  onChangeText={(t) => {
                    s.setField('draftBudgetName', t);
                    if (nameError) setNameError('');
                  }}
                  placeholder="Ví dụ: Ăn uống, Mua sắm, Đi lại..."
                  placeholderTextColor={COLORS.placeholder}
                  style={styles.nameInput}
                />
              </View>
            </View>
            <FieldError message={nameError} />

            {categoryChips.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, paddingTop: 2 }}
              >
                {categoryChips.map((chip) => {
                  const active =
                    s.draftBudgetName.trim().toLowerCase() === chip.name.trim().toLowerCase();
                  return (
                    <TactilePressable
                      key={chip.id}
                      onPress={() => {
                        s.setField('draftBudgetName', chip.name);
                        s.setField('draftBudgetIcon', chip.iconKey);
                        s.setField('draftBudgetColor', chip.color);
                        if (nameError) setNameError('');
                        if (chip.limit > 0) {
                          s.setField('draftBudgetLimit', String(chip.limit));
                          if (limitError) setLimitError('');
                        }
                      }}
                      style={[styles.presetBtn, active && styles.presetBtnActive]}
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn danh mục ${chip.name}`}
                    >
                      <Text style={[styles.presetText, active && styles.presetTextActive]}>
                        {chip.name}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          <View style={styles.pickerSection}>
            <View style={styles.pickerHeaderRow}>
              <Text style={styles.sectionLabel}>Màu sắc danh mục</Text>
              <Text style={styles.pickedMetaText}>
                {BUDGET_COLOR_POOL.find((c) => c.hex === s.draftBudgetColor)?.label || 'Tùy chỉnh'}
              </Text>
            </View>
            <View style={styles.swatchesGrid}>
              {BUDGET_COLOR_POOL.map((c) => {
                const isPicked = s.draftBudgetColor.toUpperCase() === c.hex.toUpperCase();
                return (
                  <TactilePressable
                    key={c.id}
                    minTouchTarget
                    onPress={() => s.setField('draftBudgetColor', c.hex)}
                    style={[
                      styles.swatchSlot,
                      isPicked && { borderColor: c.hex, backgroundColor: `${c.hex}18` },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Màu ${c.label}`}
                    accessibilityState={{ selected: isPicked }}
                  >
                    <View style={[styles.swatchCircle, { backgroundColor: c.hex }]}>
                      {isPicked && <Check size={14} strokeWidth={3} color={COLORS.white} />}
                    </View>
                  </TactilePressable>
                );
              })}
            </View>

            <View style={styles.pickerHeaderRow}>
              <Text style={styles.sectionLabel}>Biểu tượng</Text>
              <Text style={styles.pickedMetaText}>
                {CATEGORY_ICON_POOL.find((i) => i.id === s.draftBudgetIcon)?.label || 'Biểu tượng'}
              </Text>
            </View>
            <View style={styles.iconGrid}>
              {Array.from({ length: Math.ceil(CATEGORY_ICON_POOL.length / 5) }).map((_, rowIdx) => {
                const rowItems = CATEGORY_ICON_POOL.slice(rowIdx * 5, rowIdx * 5 + 5);
                return (
                  <View key={`icon-row-${rowIdx}`} style={styles.iconGridRow}>
                    {rowItems.map((item) => {
                      const Ico = item.icon;
                      const active = s.draftBudgetIcon === item.id;
                      return (
                        <TactilePressable
                          key={item.id}
                          onPress={() => s.setField('draftBudgetIcon', item.id)}
                          style={[
                            styles.iconCell,
                            active && { backgroundColor: s.draftBudgetColor },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Biểu tượng ${item.label}`}
                          accessibilityState={{ selected: active }}
                        >
                          <Ico
                            size={18}
                            strokeWidth={2}
                            color={active ? COLORS.white : COLORS.textSecondary}
                          />
                          <Text
                            numberOfLines={1}
                            style={[styles.iconCellLabel, active && styles.iconCellLabelActive]}
                          >
                            {item.label}
                          </Text>
                        </TactilePressable>
                      );
                    })}
                    {rowItems.length < 5 &&
                      Array.from({ length: 5 - rowItems.length }).map((__, padIdx) => (
                        <View key={`pad-${padIdx}`} style={styles.iconCellSpacer} />
                      ))}
                  </View>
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
          <View style={{ paddingTop: 4 }}>
            <TactileButton
              label="Tiếp tục xác nhận"
              variant="primary"
              size="lg"
              fullWidth
              onPress={handleContinue}
              style={s.elevated ? SHADOWS.plumCta : undefined}
            />
          </View>
        </ScrollView>
      </View>
    </KeyboardScreenRoot>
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

      <View style={[styles.whiteSheet, { paddingBottom: Math.max(insets.bottom, 12) + 104 }]}>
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
          loading={s.budgetSubmitting}
          disabled={s.budgetSubmitting}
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
  pickerSection: { gap: SPACING.md },
  pickerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  pickedMetaText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumAccent },
  swatchesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  swatchSlot: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchCircle: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGrid: { gap: SPACING.sm },
  iconGridRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  iconCell: {
    flex: 1,
    minHeight: 54,
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  iconCellSpacer: {
    flex: 1,
  },
  iconCellLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  iconCellLabelActive: {
    color: COLORS.white,
  },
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

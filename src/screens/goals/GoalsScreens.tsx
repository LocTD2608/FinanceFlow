import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  Search,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LiquidSavingsOrb } from '../../components/Charts';
import { KeyboardScreenRoot, scheduleScrollTo } from '../../components/KeyboardScreenRoot';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure } from '../../components/MoneyFigure';
import { AnimatedProgressBar, TactilePressable } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { TactileToggleSwitch } from '../../components/TactileToggleSwitch';
import { COLORS, fmtVND, RADIUS, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useKeyboardInset } from '../../utils/useKeyboardInset';

export const GoalsOverviewScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    void s.syncGoalsFromBackend(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const isAllGoalsMode = s.selectedGoalId === 'all';
  const totalCurrentAll = s.goals.reduce((sum, g) => sum + (g.current || 0), 0);
  const totalTargetAll = s.goals.reduce((sum, g) => sum + (g.target || 0), 0) || 1;
  const activeGoal = isAllGoalsMode
    ? null
    : s.goals.find((g) => g.id === s.selectedGoalId) || s.goals[0];

  const filteredGoals = s.goals.filter((g) =>
    g.name.toLowerCase().includes(s.goalSearch.toLowerCase())
  );

  const goalTabIds = ['all', ...s.goals.map((g) => g.id)];
  const currentTabIdx = Math.max(goalTabIds.indexOf(s.selectedGoalId), 0);
  const pillsScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const selectGoalByTabIdx = (nextIdx: number) => {
    const wrappedIdx = (nextIdx + goalTabIds.length) % goalTabIds.length;
    s.setField('selectedGoalId', goalTabIds[wrappedIdx]);
    pillsScrollRef.current?.scrollTo({
      x: Math.max(0, wrappedIdx * 96 - 48),
      animated: true,
    });
  };

  const stepGoalSelection = (dir: number) => {
    selectGoalByTabIdx(currentTabIdx + dir);
  };

  const stepGoalRef = useRef(stepGoalSelection);
  stepGoalRef.current = stepGoalSelection;

  const staticSwipeResponder = useMemo(
    () =>
      typeof PanResponder?.create === 'function'
        ? PanResponder.create({
            onMoveShouldSetPanResponder: (_, g) =>
              Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
            onPanResponderRelease: (_, g) => {
              if (g.dx < -26) stepGoalRef.current(1);
              else if (g.dx > 26) stepGoalRef.current(-1);
            },
          })
        : { panHandlers: {} },
    []
  );

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <TactilePressable
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Trang chủ"
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </TactilePressable>
          <Text style={styles.headerTitle}>Mục tiêu tích lũy</Text>
          <TactilePressable
            onPress={() => s.setActiveScreen('24_goal_add')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Thêm mục tiêu tích lũy"
          >
            <Plus size={17} color={COLORS.plumDark} />
          </TactilePressable>
        </View>
      </View>

      <View {...staticSwipeResponder.panHandlers} style={styles.orbSection}>
        <LiquidSavingsOrb
          current={isAllGoalsMode ? totalCurrentAll : activeGoal?.current || 0}
          target={isAllGoalsMode ? totalTargetAll : activeGoal?.target || 1}
          elevated={s.elevated}
          onAction={() => {
            let targetId = s.selectedGoalId;
            if (isAllGoalsMode && s.goals[0]) {
              targetId = s.goals[0].id;
              s.setField('selectedGoalId', targetId);
            }
            if (targetId && targetId !== 'all') {
              void s.fetchGoalDetail(targetId);
            }
            s.setField('goalActionMode', 'deposit');
            s.setActiveScreen('30_goal_detail');
          }}
        />
      </View>

      <View style={styles.goalBarRow}>
        <TactilePressable
          onPress={() => stepGoalSelection(-1)}
          style={styles.stepBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Mục tiêu trước"
        >
          <ChevronLeft size={14} color={COLORS.plumDark} />
        </TactilePressable>

        <ScrollView
          ref={pillsScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
        >
          <TactilePressable
            onPress={() => selectGoalByTabIdx(0)}
            style={[styles.goalPill, isAllGoalsMode && styles.goalPillActive]}
            hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
          >
            <Text style={[styles.goalPillText, isAllGoalsMode && styles.goalPillTextActive]}>
              Tất cả ({s.goals.length})
            </Text>
          </TactilePressable>

          {s.goals.map((g, idx) => {
            const isActive = !isAllGoalsMode && g.id === s.selectedGoalId;
            return (
              <TactilePressable
                key={g.id}
                onPress={() => selectGoalByTabIdx(idx + 1)}
                style={[styles.goalPill, isActive && styles.goalPillActive]}
                hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
              >
                <Text style={[styles.goalPillText, isActive && styles.goalPillTextActive]}>
                  {g.name}
                </Text>
              </TactilePressable>
            );
          })}
        </ScrollView>

        <TactilePressable
          onPress={() => stepGoalSelection(1)}
          style={styles.stepBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Mục tiêu tiếp theo"
        >
          <ChevronRight size={14} color={COLORS.plumDark} />
        </TactilePressable>
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 112 }}
      >
        <View style={styles.listHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.listTitle}>Danh sách mục tiêu ({filteredGoals.length})</Text>
            {s.goalsLoading && <ActivityIndicator size="small" color={COLORS.plumAccent} />}
          </View>
          {s.multiSelectMode && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {s.selectedItemIds.length > 0 && (
                <TactilePressable
                  onPress={() => s.bulkDeleteSelected('goal')}
                  style={styles.bulkDelBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                >
                  <Text style={styles.bulkDelText}>Xóa ({s.selectedItemIds.length})</Text>
                </TactilePressable>
              )}
              <TactilePressable
                onPress={() => {
                  s.setField('multiSelectMode', false);
                  s.setField('selectedItemIds', []);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Text style={styles.doneText}>Xong</Text>
              </TactilePressable>
            </View>
          )}
        </View>

        <View style={styles.searchPill}>
          <Search size={13} color={COLORS.textMuted} />
          <TextInput
            value={s.goalSearch}
            onChangeText={(t) => s.setField('goalSearch', t)}
            placeholder="Tìm kiếm mục tiêu..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {!!s.goalSearch && (
            <TactilePressable
              onPress={() => s.setField('goalSearch', '')}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Xóa tìm kiếm"
            >
              <X size={13} color={COLORS.textMuted} />
            </TactilePressable>
          )}
        </View>

        {filteredGoals.map((g, idx) => {
          const pct = Math.min(Math.round((g.current / Math.max(g.target, 1)) * 100), 100);
          const isChecked = s.selectedItemIds.includes(g.id);
          return (
            <TactilePressable
              key={g.id}
              onLongPress={() => {
                if (!s.multiSelectMode) {
                  s.setField('contextMenuItem', {
                    id: g.id,
                    kind: 'goal',
                    title: g.name,
                    subtitle: `Đạt ${pct}% • Mục tiêu ${fmtVND(g.target)} ₫`,
                    amount: g.current,
                    limitAmount: g.target,
                    deadline: g.deadline,
                    isNegative: false,
                    iconKey: g.iconKey,
                    iconBg: COLORS.bgChip,
                    iconColor: COLORS.plumAccent,
                  });
                }
              }}
              onPress={() => {
                if (s.multiSelectMode) {
                  s.toggleMultiSelectId(g.id);
                  return;
                }
                s.setField('selectedGoalId', g.id);
                s.setField('goalActionMode', 'deposit');
                void s.fetchGoalDetail(g.id);
                s.setActiveScreen('30_goal_detail');
              }}
              style={[
                styles.goalCardRow,
                idx > 0 && styles.hairlineTop,
                isChecked && styles.rowChecked,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Mục tiêu ${g.name}, đạt ${pct}%`}
            >
              <View style={styles.goalCardTop}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1 }}>
                  {s.multiSelectMode &&
                    (isChecked ? (
                      <CheckCircle2 size={18} color={COLORS.plumAccent} style={{ marginTop: 2 }} />
                    ) : (
                      <Circle size={18} color={COLORS.placeholder} style={{ marginTop: 2 }} />
                    ))}
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.goalName}>
                      {g.name}
                    </Text>
                    <Text style={styles.goalDeadline}>Hạn: {g.deadline}</Text>
                    <Text style={styles.goalPctText}>{pct}% hoàn thành</Text>
                  </View>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <MoneyFigure value={fmtVND(g.current)} unit="₫" fontSize={13.5} />
                  <Text style={styles.goalTarget}>/ {fmtVND(g.target)} ₫</Text>
                </View>
              </View>

              <AnimatedProgressBar
                progress={pct / 100}
                color={COLORS.plumSoft}
                trackColor={COLORS.bgChip}
                height={6}
              />
            </TactilePressable>
          );
        })}
      </ScrollableBottomSheet>
    </View>
  );
};

export const GoalAddScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [targetError, setTargetError] = useState<string | null>(null);
  const [deadlineError, setDeadlineError] = useState<string | null>(null);

  const parsedTargetVal = parseInt(String(s.newGoalTarget).replace(/[^\d]/g, ''), 10) || 0;
  const [mmStr, yyyyStr] = String(s.newGoalDeadline || '').split('/');
  const targetMonth = parseInt(mmStr, 10);
  const targetYear = parseInt(yyyyStr, 10);
  const monthsLeft =
    targetMonth >= 1 && targetMonth <= 12 && targetYear >= 2026
      ? Math.max((targetYear - 2026) * 12 + (targetMonth - 12), 1)
      : 12;
  const monthlyEstimate = parsedTargetVal > 0 ? Math.ceil(parsedTargetVal / monthsLeft) : 0;

  const handleCreateGoal = async () => {
    setNameError(null);
    setTargetError(null);
    setDeadlineError(null);
    const res = await s.createGoal(s.newGoalName, parsedTargetVal, s.newGoalDeadline, {
      inlineValidation: true,
    });
    if (res && !res.ok) {
      if (res.field === 'name') setNameError(res.message || null);
      else if (res.field === 'target') setTargetError(res.message || null);
      else if (res.field === 'deadline') setDeadlineError(res.message || null);
    }
  };

  return (
    <KeyboardScreenRoot
      keyboardHeight={keyboardHeight}
      style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
      <View style={styles.headerRowPlain}>
        <TactilePressable
          onPress={() => s.setActiveScreen('29_goals')}
          style={styles.whiteBackBtn}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitlePlain}>Thêm mục tiêu tài chính</Text>
        <View style={{ width: 36 }} />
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
          contentContainerStyle={{ gap: 22, paddingBottom: 24 }}
        >
          <View style={styles.amountSection}>
            <Text style={styles.fieldLabel}>Số tiền mục tiêu</Text>
            <View style={styles.amountInputRow}>
              <TextInput
                keyboardType="numeric"
                value={parsedTargetVal > 0 ? fmtVND(parsedTargetVal) : ''}
                onChangeText={(t) => {
                  setTargetError(null);
                  s.setField('newGoalTarget', t.replace(/[^\d]/g, ''));
                }}
                placeholder="0"
                placeholderTextColor={COLORS.placeholder}
                style={styles.amountBigInput}
              />
              <Text style={styles.unitLabel}>₫</Text>
            </View>
            {!!targetError && <Text style={styles.inlineErrorText}>{targetError}</Text>}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, marginTop: 12 }}
            >
              {[10000000, 20000000, 35000000, 50000000].map((preset) => {
                const active = parsedTargetVal === preset;
                return (
                  <TactilePressable
                    key={preset}
                    onPress={() => {
                      setTargetError(null);
                      s.setField('newGoalTarget', String(preset));
                    }}
                    style={[styles.presetBtn, active && styles.presetBtnActive]}
                    hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {preset / 1000000} triệu
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={{ gap: 18 }}>
            <View>
              <View style={styles.underlineField}>
                <Text style={styles.fieldLabel}>Tên mục tiêu</Text>
                <TextInput
                  value={s.newGoalName}
                  onFocus={() => scheduleScrollTo(scrollRef, 170)}
                  onChangeText={(t) => {
                    setNameError(null);
                    s.setField('newGoalName', t);
                  }}
                  placeholder="Ví dụ: Mua xe máy điện, Du lịch..."
                  placeholderTextColor={COLORS.placeholder}
                  style={styles.textFieldInput}
                />
              </View>
              {!!nameError && <Text style={styles.inlineErrorText}>{nameError}</Text>}
            </View>

            <View>
              <View style={styles.underlineField}>
                <View style={styles.deadlineHeader}>
                  <Text style={styles.fieldLabel}>Ngày tới hạn (MM/YYYY)</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {['06/2027', '10/2027', '12/2027'].map((d) => (
                      <TactilePressable
                        key={d}
                        onPress={() => {
                          setDeadlineError(null);
                          s.setField('newGoalDeadline', d);
                        }}
                        style={[
                          styles.deadlineChip,
                          s.newGoalDeadline === d && styles.deadlineChipActive,
                        ]}
                        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                      >
                        <Text
                          style={[
                            styles.deadlineChipText,
                            s.newGoalDeadline === d && styles.deadlineChipTextActive,
                          ]}
                        >
                          {d}
                        </Text>
                      </TactilePressable>
                    ))}
                  </View>
                </View>
                <TextInput
                  value={s.newGoalDeadline}
                  onFocus={() => scheduleScrollTo(scrollRef, 'end')}
                  onChangeText={(t) => {
                    setDeadlineError(null);
                    s.setField('newGoalDeadline', t);
                  }}
                  placeholder="10/2027"
                  placeholderTextColor={COLORS.placeholder}
                  style={styles.textFieldInput}
                />
              </View>
              {!!deadlineError && <Text style={styles.inlineErrorText}>{deadlineError}</Text>}
            </View>
          </View>

          <View style={{ gap: 12 }}>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleTitle}>Trích tự động 10% thu nhập</Text>
                <Text style={styles.toggleSub}>Tự động trích từ Ví tiền ảo mỗi kỳ</Text>
              </View>
              <TactileToggleSwitch
                checked={s.autoSaveGoalEnabled}
                onChange={() => s.setField('autoSaveGoalEnabled', !s.autoSaveGoalEnabled)}
                label="Trích tự động 10% thu nhập"
              />
            </View>

            {parsedTargetVal > 0 && (
              <View style={styles.estimateBanner}>
                <Text style={styles.estimateLabel}>Ước tính tích lũy ({monthsLeft} tháng)</Text>
                <Text style={styles.estimateVal}>~{fmtVND(monthlyEstimate)} ₫ / tháng</Text>
              </View>
            )}
          </View>
        </ScrollView>

        <TactilePressable
          disabled={s.goalsSubmitting}
          onPress={() => void handleCreateGoal()}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta, s.goalsSubmitting && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel="Tạo mục tiêu tích lũy"
        >
          {s.goalsSubmitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryBtnText}>Tạo mục tiêu tích lũy</Text>
          )}
        </TactilePressable>
      </View>
    </KeyboardScreenRoot>
  );
};

export const GoalDetailScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const goalObj = s.goals.find((g) => g.id === s.selectedGoalId) || s.goals[0];

  useEffect(() => {
    if (goalObj?.id) {
      void s.fetchGoalDetail(goalObj.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goalObj?.id]);

  if (!goalObj) return null;

  const pct = Math.min(Math.round((goalObj.current / Math.max(goalObj.target, 1)) * 100), 100);

  const handleGoalAction = async () => {
    setAmountError(null);
    const res = await s.commitGoalAction({ inlineValidation: true });
    if (res && !res.ok) {
      setAmountError(res.message || null);
    }
  };

  return (
    <KeyboardScreenRoot
      keyboardHeight={keyboardHeight}
      style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
      <View style={styles.headerRowPlain}>
        <TactilePressable
          onPress={() => s.setActiveScreen('29_goals')}
          style={styles.whiteBackBtn}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text numberOfLines={1} style={[styles.headerTitlePlain, { maxWidth: 220 }]}>
          {goalObj.name}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.detailSheet}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 20,
          paddingBottom: keyboardVisible ? 24 : 112,
          gap: 18,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.detailTopRow}>
          <View>
            <Text style={styles.fieldLabel}>Số dư đã tích lũy ({pct}%)</Text>
            <View style={{ marginTop: 2 }}>
              <MoneyFigure value={fmtVND(goalObj.current)} unit="₫" fontSize={22} />
            </View>
          </View>
          <Text style={styles.goalTarget}>Mục tiêu: {fmtVND(goalObj.target)} ₫</Text>
        </View>

        <AnimatedProgressBar
          progress={pct / 100}
          color={COLORS.plumSoft}
          trackColor={COLORS.bgChip}
          height={8}
        />

        <View style={styles.modePillBar}>
          {[
            { id: 'deposit' as const, label: '+ Nạp từ Ví ảo' },
            { id: 'withdraw' as const, label: '- Rút về Ví ảo' },
          ].map((m) => {
            const active = s.goalActionMode === m.id;
            return (
              <View key={m.id} style={styles.flexOne}>
                <TactilePressable
                  onPress={() => {
                    setAmountError(null);
                    s.setField('goalActionMode', m.id);
                  }}
                  style={[styles.modePillBtn, active && styles.modePillBtnActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.modePillText, active && styles.modePillTextActive]}>
                    {m.label}
                  </Text>
                </TactilePressable>
              </View>
            );
          })}
        </View>

        <View>
          <View style={styles.amountHeaderRow}>
            <Text style={styles.fieldLabel}>
              Số tiền {s.goalActionMode === 'deposit' ? 'nạp vào quỹ' : 'rút về Ví tiền ảo'} (₫)
            </Text>
            <Text style={styles.virtualHint}>Ví tiền ảo: {fmtVND(s.virtualBalance)} ₫</Text>
          </View>
          <TextInput
            keyboardType="numeric"
            value={s.goalActionAmount}
            onFocus={() => scheduleScrollTo(scrollRef, 150)}
            onChangeText={(t) => {
              setAmountError(null);
              s.setField('goalActionAmount', t.replace(/[^\d]/g, ''));
            }}
            style={styles.softAmountInput}
          />
          {!!amountError && <Text style={styles.inlineErrorText}>{amountError}</Text>}
        </View>

        <TactilePressable
          disabled={s.goalsSubmitting}
          onPress={() => void handleGoalAction()}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta, s.goalsSubmitting && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          {s.goalsSubmitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryBtnText}>
              {s.goalActionMode === 'deposit'
                ? 'Xác nhận nạp từ Ví tiền ảo'
                : 'Xác nhận rút về Ví tiền ảo'}
            </Text>
          )}
        </TactilePressable>

        <View style={styles.historyBlock}>
          <Text style={styles.historyTitle}>Lịch sử nạp / rút quỹ</Text>
          {goalObj.history.length === 0 ? (
            <Text style={styles.emptyHistory}>Chưa có giao dịch nạp/rút nào cho quỹ này.</Text>
          ) : (
            goalObj.history.map((h, idx) => (
              <View key={h.id} style={[styles.historyRow, idx > 0 && styles.hairlineTop]}>
                <View>
                  <Text style={styles.historyType}>{h.type}</Text>
                  <Text style={styles.historySource}>
                    {h.source} • {h.time}
                  </Text>
                </View>
                <MoneyFigure
                  sign={h.amount >= 0 ? '+' : '-'}
                  value={fmtVND(h.amount)}
                  unit="₫"
                  fontSize={13}
                  color={h.amount >= 0 ? COLORS.green : COLORS.textPrimary}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </KeyboardScreenRoot>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  header: { paddingHorizontal: 20, paddingBottom: 8, zIndex: 10 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orbBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.plumDark },
  orbSection: { paddingTop: 4, paddingBottom: 12, alignItems: 'center', zIndex: 10 },
  goalBarRow: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 10,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,255,255,0.68)',
  },
  goalPillActive: { backgroundColor: COLORS.plumDark },
  goalPillText: { fontSize: 11.5, fontWeight: '600', color: COLORS.textBody },
  goalPillTextActive: { color: COLORS.white },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  listTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  bulkDelBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.red },
  bulkDelText: { fontSize: 11, fontWeight: '700', color: COLORS.white },
  doneText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumAccent },
  searchPill: {
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 12, color: COLORS.textPrimary, paddingVertical: 0 },
  goalCardRow: { paddingVertical: 14, gap: 10, borderRadius: RADIUS.sm },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  rowChecked: { backgroundColor: COLORS.bgPill, paddingHorizontal: 6 },
  goalCardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  goalName: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  goalDeadline: { fontSize: 11, color: COLORS.textMuted },
  goalPctText: { fontSize: 11, fontWeight: '500', color: COLORS.plumAccent },
  goalTarget: { fontSize: 10.5, color: COLORS.textMuted, fontVariant: ['tabular-nums'] },
  headerRowPlain: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  whiteBackBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitlePlain: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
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
  amountSection: { paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: COLORS.bgBorder },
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
  presetBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.sm, backgroundColor: COLORS.bgPill },
  presetBtnActive: { backgroundColor: COLORS.plumDark },
  presetText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  presetTextActive: { color: COLORS.white },
  underlineField: { paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: COLORS.bgBorder },
  textFieldInput: {
    marginTop: 4,
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  deadlineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  deadlineChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.xs, backgroundColor: COLORS.bgPill },
  deadlineChipActive: { backgroundColor: COLORS.plumDark },
  deadlineChipText: { fontSize: 10.5, fontWeight: '600', color: COLORS.textSecondary },
  deadlineChipTextActive: { color: COLORS.white },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  toggleTitle: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  toggleSub: { fontSize: 11.5, color: COLORS.textMuted },
  estimateBanner: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgApp,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  estimateLabel: { fontSize: 11.5, color: COLORS.textSecondary },
  estimateVal: { fontSize: 11.5, fontWeight: '700', color: COLORS.plumDark },
  primaryBtn: {
    width: '100%',
    minHeight: 48,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '600', color: COLORS.white },
  detailSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: 8,
  },
  detailTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modePillBar: {
    padding: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    gap: 4,
  },
  flexOne: { flex: 1 },
  modePillBtn: { paddingVertical: 8, borderRadius: RADIUS.pill, alignItems: 'center' },
  modePillBtnActive: { backgroundColor: COLORS.plumDark },
  modePillText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  modePillTextActive: { color: COLORS.white },
  amountHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  virtualHint: { fontSize: 10.5, fontWeight: '600', color: COLORS.plumAccent },
  softAmountInput: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  historyBlock: { paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.bgBorder },
  historyTitle: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 8 },
  emptyHistory: { paddingVertical: 16, textAlign: 'center', fontSize: 12, color: COLORS.textMuted },
  historyRow: { paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyType: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary },
  historySource: { fontSize: 11, color: COLORS.textMuted },
  inlineErrorText: {
    color: COLORS.red,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 6,
  },
});

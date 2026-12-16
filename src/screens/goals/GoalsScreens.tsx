import React, { useEffect, useMemo, useRef } from 'react';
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
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure } from '../../components/MoneyFigure';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { TactileToggleSwitch } from '../../components/TactileToggleSwitch';
import { COLORS, fmtVND, SHADOWS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';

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
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -26) stepGoalRef.current(1);
          else if (g.dx > 26) stepGoalRef.current(-1);
        },
      }),
    []
  );

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <Pressable
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </Pressable>
          <Text style={styles.headerTitle}>Mục tiêu tích lũy</Text>
          <Pressable
            onPress={() => s.setActiveScreen('24_goal_add')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
          >
            <Plus size={17} color={COLORS.plumDark} />
          </Pressable>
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
        <Pressable onPress={() => stepGoalSelection(-1)} style={styles.stepBtn}>
          <ChevronLeft size={14} color={COLORS.plumDark} />
        </Pressable>

        <ScrollView
          ref={pillsScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
        >
          <Pressable
            onPress={() => selectGoalByTabIdx(0)}
            style={[styles.goalPill, isAllGoalsMode && styles.goalPillActive]}
          >
            <Text style={[styles.goalPillText, isAllGoalsMode && styles.goalPillTextActive]}>
              Tất cả ({s.goals.length})
            </Text>
          </Pressable>

          {s.goals.map((g, idx) => {
            const isActive = !isAllGoalsMode && g.id === s.selectedGoalId;
            return (
              <Pressable
                key={g.id}
                onPress={() => selectGoalByTabIdx(idx + 1)}
                style={[styles.goalPill, isActive && styles.goalPillActive]}
              >
                <Text style={[styles.goalPillText, isActive && styles.goalPillTextActive]}>
                  {g.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Pressable onPress={() => stepGoalSelection(1)} style={styles.stepBtn}>
          <ChevronRight size={14} color={COLORS.plumDark} />
        </Pressable>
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
                <Pressable
                  onPress={() => s.bulkDeleteSelected('goal')}
                  style={styles.bulkDelBtn}
                >
                  <Text style={styles.bulkDelText}>Xóa ({s.selectedItemIds.length})</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => {
                  s.setField('multiSelectMode', false);
                  s.setField('selectedItemIds', []);
                }}
              >
                <Text style={styles.doneText}>Xong</Text>
              </Pressable>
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
            <Pressable onPress={() => s.setField('goalSearch', '')}>
              <X size={13} color={COLORS.textMuted} />
            </Pressable>
          )}
        </View>

        {filteredGoals.map((g, idx) => {
          const pct = Math.min(Math.round((g.current / Math.max(g.target, 1)) * 100), 100);
          const isChecked = s.selectedItemIds.includes(g.id);
          return (
            <Pressable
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
            >
              <View style={styles.goalCardTop}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1 }}>
                  {s.multiSelectMode &&
                    (isChecked ? (
                      <CheckCircle2 size={18} color={COLORS.plumAccent} style={{ marginTop: 2 }} />
                    ) : (
                      <Circle size={18} color="#C4BDD0" style={{ marginTop: 2 }} />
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

              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${pct}%` }]} />
              </View>
            </Pressable>
          );
        })}
      </ScrollableBottomSheet>
    </View>
  );
};

export const GoalAddScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();

  const parsedTargetVal = parseInt(String(s.newGoalTarget).replace(/[^\d]/g, ''), 10) || 0;
  const [mmStr, yyyyStr] = String(s.newGoalDeadline || '').split('/');
  const targetMonth = parseInt(mmStr, 10);
  const targetYear = parseInt(yyyyStr, 10);
  const monthsLeft =
    targetMonth >= 1 && targetMonth <= 12 && targetYear >= 2026
      ? Math.max((targetYear - 2026) * 12 + (targetMonth - 12), 1)
      : 12;
  const monthlyEstimate = parsedTargetVal > 0 ? Math.ceil(parsedTargetVal / monthsLeft) : 0;

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRowPlain}>
        <Pressable onPress={() => s.setActiveScreen('29_goals')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text style={styles.headerTitlePlain}>Thêm mục tiêu tài chính</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.whiteSheet}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 22, paddingBottom: 20 }}
        >
          <View style={styles.amountSection}>
            <Text style={styles.fieldLabel}>Số tiền mục tiêu</Text>
            <View style={styles.amountInputRow}>
              <TextInput
                keyboardType="numeric"
                value={parsedTargetVal > 0 ? fmtVND(parsedTargetVal) : ''}
                onChangeText={(t) => s.setField('newGoalTarget', t.replace(/[^\d]/g, ''))}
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
              {[10000000, 20000000, 35000000, 50000000].map((preset) => {
                const active = parsedTargetVal === preset;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => s.setField('newGoalTarget', String(preset))}
                    style={[styles.presetBtn, active && styles.presetBtnActive]}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {preset / 1000000} triệu
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={{ gap: 18 }}>
            <View style={styles.underlineField}>
              <Text style={styles.fieldLabel}>Tên mục tiêu</Text>
              <TextInput
                value={s.newGoalName}
                onChangeText={(t) => s.setField('newGoalName', t)}
                placeholder="Ví dụ: Mua xe máy điện, Du lịch..."
                placeholderTextColor={COLORS.placeholder}
                style={styles.textFieldInput}
              />
            </View>

            <View style={styles.underlineField}>
              <View style={styles.deadlineHeader}>
                <Text style={styles.fieldLabel}>Ngày tới hạn (MM/YYYY)</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {['06/2027', '10/2027', '12/2027'].map((d) => (
                    <Pressable
                      key={d}
                      onPress={() => s.setField('newGoalDeadline', d)}
                      style={[
                        styles.deadlineChip,
                        s.newGoalDeadline === d && styles.deadlineChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.deadlineChipText,
                          s.newGoalDeadline === d && styles.deadlineChipTextActive,
                        ]}
                      >
                        {d}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <TextInput
                value={s.newGoalDeadline}
                onChangeText={(t) => s.setField('newGoalDeadline', t)}
                placeholder="10/2027"
                placeholderTextColor={COLORS.placeholder}
                style={styles.textFieldInput}
              />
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

        <Pressable
          disabled={s.goalsSubmitting}
          onPress={() => void s.createGoal(s.newGoalName, parsedTargetVal, s.newGoalDeadline)}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta, s.goalsSubmitting && { opacity: 0.7 }]}
        >
          {s.goalsSubmitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryBtnText}>Tạo mục tiêu tích lũy</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
};

export const GoalDetailScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const goalObj = s.goals.find((g) => g.id === s.selectedGoalId) || s.goals[0];

  useEffect(() => {
    if (goalObj?.id) {
      void s.fetchGoalDetail(goalObj.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goalObj?.id]);

  if (!goalObj) return null;

  const pct = Math.min(Math.round((goalObj.current / Math.max(goalObj.target, 1)) * 100), 100);

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRowPlain}>
        <Pressable onPress={() => s.setActiveScreen('29_goals')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.headerTitlePlain, { maxWidth: 220 }]}>
          {goalObj.name}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={styles.detailSheet}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 112, gap: 18 }}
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

        <View style={[styles.progressTrack, { height: 8 }]}>
          <View style={[styles.progressFill, { width: `${pct}%` }]} />
        </View>

        <View style={styles.modePillBar}>
          {[
            { id: 'deposit' as const, label: '+ Nạp từ Ví ảo' },
            { id: 'withdraw' as const, label: '- Rút về Ví ảo' },
          ].map((m) => {
            const active = s.goalActionMode === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => s.setField('goalActionMode', m.id)}
                style={[styles.modePillBtn, active && styles.modePillBtnActive]}
              >
                <Text style={[styles.modePillText, active && styles.modePillTextActive]}>
                  {m.label}
                </Text>
              </Pressable>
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
            onChangeText={(t) => s.setField('goalActionAmount', t.replace(/[^\d]/g, ''))}
            style={styles.softAmountInput}
          />
        </View>

        <Pressable
          disabled={s.goalsSubmitting}
          onPress={s.commitGoalAction}
          style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta, s.goalsSubmitting && { opacity: 0.7 }]}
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
        </Pressable>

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
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  header: { paddingHorizontal: 20, paddingBottom: 8, zIndex: 10 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orbBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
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
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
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
  bulkDelBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: COLORS.red },
  bulkDelText: { fontSize: 11, fontWeight: '700', color: COLORS.white },
  doneText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumAccent },
  searchPill: {
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.bgSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 12, color: COLORS.textPrimary, paddingVertical: 0 },
  goalCardRow: { paddingVertical: 14, gap: 10, borderRadius: 12 },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  rowChecked: { backgroundColor: COLORS.bgPill, paddingHorizontal: 6 },
  goalCardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  goalName: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  goalDeadline: { fontSize: 11, color: COLORS.textMuted },
  goalPctText: { fontSize: 11, fontWeight: '500', color: COLORS.plumAccent },
  goalTarget: { fontSize: 10.5, color: COLORS.textMuted, fontVariant: ['tabular-nums'] },
  progressTrack: {
    height: 6,
    width: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.bgChip,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: COLORS.plumSoft },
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
    borderRadius: 18,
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
  presetBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9, backgroundColor: COLORS.bgPill },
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
  deadlineChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 7, backgroundColor: COLORS.bgPill },
  deadlineChipActive: { backgroundColor: COLORS.plumDark },
  deadlineChipText: { fontSize: 10.5, fontWeight: '600', color: COLORS.textSecondary },
  deadlineChipTextActive: { color: COLORS.white },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  toggleTitle: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  toggleSub: { fontSize: 11.5, color: COLORS.textMuted },
  estimateBanner: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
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
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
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
    borderRadius: 999,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    gap: 4,
  },
  modePillBtn: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  modePillBtnActive: { backgroundColor: COLORS.plumDark },
  modePillText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  modePillTextActive: { color: COLORS.white },
  amountHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  virtualHint: { fontSize: 10.5, fontWeight: '600', color: COLORS.plumAccent },
  softAmountInput: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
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
});

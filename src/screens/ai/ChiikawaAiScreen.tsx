import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ArrowLeft, Check, ImagePlus, Send, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChiikawaMark } from '../../components/Mascots';
import { MoneyFigure } from '../../components/MoneyFigure';
import { PopInView, TactilePressable } from '../../components/Motion';
import { CrystalAuraOrb } from '../../components/ui/CrystalAuraOrb';
import { COLORS, fmtVND, RADIUS } from '../../constants/theme';
import { subscribeAguiEvents } from '../../services/socketService';
import { useFinanceStore } from '../../store/useFinanceStore';

export const ChiikawaAiScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const unsubscribe = subscribeAguiEvents((event) => {
      if (event.type === 'RUN_STARTED') {
        s.setAiStepStatus('Chiikawa đang khởi động...');
      } else if (event.type === 'STEP_STARTED') {
        s.setAiStepStatus(
          event.stepName ? `Đang xử lý: ${event.stepName}...` : 'Đang phân tích...'
        );
      } else if (event.type === 'TOOL_CALL_START') {
        s.setAiStepStatus(
          event.toolName ? `Đang tra cứu ${event.toolName}...` : 'Đang kiểm tra dữ liệu...'
        );
      } else if (event.type === 'RUN_FINISHED' || event.type === 'RUN_ERROR') {
        s.setAiStepStatus(null);
      }
    });
    return unsubscribe;
  }, []);

  const handlePickReceipt = async () => {
    if (s.aiLoading) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.7,
      });
      if (result.canceled || !result.assets || result.assets.length === 0) return;

      const asset = result.assets[0];
      if (!asset.base64) return;

      const cleanBase64 = asset.base64.replace(/^data:image\/\w+;base64,/i, '');
      const rawMime = (asset.mimeType || '').toLowerCase();
      const imageMimeType: 'image/jpeg' | 'image/png' | 'image/webp' =
        rawMime === 'image/png'
          ? 'image/png'
          : rawMime === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';

      const promptText = s.aiInput.trim() || 'Đọc hóa đơn này giúp mình';
      if (s.aiInput.trim()) {
        s.setField('aiInput', '');
      }
      await s.sendChatMessage({
        text: promptText,
        imageBase64: cleanBase64,
        imageMimeType,
        imageUri: asset.uri,
      });
    } catch {
      // ignore picker cancel/permission errors
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
      <View style={styles.headerRow}>
        <TactilePressable
          onPress={() => s.setActiveScreen('05_home')}
          style={styles.whiteBackBtn}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel="Quay lại Trang chủ"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <View style={styles.brandRow}>
          <ChiikawaMark elevated={s.elevated} />
          <View>
            <Text style={styles.brandTitle}>Chiikawa AI</Text>
            <Text style={styles.brandStatus}>● Trực tuyến</Text>
          </View>
        </View>
        <CrystalAuraOrb size={36} active={s.aiLoading} />
      </View>

      <View style={styles.chatSheet}>
        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
        >
          {s.messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <PopInView
                key={m.id}
                duration={240}
                style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowAi]}
              >
                <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAi]}>
                  {m.imageUri && (
                    <Image source={{ uri: m.imageUri }} style={styles.receiptThumb} />
                  )}
                  <Text style={[styles.bubbleText, isUser && { color: COLORS.white }]}>
                    {m.text}
                  </Text>
                  {m.highlight && (
                    <View style={styles.highlightBox}>
                      <Text style={styles.highlightLabel}>{m.highlight.label}</Text>
                      <MoneyFigure
                        value={m.highlight.value}
                        unit={m.highlight.unit}
                        fontSize={18}
                      />
                      <Text style={styles.highlightSub}>{m.highlight.sub}</Text>
                    </View>
                  )}
                  {m.pendingAction && (() => {
                    const act = m.pendingAction;
                    const status = m.actionStatus ?? act.status ?? 'pending';
                    const isPending = status === 'pending';
                    const isConfirming = s.confirmingActionId === act.id;
                    const amountVal =
                      act.kind === 'create_budget'
                        ? act.preview.limitAmount ?? 0
                        : act.preview.amount ?? 0;
                    const kindLabel =
                      act.kind === 'create_budget'
                        ? 'Tạo ngân sách'
                        : act.preview.type === 'income'
                        ? 'Ghi nhận khoản thu'
                        : 'Ghi nhận khoản chi';
                    const statusLabel =
                      status === 'confirmed'
                        ? 'Đã xác nhận'
                        : status === 'cancelled'
                        ? 'Đã hủy'
                        : status === 'expired'
                        ? 'Đã hết hạn'
                        : 'Chờ xác nhận';

                    return (
                      <View style={styles.actionCard}>
                        <View style={styles.actionHeader}>
                          <Text style={styles.actionKind}>{kindLabel}</Text>
                          <View
                            style={[
                              styles.statusBadge,
                              status === 'confirmed' && styles.statusConfirmed,
                              status === 'cancelled' && styles.statusCancelled,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusBadgeText,
                                status === 'confirmed' && { color: COLORS.green },
                                status === 'cancelled' && { color: COLORS.red },
                              ]}
                            >
                              {statusLabel}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.actionAmount}>{fmtVND(amountVal)} ₫</Text>
                        <View style={styles.actionMetaList}>
                          <Text style={styles.actionMeta}>
                            Danh mục: <Text style={styles.actionMetaVal}>{act.preview.categoryName}</Text>
                          </Text>
                          {!!act.preview.walletName && (
                            <Text style={styles.actionMeta}>
                              Ví: <Text style={styles.actionMetaVal}>{act.preview.walletName}</Text>
                            </Text>
                          )}
                          {!!act.preview.note && (
                            <Text style={styles.actionMeta}>
                              Ghi chú: <Text style={styles.actionMetaVal}>{act.preview.note}</Text>
                            </Text>
                          )}
                        </View>
                        {isPending && (
                          <View style={styles.actionBtnRow}>
                            <View style={styles.flexOne}>
                              <TactilePressable
                                disabled={isConfirming}
                                onPress={() => s.cancelChatAction(act.id)}
                                style={[styles.actionBtn, styles.cancelBtn, isConfirming && styles.btnDisabled]}
                                accessibilityRole="button"
                              >
                                <X size={13} color={COLORS.textSecondary} />
                                <Text style={styles.cancelBtnText}>Hủy</Text>
                              </TactilePressable>
                            </View>
                            <View style={styles.flexOne}>
                              <TactilePressable
                                disabled={isConfirming}
                                onPress={() => s.confirmChatAction(act.id)}
                                style={[styles.actionBtn, styles.confirmBtn, isConfirming && styles.btnDisabled]}
                                accessibilityRole="button"
                              >
                                {isConfirming ? (
                                  <ActivityIndicator size="small" color={COLORS.white} />
                                ) : (
                                  <>
                                    <Check size={13} color={COLORS.white} />
                                    <Text style={styles.confirmBtnText}>Xác nhận</Text>
                                  </>
                                )}
                              </TactilePressable>
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })()}
                </View>
              </PopInView>
            );
          })}
          {s.aiLoading && (
            <View style={styles.aguiStatusRow}>
              <ActivityIndicator size="small" color={COLORS.plumDark} />
              <Text style={styles.aguiStatusText}>
                {s.aiStepStatus || 'Chiikawa đang suy nghĩ...'}
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.composerArea}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {['Báo cáo chi tiêu T11', 'Gợi ý tiết kiệm Ăn uống', 'Tiến độ Quỹ khẩn cấp'].map(
              (chip) => (
                <TactilePressable
                  key={chip}
                  disabled={s.aiLoading}
                  onPress={() => {
                    if (!s.aiLoading) s.askAI(chip);
                  }}
                  style={[styles.promptChip, s.aiLoading && styles.btnDisabled]}
                  hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                >
                  <Text style={styles.promptChipText}>{chip}</Text>
                </TactilePressable>
              )
            )}
          </ScrollView>

          <View style={styles.inputRow}>
            <TactilePressable
              onPress={handlePickReceipt}
              disabled={s.aiLoading}
              style={[styles.attachBtn, s.aiLoading && styles.btnDisabled]}
              hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
              accessibilityRole="button"
              accessibilityLabel="Chọn ảnh hóa đơn"
            >
              <ImagePlus size={18} color={COLORS.plumDark} />
            </TactilePressable>
            <TextInput
              value={s.aiInput}
              onChangeText={(t) => s.setField('aiInput', t)}
              onSubmitEditing={() => {
                if (!s.aiLoading) s.askAI();
              }}
              returnKeyType="send"
              placeholder="Hỏi Chiikawa hoặc gửi ảnh hóa đơn..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
            <TactilePressable
              onPress={() => s.askAI()}
              disabled={s.aiLoading}
              style={[styles.sendBtn, s.aiLoading && styles.btnDisabled]}
              hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
              accessibilityRole="button"
              accessibilityLabel="Gửi tin nhắn"
            >
              <Send size={15} color={COLORS.white} />
            </TactilePressable>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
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
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary },
  brandStatus: { fontSize: 10.5, fontWeight: '600', color: COLORS.green },
  chatSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: 4,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 96,
    justifyContent: 'space-between',
  },
  msgRow: { flexDirection: 'row' },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowAi: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '85%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADIUS.lg,
  },
  bubbleUser: {
    backgroundColor: COLORS.plumDark,
    borderBottomRightRadius: RADIUS.xs,
  },
  bubbleAi: {
    backgroundColor: COLORS.bgSoft,
    borderBottomLeftRadius: RADIUS.xs,
  },
  bubbleText: { fontSize: 12.5, lineHeight: 19, color: COLORS.textPrimary },
  highlightBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    gap: 2,
  },
  highlightLabel: { fontSize: 10.5, fontWeight: '600', color: COLORS.textMuted },
  highlightSub: { fontSize: 10.5, color: COLORS.textSecondary, marginTop: 2 },
  composerArea: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.bgBorder,
    gap: 8,
  },
  promptChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
  },
  promptChipText: { fontSize: 11, fontWeight: '600', color: COLORS.plumDark },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
    fontSize: 12.5,
    color: COLORS.textPrimary,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20 /* circle */,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19 /* circle */,
    backgroundColor: COLORS.bgPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptThumb: {
    width: 160,
    height: 120,
    borderRadius: RADIUS.sm,
    marginBottom: 8,
  },
  aguiStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgSoft,
    alignSelf: 'flex-start',
  },
  aguiStatusText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  actionCard: {
    marginTop: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    gap: 6,
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionKind: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumDark,
    textTransform: 'uppercase',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
  },
  statusConfirmed: {
    backgroundColor: COLORS.greenSoft,
  },
  statusCancelled: {
    backgroundColor: COLORS.redSoft,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  actionAmount: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  actionMetaList: {
    gap: 2,
  },
  actionMeta: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  actionMetaVal: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  flexOne: {
    flex: 1,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  cancelBtn: {
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  confirmBtn: {
    backgroundColor: COLORS.plumDark,
  },
  confirmBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  btnDisabled: {
    opacity: 0.55,
  },
});

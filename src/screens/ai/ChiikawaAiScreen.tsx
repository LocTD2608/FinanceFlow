import React, { useRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowLeft, Send } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChiikawaMark } from '../../components/Mascots';
import { MoneyFigure } from '../../components/MoneyFigure';
import { PopInView } from '../../components/Motion';
import { COLORS } from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';

export const ChiikawaAiScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
      <View style={styles.headerRow}>
        <Pressable onPress={() => s.setActiveScreen('05_home')} style={styles.whiteBackBtn}>
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </Pressable>
        <View style={styles.brandRow}>
          <ChiikawaMark elevated={s.elevated} />
          <View>
            <Text style={styles.brandTitle}>Chiikawa AI</Text>
            <Text style={styles.brandStatus}>● Trực tuyến</Text>
          </View>
        </View>
        <View style={{ width: 36 }} />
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
                </View>
              </PopInView>
            );
          })}
        </ScrollView>

        <View style={styles.composerArea}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {['Báo cáo chi tiêu T11', 'Gợi ý tiết kiệm Ăn uống', 'Tiến độ Quỹ khẩn cấp'].map(
              (chip) => (
                <Pressable key={chip} onPress={() => s.askAI(chip)} style={styles.promptChip}>
                  <Text style={styles.promptChipText}>{chip}</Text>
                </Pressable>
              )
            )}
          </ScrollView>

          <View style={styles.inputRow}>
            <TextInput
              value={s.aiInput}
              onChangeText={(t) => s.setField('aiInput', t)}
              onSubmitEditing={() => s.askAI()}
              returnKeyType="send"
              placeholder="Hỏi Chiikawa về dòng tiền của bạn..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
            <Pressable onPress={() => s.askAI()} style={styles.sendBtn}>
              <Send size={15} color={COLORS.white} />
            </Pressable>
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
    borderRadius: 18,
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
    borderRadius: 20,
  },
  bubbleUser: {
    backgroundColor: COLORS.plumDark,
    borderBottomRightRadius: 6,
  },
  bubbleAi: {
    backgroundColor: COLORS.bgSoft,
    borderBottomLeftRadius: 6,
  },
  bubbleText: { fontSize: 12.5, lineHeight: 19, color: COLORS.textPrimary },
  highlightBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: 16,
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
    borderRadius: 999,
    backgroundColor: COLORS.bgPill,
  },
  promptChipText: { fontSize: 11, fontWeight: '600', color: COLORS.plumDark },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: COLORS.bgSoft,
    fontSize: 12.5,
    color: COLORS.textPrimary,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

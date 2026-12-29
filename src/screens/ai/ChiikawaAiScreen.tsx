import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Check,
  History,
  ImagePlus,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Image as SvgImage, Rect as SvgRect } from 'react-native-svg';
import { chatApi, type ChatPolicySummary } from '../../api/chat';
import { isMockToken } from '../../api/config';
import { ChiikawaMark } from '../../components/Mascots';
import { MoneyFigure } from '../../components/MoneyFigure';
import { PopInView, TactilePressable } from '../../components/Motion';
import { ModalSheetFrame, SurfaceCard, TactileButton } from '../../components/ui/Primitives';
import { COLORS, fmtVND, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { subscribeAguiEvents } from '../../services/socketService';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  getFloatingNavVisibility,
  hideFloatingNav,
  showFloatingNav,
  subscribeFloatingNavVisibility,
} from '../../utils/floatingNavVisibility';
import { buildDefaultReceiptOcrPrompt } from '../../utils/receiptOcrPrompt';
import {
  computeReceiptTargetSize,
  decodePngToGrayscale,
  base64ToBytes,
  bytesToBase64,
  encodeGrayscaleJpeg,
} from '../../utils/receiptImageCompressor';

const STEP_LABELS_VI: Record<string, string> = {
  bill_ocr: 'Đang đọc thông tin từ ảnh hóa đơn...',
  llm_reasoning: 'Snowe đang phân tích câu hỏi của bạn...',
};

const TOOL_LABELS_VI: Record<string, string> = {
  app_guide: 'Đang xem hướng dẫn tính năng FinanceFlow...',
  list_choices: 'Đang kiểm tra danh sách ví và danh mục...',
  financial_summary: 'Đang tổng hợp thu chi và ngân sách...',
  goal_summary: 'Đang kiểm tra tiến độ mục tiêu tiết kiệm...',
  draft_transaction: 'Đang chuẩn bị bản nháp giao dịch...',
  draft_budget: 'Đang chuẩn bị bản nháp ngân sách...',
};

const QUICK_STARTER_PROMPTS = [
  'Tháng này mình đã chi những gì?',
  'Ghi chi 45k ăn sáng tiền mặt',
  'Kiểm tra tiến độ mục tiêu tiết kiệm',
  'Gợi ý cách tiết kiệm chi tiêu tháng này',
];

const FALLBACK_POLICY_RULES = [
  {
    id: 'RULE_SCOPE',
    title: 'Phạm vi tài chính cá nhân',
    description:
      'Chỉ hỗ trợ tra cứu số liệu cá nhân, hướng dẫn app, quét hóa đơn và đề xuất nháp thu/chi hoặc ngân sách.',
  },
  {
    id: 'RULE_ISOLATION',
    title: 'Cách ly dữ liệu theo tài khoản',
    description:
      'Mọi phiên hỏi đáp chỉ truy cập dữ liệu ví và giao dịch của chính bạn, không truy xuất chéo tài khoản.',
  },
  {
    id: 'RULE_DRAFT_CONFIRM',
    title: 'Bản nháp bắt buộc xác nhận tay',
    description:
      'Chatbot không tự ghi dữ liệu; giao dịch hoặc ngân sách chỉ lưu khi bạn bấm nút Xác nhận.',
  },
  {
    id: 'RULE_SECRET_GUARD',
    title: 'Bảo vệ bí mật & chống Prompt Injection',
    description:
      'Không hỏi hoặc tiết lộ PIN, mật khẩu, token hay khóa API; tự động chặn các lệnh đánh lừa chỉ dẫn.',
  },
];

function renderFormattedLine(line: string, isUser: boolean, keyPrefix: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text key={keyPrefix} style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <Text key={`${keyPrefix}-b-${idx}`} style={styles.boldText}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        return part;
      })}
    </Text>
  );
}

function renderFormattedMessage(text: string, isUser: boolean) {
  const lines = String(text || '').split('\n');
  return (
    <View style={styles.formattedWrap}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <View key={`sp-${idx}`} style={styles.paragraphSpacer} />;
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          const content = trimmed.slice(2).trim();
          return (
            <View key={`li-${idx}`} style={styles.bulletRow}>
              <Text style={[styles.bulletDot, isUser && styles.bubbleTextUser]}>•</Text>
              <View style={styles.flexOne}>
                {renderFormattedLine(content, isUser, `lit-${idx}`)}
              </View>
            </View>
          );
        }
        return renderFormattedLine(line, isUser, `ln-${idx}`);
      })}
    </View>
  );
}

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${mi}`;
}

export const ChiikawaAiScreen: React.FC = () => {
  const s = useFinanceStore();
  const { user, token, setActiveMode } = useAuthStore();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [showSessionsModal, setShowSessionsModal] = useState(false);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [navVisible, setNavVisible] = useState<boolean>(() => getFloatingNavVisibility());
  const [pendingDeleteSession, setPendingDeleteSession] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [policySummary, setPolicySummary] = useState<ChatPolicySummary | null>(null);
  const [pickingReceipt, setPickingReceipt] = useState(false);
  const [ocrResizeJob, setOcrResizeJob] = useState<{
    uri: string;
    width: number;
    height: number;
  } | null>(null);
  const ocrSvgRef = useRef<{ toDataURL?: (cb: (b64: string) => void) => void } | null>(null);
  const ocrCaptureTriggerRef = useRef<(() => void) | null>(null);

  const navRestPad = Math.max(insets.bottom, 12) + 104;
  const collapsedPad = Math.max(insets.bottom, 12) + 12;
  const androidKeyboardPad = keyboardHeight + Math.max(insets.bottom, 24) + 14;
  const targetBottomPad =
    keyboardHeight > 0
      ? Platform.OS === 'android'
        ? androidKeyboardPad
        : 8
      : navVisible
      ? navRestPad
      : collapsedPad;
  const animatedBottomPad = useRef(new Animated.Value(targetBottomPad)).current;

  useEffect(() => {
    const unsubscribe = subscribeFloatingNavVisibility(setNavVisible);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const anim = Animated.timing(animatedBottomPad, {
      toValue: targetBottomPad,
      duration: keyboardHeight > 0 ? 180 : navVisible ? 230 : 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [targetBottomPad, keyboardHeight, navVisible, animatedBottomPad]);

  const isAdminAccount = user?.role === 'admin';
  const isFreshSession = s.messages.length <= 1 && !s.aiConversationId;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEvent, (e) => {
      const h = e?.endCoordinates?.height || 0;
      setKeyboardHeight(h > 0 ? h : 280);
      hideFloatingNav();
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    });
    const subHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      showFloatingNav();
    });
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAguiEvents((event) => {
      if (event.type === 'RUN_STARTED') {
        s.setAiStepStatus('Snowe đang tiếp nhận câu hỏi...');
      } else if (event.type === 'STEP_STARTED') {
        s.setAiStepStatus(
          event.label ||
            (event.stepName && STEP_LABELS_VI[event.stepName]) ||
            'Snowe đang phân tích...'
        );
      } else if (event.type === 'TOOL_CALL_START') {
        s.setAiStepStatus(
          event.label ||
            (event.toolName && TOOL_LABELS_VI[event.toolName]) ||
            'Đang kiểm tra dữ liệu tài chính...'
        );
      } else if (event.type === 'RUN_FINISHED' || event.type === 'RUN_ERROR') {
        s.setAiStepStatus(null);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (token && !isMockToken(token) && !isAdminAccount) {
      void s.loadChatSessions();
    }
  }, [token, isAdminAccount]);

  const handleOpenSessions = () => {
    setShowSessionsModal(true);
    if (token && !isMockToken(token) && !isAdminAccount) {
      void s.loadChatSessions();
    }
  };

  const handleOpenPolicy = async () => {
    setShowPolicyModal(true);
    if (token && !isMockToken(token) && !isAdminAccount) {
      try {
        const data = await chatApi.getPolicy(token);
        setPolicySummary(data);
      } catch {
        // fallback rules still shown cleanly
      }
    }
  };

  const compressReceiptBase64IfNeeded = async (
    uri: string,
    rawBase64: string,
    rawMimeType: 'image/jpeg' | 'image/png' | 'image/webp',
    srcWidth?: number | null,
    srcHeight?: number | null
  ): Promise<{ base64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> => {
    // Keep well below 128 KB total Gemini context even on legacy servers counting inline base64
    if (rawBase64.length <= 90_000) {
      return { base64: rawBase64, mimeType: rawMimeType };
    }
    const target = computeReceiptTargetSize(srcWidth, srcHeight, 640);

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const webB64 = await new Promise<string | null>((resolve) => {
          const img = new window.Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = target.width;
            canvas.height = target.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.fillStyle = COLORS.white;
            ctx.fillRect(0, 0, target.width, target.height);
            ctx.drawImage(img, 0, 0, target.width, target.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
            resolve(dataUrl.replace(/^data:image\/\w+;base64,/i, ''));
          };
          img.onerror = () => resolve(null);
          img.src = `data:${rawMimeType};base64,${rawBase64}`;
        });
        if (webB64 && webB64.length < rawBase64.length) {
          return { base64: webB64, mimeType: 'image/jpeg' };
        }
      } catch {
        // fall through
      }
      return { base64: rawBase64, mimeType: rawMimeType };
    }

    try {
      const jpegBase64 = await new Promise<string | null>((resolve) => {
        let settled = false;
        let retryDone = false;
        const finish = (val: string | null) => {
          if (settled) return;
          settled = true;
          ocrCaptureTriggerRef.current = null;
          clearTimeout(cacheTimer);
          clearTimeout(hardTimer);
          resolve(val);
        };

        const attemptCapture = () => {
          if (settled) return;
          const fn = ocrSvgRef.current?.toDataURL;
          if (typeof fn !== 'function') {
            if (!retryDone) {
              retryDone = true;
              setTimeout(attemptCapture, 250);
              return;
            }
            finish(null);
            return;
          }
          try {
            fn.call(ocrSvgRef.current, (pngB64: string) => {
              if (settled) return;
              if (!pngB64) {
                finish(null);
                return;
              }
              try {
                const decoded = decodePngToGrayscale(base64ToBytes(pngB64));
                let minLum = 255;
                let maxLum = 0;
                for (let i = 0; i < decoded.gray.length; i += 13) {
                  const v = decoded.gray[i];
                  if (v < minLum) minLum = v;
                  if (v > maxLum) maxLum = v;
                }
                if (maxLum - minLum < 3 && !retryDone) {
                  retryDone = true;
                  setTimeout(attemptCapture, 380);
                  return;
                }
                const jpg = encodeGrayscaleJpeg(decoded.gray, decoded.width, decoded.height, 72);
                finish(bytesToBase64(jpg));
              } catch {
                finish(null);
              }
            });
          } catch {
            finish(null);
          }
        };

        ocrCaptureTriggerRef.current = () => {
          setTimeout(attemptCapture, 70);
        };
        const cacheTimer = setTimeout(attemptCapture, 340);
        const hardTimer = setTimeout(() => finish(null), 1800);
        setOcrResizeJob({ uri, width: target.width, height: target.height });
      });

      setOcrResizeJob(null);
      if (jpegBase64 && jpegBase64.length < rawBase64.length) {
        return { base64: jpegBase64, mimeType: 'image/jpeg' };
      }
    } catch {
      setOcrResizeJob(null);
    }

    return { base64: rawBase64, mimeType: rawMimeType };
  };

  const handlePickReceipt = async () => {
    if (s.aiLoading || pickingReceipt) return;
    let draftMsgId: string | null = null;
    try {
      setPickingReceipt(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.35,
      });
      setPickingReceipt(false);
      if (result.canceled || !result.assets || result.assets.length === 0) return;

      const asset = result.assets[0];
      const promptText =
        s.aiInput.trim() || buildDefaultReceiptOcrPrompt(s.wallets, s.selectedBankWalletId);
      if (s.aiInput.trim()) {
        s.setField('aiInput', '');
      }

      // Show picked image IMMEDIATELY (0ms gap) with optimizing overlay before compression begins
      draftMsgId = s.beginImageChatMessage({
        text: promptText,
        imageUri: asset.uri,
      });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 40);

      if (!asset.base64) {
        if (draftMsgId) {
          s.failImageChatMessage(
            draftMsgId,
            'Không đọc được dữ liệu ảnh vừa chọn. Vui lòng thử ảnh khác.'
          );
        }
        return;
      }

      const rawBase64 = asset.base64.replace(/^data:image\/\w+;base64,/i, '');
      const rawMime = (asset.mimeType || '').toLowerCase();
      const rawMimeType: 'image/jpeg' | 'image/png' | 'image/webp' =
        rawMime === 'image/png'
          ? 'image/png'
          : rawMime === 'image/webp'
          ? 'image/webp'
          : 'image/jpeg';

      const optimized = await compressReceiptBase64IfNeeded(
        asset.uri,
        rawBase64,
        rawMimeType,
        asset.width,
        asset.height
      );

      await s.sendChatMessage({
        text: promptText,
        imageBase64: optimized.base64,
        imageMimeType: optimized.mimeType,
        imageUri: asset.uri,
        ...(draftMsgId ? { existingMessageId: draftMsgId } : {}),
      });
    } catch {
      if (draftMsgId) {
        s.failImageChatMessage(
          draftMsgId,
          'Không thể xử lý ảnh hóa đơn. Vui lòng thử lại.'
        );
      } else {
        s.setAiStepStatus(null);
      }
    } finally {
      setPickingReceipt(false);
    }
  };

  const handleConfirmDeleteSession = (convId: string, title: string) => {
    setPendingDeleteSession({ id: convId, title });
  };

  const handleExecuteDeleteSession = () => {
    if (!pendingDeleteSession) return;
    const targetId = pendingDeleteSession.id;
    setPendingDeleteSession(null);
    void s.deleteChatSession(targetId);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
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

        <TactilePressable
          onPress={handleOpenSessions}
          style={styles.brandRow}
          accessibilityRole="button"
          accessibilityLabel="Mở danh sách phiên hỏi đáp"
        >
          <ChiikawaMark elevated={s.elevated} />
          <View style={styles.brandTitleWrap}>
            <Text numberOfLines={1} style={styles.brandTitle}>
              {s.aiCurrentTitle || 'Snowe AI'}
            </Text>
            <Text style={styles.brandStatus}>● Trợ lý tài chính • Tiếng Việt</Text>
          </View>
        </TactilePressable>

        <View style={styles.headerActionGroup}>
          <TactilePressable
            onPress={handleOpenSessions}
            style={styles.headerIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Phiên hỏi đáp"
          >
            <History size={16} color={COLORS.plumDark} />
          </TactilePressable>
          <TactilePressable
            onPress={() => void s.startNewChatSession()}
            style={styles.headerIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Tạo phiên hỏi đáp mới"
          >
            <MessageSquarePlus size={16} color={COLORS.plumDark} />
          </TactilePressable>
          <TactilePressable
            onPress={() => void handleOpenPolicy()}
            style={styles.headerIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Quy tắc và phân quyền chatbot"
          >
            <ShieldCheck size={16} color={COLORS.plumAccent} />
          </TactilePressable>
        </View>
      </View>

      <Animated.View
        style={[
          styles.chatSheet,
          { paddingBottom: animatedBottomPad },
        ]}
      >
        {isAdminAccount && (
          <SurfaceCard variant="tinted" padding="md" style={styles.adminScopeBanner}>
            <View style={styles.adminScopeRow}>
              <ShieldCheck size={16} color={COLORS.plumAccent} />
              <Text style={styles.adminScopeText}>
                Tài khoản Quản trị viên không dùng Chatbot cá nhân. Bạn có thể cấu hình Quy tắc &
                Quota AI trong Admin Portal.
              </Text>
            </View>
            <TactileButton
              label="Mở Admin Portal (AI & Quy tắc)"
              variant="primary"
              size="sm"
              onPress={() => setActiveMode('admin')}
            />
          </SurfaceCard>
        )}

        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {isFreshSession && (
            <SurfaceCard variant="tinted" padding="md" style={styles.welcomeCard}>
              <View style={styles.welcomeHeader}>
                <Sparkles size={16} color={COLORS.plumAccent} />
                <Text style={styles.welcomeTitle}>Phiên hỏi đáp mới</Text>
              </View>
              <Text style={styles.welcomeDesc}>
                Hỏi Snowe về thu chi, ngân sách, mục tiêu tiết kiệm hoặc gửi ảnh hóa đơn để
                mình lập bản nháp giúp bạn nhé.
              </Text>
              <View style={styles.starterGrid}>
                {QUICK_STARTER_PROMPTS.map((prompt) => (
                  <TactilePressable
                    key={prompt}
                    disabled={s.aiLoading || isAdminAccount}
                    onPress={() => {
                      if (!s.aiLoading && !isAdminAccount) s.askAI(prompt);
                    }}
                    style={[styles.starterPill, (s.aiLoading || isAdminAccount) && styles.btnDisabled]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.starterPillText}>{prompt}</Text>
                  </TactilePressable>
                ))}
              </View>
            </SurfaceCard>
          )}

          {s.messages.map((m, idx) => {
            const isUser = m.role === 'user';
            const isLastErr =
              !isUser &&
              idx === s.messages.length - 1 &&
              m.text.startsWith('⚠️') &&
              Boolean(s.aiLastFailedInput);

            return (
              <PopInView
                key={m.id}
                duration={220}
                style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowAi]}
              >
                <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAi]}>
                  {m.imageUri && (
                    <View style={styles.receiptThumbWrap}>
                      <Image source={{ uri: m.imageUri }} style={styles.receiptThumb} />
                      {(m.imageUploadStatus === 'optimizing' ||
                        m.imageUploadStatus === 'uploading') && (
                        <View style={styles.receiptLoadingOverlay}>
                          <ActivityIndicator size="small" color={COLORS.white} />
                          <Text style={styles.receiptLoadingText}>
                            {m.imageUploadStatus === 'optimizing'
                              ? 'Đang xử lý ảnh...'
                              : 'Đang tải ảnh lên...'}
                          </Text>
                        </View>
                      )}
                      {m.imageUploadStatus === 'error' && (
                        <View style={styles.receiptErrorBadge}>
                          <Text style={styles.receiptErrorBadgeText}>Tải ảnh thất bại</Text>
                        </View>
                      )}
                    </View>
                  )}
                  {renderFormattedMessage(m.text, isUser)}
                  {isLastErr && (
                    <TactilePressable
                      onPress={() => void s.retryLastChatMessage()}
                      style={styles.retryInlineBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Thử gửi lại"
                    >
                      <RefreshCw size={12} color={COLORS.plumDark} />
                      <Text style={styles.retryInlineText}>Thử lại</Text>
                    </TactilePressable>
                  )}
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
                            Danh mục:{' '}
                            <Text style={styles.actionMetaVal}>{act.preview.categoryName}</Text>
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
                                style={[
                                  styles.actionBtn,
                                  styles.cancelBtn,
                                  isConfirming && styles.btnDisabled,
                                ]}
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
                                style={[
                                  styles.actionBtn,
                                  styles.confirmBtn,
                                  isConfirming && styles.btnDisabled,
                                ]}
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
                {s.aiStepStatus || 'Snowe đang suy nghĩ...'}
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.composerArea}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {['Báo cáo chi tiêu tháng này', 'Gợi ý tiết kiệm Ăn uống', 'Tiến độ mục tiêu'].map(
              (chip) => (
                <TactilePressable
                  key={chip}
                  disabled={s.aiLoading || isAdminAccount}
                  onPress={() => {
                    if (!s.aiLoading && !isAdminAccount) s.askAI(chip);
                  }}
                  style={[
                    styles.promptChip,
                    (s.aiLoading || isAdminAccount) && styles.btnDisabled,
                  ]}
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
              disabled={s.aiLoading || pickingReceipt || isAdminAccount}
              style={[
                styles.attachBtn,
                (s.aiLoading || pickingReceipt || isAdminAccount) && styles.btnDisabled,
              ]}
              hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
              accessibilityRole="button"
              accessibilityLabel="Chọn ảnh hóa đơn"
            >
              <ImagePlus size={18} color={COLORS.plumDark} />
            </TactilePressable>
            <TextInput
              value={s.aiInput}
              onChangeText={(t) => s.setField('aiInput', t)}
              editable={!isAdminAccount}
              onSubmitEditing={() => {
                if (!s.aiLoading && !isAdminAccount) s.askAI();
              }}
              returnKeyType="send"
              placeholder={
                isAdminAccount
                  ? 'Chuyển về tài khoản User để trò chuyện...'
                  : 'Hỏi Snowe hoặc gửi ảnh hóa đơn...'
              }
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
            <TactilePressable
              onPress={() => {
                if (!isAdminAccount) s.askAI();
              }}
              disabled={s.aiLoading || isAdminAccount}
              style={[styles.sendBtn, (s.aiLoading || isAdminAccount) && styles.btnDisabled]}
              hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
              accessibilityRole="button"
              accessibilityLabel="Gửi tin nhắn"
            >
              <Send size={15} color={COLORS.white} />
            </TactilePressable>
          </View>
        </View>
      </Animated.View>

      {/* Sessions Sheet */}
      <ModalSheetFrame
        visible={showSessionsModal}
        title="Phiên hỏi đáp"
        subtitle="Lịch sử trò chuyện được đồng bộ theo tài khoản của bạn"
        onClose={() => setShowSessionsModal(false)}
        footer={
          <TactileButton
            label="Tạo phiên hỏi đáp mới"
            variant="primary"
            fullWidth
            leftIcon={<MessageSquarePlus size={16} color={COLORS.white} />}
            onPress={() => {
              void s.startNewChatSession();
              setShowSessionsModal(false);
            }}
          />
        }
      >
        {s.aiSessionsLoading ? (
          <ActivityIndicator size="small" color={COLORS.plumAccent} style={styles.sheetLoader} />
        ) : s.aiConversations.length === 0 ? (
          <View style={styles.sheetEmpty}>
            <Text style={styles.sheetEmptyTitle}>Chưa có phiên hỏi đáp nào được lưu</Text>
            <Text style={styles.sheetEmptySub}>
              Mỗi câu hỏi mới sẽ tự động tạo một phiên để bạn dễ tra cứu lại sau này.
            </Text>
          </View>
        ) : (
          <View style={styles.sessionList}>
            {s.aiConversations.map((conv, idx) => {
              const isActive = conv.conversationId === s.aiConversationId;
              const previewText =
                conv.lastMessagePreview?.trim() ||
                (conv.messageCount > 0 ? `${conv.messageCount} tin nhắn` : 'Chưa có tin nhắn');
              return (
                <View
                  key={conv.conversationId}
                  style={[
                    styles.sessionItem,
                    idx > 0 && !isActive && styles.sessionItemDivider,
                    isActive && styles.sessionItemActive,
                  ]}
                >
                  <TactilePressable
                    style={styles.sessionBody}
                    onPress={() => {
                      setShowSessionsModal(false);
                      void s.selectChatSession(conv.conversationId);
                    }}
                    accessibilityRole="button"
                  >
                    <View style={styles.sessionTopRow}>
                      <View style={styles.sessionTitleWrap}>
                        {isActive && <View style={styles.sessionActiveDot} />}
                        <Text
                          numberOfLines={1}
                          style={[styles.sessionTitle, isActive && styles.sessionTitleActive]}
                        >
                          {conv.title}
                        </Text>
                      </View>
                      {!!conv.updatedAt && (
                        <Text style={styles.sessionTime}>{formatShortTime(conv.updatedAt)}</Text>
                      )}
                    </View>
                    <Text numberOfLines={1} style={styles.sessionPreview}>
                      {previewText}
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => handleConfirmDeleteSession(conv.conversationId, conv.title)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={styles.sessionDeleteBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa phiên ${conv.title}`}
                  >
                    <Trash2 size={15} color={COLORS.textMuted} />
                  </TactilePressable>
                </View>
              );
            })}
          </View>
        )}
      </ModalSheetFrame>

      {/* Delete Session Confirm Overlay (keeps Sessions sheet open underneath) */}
      <Modal
        visible={!!pendingDeleteSession}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingDeleteSession(null)}
      >
        <Pressable
          style={styles.confirmOverlay}
          onPress={() => setPendingDeleteSession(null)}
        >
          <PopInView duration={200} style={[styles.confirmCard, SHADOWS.aiCard]}>
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View style={styles.confirmBody}>
                <Text style={styles.confirmTitle}>Xóa phiên hỏi đáp</Text>
                <Text style={styles.confirmMsg}>
                  Bạn có chắc muốn xóa phiên &quot;{pendingDeleteSession?.title}&quot;? Hành động
                  này không thể hoàn tác.
                </Text>
              </View>
              <View style={styles.confirmTwoBtns}>
                <Pressable
                  style={styles.confirmHalfBtn}
                  onPress={() => setPendingDeleteSession(null)}
                >
                  <Text style={styles.confirmCancelText}>Hủy</Text>
                </Pressable>
                <View style={styles.confirmVertDivider} />
                <Pressable
                  style={styles.confirmHalfBtn}
                  onPress={handleExecuteDeleteSession}
                >
                  <Text style={styles.confirmDeleteText}>Xóa</Text>
                </Pressable>
              </View>
            </Pressable>
          </PopInView>
        </Pressable>
      </Modal>

      {/* Policy & Rules Sheet */}
      <ModalSheetFrame
        visible={showPolicyModal}
        title="Phân quyền & Quy tắc Chatbot"
        subtitle="Minh bạch phạm vi xử lý và bảo mật dữ liệu FinanceFlow"
        onClose={() => setShowPolicyModal(false)}
      >
        <View style={styles.policyList}>
          {policySummary?.policy && (
            <View style={styles.quotaBanner}>
              <Text style={styles.quotaBannerText}>
                Giới hạn hiện tại: {policySummary.policy.messageQuotaPerMinute} tin nhắn/phút •{' '}
                {policySummary.policy.actionQuotaPerMinute} xác nhận/phút • OCR hóa đơn:{' '}
                {policySummary.policy.allowBillOcr ? 'Bật' : 'Tắt'}
              </Text>
            </View>
          )}
          {(policySummary?.rules || FALLBACK_POLICY_RULES).map((rule) => (
            <View key={rule.id} style={styles.policyRuleCard}>
              <Text style={styles.policyRuleTitle}>{rule.title}</Text>
              <Text style={styles.policyRuleDesc}>{rule.description}</Text>
            </View>
          ))}
        </View>
      </ModalSheetFrame>

      {Platform.OS !== 'web' && ocrResizeJob && Boolean(SvgImage) && (
        <View
          pointerEvents="none"
          collapsable={false}
          style={{
            position: 'absolute',
            left: -9999,
            top: -9999,
            width: ocrResizeJob.width,
            height: ocrResizeJob.height,
            opacity: 0,
          }}
        >
          <Svg
            ref={ocrSvgRef as any}
            width={ocrResizeJob.width}
            height={ocrResizeJob.height}
            viewBox={`0 0 ${ocrResizeJob.width} ${ocrResizeJob.height}`}
          >
            <SvgRect
              x={0}
              y={0}
              width={ocrResizeJob.width}
              height={ocrResizeJob.height}
              fill={COLORS.white}
            />
            <SvgImage
              x={0}
              y={0}
              width={ocrResizeJob.width}
              height={ocrResizeJob.height}
              preserveAspectRatio="xMidYMid meet"
              href={{ uri: ocrResizeJob.uri }}
              onLoad={() => ocrCaptureTriggerRef.current?.()}
            />
          </Svg>
        </View>
      )}
    </KeyboardAvoidingView>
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
    gap: SPACING.sm,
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
  brandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minWidth: 0,
  },
  brandTitleWrap: { flex: 1, minWidth: 0 },
  brandTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  brandStatus: { fontSize: 10.5, fontWeight: '600', color: COLORS.green },
  headerActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    marginTop: SPACING.xs,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
    paddingBottom: 92,
    justifyContent: 'space-between',
  },
  scrollContent: {
    gap: SPACING.md,
    paddingBottom: SPACING.md,
  },
  adminScopeBanner: {
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  adminScopeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  adminScopeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textBody,
    fontWeight: '600',
  },
  welcomeCard: {
    gap: SPACING.sm,
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  welcomeTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  welcomeDesc: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  starterGrid: {
    gap: 6,
    marginTop: 2,
  },
  starterPill: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  starterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  msgRow: { flexDirection: 'row' },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowAi: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '85%',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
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
  formattedWrap: {
    gap: 3,
  },
  paragraphSpacer: {
    height: 4,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletDot: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.plumAccent,
    fontWeight: '700',
  },
  bubbleText: { fontSize: 13, lineHeight: 19.5, color: COLORS.textPrimary },
  bubbleTextUser: { color: COLORS.white },
  boldText: { fontWeight: '700' },
  retryInlineBtn: {
    marginTop: SPACING.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  retryInlineText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  highlightBox: {
    marginTop: 10,
    padding: SPACING.md,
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
    gap: SPACING.sm,
  },
  chipRow: { gap: 6 },
  promptChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
  },
  promptChipText: { fontSize: 11, fontWeight: '600', color: COLORS.plumDark },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  input: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
    fontSize: 13,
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
  receiptThumbWrap: {
    position: 'relative',
    width: 160,
    height: 120,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.plumTintStrong,
  },
  receiptThumb: {
    width: '100%',
    height: '100%',
  },
  receiptLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: COLORS.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs + 2,
    paddingHorizontal: SPACING.sm,
  },
  receiptLoadingText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.white,
    textAlign: 'center',
  },
  receiptErrorBadge: {
    position: 'absolute',
    left: SPACING.xs + 2,
    right: SPACING.xs + 2,
    bottom: SPACING.xs + 2,
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.overlayStrong,
    alignItems: 'center',
  },
  receiptErrorBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.white,
  },
  aguiStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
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
    padding: SPACING.md,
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
    gap: SPACING.sm,
  },
  actionKind: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumDark,
    textTransform: 'uppercase',
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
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
    gap: SPACING.sm,
    marginTop: 6,
  },
  flexOne: {
    flex: 1,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingVertical: SPACING.sm,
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
  sheetLoader: {
    marginVertical: SPACING.xl,
  },
  sheetEmpty: {
    paddingVertical: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  sheetEmptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sheetEmptySub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  sessionList: {
    gap: 2,
  },
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    gap: SPACING.sm,
  },
  sessionItemDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.bgBorder,
  },
  sessionItemActive: {
    backgroundColor: COLORS.plumTint,
  },
  sessionBody: {
    flex: 1,
    gap: 3,
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  sessionTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3 /* circle */,
    backgroundColor: COLORS.plumAccent,
  },
  sessionTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sessionTitleActive: {
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  sessionPreview: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  sessionTime: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  sessionDeleteBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  confirmBody: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    alignItems: 'center',
  },
  confirmTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  confirmMsg: {
    marginTop: 6,
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
    textAlign: 'center',
  },
  confirmTwoBtns: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorderStrong,
    flexDirection: 'row',
  },
  confirmHalfBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmVertDivider: {
    width: 0.5,
    backgroundColor: COLORS.bgBorderStrong,
  },
  confirmCancelText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  confirmDeleteText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.red,
  },
  policyList: {
    gap: SPACING.sm,
  },
  quotaBanner: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  quotaBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  policyRuleCard: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    gap: 3,
  },
  policyRuleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  policyRuleDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
});

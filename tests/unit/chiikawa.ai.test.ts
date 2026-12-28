import { chatApi, type ChatAction } from '../../src/api/chat';
import { buildDefaultReceiptOcrPrompt } from '../../src/utils/receiptOcrPrompt';
import {
  base64ToBytes,
  computeReceiptTargetSize,
  encodeGrayscaleJpeg,
} from '../../src/utils/receiptImageCompressor';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const REAL_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6InUxIn0.sig';

const sampleAction: ChatAction = {
  id: 'act_1',
  kind: 'create_transaction',
  preview: {
    type: 'expense',
    amount: 50000,
    walletName: 'Ví tiền mặt',
    categoryName: 'Ăn uống',
    note: 'ăn sáng',
    currency: 'VND',
  },
  status: 'pending',
  expiresAt: '2026-12-13T14:00:00.000Z',
};

describe('Chiikawa AI Store Actions (KAN-87)', () => {
  const origHydrate = useFinanceStore.getState().hydrateFinanceData;

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    useAuthStore.setState({ token: REAL_JWT });
    useFinanceStore.setState({
      hydrateFinanceData: origHydrate,
      aiInput: '',
      aiConversationId: null,
      aiLoading: false,
      aiStepStatus: null,
      confirmingActionId: null,
      messages: [
        {
          id: 'm1',
          role: 'ai',
          text: 'Chào bạn!',
        },
      ],
    } as any);
  });

  it('sendChatMessage sends message, stores aiConversationId, and appends assistant message with pendingAction', async () => {
    const sendSpy = jest.spyOn(chatApi, 'sendMessage').mockResolvedValue({
      conversationId: 'conv_123',
      reply: 'Mình đã tạo nháp giao dịch ăn sáng 50.000đ.',
      facts: [],
      pendingAction: sampleAction,
    });

    await useFinanceStore.getState().sendChatMessage({ text: 'Chi 50k ăn sáng' });

    expect(sendSpy).toHaveBeenCalledWith(REAL_JWT, {
      message: 'Chi 50k ăn sáng',
      conversationId: undefined,
    });

    const state = useFinanceStore.getState();
    expect(state.aiConversationId).toBe('conv_123');
    expect(state.aiLoading).toBe(false);

    const lastUser = state.messages[state.messages.length - 2];
    const lastAi = state.messages[state.messages.length - 1];
    expect(lastUser.role).toBe('user');
    expect(lastUser.text).toBe('Chi 50k ăn sáng');
    expect(lastAi.role).toBe('ai');
    expect(lastAi.text).toBe('Mình đã tạo nháp giao dịch ăn sáng 50.000đ.');
    expect(lastAi.pendingAction).toEqual(sampleAction);
    expect(lastAi.actionStatus).toBe('pending');
  });

  it('sendChatMessage forwards imageBase64 & imageMimeType and attaches imageUri to user bubble', async () => {
    const sendSpy = jest.spyOn(chatApi, 'sendMessage').mockResolvedValue({
      conversationId: 'conv_ocr',
      reply: 'Đã đọc hóa đơn 120.000đ.',
      facts: [],
      pendingAction: null,
    });

    await useFinanceStore.getState().sendChatMessage({
      text: 'Đọc hóa đơn',
      imageBase64: 'abc',
      imageMimeType: 'image/jpeg',
      imageUri: 'file:///b.jpg',
    });

    expect(sendSpy).toHaveBeenCalledWith(REAL_JWT, {
      message: 'Đọc hóa đơn',
      conversationId: undefined,
      imageBase64: 'abc',
      imageMimeType: 'image/jpeg',
    });

    const state = useFinanceStore.getState();
    const userMsg = state.messages[state.messages.length - 2];
    expect(userMsg.role).toBe('user');
    expect(userMsg.imageUri).toBe('file:///b.jpg');
  });

  it('confirmChatAction prevents concurrent double-call, updates actionStatus, clears confirmingActionId, and hydrates', async () => {
    useFinanceStore.setState({
      messages: [
        {
          id: 'ai_1',
          role: 'ai',
          text: 'Xác nhận nhé?',
          pendingAction: sampleAction,
          actionStatus: 'pending',
        },
      ],
    } as any);

    let resolveConfirm!: (v: any) => void;
    const confirmSpy = jest.spyOn(chatApi, 'confirm').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveConfirm = resolve;
        })
    );
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);

    const store = useFinanceStore.getState();
    const p1 = store.confirmChatAction('act_1');
    const p2 = store.confirmChatAction('act_1');

    expect(useFinanceStore.getState().confirmingActionId).toBe('act_1');

    resolveConfirm({
      kind: 'create_transaction',
      resultId: 'tx_1',
      record: { _id: 'tx_1' },
    });

    await Promise.all([p1, p2]);

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(confirmSpy).toHaveBeenCalledWith(REAL_JWT, 'act_1');
    expect(hydrateSpy).toHaveBeenCalledWith(REAL_JWT);

    const state = useFinanceStore.getState();
    expect(state.confirmingActionId).toBeNull();
    expect(state.messages[0].actionStatus).toBe('confirmed');
  });

  it('cancelChatAction invokes chatApi.cancel and marks actionStatus as cancelled', async () => {
    useFinanceStore.setState({
      messages: [
        {
          id: 'ai_1',
          role: 'ai',
          text: 'Xác nhận nhé?',
          pendingAction: sampleAction,
          actionStatus: 'pending',
        },
      ],
    } as any);

    const cancelSpy = jest
      .spyOn(chatApi, 'cancel')
      .mockResolvedValue({ id: 'act_1', status: 'cancelled' });

    await useFinanceStore.getState().cancelChatAction('act_1');

    expect(cancelSpy).toHaveBeenCalledWith(REAL_JWT, 'act_1');
    expect(useFinanceStore.getState().messages[0].actionStatus).toBe('cancelled');
  });

  it('askAI delegates to sendChatMessage when authenticated with non-mock JWT, and keeps offline fallback for mock/empty token', async () => {
    const sendSpy = jest.spyOn(chatApi, 'sendMessage').mockResolvedValue({
      conversationId: 'conv_ask',
      reply: 'Gợi ý từ Gemini thật.',
      facts: [],
      pendingAction: null,
    });

    await useFinanceStore.getState().askAI('Gợi ý tiết kiệm');

    expect(sendSpy).toHaveBeenCalledWith(REAL_JWT, {
      message: 'Gợi ý tiết kiệm',
      conversationId: undefined,
    });
    const lastAi = useFinanceStore.getState().messages.slice(-1)[0];
    expect(lastAi.text).toBe('Gợi ý từ Gemini thật.');

    // Offline / mock token fallback
    sendSpy.mockClear();
    useAuthStore.setState({ token: 'mock_jwt_token_123' });
    await useFinanceStore.getState().askAI('Báo cáo chi tiêu');
    expect(sendSpy).not.toHaveBeenCalled();
    expect(useFinanceStore.getState().messages.slice(-1)[0].role).toBe('ai');
  });

  it('confirmChatAction resets confirmingActionId on error, keeps pending status, skips hydrate, and appends error bubble', async () => {
    useFinanceStore.setState({
      messages: [
        {
          id: 'ai_1',
          role: 'ai',
          text: 'Xác nhận nhé?',
          pendingAction: sampleAction,
          actionStatus: 'pending',
        },
      ],
    } as any);

    const confirmSpy = jest
      .spyOn(chatApi, 'confirm')
      .mockRejectedValue(new Error('Thao tác đã hết hạn'));
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);

    await useFinanceStore.getState().confirmChatAction('act_1');

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(hydrateSpy).not.toHaveBeenCalled();

    const state = useFinanceStore.getState();
    expect(state.confirmingActionId).toBeNull();
    expect(state.messages[0].actionStatus).toBe('pending');
    expect(state.messages[state.messages.length - 1].text).toContain('⚠️ Thao tác đã hết hạn');
  });

  it('confirmChatAction isolates hydrateFinanceData failure and prevents re-confirming confirmed actions', async () => {
    useFinanceStore.setState({
      messages: [
        {
          id: 'ai_1',
          role: 'ai',
          text: 'Xác nhận nhé?',
          pendingAction: sampleAction,
          actionStatus: 'pending',
        },
      ],
    } as any);

    const confirmSpy = jest.spyOn(chatApi, 'confirm').mockResolvedValue({
      kind: 'create_transaction',
      resultId: 'tx_1',
      record: { _id: 'tx_1' },
    });
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockRejectedValue(new Error('Network refresh timeout'));

    await useFinanceStore.getState().confirmChatAction('act_1');

    const stateAfterFirst = useFinanceStore.getState();
    expect(stateAfterFirst.messages[0].actionStatus).toBe('confirmed');
    expect(stateAfterFirst.confirmingActionId).toBeNull();
    expect(hydrateSpy).toHaveBeenCalledWith(REAL_JWT);
    expect(stateAfterFirst.messages.some((m) => m.text.startsWith('⚠️'))).toBe(false);

    // Second call after actionStatus === 'confirmed' must be ignored
    await useFinanceStore.getState().confirmChatAction('act_1');
    expect(confirmSpy).toHaveBeenCalledTimes(1);
  });

  it('buildDefaultReceiptOcrPrompt selects active default bank wallet to trigger immediate one-turn Action Card', () => {
    const prompt = buildDefaultReceiptOcrPrompt(
      [
        { _id: 'w_cash', name: 'Ví tiền mặt', type: 'cash' },
        { _id: 'w_mb', name: 'Tài khoản MB Bank', type: 'bank' },
        { _id: 'w_tcb', name: 'Tài khoản Techcombank', type: 'bank' },
      ],
      'w_tcb'
    );
    expect(prompt).toContain('Tài khoản Techcombank');
    expect(prompt).toContain('bản nháp');

    const fallbackPrompt = buildDefaultReceiptOcrPrompt([], null);
    expect(fallbackPrompt).toContain('bản nháp');
  });

  it('receiptImageCompressor downscales 12.5MP (3060x4080) receipt dimensions to <=640px and encodes valid compact JPEG', () => {
    const target = computeReceiptTargetSize(3060, 4080, 640);
    expect(target).toEqual({ width: 480, height: 640 });

    const w = 64;
    const h = 64;
    const gray = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        gray[y * w + x] = (x + y) % 11 === 0 ? 24 : 242;
      }
    }
    const jpg = encodeGrayscaleJpeg(gray, w, h, 72);
    // Valid JFIF SOI (0xFF 0xD8) and EOI (0xFF 0xD9)
    expect(jpg[0]).toBe(0xff);
    expect(jpg[1]).toBe(0xd8);
    expect(jpg[jpg.length - 2]).toBe(0xff);
    expect(jpg[jpg.length - 1]).toBe(0xd9);
    expect(jpg.length).toBeLessThan(4000);
    expect(base64ToBytes('QUJD')).toEqual(new Uint8Array([65, 66, 67]));
  });
});

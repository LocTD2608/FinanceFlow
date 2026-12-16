import { chatApi } from '../../src/api/chat';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const REAL_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6InUxIn0.sig';

describe('Chat Multi-Session Store & API Lifecycle', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({ token: REAL_JWT });
    useFinanceStore.setState({
      aiConversationId: null,
      aiCurrentTitle: 'Phiên hỏi đáp mới',
      aiConversations: [],
      aiSessionsLoading: false,
      aiLastFailedInput: null,
      aiLoading: false,
      aiStepStatus: null,
      messages: [{ id: 'm1', role: 'ai', text: 'Chào bạn!' }],
    } as any);
  });

  test('loadChatSessions, selectChatSession, renameChatSession, and deleteChatSession sync state', async () => {
    jest.spyOn(chatApi, 'listConversations').mockResolvedValue([
      {
        conversationId: 'c1',
        title: 'Chi tiêu T12',
        messageCount: 4,
        lastMessagePreview: 'Tổng chi là 2 triệu',
        hasPendingAction: false,
        updatedAt: '2026-12-16T10:00:00.000Z',
      },
    ]);

    await useFinanceStore.getState().loadChatSessions();
    expect(useFinanceStore.getState().aiConversations).toHaveLength(1);

    jest.spyOn(chatApi, 'getConversation').mockResolvedValue({
      conversationId: 'c1',
      title: 'Chi tiêu T12',
      messages: [
        { role: 'user', text: 'Tháng này chi bao nhiêu?' },
        { role: 'model', text: 'Tổng chi là 2.000.000 ₫.' },
      ],
      pendingAction: null,
    });

    await useFinanceStore.getState().selectChatSession('c1');
    expect(useFinanceStore.getState().aiConversationId).toBe('c1');
    expect(useFinanceStore.getState().aiCurrentTitle).toBe('Chi tiêu T12');
    expect(useFinanceStore.getState().messages).toHaveLength(2);

    jest.spyOn(chatApi, 'renameConversation').mockResolvedValue({
      conversationId: 'c1',
      title: 'Tổng kết tháng 12',
    });
    const renamed = await useFinanceStore.getState().renameChatSession('c1', 'Tổng kết tháng 12');
    expect(renamed).toBe(true);
    expect(useFinanceStore.getState().aiCurrentTitle).toBe('Tổng kết tháng 12');

    jest.spyOn(chatApi, 'deleteConversation').mockResolvedValue({
      conversationId: 'c1',
      deleted: true,
    });
    const deleted = await useFinanceStore.getState().deleteChatSession('c1');
    expect(deleted).toBe(true);
    expect(useFinanceStore.getState().aiConversationId).toBeNull();
    expect(useFinanceStore.getState().aiConversations).toHaveLength(0);
  });

  test('retryLastChatMessage resends failed message and clears aiLastFailedInput on success', async () => {
    const sendSpy = jest
      .spyOn(chatApi, 'sendMessage')
      .mockRejectedValueOnce(new Error('Mất kết nối tạm thời'))
      .mockResolvedValueOnce({
        conversationId: 'c_retry',
        title: 'Hỏi số dư',
        reply: 'Số dư của bạn là 5.000.000 ₫.',
        facts: [],
        pendingAction: null,
      });

    await useFinanceStore.getState().sendChatMessage({ text: 'Hỏi số dư' });
    expect(useFinanceStore.getState().aiLastFailedInput?.text).toBe('Hỏi số dư');

    await useFinanceStore.getState().retryLastChatMessage();
    expect(sendSpy).toHaveBeenCalledTimes(2);
    expect(useFinanceStore.getState().aiLastFailedInput).toBeNull();
    expect(useFinanceStore.getState().aiConversationId).toBe('c_retry');
  });
});

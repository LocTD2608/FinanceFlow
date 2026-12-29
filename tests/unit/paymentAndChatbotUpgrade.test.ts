import { categoriesApi } from '../../src/api/categories';
import { chatApi } from '../../src/api/chat';
import { transactionApi } from '../../src/api/transaction';
import { walletApi } from '../../src/api/wallet';
import { dispatchBalanceNotification, dispatchFinancialAlert } from '../../src/services/socketService';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import { useNotificationStore } from '../../src/store/useNotificationStore';
import {
  buildPaymentCategoryOptions,
  resolveCachedCategoryId,
} from '../../src/utils/paymentCategories';

const REAL_TOKEN = 'header.eyJpZCI6InUxIn0.signature';
const origHydrate = useFinanceStore.getState().hydrateFinanceData;

describe('4-Axis Payment Speed, Notification Gate/FIFO, Dynamic Categories & Zero-Gap Chatbot Image', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useNotificationStore.getState().clearHistory();
    useFinanceStore.setState({
      hydrateFinanceData: origHydrate,
      aiLoading: false,
      aiStepStatus: null,
      aiLastFailedInput: null,
      aiConversationId: null,
      aiCurrentTitle: 'Phiên hỏi đáp mới',
      aiConversations: [],
      messages: [{ id: 'm0', role: 'ai', text: 'Xin chào!' }],
      cashCategory: '',
      cashCategoryId: null,
      qrCategory: 'Mua sắm',
      qrCategoryId: null,
      transferCategory: '',
      transferCategoryId: null,
      cashReceiptUrl: null,
      validationPopup: null,
      successPopup: null,
      hasHydratedRealSession: true,
    } as any);
    useAuthStore.setState({
      token: REAL_TOKEN,
      user: { id: 'u1', fullName: 'Test User', email: 'test@example.com' } as any,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useNotificationStore.getState().clearHistory();
    useFinanceStore.setState({ hydrateFinanceData: origHydrate });
  });

  describe('Axis 3: Single Source of Truth Dynamic Payment Categories', () => {
    const customCatId = '507f1f77bcf86cd799439011';
    const travelCatId = '507f1f77bcf86cd799439022';
    const billCatId = '507f1f77bcf86cd799439033';

    const expenseCategories = [
      {
        id: travelCatId,
        backendId: travelCatId,
        name: 'Đi lại',
        color: '#4B7B8E',
        iconKey: 'car' as const,
        isDefault: true,
      },
      {
        id: billCatId,
        backendId: billCatId,
        name: 'Hóa đơn & Tiện ích',
        color: '#D97706',
        iconKey: 'receipt' as const,
        isDefault: true,
      },
      {
        id: customCatId,
        backendId: customCatId,
        name: 'Thú cưng',
        color: '#6E4B8E',
        iconKey: 'paw' as const,
        isDefault: false,
      },
    ];

    const budgets = [
      {
        id: customCatId,
        backendId: customCatId,
        name: 'Thú cưng',
        spent: 200000,
        limit: 1500000,
        color: '#6E4B8E',
        iconKey: 'paw' as const,
        txCount: 1,
        isDefault: false,
      },
    ];

    it('includes custom budget category first (after optional transfer shortcut) and keeps Khác last', () => {
      const cashOptions = buildPaymentCategoryOptions(expenseCategories, budgets);
      expect(cashOptions[0].name).toBe('Thú cưng');
      expect(cashOptions[0].hasBudget).toBe(true);
      expect(cashOptions[0].id).toBe(customCatId);
      expect(cashOptions[cashOptions.length - 1].name).toBe('Khác');

      const transferOptions = buildPaymentCategoryOptions(expenseCategories, budgets, {
        includeTransferShortcut: true,
      });
      expect(transferOptions[0].name).toBe('Chuyển khoản');
      expect(transferOptions[1].name).toBe('Thú cưng');
      expect(transferOptions[transferOptions.length - 1].name).toBe('Khác');
    });

    it('resolves legacy aliases and explicit categoryId without network call', () => {
      expect(
        resolveCachedCategoryId('Thú cưng', customCatId, expenseCategories, budgets)
      ).toBe(customCatId);
      expect(
        resolveCachedCategoryId('Di chuyển', null, expenseCategories, budgets)
      ).toBe(travelCatId);
      expect(
        resolveCachedCategoryId('Hóa đơn', null, expenseCategories, budgets)
      ).toBe(billCatId);
    });

    it('commitCash sends cached custom categoryId directly with 0 calls to categoriesApi.list', async () => {
      useFinanceStore.setState({
        activeScreen: '16_cash_out',
        cashBalance: 2000000,
        cashWalletId: 'w_cash_1',
        wallets: [{ _id: 'w_cash_1', name: 'Ví tiền mặt', type: 'cash', balance: 2000000 }],
        cashAmount: '300000',
        cashCategory: 'Thú cưng',
        cashCategoryId: customCatId,
        cashNote: 'Mua thức ăn mèo',
        expenseCategories,
        budgets,
      } as any);

      const catListSpy = jest.spyOn(categoriesApi, 'list');
      const createSpy = jest.spyOn(transactionApi, 'createTransaction').mockResolvedValue({
        success: true,
        data: { _id: 'tx_pet_1' },
      });
      jest.spyOn(useFinanceStore.getState(), 'hydrateFinanceData').mockResolvedValue(undefined);

      await useFinanceStore.getState().commitCash(false);

      expect(catListSpy).not.toHaveBeenCalled();
      expect(createSpy).toHaveBeenCalledWith(
        REAL_TOKEN,
        expect.objectContaining({
          categoryId: customCatId,
          amount: 300000,
          type: 'expense',
          walletId: 'w_cash_1',
        })
      );
      expect(useFinanceStore.getState().budgets[0].spent).toBe(500000);
      expect(useFinanceStore.getState().cashBalance).toBe(1700000);
    });
  });

  describe('Axis 1: Non-Blocking commitCash & In-Flight Hydrate Dedupe', () => {
    it('commitCash transitions to home & opens successPopup BEFORE slow hydrateFinanceData finishes', async () => {
      const catId = '507f1f77bcf86cd799439011';
      useFinanceStore.setState({
        activeScreen: '16_cash_out',
        cashBalance: 1000000,
        cashWalletId: 'w_cash_1',
        wallets: [{ _id: 'w_cash_1', name: 'Ví tiền mặt', type: 'cash', balance: 1000000 }],
        cashAmount: '150000',
        cashCategory: 'Ăn uống',
        cashCategoryId: catId,
        cashNote: 'Ăn tối',
        expenseCategories: [
          { id: catId, backendId: catId, name: 'Ăn uống', color: '#6E4B8E', iconKey: 'coffee', isDefault: true },
        ],
        budgets: [],
      } as any);

      jest.spyOn(transactionApi, 'createTransaction').mockResolvedValue({
        success: true,
        data: { _id: 'tx_fast_1' },
      });

      let resolveHydrate!: () => void;
      const slowHydrate = new Promise<void>((res) => {
        resolveHydrate = res;
      });
      const hydrateSpy = jest
        .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
        .mockReturnValue(slowHydrate);

      // commitCash MUST resolve even while slowHydrate is still pending
      await useFinanceStore.getState().commitCash(false);

      expect(useFinanceStore.getState().activeScreen).toBe('05_home');
      expect(useFinanceStore.getState().cashBalance).toBe(850000);
      expect(useFinanceStore.getState().successPopup?.title).toBe('Đã trừ chi tiêu tiền mặt!');
      expect(hydrateSpy).toHaveBeenCalledTimes(1);

      resolveHydrate();
      await slowHydrate;
    });

    it('hydrateFinanceData deduplicates concurrent calls for the same token', async () => {
      let resolveWallets!: (v: any) => void;
      const walletSpy = jest.spyOn(walletApi, 'getWallets').mockReturnValue(
        new Promise((res) => {
          resolveWallets = res;
        })
      );
      jest.spyOn(transactionApi, 'getTransactions').mockResolvedValue({
        success: true,
        data: [],
        pagination: { totalPages: 1 },
      } as any);
      jest.spyOn(useFinanceStore.getState(), 'syncBudgetsByMonth').mockResolvedValue(undefined);

      const p1 = useFinanceStore.getState().hydrateFinanceData(REAL_TOKEN);
      const p2 = useFinanceStore.getState().hydrateFinanceData(REAL_TOKEN);

      // Flush microtasks so AsyncStorage.getItem resolves and walletApi.getWallets fires
      await new Promise((r) => setTimeout(r, 0));
      expect(walletSpy).toHaveBeenCalledTimes(1);
      resolveWallets({ success: true, data: [] });
      await Promise.all([p1, p2]);
      expect(walletSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Axis 2: Payment Notification Gate & FIFO Priority Queue', () => {
    it('holds socket balance:change and financial:alert during payment, then flushes in order without overwriting', () => {
      const notifStore = useNotificationStore.getState();
      notifStore.holdPaymentNotifications(7000);

      // Alert arrives BEFORE balance change while held
      dispatchFinancialAlert({
        id: 'alert_budget_80',
        type: 'budget_alert',
        level: 'warning',
        title: 'Sắp chạm trần ngân sách!',
        body: 'Bạn đã chi 85% ngân sách Thú cưng.',
        threshold: 80,
      });
      dispatchBalanceNotification({
        id: 'bal_out_1',
        transactionId: 'tx_bal_1',
        type: 'expense',
        direction: 'out',
        amount: 300000,
        walletName: 'Ví tiền mặt',
        newBalance: 1700000,
      });

      // Neither banner pops early while held, yet both are saved in history
      expect(useNotificationStore.getState().currentNotification).toBeNull();
      expect(useNotificationStore.getState().notifications.length).toBe(2);

      // Release immediately -> balance change MUST show first, then budget alert after dismiss
      useNotificationStore.getState().releasePaymentNotifications(0);
      expect(useNotificationStore.getState().currentNotification?.id).toBe('tx_bal_1');

      useNotificationStore.getState().dismiss();
      expect(useNotificationStore.getState().currentNotification?.id).toBe('alert_budget_80');

      useNotificationStore.getState().dismiss();
      expect(useNotificationStore.getState().currentNotification).toBeNull();
    });

    it('releases notification gate immediately when commitCash fails', async () => {
      const catId = '507f1f77bcf86cd799439011';
      useFinanceStore.setState({
        activeScreen: '16_cash_out',
        cashBalance: 1000000,
        cashWalletId: 'w_cash_1',
        cashAmount: '150000',
        cashCategory: 'Ăn uống',
        cashCategoryId: catId,
        cashNote: 'Lỗi server',
        expenseCategories: [
          { id: catId, backendId: catId, name: 'Ăn uống', color: '#6E4B8E', iconKey: 'coffee', isDefault: true },
        ],
      } as any);

      jest.spyOn(transactionApi, 'createTransaction').mockResolvedValue({
        success: false,
        message: 'Server error',
      });

      await useFinanceStore.getState().commitCash(false);
      expect(useNotificationStore.getState().paymentHoldCount).toBe(0);
      expect(useFinanceStore.getState().validationPopup?.title).toBe('Ghi nhận giao dịch thất bại');
    });
  });

  describe('Axis 4: Zero-Gap Optimistic Image Upload UI in Chatbot', () => {
    it('shows image bubble immediately in optimizing state, transitions to uploading without duplicating, then done', async () => {
      const draftId = useFinanceStore.getState().beginImageChatMessage({
        text: 'Đọc hóa đơn giúp tôi',
        imageUri: 'file:///receipt_1.jpg',
      });

      expect(draftId).toBeTruthy();
      const afterBegin = useFinanceStore.getState();
      expect(afterBegin.aiLoading).toBe(true);
      const userBubblesBegin = afterBegin.messages.filter((m) => m.role === 'user');
      expect(userBubblesBegin).toHaveLength(1);
      expect(userBubblesBegin[0].imageUri).toBe('file:///receipt_1.jpg');
      expect(userBubblesBegin[0].imageUploadStatus).toBe('optimizing');

      let resolveChat!: (v: any) => void;
      jest.spyOn(chatApi, 'sendMessage').mockReturnValue(
        new Promise((res) => {
          resolveChat = res;
        })
      );

      const sendPromise = useFinanceStore.getState().sendChatMessage({
        existingMessageId: draftId!,
        text: 'Đọc hóa đơn giúp tôi',
        imageBase64: 'AAA',
        imageMimeType: 'image/jpeg',
        imageUri: 'file:///receipt_1.jpg',
      });

      // Still EXACTLY 1 user bubble, now in uploading state
      const duringUpload = useFinanceStore.getState();
      const userBubblesUpload = duringUpload.messages.filter((m) => m.role === 'user');
      expect(userBubblesUpload).toHaveLength(1);
      expect(userBubblesUpload[0].id).toBe(draftId);
      expect(userBubblesUpload[0].imageUploadStatus).toBe('uploading');

      resolveChat({
        reply: 'Đã đọc xong hóa đơn 85.000 đ!',
        conversationId: 'conv_1',
        title: 'Hóa đơn cà phê',
        pendingAction: null,
      });
      await sendPromise;

      const afterDone = useFinanceStore.getState();
      expect(afterDone.aiLoading).toBe(false);
      const doneBubble = afterDone.messages.find((m) => m.id === draftId);
      expect(doneBubble?.imageUploadStatus).toBe('done');
      expect(afterDone.messages.some((m) => m.text.includes('85.000'))).toBe(true);
    });

    it('marks image bubble as error and preserves image for retry when upload fails', async () => {
      const draftId = useFinanceStore.getState().beginImageChatMessage({
        text: 'Đọc hóa đơn',
        imageUri: 'file:///receipt_fail.jpg',
      });
      expect(draftId).toBeTruthy();

      jest.spyOn(chatApi, 'sendMessage').mockRejectedValueOnce(new Error('Mạng chập chờn'));

      await useFinanceStore.getState().sendChatMessage({
        existingMessageId: draftId!,
        text: 'Đọc hóa đơn',
        imageBase64: 'BBB',
        imageMimeType: 'image/jpeg',
        imageUri: 'file:///receipt_fail.jpg',
      });

      const failedState = useFinanceStore.getState();
      expect(failedState.aiLoading).toBe(false);
      expect(failedState.messages.find((m) => m.id === draftId)?.imageUploadStatus).toBe('error');
      expect(failedState.aiLastFailedInput?.imageUri).toBe('file:///receipt_fail.jpg');
      expect(failedState.aiLastFailedInput?.imageBase64).toBe('BBB');
    });
  });
});

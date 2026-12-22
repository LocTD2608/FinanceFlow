import { p2pApi } from '../../src/api/p2p';
import { dispatchBalanceNotification } from '../../src/services/socketService';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import { useNotificationStore } from '../../src/store/useNotificationStore';
import { buildNotificationFeed } from '../../src/screens/dashboard/NotificationsScreen';
import { handleSelectContact } from '../../src/screens/dashboard/ContactsScreen';
import {
  handleSelectSearchContact,
  handleSelectSearchTransaction,
} from '../../src/screens/dashboard/GlobalSearchScreen';

const REAL_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InVfcmVhbCJ9.sig';

describe('Task 7: Notification Deduplication, Phone Lookup STK & Contacts/Search Routing', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useNotificationStore.getState().dismiss();
    useNotificationStore.getState().clearHistory();
    useAuthStore.setState({
      token: REAL_JWT,
      user: { id: 'u_real', username: 'minh', email: 'minh@ff.vn', role: 'user' } as any,
      customStk: '1122334455',
    });
    useFinanceStore.setState({
      activeScreen: '05_home',
      quickContacts: [],
      newContactName: '',
      newContactStk: '',
      newContactTag: 'Bạn bè',
      verifiedNewContact: null,
      newContactStkError: '',
      recipientStkInput: '',
      verifiedRecipient: null,
      selectedRecipientBankId: null,
      recipientError: '',
      txDatePreset: 'Tháng 12/2026',
      txHistoryCategory: 'Ăn uống',
      txHistoryWallet: 'Ví ngân hàng',
      txHistorySearch: '',
      showTxSearchBar: false,
    } as any);
  });

  describe('TC-30: Realtime Notification Deduplication', () => {
    it('dispatchBalanceNotification prefers transactionId as notification id and stores transactionId', () => {
      dispatchBalanceNotification({
        transactionId: 'tx_real_123',
        type: 'expense',
        direction: 'out',
        amount: 65000,
        walletName: 'Ví MB Bank',
        newBalance: 1935000,
        note: 'Cà phê sáng',
        timestamp: '2026-12-16T09:00:00.000Z',
      });

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0].id).toBe('tx_real_123');
      expect(state.notifications[0].transactionId).toBe('tx_real_123');
    });

    it('buildNotificationFeed deduplicates balanceAlerts against liveItems by transactionId and fallback signature', () => {
      const feed = buildNotificationFeed({
        liveNotifications: [
          {
            id: 'notif_rand_1',
            transactionId: 'tx_1',
            kind: 'balance',
            type: 'expense',
            direction: 'out',
            amount: 50000,
            walletName: 'Ví MB Bank',
            newBalance: 950000,
            note: 'Ăn trưa',
            timestamp: '2026-12-16T12:00:00.000Z',
          },
          {
            id: 'notif_rand_2',
            kind: 'balance',
            type: 'income',
            direction: 'in',
            amount: 200000,
            walletName: 'Ví tiền mặt',
            newBalance: 1200000,
            note: 'Hoàn tiền',
            timestamp: '2026-12-16T12:05:00.000Z',
          },
        ],
        budgets: [],
        transactions: [
          {
            id: 'tx_1',
            title: 'Ăn trưa',
            source: 'Ví MB Bank',
            category: 'Ăn uống',
            time: '12:00',
            amount: -50000,
            iconKey: 'utensils',
            unit: 'VND',
            group: 'Hôm nay',
          },
          {
            id: 'tx_2',
            title: 'Hoàn tiền',
            source: 'Ví tiền mặt',
            category: 'Thu nhập',
            time: '12:05',
            amount: 200000,
            iconKey: 'wallet',
            unit: 'VND',
            group: 'Hôm nay',
          },
          {
            id: 'tx_3',
            title: 'Mua sách',
            source: 'Ví MB Bank',
            category: 'Giáo dục',
            time: 'Hôm qua',
            amount: -120000,
            iconKey: 'wallet',
            unit: 'VND',
            group: 'Hôm qua',
          },
        ],
        hiddenNotifIds: [],
      });

      expect(feed.filter((item) => item.kind === 'balance')).toHaveLength(3);
      expect(feed.map((item) => item.id)).toEqual(['notif_rand_1', 'notif_rand_2', 'tx_3']);
    });
  });

  describe('TC-20: Quick Contact Phone Lookup STK Display', () => {
    it('displays recipient real accountNumber from bankWallets/accountNumber when looking up by phone', async () => {
      jest.spyOn(p2pApi, 'lookupRecipient').mockResolvedValue({
        success: true,
        data: {
          id: 'u_2',
          username: 'lan_anh',
          nickname: 'Lan Anh',
          phone: '0912345678',
          bankWallets: [
            {
              id: 'w_mb_2',
              name: 'MB Bank',
              bankName: 'MB',
              accountNumber: '1900889900',
            },
          ],
        },
      });

      useFinanceStore.setState({ newContactStk: '0912345678' });
      await useFinanceStore.getState().verifyNewContactStk();

      const state = useFinanceStore.getState();
      expect(state.verifiedNewContact).not.toBeNull();
      expect(state.verifiedNewContact?.stk).toBe('1900889900');
      expect(state.verifiedNewContact?.stk).not.toBe('0912345678');
      expect(state.newContactStkError).toBe('');
    });

    it('shows "Không tìm thấy người nhận phù hợp" and never uses phone as stk when accountNumber is missing', async () => {
      jest.spyOn(p2pApi, 'lookupRecipient').mockResolvedValue({
        success: true,
        data: {
          id: 'u_3',
          username: 'no_bank',
          nickname: 'No Bank',
          phone: '0987654321',
          bankWallets: [],
        },
      });

      useFinanceStore.setState({ newContactStk: '0987654321' });
      await useFinanceStore.getState().verifyNewContactStk();

      const state = useFinanceStore.getState();
      expect(state.verifiedNewContact).toBeNull();
      expect(state.newContactStkError).toBe('Không tìm thấy người nhận phù hợp');
    });
  });

  describe('TC-24 & TC-28: Contacts & Global Search Routing', () => {
    it('ContactsScreen contact press invokes verifyRecipientAccount and navigates to 12_transfer', async () => {
      const lookupSpy = jest.spyOn(p2pApi, 'lookupRecipient').mockResolvedValue({
        success: true,
        data: {
          id: 'u_contact',
          username: 'thu_ha',
          nickname: 'Thu Hà',
          phone: '0909111222',
          bankWallets: [
            { id: 'w_vcb_1', name: 'VCB', bankName: 'Vietcombank', accountNumber: '8888999900' },
          ],
        },
      });

      const store = useFinanceStore.getState();
      handleSelectContact(
        store,
        { id: 'c1', name: 'Thu Hà', initials: 'TH', handle: '8888999900', tag: 'Bạn bè' },
        REAL_JWT
      );

      await Promise.resolve();
      await Promise.resolve();

      const updated = useFinanceStore.getState();
      expect(updated.activeScreen).toBe('12_transfer');
      expect(updated.recipientStkInput).toBe('8888999900');
      expect(lookupSpy).toHaveBeenCalledWith(REAL_JWT, '8888999900');
      expect(updated.verifiedRecipient?.id).toBe('u_contact');
      expect(updated.verifiedRecipient?.bankWallets).toHaveLength(1);
    });

    it('GlobalSearchScreen recipient selection invokes verifyRecipientAccount and navigates to 12_transfer', async () => {
      const lookupSpy = jest.spyOn(p2pApi, 'lookupRecipient').mockResolvedValue({
        success: true,
        data: {
          id: 'u_search',
          username: 'hoang_nam',
          nickname: 'Hoàng Nam',
          bankWallets: [
            { id: 'w_tcb_1', name: 'TCB', bankName: 'Techcombank', accountNumber: '5566778899' },
          ],
        },
      });

      const store = useFinanceStore.getState();
      handleSelectSearchContact(
        store,
        { id: 'c2', name: 'Hoàng Nam', initials: 'HN', handle: '5566778899', tag: 'Đồng nghiệp' },
        REAL_JWT
      );

      await Promise.resolve();
      await Promise.resolve();

      const updated = useFinanceStore.getState();
      expect(updated.activeScreen).toBe('12_transfer');
      expect(lookupSpy).toHaveBeenCalledWith(REAL_JWT, '5566778899');
      expect(updated.verifiedRecipient?.id).toBe('u_search');
    });

    it('GlobalSearchScreen transaction selection resets TxHistory filters to Tất cả and prefills search', () => {
      const store = useFinanceStore.getState();
      handleSelectSearchTransaction(store, 'Tiền nhà tháng 11');

      const updated = useFinanceStore.getState();
      expect(updated.txDatePreset).toBe('Tất cả');
      expect(updated.txHistoryCategory).toBe('Tất cả');
      expect(updated.txHistoryWallet).toBe('Tất cả');
      expect(updated.txHistorySearch).toBe('Tiền nhà tháng 11');
      expect(updated.showTxSearchBar).toBe(true);
      expect(updated.activeScreen).toBe('05c_tx_history');
    });
  });
});

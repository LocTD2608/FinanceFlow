import {
  dispatchBalanceNotification,
  dispatchFinancialAlert,
} from '../../src/services/socketService';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import { useNotificationStore } from '../../src/store/useNotificationStore';

describe('Real-time Notification Store & Socket Synchronization (KAN-88)', () => {
  beforeEach(() => {
    useNotificationStore.getState().dismiss();
    if (typeof (useNotificationStore.getState() as any).clearHistory === 'function') {
      (useNotificationStore.getState() as any).clearHistory();
    }
    useAuthStore.setState({ token: null });
    jest.restoreAllMocks();
  });

  it('notify(item) sets currentNotification and prepends item to notifications', () => {
    const first = {
      id: 'n_1',
      kind: 'balance' as const,
      type: 'income',
      direction: 'in' as const,
      amount: 100000,
      walletName: 'MB Bank',
      newBalance: 1100000,
      timestamp: '2026-12-13T10:00:00.000Z',
    };
    const second = {
      id: 'n_2',
      kind: 'balance' as const,
      type: 'expense',
      direction: 'out' as const,
      amount: 50000,
      walletName: 'Ví tiền mặt',
      newBalance: 1050000,
      timestamp: '2026-12-13T10:05:00.000Z',
    };

    const store = useNotificationStore.getState() as any;
    store.notify(first);
    store.notify(second);

    const state = useNotificationStore.getState() as any;
    // FIFO queue: first banner stays visible without being overwritten by second
    expect(state.currentNotification?.id).toBe('n_1');
    expect(Array.isArray(state.notifications)).toBe(true);
    expect(state.notifications.map((n: any) => n.id)).toEqual(['n_2', 'n_1']);

    // Dismissing n_1 advances cleanly to n_2
    store.dismiss();
    expect((useNotificationStore.getState() as any).currentNotification?.id).toBe('n_2');
  });

  it('deduplicates notifications by id and caps notifications history at 50 items', () => {
    const store = useNotificationStore.getState() as any;

    store.notify({
      id: 'dup_1',
      type: 'income',
      direction: 'in',
      amount: 1000,
      walletName: 'MB Bank',
      newBalance: 1000,
    });
    store.notify({
      id: 'other_1',
      type: 'expense',
      direction: 'out',
      amount: 500,
      walletName: 'MB Bank',
      newBalance: 500,
    });
    store.notify({
      id: 'dup_1',
      type: 'income',
      direction: 'in',
      amount: 2000,
      walletName: 'MB Bank',
      newBalance: 2500,
    });

    let state = useNotificationStore.getState() as any;
    expect(state.notifications.filter((n: any) => n.id === 'dup_1')).toHaveLength(1);
    expect(state.notifications[0].id).toBe('dup_1');
    expect(state.notifications[0].amount).toBe(2000);

    for (let i = 0; i < 60; i += 1) {
      store.notify({
        id: `cap_${i}`,
        type: 'income',
        direction: 'in',
        amount: i * 1000,
        walletName: 'MB Bank',
        newBalance: 100000 + i * 1000,
      });
    }

    state = useNotificationStore.getState() as any;
    expect(state.notifications).toHaveLength(50);
    expect(state.notifications[0].id).toBe('cap_59');
  });

  it('markAsRead and markAllAsRead add to readIds without duplicates and preserve readIds on new notify', () => {
    const store = useNotificationStore.getState() as any;
    store.notify({ id: 'r_1', type: 'income', direction: 'in', amount: 10000 });
    store.notify({ id: 'r_2', type: 'expense', direction: 'out', amount: 5000 });

    store.markAsRead('r_1');
    store.markAsRead('r_1');
    expect((useNotificationStore.getState() as any).readIds).toEqual(['r_1']);

    store.markAllAsRead();
    expect((useNotificationStore.getState() as any).readIds).toEqual(['r_2', 'r_1']);

    store.notify({ id: 'r_3', type: 'income', direction: 'in', amount: 20000 });
    expect((useNotificationStore.getState() as any).readIds).toEqual(['r_2', 'r_1']);
  });

  it('clearHistory clears notifications and readIds cleanly', () => {
    const store = useNotificationStore.getState() as any;
    store.notify({ id: 'c_1', type: 'income', direction: 'in', amount: 10000 });
    store.markAsRead('c_1');

    store.clearHistory();
    const state = useNotificationStore.getState() as any;
    expect(state.notifications).toEqual([]);
    expect(state.readIds).toEqual([]);
  });

  it('dispatchBalanceNotification populates notifications and hydrates finance data for real JWT without throwing on rejection', async () => {
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockRejectedValue(new Error('network error'));

    const realJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig';
    useAuthStore.setState({ token: realJwt });

    expect(() =>
      dispatchBalanceNotification({
        id: 'bal_live_1',
        type: 'income',
        direction: 'in',
        amount: 250000,
        walletName: 'Techcombank',
        newBalance: 5250000,
        note: 'Hoàn tiền',
      })
    ).not.toThrow();

    await Promise.resolve();

    const state = useNotificationStore.getState() as any;
    expect(state.notifications.some((n: any) => n.id === 'bal_live_1')).toBe(true);
    expect(hydrateSpy).toHaveBeenCalledWith(realJwt);
  });

  it('dispatchFinancialAlert populates notifications and hydrates finance data on goal_completed / goal_expired for real JWT', async () => {
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockRejectedValue(new Error('offline'));

    const realJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig';
    useAuthStore.setState({ token: realJwt });

    expect(() =>
      dispatchFinancialAlert({
        id: 'alert_goal_1',
        type: 'goal_completed',
        level: 'success',
        title: 'Hoàn thành mục tiêu',
        body: 'Bạn đã đạt 100% mục tiêu Quỹ khẩn cấp',
      })
    ).not.toThrow();

    await Promise.resolve();

    let state = useNotificationStore.getState() as any;
    expect(state.notifications.some((n: any) => n.id === 'alert_goal_1')).toBe(true);
    expect(hydrateSpy).toHaveBeenCalledWith(realJwt);

    hydrateSpy.mockClear();

    dispatchFinancialAlert({
      id: 'alert_goal_2',
      type: 'goal_expired',
      level: 'warning',
      title: 'Mục tiêu hết hạn',
      body: 'Mục tiêu Du lịch đã quá hạn',
    });

    await Promise.resolve();
    expect(hydrateSpy).toHaveBeenCalledWith(realJwt);

    // Mock token should NOT call hydrateFinanceData
    hydrateSpy.mockClear();
    useAuthStore.setState({ token: 'mock_jwt_token_123' });
    dispatchBalanceNotification({
      id: 'bal_mock_1',
      type: 'expense',
      direction: 'out',
      amount: 10000,
      walletName: 'Ví tiền mặt',
      newBalance: 90000,
    });
    expect(hydrateSpy).not.toHaveBeenCalled();
  });
});

import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import { transactionApi } from '../../src/api/transaction';
import { walletApi } from '../../src/api/wallet';
import { categoriesApi } from '../../src/api/categories';

const REAL_TOKEN = 'header.eyJpZCI6InUxIn0.signature';
const origHydrate = useFinanceStore.getState().hydrateFinanceData;

describe('KAN-82 Cashbook Receipt Upload & TxHistory Edit/Delete', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useFinanceStore.setState({ hydrateFinanceData: origHydrate });
    useAuthStore.setState({
      token: REAL_TOKEN,
      user: { id: 'u1', fullName: 'Test User', email: 'test@example.com' } as any,
    });
    useFinanceStore.setState({
      activeScreen: '16_cash_out',
      cashBalance: 500000,
      virtualBalance: 2000000,
      cashWalletId: 'w_cash_1',
      cashAmount: '50000',
      cashSource: '',
      cashCategory: 'Ăn uống',
      cashNote: 'Cà phê sáng',
      cashReceiptUrl: null,
      validationPopup: null,
      successPopup: null,
      transactions: [
        {
          id: 'tx_1',
          title: 'Cà phê sáng',
          source: 'Tiền mặt',
          walletId: 'w_cash_1',
          walletKind: 'cash',
          backendType: 'expense',
          category: 'Ăn uống',
          categoryId: 'cat_food',
          time: 'Hôm nay • 08:30',
          rawDate: '2026-12-13T08:30:00.000Z',
          amount: -50000,
          unit: '₫',
          iconKey: 'coffee',
          group: 'Hôm nay',
          receiptImageUrl: '/uploads/receipts/r1.jpg',
        },
      ],
    } as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useFinanceStore.setState({ hydrateFinanceData: origHydrate });
  });

  it('commitCash(false) passes receiptImageUrl, clears cashReceiptUrl, and calls hydrateFinanceData(token)', async () => {
    useFinanceStore.setState({ cashReceiptUrl: '/uploads/receipts/r1.jpg' } as any);

    jest.spyOn(categoriesApi, 'list').mockResolvedValue({
      success: true,
      data: [{ id: 'cat_food', name: 'Ăn uống', type: 'expense', icon: 'coffee', color: '#6E4B8E', isDefault: true }],
    });
    const createSpy = jest.spyOn(transactionApi, 'createTransaction').mockResolvedValue({
      success: true,
      data: { _id: 'tx_new_1' },
    });
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);

    await useFinanceStore.getState().commitCash(false);

    expect(createSpy).toHaveBeenCalledWith(
      REAL_TOKEN,
      expect.objectContaining({
        amount: 50000,
        type: 'expense',
        walletId: 'w_cash_1',
        categoryId: 'cat_food',
        note: 'Cà phê sáng',
        receiptImageUrl: '/uploads/receipts/r1.jpg',
      })
    );
    expect((useFinanceStore.getState() as any).cashReceiptUrl).toBeNull();
    expect(hydrateSpy).toHaveBeenCalledWith(REAL_TOKEN);
  });

  it('updateTransactionById calls transactionApi.updateTransaction and hydrates store on success', async () => {
    const updateSpy = jest.spyOn(transactionApi, 'updateTransaction').mockResolvedValue({
      success: true,
      data: { _id: 'tx_1', amount: 120000, note: 'Sửa ghi chú' },
    });
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);

    const res = await (useFinanceStore.getState() as any).updateTransactionById('tx_1', {
      amount: 120000,
      note: 'Sửa ghi chú',
    });

    expect(updateSpy).toHaveBeenCalledWith(REAL_TOKEN, 'tx_1', {
      amount: 120000,
      note: 'Sửa ghi chú',
    });
    expect(hydrateSpy).toHaveBeenCalledWith(REAL_TOKEN);
    expect(res).toEqual({ success: true });
  });

  it('deleteTransactionById calls transactionApi.deleteTransaction and hydrates store on success', async () => {
    const deleteSpy = jest.spyOn(transactionApi, 'deleteTransaction').mockResolvedValue({
      success: true,
      message: 'Deleted',
    });
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);

    const res = await (useFinanceStore.getState() as any).deleteTransactionById('tx_1');

    expect(deleteSpy).toHaveBeenCalledWith(REAL_TOKEN, 'tx_1');
    expect(hydrateSpy).toHaveBeenCalledWith(REAL_TOKEN);
    expect(res).toEqual({ success: true });
  });

  it('does NOT mutate local balances or transactions when updateTransaction fails or throws', async () => {
    const initialTxs = useFinanceStore.getState().transactions;
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);

    jest.spyOn(transactionApi, 'updateTransaction').mockResolvedValue({
      success: false,
      message: 'Server error',
    });

    const res1 = await (useFinanceStore.getState() as any).updateTransactionById('tx_1', {
      amount: 999999,
      note: 'Fail',
    });

    expect(res1).toEqual({ success: false, message: 'Server error' });
    expect(useFinanceStore.getState().cashBalance).toBe(500000);
    expect(useFinanceStore.getState().virtualBalance).toBe(2000000);
    expect(useFinanceStore.getState().transactions).toEqual(initialTxs);
    expect(hydrateSpy).not.toHaveBeenCalled();

    jest.spyOn(transactionApi, 'updateTransaction').mockRejectedValue(new Error('Network down'));

    const res2 = await (useFinanceStore.getState() as any).updateTransactionById('tx_1', {
      amount: 999999,
    });

    expect(res2.success).toBe(false);
    expect(res2.message).toBe('Network down');
    expect(useFinanceStore.getState().cashBalance).toBe(500000);
    expect(useFinanceStore.getState().virtualBalance).toBe(2000000);
    expect(useFinanceStore.getState().transactions).toEqual(initialTxs);
    expect(hydrateSpy).not.toHaveBeenCalled();
  });

  it('does NOT mutate local balances or transactions when deleteTransaction fails or throws', async () => {
    const initialTxs = useFinanceStore.getState().transactions;
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);
    jest.spyOn(walletApi, 'getWallets').mockResolvedValue({ success: true, data: [] });

    jest.spyOn(transactionApi, 'deleteTransaction').mockResolvedValue({
      success: false,
      message: 'Server error',
    });

    const res1 = await (useFinanceStore.getState() as any).deleteTransactionById('tx_1');

    expect(res1).toEqual({ success: false, message: 'Server error' });
    expect(useFinanceStore.getState().cashBalance).toBe(500000);
    expect(useFinanceStore.getState().virtualBalance).toBe(2000000);
    expect(useFinanceStore.getState().transactions).toEqual(initialTxs);
    expect(hydrateSpy).not.toHaveBeenCalled();

    jest.spyOn(transactionApi, 'deleteTransaction').mockRejectedValue(new Error('Timeout'));

    const res2 = await (useFinanceStore.getState() as any).deleteTransactionById('tx_1');

    expect(res2.success).toBe(false);
    expect(res2.message).toBe('Timeout');
    expect(useFinanceStore.getState().cashBalance).toBe(500000);
    expect(useFinanceStore.getState().virtualBalance).toBe(2000000);
    expect(useFinanceStore.getState().transactions).toEqual(initialTxs);
    expect(hydrateSpy).not.toHaveBeenCalled();
  });
});

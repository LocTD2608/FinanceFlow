import { useFinanceStore } from '../../src/store/useFinanceStore';

describe('FinanceFlow Store Unit Tests', () => {
  beforeEach(() => {
    useFinanceStore.setState({
      activeScreen: '05_home',
      virtualBalance: 31850000,
      cashBalance: 4300000,
      validationPopup: null,
      successPopup: null,
      verifiedRecipient: null,
      transferAmount: '0',
      transferCategory: '',
      transferNote: '',
      cashAmount: '0',
      cashSource: '',
      cashCategory: '',
      cashNote: '',
    });
  });

  it('requires recipient verification before transfer', () => {
    useFinanceStore.getState().proceedTransfer();
    expect(useFinanceStore.getState().validationPopup?.title).toBe('Chưa xác nhận người nhận');
  });

  it('commits cash-in and updates cashBalance and transactions', () => {
    useFinanceStore.setState({
      cashAmount: '500000',
      cashSource: 'Lương thưởng',
      cashNote: 'Thưởng tuần',
    });
    useFinanceStore.getState().commitCash(true);

    const state = useFinanceStore.getState();
    expect(state.cashBalance).toBe(4800000);
    expect(state.transactions[0].title).toBe('Thưởng tuần');
    expect(state.transactions[0].amount).toBe(500000);
    expect(state.successPopup?.badge).toBe('Ghi nhận khoản thu');
  });

  it('requires note when selecting "Khác" category on cash-out', () => {
    useFinanceStore.setState({
      cashAmount: '100000',
      cashCategory: 'Khác',
      cashNote: '',
    });
    useFinanceStore.getState().commitCash(false);
    expect(useFinanceStore.getState().validationPopup?.title).toBe('Bắt buộc nhập ghi chú');
  });

  it('verifies known quick contact STK and proceeds to transfer confirm', () => {
    useFinanceStore.getState().verifyRecipientAccount('8888 1122');
    expect(useFinanceStore.getState().verifiedRecipient?.name).toBe('LocTD');

    useFinanceStore.setState({
      transferAmount: '1200000',
      transferCategory: 'Ăn uống',
      transferNote: 'Chia tiền lẩu',
    });
    useFinanceStore.getState().proceedTransfer();
    expect(useFinanceStore.getState().activeScreen).toBe('13_transfer_confirm');
  });

  it('hydrates real multiple bank wallets, cash wallet, empty transactions and clears seedData leak', async () => {
    const { walletApi } = require('../../src/api/wallet');
    const { transactionApi } = require('../../src/api/transaction');
    const { goalApi } = require('../../src/api/goal');
    const { budgetApi } = require('../../src/api/budget');
    const { categoriesApi } = require('../../src/api/categories');
    const { dashboardApi } = require('../../src/api/dashboard');

    jest.spyOn(walletApi, 'getWallets').mockResolvedValue({
      success: true,
      data: [
        {
          _id: 'w_cash_1',
          userId: 'u1',
          name: 'Ví tiền mặt',
          type: 'cash',
          balance: 750000,
          currency: 'VND',
        },
        {
          _id: 'w_bank_mb',
          userId: 'u1',
          name: 'Ví MB Bank',
          type: 'bank',
          bankName: 'MB Bank',
          balance: 5000000,
          currency: 'VND',
          accountNumber: '0912345678',
        },
        {
          _id: 'w_bank_vcb',
          userId: 'u1',
          name: 'Ví Vietcombank',
          type: 'bank',
          bankName: 'Vietcombank',
          balance: 3200000,
          currency: 'VND',
        },
      ],
    });

    jest.spyOn(transactionApi, 'getTransactions').mockResolvedValue({
      success: true,
      data: [
        {
          _id: 'tx_real_1',
          userId: 'u1',
          walletId: { _id: 'w_bank_mb', name: 'Ví MB Bank', type: 'bank', currency: 'VND' },
          categoryId: { _id: 'cat_food', name: 'Ăn uống', icon: 'utensils', color: '#E11D48', type: 'expense' },
          amount: 120000,
          type: 'expense',
          transactionDate: new Date().toISOString(),
          note: 'Bún chả trưa',
        },
      ],
    });

    jest.spyOn(goalApi, 'listGoals').mockResolvedValue([]);
    jest.spyOn(categoriesApi, 'list').mockResolvedValue({
      success: true,
      data: [{ id: 'cat_food', name: 'Ăn uống', type: 'expense', icon: 'utensils', color: '#E11D48', isDefault: true }],
    });
    jest.spyOn(budgetApi, 'getBudgets').mockResolvedValue({
      success: true,
      data: [
        {
          _id: 'bdg_1',
          userId: 'u1',
          categoryId: { _id: 'cat_food', name: 'Ăn uống', icon: 'utensils', color: '#E11D48' },
          limitAmount: 4000000,
          spentAmount: 120000,
          month: '2026-12',
          period: 'monthly',
        },
      ],
    });
    jest.spyOn(dashboardApi, 'getBreakdown').mockResolvedValue({
      success: true,
      data: {
        type: 'expense',
        period: 'month',
        from: '2026-12-01',
        to: '2026-12-31',
        total: 120000,
        items: [
          {
            rank: 1,
            categoryId: 'cat_food',
            name: 'Ăn uống',
            icon: 'utensils',
            color: '#E11D48',
            amount: 120000,
            percent: 100,
            transactionCount: 1,
          },
        ],
      },
    });

    await (useFinanceStore.getState() as any).hydrateFinanceData('jwt_test_token');

    const st = useFinanceStore.getState() as any;
    expect(st.cashBalance).toBe(750000);
    expect(st.virtualBalance).toBe(8200000); // 5,000,000 + 3,200,000
    expect(st.bankWallets).toHaveLength(2);
    expect(st.selectedBankWalletId).toBe('w_bank_mb');
    expect(st.transactions).toHaveLength(1);
    expect(st.transactions[0].title).toBe('Bún chả trưa');
    expect(st.transactions[0].amount).toBe(-120000);
    expect(st.goals).toEqual([]);
    expect(st.budgets[0].limit).toBe(4000000);
    expect(st.budgets[0].spent).toBe(120000);

    jest.restoreAllMocks();
  });
});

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
});

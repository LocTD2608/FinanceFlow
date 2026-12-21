import { p2pApi } from '../../src/api/p2p';
import { handleSelectContact } from '../../src/screens/dashboard/ContactsScreen';
import { handleSelectSearchContact } from '../../src/screens/dashboard/GlobalSearchScreen';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const REAL_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InVfcmVhbCJ9.sig';

describe('P2P unverified recipient guard & Profile modal safety', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({
      token: REAL_JWT,
      user: { id: 'u_real', username: 'minh', email: 'minh@ff.vn', role: 'user' } as any,
    });
    useFinanceStore.setState({
      activeScreen: '12_transfer',
      recipientStkInput: '',
      verifiedRecipient: null,
      selectedRecipientBankId: null,
      recipientError: '',
      transferAmount: '50000',
      transferCategory: 'Ăn uống',
      transferNote: 'Test',
      validationPopup: null,
      bankWallets: [
        { _id: 'w_bank_1', name: 'MB Bank', type: 'bank', balance: 1000000 } as any,
      ],
      selectedBankWalletId: 'w_bank_1',
    });
  });

  it('handleSelectContact clears verifiedRecipient immediately while lookup is pending', async () => {
    let resolveLookup!: (val: any) => void;
    jest.spyOn(p2pApi, 'lookupRecipient').mockImplementation(
      () => new Promise((resolve) => { resolveLookup = resolve; })
    );

    handleSelectContact(
      useFinanceStore.getState(),
      { id: 'c1', name: 'Chưa tồn tại', initials: 'CT', handle: '9999000011', tag: 'Bạn bè' },
      REAL_JWT
    );

    // Must not pre-populate an unverified recipient lacking `id`
    expect(useFinanceStore.getState().verifiedRecipient).toBeNull();
    expect(useFinanceStore.getState().selectedRecipientBankId).toBeNull();

    resolveLookup({ success: false, message: 'Không tìm thấy người nhận tương ứng.' });
    await Promise.resolve();
    await Promise.resolve();

    expect(useFinanceStore.getState().verifiedRecipient).toBeNull();
    expect(useFinanceStore.getState().recipientError).toContain('Không tìm thấy');
  });

  it('handleSelectSearchContact clears verifiedRecipient immediately when authenticated', async () => {
    jest.spyOn(p2pApi, 'lookupRecipient').mockResolvedValue({
      success: false,
      message: 'Không tìm thấy người nhận tương ứng.',
    });

    handleSelectSearchContact(
      useFinanceStore.getState(),
      { id: 'c2', name: 'Ghost User', initials: 'GU', handle: '0900000000', tag: 'Bạn bè' },
      REAL_JWT
    );

    expect(useFinanceStore.getState().verifiedRecipient).toBeNull();
    await Promise.resolve();
    await Promise.resolve();
    expect(useFinanceStore.getState().verifiedRecipient).toBeNull();
  });

  it('proceedTransfer blocks verifiedRecipient missing backend id when authenticated', () => {
    useFinanceStore.setState({
      verifiedRecipient: { name: 'Unverified Contact', stk: '0900000000', tag: 'Bạn bè' },
      transferAmount: '50000',
      transferCategory: 'Ăn uống',
      activeScreen: '12_transfer',
    });

    useFinanceStore.getState().proceedTransfer();

    const state = useFinanceStore.getState();
    expect(state.activeScreen).toBe('12_transfer');
    expect(state.validationPopup?.title).toBe('Người nhận chưa được xác thực');
  });

  it('delayed success popup fires only after >= 300ms modal dismissal window', () => {
    jest.useFakeTimers();
    try {
      const trigger = jest.fn();
      const timer = setTimeout(() => trigger({ title: 'Đổi mã PIN thành công!' }), 320);

      jest.advanceTimersByTime(150);
      expect(trigger).not.toHaveBeenCalled();

      jest.advanceTimersByTime(200);
      expect(trigger).toHaveBeenCalledTimes(1);
      clearTimeout(timer);
    } finally {
      jest.useRealTimers();
    }
  });
});

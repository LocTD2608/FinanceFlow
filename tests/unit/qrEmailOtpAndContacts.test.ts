import AsyncStorage from '@react-native-async-storage/async-storage';
import { budgetApi } from '../../src/api/budget';
import { categoriesApi } from '../../src/api/categories';
import { dashboardApi } from '../../src/api/dashboard';
import { goalApi } from '../../src/api/goal';
import { p2pApi } from '../../src/api/p2p';
import { paymentApi } from '../../src/api/payment';
import { transactionApi } from '../../src/api/transaction';
import { walletApi } from '../../src/api/wallet';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const REAL_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InVfcmVhbCJ9.sig';

describe('QR Email OTP Payment & Real P2P Contacts', () => {
  beforeEach(() => {
    useAuthStore.setState({
      token: REAL_JWT,
      user: { id: 'u_real', username: 'minh', email: 'minh@ff.vn', role: 'user' } as any,
      customStk: '0911223344',
    });

    useFinanceStore.setState({
      activeScreen: '11_qr_otp',
      virtualBalance: 5000000,
      cashBalance: 1000000,
      selectedBankWalletId: 'w_bank_vcb',
      bankWallets: [
        {
          _id: 'w_bank_mb',
          userId: 'u_real',
          name: 'Ví MB Bank',
          type: 'bank',
          balance: 2000000,
          currency: 'VND',
        },
        {
          _id: 'w_bank_vcb',
          userId: 'u_real',
          name: 'Ví Vietcombank',
          type: 'bank',
          balance: 3000000,
          currency: 'VND',
        },
      ],
      qrMerchant: 'Highlands Coffee',
      qrRail: 'VietQR',
      qrAmount: '85000',
      qrCategory: 'Ăn uống',
      qrNote: 'Cà phê sáng',
      qrP2pRecipient: null,
      successPopup: null,
      validationPopup: null,
      quickContacts: [],
    } as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({ token: null, user: null, customStk: '' });
  });

  it('requestQrEmailOtp resolves active bank wallet & category, calls paymentApi.createIntent, and returns intent details', async () => {
    jest.spyOn(categoriesApi, 'list').mockResolvedValue({
      success: true,
      data: [
        { id: 'cat_food_1', name: 'Ăn uống', type: 'expense', icon: 'utensils', color: '#E11D48', isDefault: true },
      ],
    });
    const createIntentSpy = jest.spyOn(paymentApi, 'createIntent').mockResolvedValue({
      success: true,
      data: {
        intentId: 'intent_1',
        expiresAt: '2026-12-13T14:00:00.000Z',
        email: 'm***@ff.vn',
        devOtp: '654321',
      },
    });

    const res = await (useFinanceStore.getState() as any).requestQrEmailOtp();

    expect(createIntentSpy).toHaveBeenCalledWith(REAL_JWT, {
      walletId: 'w_bank_vcb',
      categoryId: 'cat_food_1',
      amount: 85000,
      note: 'Cà phê sáng',
    });
    expect(res).toEqual({
      success: true,
      intentId: 'intent_1',
      email: 'm***@ff.vn',
      devOtp: '654321',
    });
  });

  it('confirmQrEmailOtp calls paymentApi.confirm, hydrates finance data, sets successPopup and navigates to 14_transfer_success', async () => {
    const confirmSpy = jest.spyOn(paymentApi, 'confirm').mockResolvedValue({
      success: true,
      data: {
        _id: 'tx_qr_email_1',
        amount: 85000,
      },
    });
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);

    const res = await (useFinanceStore.getState() as any).confirmQrEmailOtp('intent_1', '654321');

    expect(confirmSpy).toHaveBeenCalledWith(REAL_JWT, 'intent_1', '654321');
    expect(hydrateSpy).toHaveBeenCalledWith(REAL_JWT);
    expect(res.success).toBe(true);
    hydrateSpy.mockRestore();

    const st = useFinanceStore.getState();
    expect(st.activeScreen).toBe('14_transfer_success');
    expect(st.successPopup).not.toBeNull();
    expect(st.successPopup?.title).toContain('Highlands Coffee');
  });

  it('confirmQrEmailOtp returns failure without navigating or corrupting balances when OTP is wrong', async () => {
    jest.spyOn(paymentApi, 'confirm').mockResolvedValue({
      success: false,
      code: 'OTP_INVALID',
      message: 'Mã OTP không đúng',
    });
    const hydrateSpy = jest
      .spyOn(useFinanceStore.getState(), 'hydrateFinanceData')
      .mockResolvedValue(undefined);
    hydrateSpy.mockClear();

    const res = await (useFinanceStore.getState() as any).confirmQrEmailOtp('intent_1', '000000');

    expect(res).toEqual({
      success: false,
      code: 'OTP_INVALID',
      message: 'Mã OTP không đúng',
    });
    expect(hydrateSpy).not.toHaveBeenCalled();
    hydrateSpy.mockRestore();

    const st = useFinanceStore.getState();
    expect(st.activeScreen).toBe('11_qr_otp');
    expect(st.virtualBalance).toBe(5000000);
    expect(st.successPopup).toBeNull();
  });

  it('hydrateFinanceData(realToken) sets quickContacts to [] when AsyncStorage has none, and verifyNewContactStk uses p2pApi.lookupRecipient', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockResolvedValue(null);
    jest.spyOn(walletApi, 'getWallets').mockResolvedValue({
      success: true,
      data: [
        { _id: 'w_bank_vcb', userId: 'u_real', name: 'Ví Vietcombank', type: 'bank', balance: 3000000, currency: 'VND' },
      ],
    });
    jest.spyOn(transactionApi, 'getTransactions').mockResolvedValue({ success: true, data: [] });
    jest.spyOn(goalApi, 'listGoals').mockResolvedValue([]);
    jest.spyOn(budgetApi, 'getBudgets').mockResolvedValue({ success: true, data: [] });
    jest.spyOn(categoriesApi, 'list').mockResolvedValue({ success: true, data: [] });
    jest.spyOn(dashboardApi, 'getBreakdown').mockResolvedValue({
      success: true,
      data: { type: 'expense', period: 'month', from: '2026-12-01', to: '2026-12-31', total: 0, items: [] },
    });

    await useFinanceStore.getState().hydrateFinanceData(REAL_JWT);

    expect(useFinanceStore.getState().quickContacts).toEqual([]);

    const lookupSpy = jest.spyOn(p2pApi, 'lookupRecipient').mockResolvedValue({
      success: true,
      data: {
        id: 'u_bob_real',
        username: 'bob_nguyen',
        nickname: 'Bob Nguyễn',
        phone: '0988112233',
      } as any,
    });

    useFinanceStore.setState({
      newContactStk: '0988112233',
      newContactName: '',
      verifiedNewContact: null,
      newContactStkError: '',
    });

    await useFinanceStore.getState().verifyNewContactStk();

    expect(lookupSpy).toHaveBeenCalledWith(REAL_JWT, '0988112233');
    expect(useFinanceStore.getState().verifiedNewContact).toEqual({
      recipientId: 'u_bob_real',
      ownerName: 'Bob Nguyễn',
      stk: '0988112233',
    });
  });
});

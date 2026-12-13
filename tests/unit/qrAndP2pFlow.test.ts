import { p2pApi } from '../../src/api/p2p';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import { generateQRPayload } from '../../src/utils/qrPayload';

describe('QR Scanning & Real P2P PIN Transfer Flow', () => {
  beforeEach(() => {
    useAuthStore.setState({
      token: 'jwt_real_token',
      user: { id: 'u_me', username: 'linh', email: 'linh@ff.vn', role: 'user' } as any,
      customStk: '0911223344',
    });
    useFinanceStore.setState({
      activeScreen: '08_qr_scan',
      virtualBalance: 5000000,
      selectedBankWalletId: 'w_bank_mb',
      bankWallets: [
        {
          _id: 'w_bank_mb',
          userId: 'u_me',
          name: 'Ví MB Bank',
          type: 'bank',
          balance: 5000000,
          currency: 'VND',
          accountNumber: '0911223344',
        },
      ],
    } as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({ token: null, user: null });
  });

  it('parses FinanceFlow P2P QR payload (including recipientWalletId & bankName) and navigates to 10_qr_confirm', async () => {
    jest.spyOn(p2pApi, 'lookupRecipient').mockResolvedValue({
      success: true,
      data: {
        id: '65f000000000000000000099',
        username: 'bob_tran',
        nickname: 'Bob Trần',
        phone: '0988776655',
        bankWallets: [
          { id: 'w_bob_mb', name: 'Ví MB Bank', bankName: 'MB Bank' },
          { id: 'w_bob_vcb', name: 'Ví Vietcombank', bankName: 'Vietcombank' },
        ],
      } as any,
    });

    const rawQr = generateQRPayload(
      {
        id: '65f000000000000000000099',
        username: 'bob_tran',
        nickname: 'Bob Trần',
        phone: '0988776655',
        recipientWalletId: 'w_bob_vcb',
        bankName: 'Ví Vietcombank',
      } as any,
      250000,
      'Trả tiền cơm'
    );

    await (useFinanceStore.getState() as any).handleScannedQrPayload(rawQr);

    const st = useFinanceStore.getState() as any;
    expect(st.activeScreen).toBe('10_qr_confirm');
    expect(st.qrP2pRecipient?.id).toBe('65f000000000000000000099');
    expect(st.qrRecipientBankId).toBe('w_bob_vcb');
    expect(st.qrMerchant).toBe('Bob Trần');
    expect(st.qrAmount).toBe('250000');
    expect(st.qrNote).toBe('Trả tiền cơm');
  });

  it('submits P2P transfer with 6-digit PIN from selectedBankWalletId to selectedRecipientBankId', async () => {
    useFinanceStore.setState({
      activeScreen: '13b_transfer_otp',
      verifiedRecipient: {
        id: '65f000000000000000000099',
        name: 'Bob Trần',
        stk: '0988776655',
        tag: '@bob_tran',
        bankWallets: [
          { id: 'w_bob_mb', name: 'Ví MB Bank', bankName: 'MB Bank' },
          { id: 'w_bob_vcb', name: 'Ví Vietcombank', bankName: 'Vietcombank' },
        ],
      },
      selectedRecipientBankId: 'w_bob_vcb',
      transferAmount: '300000',
      transferCategory: 'Chuyển khoản',
      transferNote: 'Chuyển tiền test',
    } as any);

    const transferSpy = jest
      .spyOn(p2pApi, 'transfer')
      .mockResolvedValueOnce({
        success: false,
        code: 'PIN_INVALID',
        message: 'Mã PIN không chính xác. Còn 4 lần thử.',
        attemptsLeft: 4,
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          transactionId: 'tx_p2p_01',
          amount: 300000,
          recipientName: 'Bob Trần',
          newBalance: 4700000,
        },
      });

    // Wrong PIN -> stays on OTP screen
    const badRes = await (useFinanceStore.getState() as any).submitTransferWithPin('000000');
    expect(badRes.success).toBe(false);
    expect(useFinanceStore.getState().activeScreen).toBe('13b_transfer_otp');

    // Correct PIN -> calls p2pApi.transfer with selectedBankWalletId & moves to 14_transfer_success
    const okRes = await (useFinanceStore.getState() as any).submitTransferWithPin('123456');
    expect(okRes.success).toBe(true);
    expect(transferSpy).toHaveBeenLastCalledWith(
      'jwt_real_token',
      expect.objectContaining({
        recipientId: '65f000000000000000000099',
        fromWalletId: 'w_bank_mb',
        toWalletId: 'w_bob_vcb',
        amount: 300000,
        pin: '123456',
      })
    );
    expect(useFinanceStore.getState().activeScreen).toBe('14_transfer_success');
  });
});

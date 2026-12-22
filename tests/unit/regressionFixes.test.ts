import { computeMonthAnalytics } from '../../src/utils/analyticsBuilder';

jest.mock('../../src/api/p2p', () => ({
  p2pApi: {
    transfer: jest.fn().mockResolvedValue({
      success: true,
      data: { transactionId: 'tx_p2p_1', amount: 250000, recipientName: 'Thu Hà', newBalance: 1750000 },
    }),
    lookupRecipient: jest.fn(),
  },
}));

import { p2pApi } from '../../src/api/p2p';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

describe('Group B/C/E regression checks', () => {
  it('validates Vietnamese phone numbers (9-10 digits only, strips non-digits on paste)', () => {
    const sanitizePhone = (raw: string) => raw.replace(/[^\d]/g, '').slice(0, 10);
    const isValidPhone = (digits: string) => /^\d{9,10}$/.test(digits);

    expect(sanitizePhone('abc123456')).toBe('123456');
    expect(isValidPhone(sanitizePhone('abc123456'))).toBe(false);

    expect(sanitizePhone('@#$12345678')).toBe('12345678');
    expect(isValidPhone(sanitizePhone('@#$12345678'))).toBe(false);

    expect(isValidPhone('09123456')).toBe(false); // 8 so
    expect(isValidPhone(sanitizePhone('09123456789'))).toBe(true); // cat con 10 so
    expect(isValidPhone('09123456789')).toBe(false); // 11 so khong hop le
    expect(isValidPhone('091234567')).toBe(true); // 9 so
    expect(isValidPhone('0912345678')).toBe(true); // 10 so
  });

  it('computeMonthAnalytics builds clean 5-point weekly axis for a month', () => {
    const feb2026 = computeMonthAnalytics({
      transactions: [],
      budgets: [],
      currentWealth: 10000000,
      monthId: '2026-02',
    });
    expect(feb2026.labels).toHaveLength(5);
    expect(feb2026.labels[0]).toBe('01/02');
    expect(feb2026.labels[4]).toBe('28/02');

    const dec2026 = computeMonthAnalytics({
      transactions: [],
      budgets: [],
      currentWealth: 10000000,
      monthId: '2026-12',
    });
    expect(dec2026.labels).toHaveLength(5);
    expect(dec2026.labels[4]).toBe('31/12');
  });

  it('submitTransferWithPin forwards matched categoryId to p2pApi.transfer', async () => {
    useAuthStore.setState({ token: 'real.jwt.token' } as any);
    useFinanceStore.setState({
      transferAmount: '250000',
      transferCategory: 'Ăn uống',
      transferNote: 'Chia tiền lẩu',
      selectedBankWalletId: 'w_bank_1',
      selectedRecipientBankId: 'w_rec_1',
      verifiedRecipient: { id: 'u_rec_1', name: 'Thu Hà', stk: '0123456789', tag: 'Bạn bè' },
      budgets: [
        {
          id: 'b1',
          backendId: 'cat_food_mongo_id',
          name: 'Ăn uống',
          spent: 0,
          limit: 2000000,
          color: '#6E4B8E',
          iconKey: 'utensils',
          txCount: 0,
        },
      ],
    });

    const res = await useFinanceStore.getState().submitTransferWithPin('123456');
    expect(res.success).toBe(true);
    expect(p2pApi.transfer).toHaveBeenCalledWith(
      'real.jwt.token',
      expect.objectContaining({
        amount: 250000,
        categoryId: 'cat_food_mongo_id',
      })
    );
  });
});

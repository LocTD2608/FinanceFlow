jest.mock('../../src/api/config', () => ({ API_BASE_URL: 'http://localhost:5000/api' }));
import { billReminderApi } from '../../src/api/billReminder';

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

test('billReminderApi sends month filter and paymentMonth on pay', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: [] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: {} }) });

  await billReminderApi.list('tok', undefined, '2026-11');
  expect(global.fetch).toHaveBeenNthCalledWith(
    1,
    'http://localhost:5000/api/bill-reminders?month=2026-11',
    expect.objectContaining({ method: 'GET' })
  );

  await billReminderApi.pay('tok', 'b1', 'w1', undefined, '2026-11');
  expect(global.fetch).toHaveBeenNthCalledWith(
    2,
    'http://localhost:5000/api/bill-reminders/b1/pay',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ walletId: 'w1', paymentMonth: '2026-11' }),
    })
  );
});

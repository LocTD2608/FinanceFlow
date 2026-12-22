jest.mock('../../src/api/config', () => ({
  getApiOrigin: () => 'http://localhost:5000',
  getApiBaseUrl: () => 'http://localhost:5000/api',
  API_BASE_URL: 'http://localhost:5000/api',
}));
import { authApi } from '../../src/api/auth';
import { decodeQrFromImageUri } from '../../src/utils/qrImageDecoder';

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

test('KAN-76 authApi exposes forgotPassword, resetPassword, and changePassword', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, email: 'f***@v.vn', devOtp: '123456' }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, message: 'OK' }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, message: 'Changed' }) });

  const r1 = await authApi.forgotPassword('f@v.vn');
  expect(r1.success).toBe(true);
  expect(global.fetch).toHaveBeenNthCalledWith(
    1,
    'http://localhost:5000/api/auth/forgot-password',
    expect.objectContaining({ method: 'POST' })
  );

  const r2 = await authApi.resetPassword({ email: 'f@v.vn', otp: '123456', newPassword: 'password1' });
  expect(r2.success).toBe(true);
  expect(global.fetch).toHaveBeenNthCalledWith(
    2,
    'http://localhost:5000/api/auth/reset-password',
    expect.objectContaining({ method: 'POST' })
  );

  const r3 = await authApi.changePassword('tok', {
    currentPassword: 'old',
    newPassword: 'password1',
    confirmPassword: 'password1',
  });
  expect(r3.success).toBe(true);
  expect(global.fetch).toHaveBeenNthCalledWith(
    3,
    'http://localhost:5000/api/auth/change-password',
    expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer tok' }),
    })
  );
});

test('KAN-76 decodeQrFromImageUri uses scanFromURLAsync when available', async () => {
  const scanner = jest.fn().mockResolvedValue([{ data: '{"app":"FinanceFlow"}' }]);
  const decoded = await decodeQrFromImageUri('file:///qr.png', scanner);
  expect(decoded).toBe('{"app":"FinanceFlow"}');
  expect(scanner).toHaveBeenCalledWith('file:///qr.png', ['qr']);
});

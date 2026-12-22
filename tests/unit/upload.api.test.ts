jest.mock('../../src/api/config', () => ({ API_BASE_URL: 'http://localhost:5000/api' }));
import { uploadApi, resolveAssetUrl } from '../../src/api/upload';

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

test('KAN-82 uploadApi.uploadImage uploads base64 image and resolves full asset URL', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      data: { url: '/uploads/avatars/pic.png', size: 1200, mimeType: 'image/png' },
    }),
  });

  const res = await uploadApi.uploadImage('tok_1', {
    imageBase64: 'iVBORw0KGgo=',
    mimeType: 'image/png',
    folder: 'avatars',
  });

  expect(res.success).toBe(true);
  expect(res.url).toBe('http://localhost:5000/uploads/avatars/pic.png');
  expect(resolveAssetUrl('/uploads/receipts/r1.jpg')).toBe('http://localhost:5000/uploads/receipts/r1.jpg');
});

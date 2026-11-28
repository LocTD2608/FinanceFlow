const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

jest.mock('../src/models/User', () => ({
  findById: jest.fn(),
}));

const User = require('../src/models/User');
const JWT_SECRET = process.env.JWT_SECRET || 'financeflow_dev_jwt_secret_2026';
const uid = '507f1f77bcf86cd799439011';
const token = jwt.sign({ id: uid, email: 'u@test.vn', role: 'user' }, JWT_SECRET);

// 1x1 PNG hợp lệ (magic bytes 89 50 4E 47)
const VALID_PNG_BASE64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]).toString('base64');

const createdFiles = [];

afterAll(async () => {
  for (const rel of createdFiles) {
    const abs = path.join(__dirname, '..', rel.replace(/^\//, ''));
    try {
      await fs.promises.unlink(abs);
    } catch {}
  }
});

describe('KAN-82: Image Upload & Auth Profile Sync', () => {
  test('POST /api/uploads/image từ chối khi chưa đăng nhập (401)', async () => {
    const uploadRoutes = require('../src/routes/upload.routes');
    const app = express();
    app.use(express.json({ limit: '8mb' }));
    app.use('/api/uploads', uploadRoutes);

    const res = await request(app).post('/api/uploads/image').send({
      imageBase64: VALID_PNG_BASE64,
      mimeType: 'image/png',
      folder: 'avatars',
    });

    expect(res.status).toBe(401);
  });

  test('POST /api/uploads/image lưu ảnh PNG hợp lệ và static /uploads trả về đúng file', async () => {
    const uploadRoutes = require('../src/routes/upload.routes');
    const app = express();
    app.use(express.json({ limit: '8mb' }));
    app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
    app.use('/api/uploads', uploadRoutes);

    const res = await request(app)
      .post('/api/uploads/image')
      .auth(token, { type: 'bearer' })
      .send({
        imageBase64: `data:image/png;base64,${VALID_PNG_BASE64}`,
        mimeType: 'image/png',
        folder: 'avatars',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.url).toMatch(/^\/uploads\/avatars\/.+\.png$/);
    createdFiles.push(res.body.data.url);

    const fetched = await request(app).get(res.body.data.url);
    expect(fetched.status).toBe(200);
    expect(Buffer.isBuffer(fetched.body)).toBe(true);
  });

  test('từ chối file giả mạo magic bytes hoặc vượt quá 5MB (400)', async () => {
    const uploadRoutes = require('../src/routes/upload.routes');
    const app = express();
    app.use(express.json({ limit: '10mb' }));
    app.use('/api/uploads', uploadRoutes);

    const fakeRes = await request(app)
      .post('/api/uploads/image')
      .auth(token, { type: 'bearer' })
      .send({
        imageBase64: Buffer.from('not a real png script').toString('base64'),
        mimeType: 'image/png',
        folder: 'receipts',
      });
    expect(fakeRes.status).toBe(400);

    const hugeBuffer = Buffer.alloc(5 * 1024 * 1024 + 16, 0);
    hugeBuffer[0] = 0x89;
    hugeBuffer[1] = 0x50;
    hugeBuffer[2] = 0x4e;
    hugeBuffer[3] = 0x47;
    const hugeRes = await request(app)
      .post('/api/uploads/image')
      .auth(token, { type: 'bearer' })
      .send({
        imageBase64: hugeBuffer.toString('base64'),
        mimeType: 'image/png',
      });
    expect(hugeRes.status).toBe(400);
  });

  test('GET /api/auth/me trả về đầy đủ avatar, phone, biometricEnabled từ DB', async () => {
    User.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: uid,
        username: 'Linh',
        email: 'linh@financeflow.vn',
        phone: '0901234567',
        avatar: '/uploads/avatars/a1.png',
        role: 'user',
        status: 'active',
        authProvider: 'local',
        biometricEnabled: true,
      }),
    });

    const authRoutes = require('../src/routes/auth.routes');
    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);

    const res = await request(app).get('/api/auth/me').auth(token, { type: 'bearer' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      avatar: '/uploads/avatars/a1.png',
      phone: '0901234567',
      biometricEnabled: true,
    });
  });
});

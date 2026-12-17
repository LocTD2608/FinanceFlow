const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

const app = require('../src/index');
const User = require('../src/models/User');
const UploadedAsset = require('../src/models/UploadedAsset');

let mongo;
let token;
const createdFiles = [];

jest.setTimeout(180000);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  await mongoose.connect(mongo.getUri(), { dbName: 'health_uploads_test' });
  await Promise.all([User.init(), UploadedAsset.init()]);

  const u = await User.create({
    email: 'upload@test.vn',
    passwordHash: 'x',
    role: 'user',
    status: 'active',
  });
  token = jwt.sign(
    { id: String(u._id), role: 'user' },
    process.env.JWT_SECRET || 'financeflow_dev_jwt_secret_2026'
  );
});

afterAll(async () => {
  for (const rel of createdFiles) {
    const abs = path.join(__dirname, '..', rel.replace(/^\//, ''));
    try {
      await fs.promises.unlink(abs);
    } catch {}
  }
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('Production Readiness: trust proxy, /health & MongoDB Upload Fallback', () => {
  test('app sets trust proxy = 1 and exposes /health & /api/health without secrets', async () => {
    expect(app.get('trust proxy')).toBe(1);

    const [h1, h2] = await Promise.all([request(app).get('/health'), request(app).get('/api/health')]);
    expect(h1.status).toBe(200);
    expect(h2.status).toBe(200);
    expect(h2.body).toMatchObject({
      success: true,
      status: 'ok',
      db: 'connected',
      storageMode: 'disk+mongodb-fallback',
    });
    expect(JSON.stringify(h2.body)).not.toContain('JWT_SECRET');
    expect(JSON.stringify(h2.body)).not.toContain('GEMINI_API_KEY');
  });

  test('uploaded image remains downloadable via /uploads even after local disk file is deleted (MongoDB fallback)', async () => {
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]).toString('base64');

    const uploadRes = await request(app)
      .post('/api/uploads/image')
      .auth(token, { type: 'bearer' })
      .send({
        imageBase64: validPng,
        mimeType: 'image/png',
        folder: 'receipts',
      });

    expect(uploadRes.status).toBe(201);
    const url = uploadRes.body.data.url;
    createdFiles.push(url);

    // Simulate PaaS ephemeral container restart by deleting disk file
    const absPath = path.join(__dirname, '..', url.replace(/^\//, ''));
    await fs.promises.unlink(absPath);
    expect(fs.existsSync(absPath)).toBe(false);

    // Should still serve 200 from MongoDB UploadedAsset fallback
    const fetched = await request(app).get(url);
    expect(fetched.status).toBe(200);
    expect(fetched.headers['content-type']).toContain('image/png');
    expect(Buffer.isBuffer(fetched.body)).toBe(true);
  });
});

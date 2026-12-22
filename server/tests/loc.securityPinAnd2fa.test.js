const request = require('supertest');
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const mockUserHolder = { user: null };

jest.mock('../src/middleware/auth', () => (req, res, next) => {
  req.user = {
    id: mockUserHolder.user ? mockUserHolder.user._id : 'user_test_1',
    email: mockUserHolder.user ? mockUserHolder.user.email : 'user@test.vn',
    role: 'user',
    status: 'active',
  };
  next();
});

jest.mock('../src/services/mail.service', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue({ isDev: true, otp: '654321' }),
  maskEmail: jest.fn(() => 'u***@test.vn'),
}));

jest.mock('../src/services/push.service', () => ({
  sendToUser: jest.fn().mockResolvedValue(null),
}));

jest.mock('../src/services/realtime.service', () => ({
  emitToUser: jest.fn(),
}));

const User = require('../src/models/User');
const Wallet = require('../src/models/Wallet');
const securityRoutes = require('../src/routes/security.routes');
const p2pController = require('../src/controllers/p2p.controller');
const authController = require('../src/controllers/auth.controller');

const app = express();
app.use(express.json());
app.use('/api/security/pin', securityRoutes);
app.post('/api/p2p/transfer', (req, res, next) => {
  req.user = {
    id: mockUserHolder.user ? mockUserHolder.user._id : 'user_test_1',
    email: mockUserHolder.user ? mockUserHolder.user.email : 'user@test.vn',
    role: 'user',
    status: 'active',
  };
  return p2pController.transfer(req, res, next);
});
app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.get('/api/auth/me', authController.getMe);

describe('Task 2: PIN 5-Minute Lock, Verify-Reset-OTP & 2FA Persistence', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserHolder.user = {
      _id: '507f1f77bcf86cd799439011',
      username: 'loctest',
      phone: '0901234567',
      email: 'user@test.vn',
      role: 'user',
      status: 'active',
      authProvider: 'local',
      transactionPinHash: null,
      failedPinAttempts: 0,
      pinLockedUntil: null,
      biometricEnabled: false,
      twoFactorEnabled: false,
      pinResetOtpHash: null,
      pinResetOtpExpiresAt: null,
      save: jest.fn().mockImplementation(function () {
        return Promise.resolve(this);
      }),
    };

    jest.spyOn(User, 'findById').mockImplementation(() => Promise.resolve(mockUserHolder.user));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('User Schema 2FA default', () => {
    it('User model should default twoFactorEnabled to false', () => {
      const user = new User({ email: 'twofa@test.vn', passwordHash: 'hash' });
      expect(user.twoFactorEnabled).toBe(false);
    });
  });

  describe('5-Minute (300s) PIN Lockout', () => {
    it('security.controller verifyPin locks for 5 minutes (300s) on 5th wrong attempt', async () => {
      mockUserHolder.user.transactionPinHash = await bcrypt.hash('123456', 10);
      mockUserHolder.user.failedPinAttempts = 4;

      const before = Date.now();
      const res = await request(app)
        .post('/api/security/pin/verify')
        .send({ pin: '000000' });

      expect(res.status).toBe(429);
      expect(res.body.code).toBe('PIN_LOCKED');
      expect(res.body.lockRemainingSeconds).toBe(300);
      expect(res.body.message).toContain('5 phút');
      expect(res.body.message).not.toContain('15 phút');

      const lockedMs = new Date(mockUserHolder.user.pinLockedUntil).getTime() - before;
      expect(lockedMs).toBeGreaterThanOrEqual(299000);
      expect(lockedMs).toBeLessThanOrEqual(305000);
    });

    it('p2p.controller executeTransfer locks for 5 minutes (300s) on 5th wrong attempt', async () => {
      const senderId = '507f1f77bcf86cd799439011';
      const receiverId = '507f1f77bcf86cd799439022';
      mockUserHolder.user._id = senderId;
      mockUserHolder.user.transactionPinHash = await bcrypt.hash('123456', 10);
      mockUserHolder.user.failedPinAttempts = 4;

      jest.spyOn(User, 'findById').mockImplementation((id) => {
        if (String(id) === senderId) return Promise.resolve(mockUserHolder.user);
        return Promise.resolve({
          _id: receiverId,
          username: 'receiver',
          email: 'recv@test.vn',
        });
      });

      const res = await request(app)
        .post('/api/p2p/transfer')
        .send({ recipientId: receiverId, amount: 50000, pin: '000000' });

      expect(res.status).toBe(429);
      expect(res.body.code).toBe('PIN_LOCKED');
      expect(res.body.lockRemainingSeconds).toBe(300);
      expect(res.body.message).toContain('5 phút');
      expect(res.body.message).not.toContain('15 phút');
    });
  });

  describe('POST /api/security/pin/verify-reset-otp', () => {
    const validOtp = '654321';
    const validOtpHash = crypto
      .createHmac('sha256', process.env.JWT_SECRET || 'financeflow')
      .update(validOtp)
      .digest('hex');

    it('rejects non-6-digit OTP with 400', async () => {
      mockUserHolder.user.pinResetOtpHash = validOtpHash;
      mockUserHolder.user.pinResetOtpExpiresAt = new Date(Date.now() + 600 * 1000);

      const res = await request(app)
        .post('/api/security/pin/verify-reset-otp')
        .send({ otp: '123' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Mã OTP không chính xác hoặc đã hết hạn.');
    });

    it('rejects wrong OTP with 400 without clearing pinResetOtpHash', async () => {
      mockUserHolder.user.pinResetOtpHash = validOtpHash;
      mockUserHolder.user.pinResetOtpExpiresAt = new Date(Date.now() + 600 * 1000);

      const res = await request(app)
        .post('/api/security/pin/verify-reset-otp')
        .send({ otp: '000000' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Mã OTP không chính xác hoặc đã hết hạn.');
      expect(mockUserHolder.user.pinResetOtpHash).toBe(validOtpHash);
    });

    it('rejects expired OTP with 400', async () => {
      mockUserHolder.user.pinResetOtpHash = validOtpHash;
      mockUserHolder.user.pinResetOtpExpiresAt = new Date(Date.now() - 1000);

      const res = await request(app)
        .post('/api/security/pin/verify-reset-otp')
        .send({ otp: validOtp });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Mã OTP không chính xác hoặc đã hết hạn.');
    });

    it('accepts valid OTP without consuming it so reset-with-otp still succeeds', async () => {
      mockUserHolder.user.pinResetOtpHash = validOtpHash;
      mockUserHolder.user.pinResetOtpExpiresAt = new Date(Date.now() + 600 * 1000);

      const verifyRes = await request(app)
        .post('/api/security/pin/verify-reset-otp')
        .send({ otp: validOtp });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body).toEqual({
        success: true,
        message: 'Mã OTP hợp lệ.',
      });
      expect(mockUserHolder.user.pinResetOtpHash).toBe(validOtpHash);

      const resetRes = await request(app)
        .post('/api/security/pin/reset-with-otp')
        .send({ otp: validOtp, newPin: '112233', confirmPin: '112233' });

      expect(resetRes.status).toBe(200);
      expect(resetRes.body.success).toBe(true);
      expect(mockUserHolder.user.pinResetOtpHash).toBeNull();
    });
  });

  describe('2FA Persistence (toggleTwoFactor, getPinStatus, auth payloads)', () => {
    it('POST /api/security/pin/2fa/toggle enables and disables twoFactorEnabled and reflects in getPinStatus', async () => {
      const enableRes = await request(app)
        .post('/api/security/pin/2fa/toggle')
        .send({ enabled: true });

      expect(enableRes.status).toBe(200);
      expect(enableRes.body).toEqual({
        success: true,
        message: 'Đã bật xác thực 2 lớp (2FA).',
        data: { twoFactorEnabled: true },
      });
      expect(mockUserHolder.user.twoFactorEnabled).toBe(true);
      expect(mockUserHolder.user.save).toHaveBeenCalled();

      const statusRes = await request(app).get('/api/security/pin/status');
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.twoFactorEnabled).toBe(true);

      const disableRes = await request(app)
        .post('/api/security/pin/2fa/toggle')
        .send({ enabled: false });

      expect(disableRes.status).toBe(200);
      expect(disableRes.body).toEqual({
        success: true,
        message: 'Đã tắt xác thực 2 lớp (2FA).',
        data: { twoFactorEnabled: false },
      });
      expect(mockUserHolder.user.twoFactorEnabled).toBe(false);

      const statusRes2 = await request(app).get('/api/security/pin/status');
      expect(statusRes2.status).toBe(200);
      expect(statusRes2.body.data.twoFactorEnabled).toBe(false);
    });

    it('auth login, register, and getMe include twoFactorEnabled', async () => {
      const pwHash = await bcrypt.hash('Secret123!', 10);
      mockUserHolder.user.passwordHash = pwHash;
      mockUserHolder.user.twoFactorEnabled = true;

      jest.spyOn(User, 'findOne').mockResolvedValue(mockUserHolder.user);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ identifier: 'user@test.vn', password: 'Secret123!' });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user.twoFactorEnabled).toBe(true);

      const token = loginRes.body.token;
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.user.twoFactorEnabled).toBe(true);

      // Register check
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      jest.spyOn(User, 'create').mockResolvedValue({
        _id: '507f1f77bcf86cd799439099',
        username: 'newuser',
        phone: '0909999888',
        email: 'new@test.vn',
        role: 'user',
        status: 'active',
        twoFactorEnabled: false,
      });
      jest.spyOn(Wallet, 'create').mockResolvedValue({ _id: 'w1' });

      const regRes = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'newuser',
          phone: '0909999888',
          email: 'new@test.vn',
          password: 'Secret123!',
        });

      expect(regRes.status).toBe(201);
      expect(regRes.body.user.twoFactorEnabled).toBe(false);
    });
  });
});

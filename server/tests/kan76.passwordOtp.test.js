const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const bcrypt = require('bcryptjs');

jest.mock('../src/services/mail.service', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue({ isDev: true, otp: '123456' }),
  maskEmail: jest.fn((e) => {
    const [n = '', d = ''] = String(e).split('@');
    return `${n.charAt(0)}***@${d}`;
  }),
  isConfigured: jest.fn().mockReturnValue(false),
}));

const mailService = require('../src/services/mail.service');
const User = require('../src/models/User');
const authRoutes = require('../src/routes/auth.routes');

jest.setTimeout(120000);

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

let mongo;
let user;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  await mongoose.connect(mongo.getUri(), { dbName: 'kan76_test' });
  await User.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  jest.clearAllMocks();
  mailService.sendOtpEmail.mockResolvedValue({ isDev: true });

  const pwHash = await bcrypt.hash('oldpass123', 6);
  user = await User.create({
    email: 'forgot@financeflow.vn',
    username: 'Forgot User',
    phone: '0912345678',
    passwordHash: pwHash,
    authProvider: 'local',
  });
});

describe('KAN-76: Forgot Password Email OTP & Change Password', () => {
  test('luồng Quên mật khẩu: gửi OTP email -> cooldown 60s -> reset mật khẩu -> đăng nhập lại thành công', async () => {
    let sentOtp = '';
    mailService.sendOtpEmail.mockImplementation(async (_to, otp) => {
      sentOtp = otp;
      return { isDev: true, otp };
    });

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'forgot@financeflow.vn' });

    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.success).toBe(true);
    expect(sentOtp).toMatch(/^\d{6}$/);
    expect(mailService.sendOtpEmail).toHaveBeenCalledWith(
      'forgot@financeflow.vn',
      sentOtp,
      expect.objectContaining({ ttlMinutes: 5, purpose: 'reset_password' })
    );

    // Gửi lại ngay trong 60s -> 429
    const cooldownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'forgot@financeflow.vn' });
    expect(cooldownRes.status).toBe(429);

    // Reset mật khẩu với OTP đúng
    const resetRes = await request(app).post('/api/auth/reset-password').send({
      email: 'forgot@financeflow.vn',
      otp: sentOtp,
      newPassword: 'newPassword123',
      confirmPassword: 'newPassword123',
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);

    // Đăng nhập bằng mật khẩu mới thành công
    const loginRes = await request(app).post('/api/auth/login').send({
      identifier: 'forgot@financeflow.vn',
      password: 'newPassword123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    // OTP không thể tái sử dụng lần 2
    const replayRes = await request(app).post('/api/auth/reset-password').send({
      email: 'forgot@financeflow.vn',
      otp: sentOtp,
      newPassword: 'anotherPass123',
    });
    expect(replayRes.status).toBe(400);
  });

  test('từ chối OTP hết hạn (>5 phút) và khóa OTP sau 5 lần nhập sai', async () => {
    let sentOtp = '';
    mailService.sendOtpEmail.mockImplementation(async (_to, otp) => {
      sentOtp = otp;
      return { isDev: false };
    });

    await request(app).post('/api/auth/forgot-password').send({ email: 'forgot@financeflow.vn' });

    // Nhập sai 5 lần liên tiếp -> lần 5 bị 429 TOO_MANY_ATTEMPTS
    for (let i = 1; i <= 4; i++) {
      const badRes = await request(app).post('/api/auth/reset-password').send({
        email: 'forgot@financeflow.vn',
        otp: '000000' === sentOtp ? '111111' : '000000',
        newPassword: 'newPassword123',
      });
      expect(badRes.status).toBe(400);
    }
    const fifthRes = await request(app).post('/api/auth/reset-password').send({
      email: 'forgot@financeflow.vn',
      otp: '000000' === sentOtp ? '111111' : '000000',
      newPassword: 'newPassword123',
    });
    expect(fifthRes.status).toBe(429);
    expect(fifthRes.body.code).toBe('TOO_MANY_ATTEMPTS');

    // Gửi lại sau khi reset cooldown và test hết hạn 5 phút
    await User.updateOne(
      { _id: user._id },
      { $set: { passwordResetLastSentAt: new Date(Date.now() - 120000) } }
    );
    await request(app).post('/api/auth/forgot-password').send({ email: 'forgot@financeflow.vn' });
    await User.updateOne(
      { _id: user._id },
      { $set: { passwordResetOtpExpiresAt: new Date(Date.now() - 1000) } }
    );

    const expiredRes = await request(app).post('/api/auth/reset-password').send({
      email: 'forgot@financeflow.vn',
      otp: sentOtp,
      newPassword: 'newPassword123',
    });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.code).toBe('OTP_EXPIRED');
  });

  test('POST /api/auth/change-password yêu cầu auth, kiểm tra mật khẩu cũ và đổi thành công', async () => {
    const unauth = await request(app).post('/api/auth/change-password').send({
      currentPassword: 'oldpass123',
      newPassword: 'newPassword999',
    });
    expect(unauth.status).toBe(401);

    const loginRes = await request(app).post('/api/auth/login').send({
      identifier: 'forgot@financeflow.vn',
      password: 'oldpass123',
    });
    const token = loginRes.body.token;

    const wrongCur = await request(app)
      .post('/api/auth/change-password')
      .auth(token, { type: 'bearer' })
      .send({ currentPassword: 'wrong', newPassword: 'newPassword999' });
    expect(wrongCur.status).toBe(400);

    const samePass = await request(app)
      .post('/api/auth/change-password')
      .auth(token, { type: 'bearer' })
      .send({ currentPassword: 'oldpass123', newPassword: 'oldpass123' });
    expect(samePass.status).toBe(400);

    const okRes = await request(app)
      .post('/api/auth/change-password')
      .auth(token, { type: 'bearer' })
      .send({
        currentPassword: 'oldpass123',
        newPassword: 'newPassword999',
        confirmPassword: 'newPassword999',
      });
    expect(okRes.status).toBe(200);

    const newLogin = await request(app).post('/api/auth/login').send({
      identifier: 'forgot@financeflow.vn',
      password: 'newPassword999',
    });
    expect(newLogin.status).toBe(200);
  });
});

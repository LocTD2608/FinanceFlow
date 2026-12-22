const request = require('supertest');
const express = require('express');
const crypto = require('crypto');

const mockSessions = new Map();

jest.mock('../src/models/OAuthSession', () => ({
  create: jest.fn(async (doc) => {
    const record = { ...doc, _id: `sess_${mockSessions.size + 1}` };
    mockSessions.set(record.state, record);
    return record;
  }),
  findOne: jest.fn(async (query) => {
    const record = mockSessions.get(query.state);
    if (!record) return null;
    if (query.provider && record.provider !== query.provider) return null;
    return record;
  }),
  findOneAndUpdate: jest.fn(async (query, update) => {
    for (const record of mockSessions.values()) {
      const idOk = !query._id || record._id === query._id;
      const statusOk = !query.status || record.status === query.status;
      if (idOk && statusOk) {
        Object.assign(record, update.$set || {});
        return { ...record };
      }
    }
    return null;
  }),
}));

jest.mock('../src/models/User', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
  findById: jest.fn(),
}));

jest.mock('../src/models/Wallet', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

const User = require('../src/models/User');
const Wallet = require('../src/models/Wallet');
const oauthService = require('../src/services/oauth.service');

const originalFetch = global.fetch;

describe('Server-Brokered OAuth 2.0 (Google & Facebook)', () => {
  let app;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSessions.clear();
    process.env.GOOGLE_CLIENT_ID = 'google-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'google-client-secret';
    process.env.FACEBOOK_APP_ID = '1677141240819536';
    process.env.FACEBOOK_APP_SECRET = '0123456789abcdef0123456789abcdef';
    process.env.PUBLIC_API_URL = 'https://financeflow-api-production-9e9302e7.up.railway.app';
    process.env.JWT_SECRET = 'test_jwt_secret_oauth';

    app = express();
    app.use(express.json());
    app.use('/api/auth', require('../src/routes/auth.routes'));
  });

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.FACEBOOK_APP_ID;
    delete process.env.FACEBOOK_APP_SECRET;
    delete process.env.PUBLIC_API_URL;
  });

  it('GET /oauth/providers reports configuration without leaking secrets', async () => {
    delete process.env.FACEBOOK_APP_SECRET;

    const res = await request(app).get('/api/auth/oauth/providers');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { google: true, facebook: false },
    });
    expect(JSON.stringify(res.body)).not.toContain('google-client-secret');
  });

  it('POST /oauth/facebook/start returns 503 when Facebook secret is missing', async () => {
    delete process.env.FACEBOOK_APP_SECRET;

    const res = await request(app)
      .post('/api/auth/oauth/facebook/start')
      .send({ platform: 'android' });

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('OAUTH_NOT_CONFIGURED');
  });

  it('rejects unsupported provider and malformed state', async () => {
    const startRes = await request(app)
      .post('/api/auth/oauth/twitter/start')
      .send({ platform: 'android' });
    expect(startRes.status).toBe(400);

    const exRes = await request(app)
      .post('/api/auth/oauth/exchange')
      .send({ state: 'not-a-valid-hex-state' });
    expect(exRes.status).toBe(400);
    expect(exRes.body.code).toBe('OAUTH_INVALID_STATE');
  });

  it('completes full Google OAuth flow and prevents state replay on second exchange', async () => {
    const startRes = await request(app)
      .post('/api/auth/oauth/google/start')
      .send({ platform: 'android' });

    expect(startRes.status).toBe(200);
    const { state, authUrl } = startRes.body.data;
    expect(state).toMatch(/^[a-f0-9]{64}$/);
    expect(authUrl).toContain('https://accounts.google.com/o/oauth2/v2/auth');
    expect(authUrl).toContain('response_type=code');
    expect(authUrl).not.toContain('google-client-secret');

    // Before callback, exchange returns pending
    const pendingRes = await request(app)
      .post('/api/auth/oauth/exchange')
      .send({ state });
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.status).toBe('pending');

    // Mock Google token + userinfo endpoints
    global.fetch = jest.fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'g_access_tok' }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: 'google_sub_42',
            email: 'tester.google@gmail.com',
            email_verified: true,
            name: 'Tester Google',
            picture: 'https://lh3.googleusercontent.com/avatar.png',
          }),
          { status: 200 }
        )
      );

    const createdUser = {
      _id: 'u_google_42',
      email: 'tester.google@gmail.com',
      username: 'Tester Google',
      authProvider: 'google',
      oauthId: 'google_sub_42',
      avatar: 'https://lh3.googleusercontent.com/avatar.png',
      role: 'user',
      status: 'active',
    };
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue(createdUser);
    Wallet.findOne.mockResolvedValue(null);
    Wallet.create.mockResolvedValue({ _id: 'w_default' });
    User.findById.mockResolvedValue(createdUser);

    const cbRes = await request(app)
      .get('/api/auth/oauth/google/callback')
      .query({ state, code: 'auth_code_123' });

    expect(cbRes.status).toBe(200);
    expect(cbRes.headers['content-type']).toContain('text/html');
    expect(cbRes.text).toContain('Đăng nhập Google thành công');
    expect(Wallet.create).toHaveBeenCalledTimes(1);

    // First exchange issues JWT
    const ex1 = await request(app)
      .post('/api/auth/oauth/exchange')
      .send({ state });
    expect(ex1.status).toBe(200);
    expect(ex1.body.success).toBe(true);
    expect(ex1.body.status).toBe('completed');
    expect(ex1.body.token).toBeTruthy();
    expect(ex1.body.user.email).toBe('tester.google@gmail.com');

    // Second exchange (replay) must be refused
    const ex2 = await request(app)
      .post('/api/auth/oauth/exchange')
      .send({ state });
    expect(ex2.status).toBe(410);
    expect(ex2.body.code).toBe('OAUTH_SESSION_CONSUMED');
  });

  it('completes Facebook OAuth flow cleanly even when Facebook omits email', async () => {
    const startRes = await request(app)
      .post('/api/auth/oauth/facebook/start')
      .send({ platform: 'ios' });

    expect(startRes.status).toBe(200);
    const { state, authUrl } = startRes.body.data;
    expect(authUrl).toContain('https://www.facebook.com/v20.0/dialog/oauth');
    expect(authUrl).not.toContain(process.env.FACEBOOK_APP_SECRET);

    global.fetch = jest.fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'fb_access_tok' }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: '987654321012',
            name: 'FB No Email User',
            picture: { data: { url: 'https://graph.facebook.com/avatar.jpg' } },
          }),
          { status: 200 }
        )
      );

    const fbUser = {
      _id: 'u_fb_1',
      email: 'fb_987654321012@facebook.financeflow.local',
      username: 'FB No Email User',
      authProvider: 'facebook',
      oauthId: '987654321012',
      avatar: 'https://graph.facebook.com/avatar.jpg',
      role: 'user',
      status: 'active',
    };
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue(fbUser);
    Wallet.findOne.mockResolvedValue(null);
    Wallet.create.mockResolvedValue({ _id: 'w_fb' });
    User.findById.mockResolvedValue(fbUser);

    const cbRes = await request(app)
      .get('/api/auth/oauth/facebook/callback')
      .query({ state, code: 'fb_code_456' });

    expect(cbRes.status).toBe(200);
    expect(cbRes.text).toContain('Đăng nhập Facebook thành công');
    // Verify Graph API token was passed in Authorization header, not query URL
    expect(global.fetch.mock.calls[1][0]).not.toContain('fb_access_tok');
    expect(global.fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer fb_access_tok');
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'fb_987654321012@facebook.financeflow.local',
        authProvider: 'facebook',
        oauthId: '987654321012',
      })
    );

    const exRes = await request(app).post('/api/auth/oauth/exchange').send({ state });
    expect(exRes.status).toBe(200);
    expect(exRes.body.user.authProvider).toBe('facebook');
    expect(exRes.body.token).toBeTruthy();
  });

  it('rejects callback for locked user account and propagates failure on exchange', async () => {
    const startRes = await request(app)
      .post('/api/auth/oauth/google/start')
      .send({ platform: 'android' });
    const { state } = startRes.body.data;

    global.fetch = jest.fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sub: 'g_locked',
            email: 'locked@gmail.com',
            email_verified: true,
          }),
          { status: 200 }
        )
      );

    User.findOne.mockResolvedValue({
      _id: 'u_locked',
      email: 'locked@gmail.com',
      status: 'locked',
    });

    const cbRes = await request(app)
      .get('/api/auth/oauth/google/callback')
      .query({ state, code: 'code_locked' });

    expect(cbRes.status).toBe(403);
    expect(cbRes.text).toContain('bị khóa');

    const exRes = await request(app).post('/api/auth/oauth/exchange').send({ state });
    expect(exRes.status).toBe(400);
    expect(exRes.body.status).toBe('failed');
    expect(exRes.body.message).toContain('bị khóa');
  });

  it('rejects callback with unknown state (CSRF protection)', async () => {
    const fakeState = crypto.randomBytes(32).toString('hex');
    const cbRes = await request(app)
      .get('/api/auth/oauth/google/callback')
      .query({ state: fakeState, code: 'injected_code' });

    expect(cbRes.status).toBe(400);
    expect(cbRes.text).toContain('hết hạn');
    expect(oauthService.isValidState(fakeState)).toBe(true);
  });

  it('sanitizeWebOrigin blocks javascript: and non-http schemes', () => {
    expect(oauthService.sanitizeWebOrigin('javascript:alert(1)')).toBeNull();
    expect(oauthService.sanitizeWebOrigin('data:text/html,hi')).toBeNull();
    expect(oauthService.sanitizeWebOrigin('https://example.com/some/path?x=1')).toBe('https://example.com');
  });
});

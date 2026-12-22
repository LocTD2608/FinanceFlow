const request = require('supertest');
const path = require('path');
const fs = require('fs');

jest.mock('../src/services/push.service', () => ({
  sendToUser: jest.fn().mockResolvedValue(undefined),
  sendPushNotification: jest.fn().mockResolvedValue(undefined),
}));

jest.setTimeout(15000);

const ENV_KEYS = [
  'NODE_ENV',
  'CORS_ORIGINS',
  'ENABLE_RATE_LIMIT_IN_TEST',
  'AUTH_RATE_LIMIT_MAX',
  'PAYMENTS_RATE_LIMIT_MAX',
  'CHAT_RATE_LIMIT_MAX',
  'FORCE_PUBLIC_DNS',
];

const loadApp = () => {
  jest.resetModules();
  return require('../src/index');
};

describe('Backend Security Hardening & Live Swagger UI (KAN-89)', () => {
  const originalEnv = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      originalEnv[key] = process.env[key];
    }
    process.env.NODE_ENV = 'test';
    delete process.env.CORS_ORIGINS;
    delete process.env.ENABLE_RATE_LIMIT_IN_TEST;
    delete process.env.AUTH_RATE_LIMIT_MAX;
    delete process.env.PAYMENTS_RATE_LIMIT_MAX;
    delete process.env.CHAT_RATE_LIMIT_MAX;
    delete process.env.FORCE_PUBLIC_DNS;
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    }
  });

  describe('Helmet security headers', () => {
    it('sets helmet headers including cross-origin resource policy on GET /api/health', async () => {
      const app = loadApp();
      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBeDefined();
      expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    });
  });

  describe('Live Swagger UI & OpenAPI JSON', () => {
    it('serves raw OpenAPI JSON at GET /api-docs.json matching docs/swagger.json', async () => {
      const app = loadApp();
      const expectedSwagger = JSON.parse(
        fs.readFileSync(path.resolve(__dirname, '../../docs/swagger.json'), 'utf8')
      );

      const res = await request(app).get('/api-docs.json');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/application\/json/i);
      expect(res.body.openapi).toBe(expectedSwagger.openapi);
      expect(res.body.info).toEqual(expectedSwagger.info);
      expect(res.body.paths).toBeDefined();
    });

    it('serves Swagger UI HTML at GET /api-docs/', async () => {
      const app = loadApp();
      const res = await request(app).get('/api-docs/');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/html/i);
      expect(res.text).toMatch(/swagger-ui/i);
    });
  });

  describe('CORS allowlist via CORS_ORIGINS', () => {
    it('allows listed origin, rejects unlisted origin without 500, and allows requests with no Origin header', async () => {
      process.env.CORS_ORIGINS = 'https://app.financeflow.vn';
      const app = loadApp();

      const allowedRes = await request(app)
        .get('/api/health')
        .set('Origin', 'https://app.financeflow.vn');
      expect(allowedRes.status).toBe(200);
      expect(allowedRes.headers['access-control-allow-origin']).toBe(
        'https://app.financeflow.vn'
      );

      const rejectedRes = await request(app)
        .get('/api/health')
        .set('Origin', 'https://evil.example.com');
      expect(rejectedRes.status).toBe(200);
      expect(rejectedRes.headers['access-control-allow-origin']).toBeUndefined();

      const noOriginRes = await request(app).get('/api/health');
      expect(noOriginRes.status).toBe(200);
      expect(noOriginRes.body.success).toBe(true);
    });

    it('supports comma-separated trimmed CORS_ORIGINS values', async () => {
      process.env.CORS_ORIGINS = ' https://app.financeflow.vn , https://admin.financeflow.vn ';
      const app = loadApp();

      const res = await request(app)
        .get('/api/health')
        .set('Origin', 'https://admin.financeflow.vn');
      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe(
        'https://admin.financeflow.vn'
      );
    });
  });

  describe('Rate limiting', () => {
    it('returns 429 RATE_LIMITED on the 3rd POST /api/auth/login when ENABLE_RATE_LIMIT_IN_TEST=true and AUTH_RATE_LIMIT_MAX=2', async () => {
      process.env.NODE_ENV = 'test';
      process.env.ENABLE_RATE_LIMIT_IN_TEST = 'true';
      process.env.AUTH_RATE_LIMIT_MAX = '2';
      const app = loadApp();

      const first = await request(app).post('/api/auth/login').send({});
      expect(first.status).toBe(400);

      const second = await request(app).post('/api/auth/login').send({});
      expect(second.status).toBe(400);

      const third = await request(app).post('/api/auth/login').send({});
      expect(third.status).toBe(429);
      expect(third.body).toEqual(
        expect.objectContaining({
          success: false,
          code: 'RATE_LIMITED',
        })
      );
      expect(typeof third.body.message).toBe('string');
      expect(third.body.message.length).toBeGreaterThan(0);
    });

    it('skips rate limiting by default in NODE_ENV=test when ENABLE_RATE_LIMIT_IN_TEST is not true', async () => {
      process.env.NODE_ENV = 'test';
      process.env.AUTH_RATE_LIMIT_MAX = '2';
      const app = loadApp();

      for (let i = 0; i < 4; i += 1) {
        const res = await request(app).post('/api/auth/login').send({});
        expect(res.status).toBe(400);
      }
    });
  });
});

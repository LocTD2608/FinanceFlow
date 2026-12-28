const {
  generate,
  assertConfigured,
  isConfigured,
  getApiKeys,
  resetKeyRotationState,
} = require('../src/services/chat/gemini');

const originalFetch = global.fetch;

function clearGeminiEnv() {
  for (const key of Object.keys(process.env)) {
    if (
      key === 'GEMINI_API_KEY' ||
      key === 'GEMINI_API_KEYS' ||
      key === 'GEMINI_MODEL' ||
      key === 'GEMINI_KEY_COOLDOWN_MS' ||
      /^GEMINI_API_KEY_\d+$/.test(key)
    ) {
      delete process.env[key];
    }
  }
}

beforeEach(() => {
  clearGeminiEnv();
  resetKeyRotationState();
  process.env.GEMINI_API_KEY = 'test-secret';
  process.env.GEMINI_MODEL = 'gemini-2.5-flash';
});

afterEach(() => {
  global.fetch = originalFetch;
  clearGeminiEnv();
  resetKeyRotationState();
});

const response = body => new Response(JSON.stringify(body), { status: 200 });

test('requires server key and explicit model', () => {
  delete process.env.GEMINI_API_KEY;
  expect(assertConfigured).toThrow('Gemini');
});

test('uses key header, fixed host and preserves thought signatures', async () => {
  const content = { role: 'model', parts: [{ functionCall: { name: 'app_guide', args: {} }, thoughtSignature: 'signature' }] };
  global.fetch = jest.fn().mockResolvedValue(response({ candidates: [{ content, finishReason: 'STOP' }] }));
  expect(await generate([{ role: 'user', parts: [{ text: 'hello' }] }], new AbortController().signal)).toEqual(content);
  expect(global.fetch.mock.calls[0][0]).not.toContain('test-secret');
  expect(global.fetch.mock.calls[0][1].headers['x-goog-api-key']).toBe('test-secret');
});

test.each([429, 500, 403])('sanitizes upstream status %s', async status => {
  global.fetch = jest.fn().mockResolvedValue(new Response('test-secret', { status }));
  await expect(generate([], new AbortController().signal)).rejects.toMatchObject({ status: status === 429 ? 429 : 503 });
});

test('model not found identifies server model configuration without exposing upstream body', async () => {
  global.fetch = jest.fn().mockResolvedValue(new Response('test-secret', { status: 404 }));
  await expect(generate([], new AbortController().signal)).rejects.toMatchObject({ status: 503, code: 'AI_MODEL_UNAVAILABLE' });
});

test('rejects empty, truncated and malformed responses', async () => {
  for (const body of [{}, { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'half' }] } }] }]) {
    global.fetch = jest.fn().mockResolvedValue(response(body));
    await expect(generate([], new AbortController().signal)).rejects.toMatchObject({ status: 502 });
  }
});

test('falls back to gemini-flash-lite-latest when primary model returns 503', async () => {
  const content = { role: 'model', parts: [{ text: 'Xin chào từ model dự phòng!' }] };
  global.fetch = jest.fn()
    .mockResolvedValueOnce(new Response('overloaded', { status: 503 }))
    .mockResolvedValueOnce(response({ candidates: [{ content, finishReason: 'STOP' }] }));
  const result = await generate([{ role: 'user', parts: [{ text: 'hi' }] }], new AbortController().signal);
  expect(result).toEqual(content);
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(global.fetch.mock.calls[0][0]).toContain('/models/gemini-2.5-flash:generateContent');
  expect(global.fetch.mock.calls[1][0]).toContain('/models/gemini-flash-lite-latest:generateContent');
});

test('loads and deduplicates API keys from GEMINI_API_KEY, GEMINI_API_KEYS and numbered vars', () => {
  process.env.GEMINI_API_KEY = ' key-1 ';
  process.env.GEMINI_API_KEYS = 'key-2, key-1 , key-3';
  process.env.GEMINI_API_KEY_10 = 'key-10';
  process.env.GEMINI_API_KEY_2 = 'key-2';
  process.env.GEMINI_API_KEY_3 = 'key-3-alt';

  expect(getApiKeys()).toEqual(['key-1', 'key-2', 'key-3', 'key-3-alt', 'key-10']);
  expect(isConfigured()).toBe(true);

  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEYS;
  delete process.env.GEMINI_API_KEY_3;
  delete process.env.GEMINI_API_KEY_10;
  expect(getApiKeys()).toEqual(['key-2']);
  expect(() => assertConfigured()).not.toThrow();
});

test('rotates to next key on 429 and sticks to healthy key on subsequent calls', async () => {
  process.env.GEMINI_API_KEY = 'key-1';
  process.env.GEMINI_API_KEY_2 = 'key-2';
  const content1 = { role: 'model', parts: [{ text: 'OK từ key-2 lần 1' }] };
  const content2 = { role: 'model', parts: [{ text: 'OK từ key-2 lần 2' }] };

  global.fetch = jest.fn()
    .mockResolvedValueOnce(new Response('quota exceeded', { status: 429 }))
    .mockResolvedValueOnce(response({ candidates: [{ content: content1, finishReason: 'STOP' }] }))
    .mockResolvedValueOnce(response({ candidates: [{ content: content2, finishReason: 'STOP' }] }));

  const first = await generate([{ role: 'user', parts: [{ text: 'hi' }] }], new AbortController().signal);
  expect(first).toEqual(content1);
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(global.fetch.mock.calls[0][0]).toContain('/models/gemini-2.5-flash:generateContent');
  expect(global.fetch.mock.calls[0][1].headers['x-goog-api-key']).toBe('key-1');
  expect(global.fetch.mock.calls[1][0]).toContain('/models/gemini-2.5-flash:generateContent');
  expect(global.fetch.mock.calls[1][1].headers['x-goog-api-key']).toBe('key-2');

  const second = await generate([{ role: 'user', parts: [{ text: 'hi again' }] }], new AbortController().signal);
  expect(second).toEqual(content2);
  expect(global.fetch).toHaveBeenCalledTimes(3);
  expect(global.fetch.mock.calls[2][1].headers['x-goog-api-key']).toBe('key-2');
});

test('wraps rotation back around to key-1 when key-2 hits 429', async () => {
  process.env.GEMINI_API_KEY = 'key-1';
  process.env.GEMINI_API_KEY_2 = 'key-2';
  const ok1 = { role: 'model', parts: [{ text: 'Chuyển sang key-2' }] };
  const ok2 = { role: 'model', parts: [{ text: 'Quay lại key-1' }] };

  global.fetch = jest.fn()
    .mockResolvedValueOnce(new Response('quota', { status: 429 }))
    .mockResolvedValueOnce(response({ candidates: [{ content: ok1, finishReason: 'STOP' }] }))
    .mockResolvedValueOnce(new Response('quota', { status: 429 }))
    .mockResolvedValueOnce(response({ candidates: [{ content: ok2, finishReason: 'STOP' }] }));

  expect(await generate([{ role: 'user', parts: [{ text: '1' }] }], new AbortController().signal)).toEqual(ok1);
  expect(await generate([{ role: 'user', parts: [{ text: '2' }] }], new AbortController().signal)).toEqual(ok2);
  expect(global.fetch.mock.calls[2][1].headers['x-goog-api-key']).toBe('key-2');
  expect(global.fetch.mock.calls[3][1].headers['x-goog-api-key']).toBe('key-1');
});

test('rotates to next key on 403 auth failure on the same model', async () => {
  process.env.GEMINI_API_KEY = 'bad-key';
  process.env.GEMINI_API_KEY_2 = 'good-key';
  const ok = { role: 'model', parts: [{ text: 'OK từ good-key' }] };

  global.fetch = jest.fn()
    .mockResolvedValueOnce(new Response('bad-key forbidden', { status: 403 }))
    .mockResolvedValueOnce(response({ candidates: [{ content: ok, finishReason: 'STOP' }] }));

  expect(await generate([{ role: 'user', parts: [{ text: 'hi' }] }], new AbortController().signal)).toEqual(ok);
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(global.fetch.mock.calls[0][1].headers['x-goog-api-key']).toBe('bad-key');
  expect(global.fetch.mock.calls[1][0]).toContain('/models/gemini-2.5-flash:generateContent');
  expect(global.fetch.mock.calls[1][1].headers['x-goog-api-key']).toBe('good-key');
});

test('returns 429 AI_RATE_LIMIT without leaking keys when all keys are exhausted across models', async () => {
  process.env.GEMINI_API_KEY = 'secret-key-alpha';
  process.env.GEMINI_API_KEY_2 = 'secret-key-beta';

  global.fetch = jest.fn().mockImplementation(async () => new Response('quota', { status: 429 }));

  let caught = null;
  try {
    await generate([{ role: 'user', parts: [{ text: 'hi' }] }], new AbortController().signal);
  } catch (err) {
    caught = err;
  }

  expect(caught).toMatchObject({ status: 429, code: 'AI_RATE_LIMIT' });
  expect(caught.message).not.toContain('secret-key-alpha');
  expect(caught.message).not.toContain('secret-key-beta');
});

test('uses expanded maxOutputTokens=8192 and accepts ~120KB responses while rejecting >512KB', async () => {
  const largeText = 'a'.repeat(120 * 1024);
  const largeContent = { role: 'model', parts: [{ text: largeText }] };
  global.fetch = jest.fn().mockResolvedValueOnce(response({ candidates: [{ content: largeContent, finishReason: 'STOP' }] }));

  const out = await generate([{ role: 'user', parts: [{ text: 'phan tich chi tiet' }] }], new AbortController().signal);
  expect(out).toEqual(largeContent);
  const reqBody = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(reqBody.generationConfig.maxOutputTokens).toBe(8192);

  const oversizedText = 'b'.repeat(520 * 1024);
  global.fetch = jest.fn().mockResolvedValueOnce(response({
    candidates: [{ content: { role: 'model', parts: [{ text: oversizedText }] }, finishReason: 'STOP' }],
  }));
  await expect(generate([{ role: 'user', parts: [{ text: 'too big' }] }], new AbortController().signal))
    .rejects.toMatchObject({ status: 502, code: 'AI_INVALID_RESPONSE' });
});

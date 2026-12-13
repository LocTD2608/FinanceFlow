const mongoose = require('mongoose');
const { runInTransaction } = require('../src/utils/dbTransaction');

describe('runInTransaction on Standalone MongoDB vs Replica Set', () => {
  let origConnection;
  let origStartSession;

  beforeEach(() => {
    origConnection = mongoose.connection;
    origStartSession = mongoose.startSession;
  });

  afterEach(() => {
    Object.defineProperty(mongoose, 'connection', {
      value: origConnection,
      configurable: true,
    });
    mongoose.startSession = origStartSession;
  });

  test('tự động fallback sang workFn(null) khi MongoDB standalone không bật Replica Set (code 20)', async () => {
    Object.defineProperty(mongoose, 'connection', {
      value: { readyState: 1 },
      configurable: true,
    });
    const endSession = jest.fn().mockResolvedValue(undefined);
    mongoose.startSession = jest.fn().mockResolvedValue({
      withTransaction: jest.fn().mockRejectedValue(
        Object.assign(
          new Error('Transaction numbers are only allowed on a replica set member or mongos'),
          { code: 20, codeName: 'IllegalOperation' }
        )
      ),
      endSession,
    });

    const receivedSessions = [];
    const out = await runInTransaction(async (session) => {
      receivedSessions.push(session);
      return 'OK_STANDALONE';
    });

    expect(out).toBe('OK_STANDALONE');
    expect(receivedSessions).toEqual([null]);
    expect(endSession).toHaveBeenCalled();
  });

  test('vẫn ném lỗi 503 TRANSACTION_UNSUPPORTED khi requireReplicaSet = true', async () => {
    Object.defineProperty(mongoose, 'connection', {
      value: { readyState: 1 },
      configurable: true,
    });
    const endSession = jest.fn().mockResolvedValue(undefined);
    mongoose.startSession = jest.fn().mockResolvedValue({
      withTransaction: jest.fn().mockRejectedValue(
        Object.assign(
          new Error('Transaction numbers are only allowed on a replica set member or mongos'),
          { code: 20, codeName: 'IllegalOperation' }
        )
      ),
      endSession,
    });

    await expect(
      runInTransaction(async () => 'NEVER', { requireReplicaSet: true })
    ).rejects.toMatchObject({ status: 503, code: 'TRANSACTION_UNSUPPORTED' });
  });
});

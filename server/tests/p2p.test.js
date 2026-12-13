const mongoose = require('mongoose');

jest.mock('../src/models/Wallet', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findByIdAndUpdate: jest.fn(),
}));

jest.mock('../src/models/User', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
}));

jest.mock('../src/models/Transaction', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

jest.mock('../src/models/P2PTransfer', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
}));

jest.mock('../src/utils/dbTransaction', () => ({
  runInTransaction: jest.fn((fn) => fn(null)),
  sessionOpts: jest.fn((_session, opts = {}) => opts),
  withSession: jest.fn((q) => q),
  createDoc: jest.fn(async (Model, doc) => {
    const created = await Model.create(doc);
    return Array.isArray(created) ? created[0] : created;
  }),
}));

jest.mock('../src/services/push.service', () => ({
  sendToUser: jest.fn().mockResolvedValue(true),
}));

jest.mock('../src/services/realtime.service', () => ({
  emitBalanceChange: jest.fn(),
  emitFinancialAlert: jest.fn(),
}));

jest.mock('bcryptjs', () => ({
  compare: jest.fn().mockResolvedValue(true),
}));

const Wallet = require('../src/models/Wallet');
const User = require('../src/models/User');
const Transaction = require('../src/models/Transaction');
const P2PTransfer = require('../src/models/P2PTransfer');
const p2pCtrl = require('../src/controllers/p2p.controller');

const newId = () => new mongoose.Types.ObjectId().toString();
const SENDER_ID = newId();
const RECEIVER_ID = newId();
const SENDER_WALLET_ID = newId();
const RECEIVER_WALLET_ID = newId();
const TARGET_ACC = '1234567890';

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

const mockReq = (body = {}, query = {}, params = {}) => ({
  user: { id: SENDER_ID },
  body,
  query,
  params,
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('P2P Controller', () => {
  describe('lookup', () => {
    test('Thiếu thông tin tra cứu -> 400', async () => {
      const res = mockRes();
      await p2pCtrl.lookup(mockReq({}, { accountNumber: '' }), res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    test('Không tìm thấy ví tương ứng -> 404', async () => {
      User.findOne.mockResolvedValue(null);
      Wallet.findOne.mockReturnValue({
        populate: jest.fn().mockResolvedValue(null),
      });
      const res = mockRes();
      await p2pCtrl.lookup(mockReq({}, { accountNumber: TARGET_ACC }), res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    test('Tìm thấy ví thụ hưởng hợp lệ kèm danh sách bankWallets (không lộ balance) -> 200', async () => {
      User.findOne.mockResolvedValue(null);
      Wallet.findOne.mockReturnValue({
        populate: jest.fn().mockResolvedValue({
          accountNumber: TARGET_ACC,
          name: 'Ví Techcombank',
          bankName: 'Techcombank',
          type: 'bank',
          userId: { _id: RECEIVER_ID, username: 'Tran Van B', email: 'b@test.com' },
        }),
      });
      Wallet.find.mockReturnValue({
        sort: jest.fn().mockResolvedValue([
          { _id: 'w_b_mb', name: 'Ví MB Bank', bankName: 'MB Bank', balance: 9999999 },
          { _id: 'w_b_vcb', name: 'Ví Vietcombank', bankName: 'Vietcombank', balance: 8888888 },
        ]),
      });
      const res = mockRes();
      await p2pCtrl.lookup(mockReq({}, { accountNumber: TARGET_ACC }), res);
      expect(res.status).toHaveBeenCalledWith(200);
      const out = res.json.mock.calls[0][0];
      expect(out.data.bankWallets).toEqual([
        { id: 'w_b_mb', name: 'Ví MB Bank', bankName: 'MB Bank' },
        { id: 'w_b_vcb', name: 'Ví Vietcombank', bankName: 'Vietcombank' },
      ]);
      expect(out.data.bankWallets[0].balance).toBeUndefined();
    });
  });

  describe('transfer', () => {
    const senderDoc = {
      _id: SENDER_ID,
      username: 'Nguyen Van A',
      transactionPinHash: 'hashed_pin',
      failedPinAttempts: 0,
      pinLockedUntil: null,
      save: jest.fn().mockResolvedValue(true),
    };
    const receiverDoc = {
      _id: RECEIVER_ID,
      username: 'Tran Van B',
      email: 'b@test.com',
    };

    test('Thiếu số dư ví gửi -> 400', async () => {
      User.findById.mockResolvedValueOnce(senderDoc).mockResolvedValueOnce(receiverDoc);
      Transaction.findOne.mockResolvedValue(null);
      Wallet.findOne.mockImplementation((query = {}) => {
        if (query.accountNumber) {
          return Promise.resolve({ _id: RECEIVER_WALLET_ID, userId: RECEIVER_ID, accountNumber: TARGET_ACC });
        }
        return Promise.resolve({ _id: SENDER_WALLET_ID, userId: SENDER_ID, balance: 50000, type: 'cash' });
      });

      const res = mockRes();
      await p2pCtrl.transfer(
        mockReq({
          toAccountNumber: TARGET_ACC,
          fromWalletId: SENDER_WALLET_ID,
          amount: 100000,
          pin: '123456',
        }),
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].message).toContain('Số dư ví không đủ');
    });

    test('Tự chuyển cho chính mình -> 400', async () => {
      Wallet.findOne.mockResolvedValue({
        _id: RECEIVER_WALLET_ID,
        userId: SENDER_ID,
        accountNumber: TARGET_ACC,
      });

      const res = mockRes();
      await p2pCtrl.transfer(
        mockReq({
          toAccountNumber: TARGET_ACC,
          fromWalletId: SENDER_WALLET_ID,
          amount: 100000,
          pin: '123456',
        }),
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].message).toContain('chính mình');
    });

    test('Chuyển tiền thành công: trừ ví gửi, cộng ví nhận, tạo 2 transaction và 1 P2PTransfer -> 200', async () => {
      User.findById.mockResolvedValueOnce(senderDoc).mockResolvedValueOnce(receiverDoc);
      Transaction.findOne.mockResolvedValue(null);
      Wallet.findOne.mockImplementation((query = {}) => {
        if (query.accountNumber) {
          return Promise.resolve({ _id: RECEIVER_WALLET_ID, userId: RECEIVER_ID, accountNumber: TARGET_ACC });
        }
        if (query._id) {
          return Promise.resolve({ _id: SENDER_WALLET_ID, userId: SENDER_ID, balance: 500000, type: 'cash' });
        }
        return Promise.resolve({ _id: RECEIVER_WALLET_ID, userId: RECEIVER_ID, balance: 100000, name: 'Ví tiền mặt' });
      });

      Wallet.findOneAndUpdate.mockResolvedValue({ _id: SENDER_WALLET_ID, balance: 400000 });
      Wallet.findByIdAndUpdate.mockResolvedValue({ _id: RECEIVER_WALLET_ID, balance: 200000 });
      Transaction.create
        .mockResolvedValueOnce({ _id: 'tx_out_1', amount: 100000 })
        .mockResolvedValueOnce({ _id: 'tx_in_1', amount: 100000 });
      P2PTransfer.create.mockResolvedValue({
        _id: 'p2p_1',
        senderId: SENDER_ID,
        receiverId: RECEIVER_ID,
        amount: 100000,
        status: 'success',
      });

      const res = mockRes();
      await p2pCtrl.transfer(
        mockReq({
          toAccountNumber: TARGET_ACC,
          fromWalletId: SENDER_WALLET_ID,
          amount: 100000,
          pin: '123456',
          note: 'Chuyen tien an trua',
        }),
        res
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(Wallet.findOneAndUpdate).toHaveBeenCalled();
      expect(Wallet.findByIdAndUpdate).toHaveBeenCalledWith(
        RECEIVER_WALLET_ID,
        { $inc: { balance: 100000 } },
        expect.anything()
      );
      expect(Transaction.create).toHaveBeenCalledTimes(2);
      expect(P2PTransfer.create).toHaveBeenCalledTimes(1);
    });

    test('Chuyển tiền vào đúng ví ngân hàng đích (toWalletId) của người nhận, không vào ví tiền mặt', async () => {
      const TARGET_VCB_ID = newId();
      User.findById.mockResolvedValueOnce(senderDoc).mockResolvedValueOnce(receiverDoc);
      Transaction.findOne.mockResolvedValue(null);
      Wallet.findOne.mockImplementation((query = {}) => {
        if (String(query._id) === SENDER_WALLET_ID) {
          return Promise.resolve({ _id: SENDER_WALLET_ID, userId: SENDER_ID, balance: 500000, type: 'bank' });
        }
        if (String(query._id) === TARGET_VCB_ID && query.type === 'bank') {
          return Promise.resolve({
            _id: TARGET_VCB_ID,
            userId: RECEIVER_ID,
            balance: 100000,
            type: 'bank',
            name: 'Ví Vietcombank',
            bankName: 'Vietcombank',
          });
        }
        return Promise.resolve(null);
      });
      Wallet.findOneAndUpdate.mockResolvedValue({ _id: SENDER_WALLET_ID, balance: 400000 });
      Wallet.findByIdAndUpdate.mockResolvedValue({ _id: TARGET_VCB_ID, balance: 200000 });
      Transaction.create
        .mockResolvedValueOnce({ _id: 'tx_out_2', amount: 100000 })
        .mockResolvedValueOnce({ _id: 'tx_in_2', amount: 100000 });
      P2PTransfer.create.mockResolvedValue({ _id: 'p2p_2' });

      const res = mockRes();
      await p2pCtrl.transfer(
        mockReq({
          recipientId: RECEIVER_ID,
          fromWalletId: SENDER_WALLET_ID,
          toWalletId: TARGET_VCB_ID,
          amount: 100000,
          pin: '123456',
        }),
        res
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(Wallet.findByIdAndUpdate).toHaveBeenCalledWith(
        TARGET_VCB_ID,
        { $inc: { balance: 100000 } },
        expect.anything()
      );
    });

    test('Chặn 400 nếu người nhận chưa mở bất kỳ Ví ngân hàng (type: bank) nào', async () => {
      User.findById.mockResolvedValueOnce(senderDoc).mockResolvedValueOnce(receiverDoc);
      Transaction.findOne.mockResolvedValue(null);
      Wallet.findOne.mockImplementation((query = {}) => {
        if (String(query._id) === SENDER_WALLET_ID) {
          return Promise.resolve({ _id: SENDER_WALLET_ID, userId: SENDER_ID, balance: 500000, type: 'bank' });
        }
        if (query.type === 'bank') {
          return Promise.resolve(null);
        }
        // Giả sử người nhận chỉ có ví cash — server KHÔNG ĐƯỢC lấy ví cash này
        return Promise.resolve({ _id: 'w_cash_only', userId: RECEIVER_ID, balance: 0, type: 'cash' });
      });

      const res = mockRes();
      await p2pCtrl.transfer(
        mockReq({
          recipientId: RECEIVER_ID,
          fromWalletId: SENDER_WALLET_ID,
          amount: 100000,
          pin: '123456',
        }),
        res
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].message).toContain('Ví ngân hàng');
      expect(Wallet.findOneAndUpdate).not.toHaveBeenCalled();
    });

    test('Idempotency: gửi lại cùng khóa trả về kết quả cũ -> 200 idempotent: true', async () => {
      User.findById.mockResolvedValueOnce(senderDoc);
      Wallet.findOne.mockResolvedValueOnce({
        _id: RECEIVER_WALLET_ID,
        userId: RECEIVER_ID,
        accountNumber: TARGET_ACC,
      });
      Transaction.findOne.mockResolvedValue({
        _id: 'existing_tx',
        userId: SENDER_ID,
        walletId: SENDER_WALLET_ID,
        idempotencyKey: 'key_123',
        amount: 50000,
        counterpartName: 'Tran Van B',
      });
      Wallet.findById.mockResolvedValue({ _id: SENDER_WALLET_ID, balance: 450000 });

      const res = mockRes();
      await p2pCtrl.transfer(
        mockReq({
          toAccountNumber: TARGET_ACC,
          fromWalletId: SENDER_WALLET_ID,
          amount: 50000,
          pin: '123456',
          idempotencyKey: 'key_123',
        }),
        res
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          idempotent: true,
          data: expect.objectContaining({ transactionId: 'existing_tx' }),
        })
      );
    });
  });
});

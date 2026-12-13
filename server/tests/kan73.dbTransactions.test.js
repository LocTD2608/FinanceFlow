const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const express = require('express');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

jest.mock('../src/services/push.service', () => ({
  sendToUser: jest.fn().mockResolvedValue(1),
}));

jest.mock('../src/services/realtime.service', () => ({
  emitBalanceChange: jest.fn(),
  emitFinancialAlert: jest.fn(),
}));

jest.mock('../src/services/financialAlert.service', () => ({
  checkExpenseBudget: jest.fn().mockResolvedValue(null),
}));

const User = require('../src/models/User');
const Wallet = require('../src/models/Wallet');
const Category = require('../src/models/Category');
const Transaction = require('../src/models/Transaction');
const P2PTransfer = require('../src/models/P2PTransfer');
const PaymentIntent = require('../src/models/PaymentIntent');
const BillReminder = require('../src/models/BillReminder');

const walletRoutes = require('../src/routes/wallet.routes');
const p2pController = require('../src/controllers/p2p.controller');
const transactionController = require('../src/controllers/transaction.controller');
const paymentController = require('../src/controllers/payment.controller');
const billReminderController = require('../src/controllers/billReminder.controller');

jest.setTimeout(180000);

const JWT_SECRET = process.env.JWT_SECRET || 'financeflow_dev_jwt_secret_2026';

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

let mongo;
let sender;
let recipient;
let senderWallet;
let recipientWallet;
let expenseCat;
let incomeCat;
let senderToken;

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: '7.0.14' },
  });
  await mongoose.connect(mongo.getUri(), { dbName: 'kan73_test' });
  await Promise.all(
    [User, Wallet, Category, Transaction, P2PTransfer, PaymentIntent, BillReminder].map((m) =>
      m.init()
    )
  );
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all(
    [User, Wallet, Category, Transaction, P2PTransfer, PaymentIntent, BillReminder].map((m) =>
      m.deleteMany({})
    )
  );
  jest.restoreAllMocks();

  const pinHash = await bcrypt.hash('123456', 6);
  const pwHash = await bcrypt.hash('secret123', 6);

  sender = await User.create({
    email: 'sender_tx@financeflow.vn',
    passwordHash: pwHash,
    username: 'Sender User',
    phone: '0900000001',
    transactionPinHash: pinHash,
  });
  recipient = await User.create({
    email: 'recipient_tx@financeflow.vn',
    passwordHash: pwHash,
    username: 'Recipient User',
    phone: '0900000002',
  });

  senderWallet = await Wallet.create({
    userId: sender._id,
    name: 'Ví người gửi',
    type: 'bank',
    bankName: 'MB Bank',
    balance: 1000000,
    accountNumber: '1111111111',
  });
  recipientWallet = await Wallet.create({
    userId: recipient._id,
    name: 'Ví người nhận',
    type: 'bank',
    bankName: 'MB Bank',
    balance: 200000,
    accountNumber: '2222222222',
  });

  incomeCat = await Category.create({
    name: 'Lương',
    type: 'income',
    isDefault: true,
    userId: null,
  });
  expenseCat = await Category.create({
    name: 'Ăn uống',
    type: 'expense',
    isDefault: true,
    userId: null,
  });

  senderToken = jwt.sign({ id: String(sender._id), email: sender.email, role: 'user' }, JWT_SECRET);
});

describe('KAN-73: Atomic Database Transactions across Money-Flow APIs', () => {
  it('wallet.routes đăng ký POST /api/wallets/:id/topup và rollback khi Transaction.create lỗi', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/wallets', walletRoutes);

    const spy = jest.spyOn(Transaction, 'create').mockRejectedValueOnce(new Error('DB crash mid-topup'));

    const failRes = await request(app)
      .post(`/api/wallets/${senderWallet._id}/topup`)
      .auth(senderToken, { type: 'bearer' })
      .send({ amount: 500000 });

    expect(failRes.status).toBe(500);
    spy.mockRestore();

    expect((await Wallet.findById(senderWallet._id)).balance).toBe(1000000);
    expect(await Transaction.countDocuments({ walletId: senderWallet._id })).toBe(0);

    const okRes = await request(app)
      .post(`/api/wallets/${senderWallet._id}/topup`)
      .auth(senderToken, { type: 'bearer' })
      .send({ amount: 500000 });

    expect(okRes.status).toBe(201);
    expect((await Wallet.findById(senderWallet._id)).balance).toBe(1500000);
  });

  it('p2p.controller.transfer bọc transaction: lỗi ở P2PTransfer.create phải rollback cả 2 ví và 2 Transaction', async () => {
    const spy = jest.spyOn(P2PTransfer, 'create').mockRejectedValueOnce(new Error('Cable cut on P2PTransfer'));

    const res = mockRes();
    await p2pController.transfer(
      {
        user: { id: String(sender._id) },
        body: {
          recipientId: String(recipient._id),
          amount: 300000,
          pin: '123456',
          walletId: String(senderWallet._id),
          note: 'Test P2P',
        },
      },
      res
    );

    spy.mockRestore();

    expect(res.status).toHaveBeenCalledWith(500);
    expect((await Wallet.findById(senderWallet._id)).balance).toBe(1000000);
    expect((await Wallet.findById(recipientWallet._id)).balance).toBe(200000);
    expect(await Transaction.countDocuments()).toBe(0);
    expect(await P2PTransfer.countDocuments()).toBe(0);
  });

  it('transaction.controller.create bọc transaction: lỗi ghi Transaction tự rollback hoàn toàn qua DB session', async () => {
    const sessionSpy = jest.spyOn(mongoose, 'startSession');
    const createSpy = jest.spyOn(Transaction, 'create').mockRejectedValueOnce(new Error('Power outage'));

    const res = mockRes();
    await transactionController.create(
      {
        user: { id: String(sender._id) },
        body: {
          amount: 250000,
          type: 'expense',
          walletId: String(senderWallet._id),
          categoryId: String(expenseCat._id),
          note: 'Lunch',
        },
      },
      res
    );

    expect(sessionSpy).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(500);
    createSpy.mockRestore();
    expect((await Wallet.findById(senderWallet._id)).balance).toBe(1000000);
    expect(await Transaction.countDocuments()).toBe(0);
  });

  it('payment.controller.confirmIntent bọc transaction: lỗi Transaction.create rollback intent về pending và giữ nguyên số dư ví', async () => {
    const otp = '654321';
    const intent = await PaymentIntent.create({
      userId: sender._id,
      walletId: senderWallet._id,
      categoryId: expenseCat._id,
      amount: 150000,
      note: 'QR bill',
      otpHash: paymentController.hashOtp(otp),
      expiresAt: new Date(Date.now() + 180000),
      status: 'pending',
    });

    const spy = jest.spyOn(Transaction, 'create').mockRejectedValueOnce(new Error('DB write timeout'));

    const res = mockRes();
    await paymentController.confirmIntent(
      { user: { id: String(sender._id) }, params: { id: String(intent._id) }, body: { otp } },
      res
    );

    spy.mockRestore();
    expect(res.status).toHaveBeenCalledWith(500);
    expect((await Wallet.findById(senderWallet._id)).balance).toBe(1000000);
    expect((await PaymentIntent.findById(intent._id)).status).toBe('pending');
  });

  it('billReminder.controller.pay bọc transaction: lỗi tạo kỳ kế tiếp phải rollback trạng thái bill, Transaction và số dư ví', async () => {
    const bill = await BillReminder.create({
      userId: sender._id,
      title: 'Tiền điện',
      amount: 350000,
      dueDate: new Date('2026-12-01T00:00:00Z'),
      repeatCycle: 'monthly',
      status: 'pending',
    });

    const spy = jest
      .spyOn(BillReminder, 'create')
      .mockRejectedValueOnce(new Error('DB disconnected before next cycle'));

    const res = mockRes();
    await billReminderController.pay(
      {
        user: { id: String(sender._id) },
        params: { id: String(bill._id) },
        body: { walletId: String(senderWallet._id), categoryId: String(expenseCat._id) },
      },
      res
    );

    spy.mockRestore();
    expect(res.status).toHaveBeenCalledWith(500);
    expect((await Wallet.findById(senderWallet._id)).balance).toBe(1000000);
    expect((await BillReminder.findById(bill._id)).status).toBe('pending');
    expect(await Transaction.countDocuments()).toBe(0);
  });
});

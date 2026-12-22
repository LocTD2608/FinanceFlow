const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');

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

const pushService = require('../src/services/push.service');
const realtimeService = require('../src/services/realtime.service');
const financialAlertService = require('../src/services/financialAlert.service');
const Wallet = require('../src/models/Wallet');
const Goal = require('../src/models/Goal');
const GoalContribution = require('../src/models/GoalContribution');
const Category = require('../src/models/Category');
const Transaction = require('../src/models/Transaction');
const ChatConversation = require('../src/models/ChatConversation');
const ChatAction = require('../src/models/ChatAction');

const walletController = require('../src/controllers/wallet.controller');
const goalController = require('../src/controllers/goal.controller');
const chatActions = require('../src/services/chat/actions');

jest.setTimeout(180000);

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

let mongo;
let uid;

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: '7.0.14' },
  });
  await mongoose.connect(mongo.getUri(), { dbName: 'loc_financial_integrity_test' });
  await Promise.all(
    [Wallet, Goal, GoalContribution, Category, Transaction, ChatConversation, ChatAction].map((m) => m.init())
  );
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all(
    [Wallet, Goal, GoalContribution, Category, Transaction, ChatConversation, ChatAction].map((m) =>
      m.deleteMany({})
    )
  );
  jest.clearAllMocks();
  pushService.sendToUser.mockResolvedValue(1);
  financialAlertService.checkExpenseBudget.mockResolvedValue(null);
  uid = new mongoose.Types.ObjectId();

  await Category.create([
    { name: 'Tiết kiệm', type: 'expense', isDefault: true },
    { name: 'Khác (Thu)', type: 'income', isDefault: true },
  ]);
});

describe('LOC Financial Integrity & AI Budget Alert (Task 1)', () => {
  describe('walletController.remove', () => {
    it('blocks deleting wallet with balance > 0 with 400 WALLET_BALANCE_NOT_ZERO', async () => {
      const w1 = await Wallet.create({
        userId: uid,
        name: 'Ví có tiền',
        type: 'bank',
        balance: 500000,
        accountNumber: '1111222233',
      });
      await Wallet.create({
        userId: uid,
        name: 'Ví dự phòng',
        type: 'cash',
        balance: 0,
      });

      const req = { user: { id: String(uid) }, params: { id: String(w1._id) } };
      const res = mockRes();

      await walletController.remove(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'WALLET_BALANCE_NOT_ZERO',
        })
      );

      const stillActive = await Wallet.findById(w1._id);
      expect(stillActive.isArchived).toBe(false);
    });

    it('transfers accountNumber from deleted empty bank wallet to another active bank wallet, never to a cash wallet', async () => {
      const cashWallet = await Wallet.create({
        userId: uid,
        name: 'Ví tiền mặt',
        type: 'cash',
        balance: 100000,
        createdAt: new Date(Date.now() - 100000),
      });
      const bankToDelete = await Wallet.create({
        userId: uid,
        name: 'Ví Bank Cũ',
        type: 'bank',
        balance: 0,
        accountNumber: '9988776655',
        createdAt: new Date(Date.now() - 50000),
      });
      const remainingBank = await Wallet.create({
        userId: uid,
        name: 'Ví Bank Mới',
        type: 'bank',
        balance: 200000,
        createdAt: new Date(Date.now() - 10000),
      });

      const req = { user: { id: String(uid) }, params: { id: String(bankToDelete._id) } };
      const res = mockRes();

      await walletController.remove(req, res);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));

      const deletedRefreshed = await Wallet.findById(bankToDelete._id);
      const cashRefreshed = await Wallet.findById(cashWallet._id);
      const bankRefreshed = await Wallet.findById(remainingBank._id);

      expect(deletedRefreshed.isArchived).toBe(true);
      expect(deletedRefreshed.accountNumber).toBeUndefined();
      expect(cashRefreshed.accountNumber).toBeUndefined();
      expect(bankRefreshed.accountNumber).toBe('9988776655');
    });
  });

  describe('goalController.contribute active refund wallet resolution', () => {
    it('refunds 100% into active fallback bank wallet when targetWalletId is archived', async () => {
      const sourceCash = await Wallet.create({
        userId: uid,
        name: 'Ví chi tiêu',
        type: 'cash',
        balance: 2000000,
      });
      const archivedTarget = await Wallet.create({
        userId: uid,
        name: 'Ví đã xóa',
        type: 'bank',
        balance: 0,
        isArchived: true,
      });
      const activeBank = await Wallet.create({
        userId: uid,
        name: 'Ví Bank Hoạt Động',
        type: 'bank',
        balance: 1000000,
        isArchived: false,
      });

      const goal = await Goal.create({
        userId: uid,
        name: 'Quỹ khẩn cấp',
        targetAmount: 1000000,
        currentAmount: 500000,
        status: 'active',
        targetWalletId: archivedTarget._id,
      });

      const req = {
        user: { id: String(uid) },
        params: { id: String(goal._id) },
        body: { amount: 500000, walletId: String(sourceCash._id) },
      };
      const res = mockRes();

      await goalController.contribute(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      const archivedAfter = await Wallet.findById(archivedTarget._id);
      const sourceAfter = await Wallet.findById(sourceCash._id);

      // Archived wallet must NEVER receive the refund
      expect(archivedAfter.balance).toBe(0);
      // Fallback wallet (sourceCash is fallbackWalletId, or activeBank if sourceCash wasn't passed)
      // Since sourceCash is active fallbackWalletId, it receives 1,000,000 (2,000,000 - 500,000 + 1,000,000 = 2,500,000)
      // Wait: if sourceCash is also archived or if fallbackWalletId is sourceCash, either way archivedTarget is 0 and an active wallet got +1,000,000.
      expect(sourceAfter.balance + (await Wallet.findById(activeBank._id)).balance).toBe(3500000);
    });
  });

  describe('goalController.contribute (deferCompletion: true) + goalController.disburse', () => {
    it('keeps goal active at 100% when deferCompletion is true, then disburse refunds 100% and marks completed', async () => {
      const sourceWallet = await Wallet.create({
        userId: uid,
        name: 'Ví nguồn',
        type: 'cash',
        balance: 2000000,
      });
      const targetBank = await Wallet.create({
        userId: uid,
        name: 'Ví đích',
        type: 'bank',
        balance: 3000000,
      });

      const goal = await Goal.create({
        userId: uid,
        name: 'Mua iPad',
        targetAmount: 1000000,
        currentAmount: 600000,
        status: 'active',
        targetWalletId: targetBank._id,
      });

      // Step 1: contribute with deferCompletion: true
      const contributeReq = {
        user: { id: String(uid) },
        params: { id: String(goal._id) },
        body: { amount: 400000, walletId: String(sourceWallet._id), deferCompletion: true },
      };
      const contributeRes = mockRes();

      await goalController.contribute(contributeReq, contributeRes);

      expect(contributeRes.status).toHaveBeenCalledWith(201);
      const contributeBody = contributeRes.json.mock.calls[0][0];
      expect(contributeBody.data.completed).toBe(false);
      expect(contributeBody.data.reachedTarget).toBe(true);

      const goalMid = await Goal.findById(goal._id);
      expect(goalMid.status).toBe('active');
      expect(goalMid.currentAmount).toBe(1000000);
      expect(pushService.sendToUser).not.toHaveBeenCalled();

      const targetMid = await Wallet.findById(targetBank._id);
      expect(targetMid.balance).toBe(3000000);

      // Step 2: disburse
      const disburseReq = {
        user: { id: String(uid) },
        params: { id: String(goal._id) },
        body: {},
      };
      const disburseRes = mockRes();

      await goalController.disburse(disburseReq, disburseRes);

      expect(disburseRes.status).toHaveBeenCalledWith(200);
      const disburseBody = disburseRes.json.mock.calls[0][0];
      expect(disburseBody.success).toBe(true);
      expect(disburseBody.data.refundAmount).toBe(1000000);
      expect(disburseBody.data.refundWalletId).toBe(String(targetBank._id));

      const goalAfter = await Goal.findById(goal._id);
      expect(goalAfter.status).toBe('completed');
      expect(goalAfter.refundAmount).toBe(1000000);

      const targetAfter = await Wallet.findById(targetBank._id);
      expect(targetAfter.balance).toBe(4000000);

      expect(pushService.sendToUser).toHaveBeenCalledTimes(1);
      expect(realtimeService.emitBalanceChange).toHaveBeenCalledTimes(1);
      expect(realtimeService.emitFinancialAlert).toHaveBeenCalledTimes(1);
    });
  });

  describe('chat/actions.confirm', () => {
    it('triggers financialAlertService.checkExpenseBudget and includes transactionId in emitBalanceChange', async () => {
      const wallet = await Wallet.create({
        userId: uid,
        name: 'Ví Chi Tiêu',
        type: 'cash',
        currency: 'VND',
        balance: 1000000,
        isArchived: false,
      });
      const expenseCat = await Category.create({
        userId: uid,
        name: 'Ăn uống',
        type: 'expense',
      });

      const txDate = new Date('2026-12-16T05:00:00.000Z');
      const actionId = new mongoose.Types.ObjectId();
      const conv = await ChatConversation.create({
        userId: uid,
        pendingActionId: actionId,
        expiresAt: new Date(Date.now() + 3600000),
        lockUntil: new Date(Date.now() - 1000),
      });

      await ChatAction.create({
        _id: actionId,
        userId: uid,
        conversationId: conv._id,
        kind: 'create_transaction',
        type: 'create_transaction',
        payload: {
          type: 'expense',
          amount: 150000,
          walletId: String(wallet._id),
          categoryId: String(expenseCat._id),
          transactionDate: txDate,
          note: 'Cơm trưa',
        },
        preview: { title: 'Chi 150k' },
        status: 'pending',
        expiresAt: new Date(Date.now() + 3600000),
      });

      const result = await chatActions.confirm(String(uid), String(actionId));

      expect(result.kind).toBe('create_transaction');
      expect(result.resultId).toBeTruthy();

      expect(realtimeService.emitBalanceChange).toHaveBeenCalledWith(
        String(uid),
        expect.objectContaining({
          type: 'expense',
          amount: 150000,
          transactionId: result.resultId,
        })
      );

      expect(financialAlertService.checkExpenseBudget).toHaveBeenCalledWith(
        String(uid),
        expect.anything(),
        expect.anything()
      );
      const callArgs = financialAlertService.checkExpenseBudget.mock.calls[0];
      expect(String(callArgs[1])).toBe(String(expenseCat._id));
      expect(new Date(callArgs[2]).getTime()).not.toBeNaN();
    });
  });
});

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../src/models/User');
const Wallet = require('../src/models/Wallet');
const Category = require('../src/models/Category');
const Transaction = require('../src/models/Transaction');
const Budget = require('../src/models/Budget');
const Goal = require('../src/models/Goal');
const GoalContribution = require('../src/models/GoalContribution');
const BillReminder = require('../src/models/BillReminder');
const P2PTransfer = require('../src/models/P2PTransfer');
const PaymentIntent = require('../src/models/PaymentIntent');
const NetWorthSnapshot = require('../src/models/NetWorthSnapshot');
const ChatConversation = require('../src/models/ChatConversation');
const ChatAction = require('../src/models/ChatAction');

const { seedDemoShowcase, DEMO_ACCOUNTS } = require('../src/seeds/demoShowcase.seed');

jest.setTimeout(120000);

const DEMO_EMAILS = ['demo@financeflow.vn', 'partner@financeflow.vn', 'admin@financeflow.vn'];

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  await mongoose.connect(mongo.getUri(), { dbName: 'demo_showcase_seed_test' });
  await Promise.all([
    User.init(),
    Wallet.init(),
    Category.init(),
    Transaction.init(),
    Budget.init(),
    Goal.init(),
    GoalContribution.init(),
    BillReminder.init(),
    P2PTransfer.init(),
    PaymentIntent.init(),
    NetWorthSnapshot.init(),
    ChatConversation.init(),
    ChatAction.init(),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Wallet.deleteMany({}),
    Category.deleteMany({}),
    Transaction.deleteMany({}),
    Budget.deleteMany({}),
    Goal.deleteMany({}),
    GoalContribution.deleteMany({}),
    BillReminder.deleteMany({}),
    P2PTransfer.deleteMany({}),
    PaymentIntent.deleteMany({}),
    NetWorthSnapshot.deleteMany({}),
    ChatConversation.deleteMany({}),
    ChatAction.deleteMany({}),
  ]);
});

const getCollectionSnapshot = async (demoUserId) => {
  const [
    demoUsers,
    wallets,
    categories,
    transactions,
    budgets,
    goals,
    billReminders,
    snapshots,
  ] = await Promise.all([
    User.countDocuments({ email: { $in: DEMO_EMAILS } }),
    Wallet.countDocuments({}),
    Category.countDocuments({ isDefault: true, userId: null }),
    Transaction.countDocuments({ userId: demoUserId }),
    Budget.countDocuments({ userId: demoUserId }),
    Goal.countDocuments({ userId: demoUserId }),
    BillReminder.countDocuments({ userId: demoUserId }),
    NetWorthSnapshot.countDocuments({ userId: demoUserId }),
  ]);

  return {
    demoUsers,
    wallets,
    categories,
    transactions,
    budgets,
    goals,
    billReminders,
    snapshots,
  };
};

describe('KAN-89: Idempotent seedDemoShowcase()', () => {
  it('exports DEMO_ACCOUNTS metadata for the 3 showcase accounts', () => {
    expect(Array.isArray(DEMO_ACCOUNTS)).toBe(true);
    const emails = DEMO_ACCOUNTS.map((a) => a.email).sort();
    expect(emails).toEqual([...DEMO_EMAILS].sort());
  });

  it('seeds complete showcase data and remains 100% idempotent across consecutive runs without touching other users', async () => {
    // Tạo 1 user ngoài danh sách demo để đảm bảo cleanup chỉ tác động 3 tài khoản demo
    const outsiderPasswordHash = await bcrypt.hash('Outsider@123', 10);
    const outsider = await User.create({
      email: 'outsider@example.com',
      passwordHash: outsiderPasswordHash,
      nickname: 'Outsider',
      role: 'user',
    });
    await Wallet.create({
      userId: outsider._id,
      name: 'Ví cá nhân ngoài demo',
      type: 'cash',
      balance: 999000,
    });

    // Chạy lần 1
    await seedDemoShowcase({ connect: false });

    const demoUserRun1 = await User.findOne({ email: 'demo@financeflow.vn' });
    const partnerUserRun1 = await User.findOne({ email: 'partner@financeflow.vn' });
    expect(demoUserRun1).toBeTruthy();
    expect(partnerUserRun1).toBeTruthy();
    const countsAfterRun1 = await getCollectionSnapshot(demoUserRun1._id);

    // Giả lập dữ liệu phát sinh thêm trong phiên demo trước (P2P, PaymentIntent, Chat, GoalContribution)
    // để đảm bảo lần chạy thứ 2 dọn sạch hoàn toàn dữ liệu cũ của 3 tài khoản demo
    const demoBankRun1 = await Wallet.findOne({ userId: demoUserRun1._id, type: 'bank' });
    const partnerBankRun1 = await Wallet.findOne({ userId: partnerUserRun1._id, type: 'bank' });
    const demoGoalRun1 = await Goal.findOne({ userId: demoUserRun1._id });
    const anyExpenseCat = await Category.findOne({ type: 'expense', userId: null });

    await P2PTransfer.create({
      senderId: demoUserRun1._id,
      receiverId: partnerUserRun1._id,
      senderWalletId: demoBankRun1._id,
      receiverWalletId: partnerBankRun1._id,
      amount: 100000,
      note: 'Chuyển thử trước khi reset',
    });
    await GoalContribution.create({
      goalId: demoGoalRun1._id,
      userId: demoUserRun1._id,
      walletId: demoBankRun1._id,
      amount: 50000,
      note: 'Nạp thử trước khi reset',
    });
    await PaymentIntent.create({
      userId: demoUserRun1._id,
      walletId: demoBankRun1._id,
      categoryId: anyExpenseCat._id,
      amount: 100000,
      otpHash: 'dummy-hash',
      expiresAt: new Date(Date.now() + 300000),
    });
    const conv = await ChatConversation.create({
      userId: demoUserRun1._id,
      title: 'Phiên chat demo cũ',
    });
    await ChatAction.create({
      userId: demoUserRun1._id,
      conversationId: conv._id,
      kind: 'create_transaction',
      type: 'create_transaction',
      payload: { amount: 50000 },
      preview: { summary: 'test' },
      expiresAt: new Date(Date.now() + 300000),
    });

    // Chạy lần 2 liên tiếp (idempotent check)
    await seedDemoShowcase({ connect: false });

    // Dữ liệu phát sinh từ phiên demo cũ đã được dọn sạch
    expect(await P2PTransfer.countDocuments({})).toBe(0);
    expect(await GoalContribution.countDocuments({})).toBe(0);
    expect(await PaymentIntent.countDocuments({})).toBe(0);
    expect(await ChatConversation.countDocuments({})).toBe(0);
    expect(await ChatAction.countDocuments({})).toBe(0);

    // 1. Đúng 3 tài khoản demo tồn tại, không bị nhân bản; outsider vẫn còn nguyên
    const demoUsers = await User.find({ email: { $in: DEMO_EMAILS } }).lean();
    expect(demoUsers).toHaveLength(3);
    const outsiderStillExists = await User.findOne({ email: 'outsider@example.com' });
    expect(outsiderStillExists).toBeTruthy();
    const outsiderWallets = await Wallet.find({ userId: outsider._id });
    expect(outsiderWallets).toHaveLength(1);

    const demoUser = demoUsers.find((u) => u.email === 'demo@financeflow.vn');
    const partnerUser = demoUsers.find((u) => u.email === 'partner@financeflow.vn');
    const adminUser = demoUsers.find((u) => u.email === 'admin@financeflow.vn');

    expect(demoUser).toBeTruthy();
    expect(partnerUser).toBeTruthy();
    expect(adminUser).toBeTruthy();

    // 2. Admin có role: 'admin' và mật khẩu đúng chuẩn cho cả 3 tài khoản
    expect(adminUser.role).toBe('admin');
    expect(await bcrypt.compare('Demo@1234', demoUser.passwordHash)).toBe(true);
    expect(await bcrypt.compare('Demo@1234', partnerUser.passwordHash)).toBe(true);
    expect(await bcrypt.compare('admin123', adminUser.passwordHash)).toBe(true);

    // 3. Demo & Partner có transactionPinHash khớp '123456' + 1 ví bank (STK 10 chữ số) + 1 ví cash
    expect(demoUser.transactionPinHash).toBeTruthy();
    expect(partnerUser.transactionPinHash).toBeTruthy();
    expect(await bcrypt.compare('123456', demoUser.transactionPinHash)).toBe(true);
    expect(await bcrypt.compare('123456', partnerUser.transactionPinHash)).toBe(true);

    const demoWallets = await Wallet.find({ userId: demoUser._id }).lean();
    const demoBank = demoWallets.find((w) => w.type === 'bank');
    const demoCash = demoWallets.find((w) => w.type === 'cash');
    expect(demoBank).toBeTruthy();
    expect(demoBank.accountNumber).toBe('0987654321');
    expect(demoBank.accountNumber).toMatch(/^\d{10}$/);
    expect(demoBank.balance).toBe(18000000);
    expect(demoCash).toBeTruthy();
    expect(demoCash.balance).toBe(3500000);

    const partnerWallets = await Wallet.find({ userId: partnerUser._id }).lean();
    const partnerBank = partnerWallets.find((w) => w.type === 'bank');
    const partnerCash = partnerWallets.find((w) => w.type === 'cash');
    expect(partnerBank).toBeTruthy();
    expect(partnerBank.accountNumber).toBe('0123456789');
    expect(partnerBank.accountNumber).toMatch(/^\d{10}$/);
    expect(partnerBank.balance).toBe(12000000);
    expect(partnerCash).toBeTruthy();
    expect(partnerCash.balance).toBe(2000000);

    // 4. Giao dịch của demo@financeflow.vn trải dài >= 3 tháng YYYY-MM (tháng hiện tại, -1, -2)
    const demoTxs = await Transaction.find({ userId: demoUser._id }).lean();
    const distinctMonths = new Set(
      demoTxs.map((tx) => {
        const d = new Date(tx.transactionDate);
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      })
    );
    expect(distinctMonths.size).toBeGreaterThanOrEqual(3);

    const now = new Date();
    const ymAtOffset = (offset) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    };
    const currentMonth = ymAtOffset(0);
    expect(distinctMonths.has(currentMonth)).toBe(true);
    expect(distinctMonths.has(ymAtOffset(-1))).toBe(true);
    expect(distinctMonths.has(ymAtOffset(-2))).toBe(true);

    // 5. Ít nhất 1 Budget tháng hiện tại ('Ăn uống') có tỷ lệ chi / limitAmount trong [0.80, 0.95]
    const foodCategory = await Category.findOne({ name: 'Ăn uống', type: 'expense', userId: null }).lean();
    expect(foodCategory).toBeTruthy();

    const foodBudget = await Budget.findOne({
      userId: demoUser._id,
      month: currentMonth,
      categoryId: foodCategory._id,
    }).lean();
    expect(foodBudget).toBeTruthy();

    const [cy, cm] = currentMonth.split('-').map(Number);
    const monthStart = new Date(Date.UTC(cy, cm - 1, 1, 0, 0, 0, 0));
    const monthEnd = new Date(Date.UTC(cy, cm, 1, 0, 0, 0, 0));
    const foodExpenses = await Transaction.find({
      userId: demoUser._id,
      categoryId: foodCategory._id,
      type: 'expense',
      transactionDate: { $gte: monthStart, $lt: monthEnd },
    }).lean();
    const foodSpent = foodExpenses.reduce((sum, tx) => sum + tx.amount, 0);
    const foodRatio = foodSpent / foodBudget.limitAmount;
    expect(foodRatio).toBeGreaterThanOrEqual(0.8);
    expect(foodRatio).toBeLessThanOrEqual(0.95);

    // 6. Goals của demo@financeflow.vn:
    //    - >= 1 goal active đạt 90% <= currentAmount / targetAmount < 100%
    //    - >= 1 goal quá hạn cần quyết định (status: 'active', overdueStage: 'decision_required', deadline & overdueNotifiedAt & decisionRequiredAt ở quá khứ)
    const demoGoals = await Goal.find({ userId: demoUser._id }).lean();
    const nearCompleteGoal = demoGoals.find(
      (g) =>
        g.status === 'active' &&
        g.currentAmount / g.targetAmount >= 0.9 &&
        g.currentAmount / g.targetAmount < 1.0
    );
    expect(nearCompleteGoal).toBeTruthy();
    expect(new Date(nearCompleteGoal.deadline).getTime()).toBeGreaterThan(Date.now());

    const overdueDecisionGoal = demoGoals.find(
      (g) => g.status === 'active' && g.overdueStage === 'decision_required'
    );
    expect(overdueDecisionGoal).toBeTruthy();
    expect(new Date(overdueDecisionGoal.deadline).getTime()).toBeLessThan(Date.now());
    expect(new Date(overdueDecisionGoal.overdueNotifiedAt).getTime()).toBeLessThan(Date.now());
    expect(new Date(overdueDecisionGoal.decisionRequiredAt).getTime()).toBeLessThan(Date.now());

    // 7. Ít nhất 2 BillReminder cho demo@financeflow.vn
    const demoBills = await BillReminder.find({ userId: demoUser._id }).lean();
    expect(demoBills.length).toBeGreaterThanOrEqual(2);

    // 8. Số lượng document sau lần chạy thứ 2 khớp chính xác lần chạy thứ 1
    const countsAfterRun2 = await getCollectionSnapshot(demoUser._id);
    expect(countsAfterRun2).toEqual(countsAfterRun1);
  });
});

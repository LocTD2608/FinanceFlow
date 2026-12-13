/**
 * Idempotent Demo Showcase Seed Script (KAN-89)
 *
 * Chạy trực tiếp: npm run seed:demo (từ thư mục server/)
 * Hoặc import trong test: const { seedDemoShowcase, DEMO_ACCOUNTS } = require('../src/seeds/demoShowcase.seed');
 *
 * An toàn: Chỉ dọn dẹp và tạo lại dữ liệu thuộc đúng 3 tài khoản demo,
 * tuyệt đối không ảnh hưởng dữ liệu của các người dùng khác trong DB.
 */

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const Category = require('../models/Category');
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const Goal = require('../models/Goal');
const GoalContribution = require('../models/GoalContribution');
const BillReminder = require('../models/BillReminder');
const P2PTransfer = require('../models/P2PTransfer');
const PaymentIntent = require('../models/PaymentIntent');
const NetWorthSnapshot = require('../models/NetWorthSnapshot');
const ChatConversation = require('../models/ChatConversation');
const ChatAction = require('../models/ChatAction');

const DEFAULT_CATEGORIES = require('./categories.seed');

const DEMO_ACCOUNTS = [
  {
    email: 'demo@financeflow.vn',
    password: process.env.DEMO_USER_PASSWORD || 'Demo@1234',
    pin: '123456',
    role: 'user',
    nickname: 'Nguyễn Minh Quân',
    username: 'Nguyễn Minh Quân',
    phone: '0901234567',
    bankName: 'MB Bank',
    bankAccountNumber: '0987654321',
    bankBalance: 18000000,
    cashBalance: 3500000,
  },
  {
    email: 'partner@financeflow.vn',
    password: process.env.DEMO_PARTNER_PASSWORD || 'Demo@1234',
    pin: '123456',
    role: 'user',
    nickname: 'Trần Thu Hà',
    username: 'Trần Thu Hà',
    phone: '0912345678',
    bankName: 'Techcombank',
    bankAccountNumber: '0123456789',
    bankBalance: 12000000,
    cashBalance: 2000000,
  },
  {
    email: 'admin@financeflow.vn',
    password: process.env.DEMO_ADMIN_PASSWORD || 'admin123',
    pin: null,
    role: 'admin',
    nickname: 'Admin',
    username: 'Admin FinanceFlow',
    phone: '0988888888',
    bankName: null,
    bankAccountNumber: null,
    bankBalance: 0,
    cashBalance: 0,
  },
];

const DEMO_EMAILS = DEMO_ACCOUNTS.map((acc) => acc.email);

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Tạo đối tượng thông tin tháng theo offset UTC (0 = tháng hiện tại, -1 = tháng trước, -2 = 2 tháng trước).
 */
function getMonthInfo(now, monthOffset) {
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthOffset, 1));
  const year = base.getUTCFullYear();
  const monthIndex = base.getUTCMonth();
  const ym = `${year}-${pad2(monthIndex + 1)}`;
  return { year, monthIndex, ym };
}

/**
 * Tạo ngày giao dịch nằm chắc chắn trong đúng tháng YYYY-MM (cả UTC lẫn UTC+7).
 * Với tháng hiện tại, clamp ngày <= ngày hiện tại để không tạo giao dịch tương lai.
 */
function buildTxDate(now, monthOffset, preferredDay, hourUtc = 5) {
  const { year, monthIndex } = getMonthInfo(now, monthOffset);
  const maxDay = monthOffset === 0 ? Math.max(1, now.getUTCDate()) : 28;
  const safeDay = Math.min(preferredDay, maxDay);
  return new Date(Date.UTC(year, monthIndex, safeDay, hourUtc, 0, 0, 0));
}

function daysOffset(now, days) {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * Đảm bảo toàn bộ danh mục mặc định đều tồn tại (idempotent upsert, không xóa danh mục hiện có).
 */
async function ensureDefaultCategories() {
  const categoryMap = {};
  for (const cat of DEFAULT_CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { userId: null, name: cat.name, type: cat.type },
      {
        $setOnInsert: {
          userId: null,
          name: cat.name,
          type: cat.type,
          icon: cat.icon,
          color: cat.color,
          isDefault: true,
          isDeleted: false,
          deletedAt: null,
        },
      },
      { upsert: true, new: true }
    );
    categoryMap[cat.name] = doc._id;
  }
  return categoryMap;
}

/**
 * Xóa sạch dữ liệu cũ chỉ thuộc 3 tài khoản demo.
 */
async function cleanupDemoUsers() {
  const existingUsers = await User.find({ email: { $in: DEMO_EMAILS } }).select('_id').lean();
  if (existingUsers.length === 0) {
    return 0;
  }

  const demoUserIds = existingUsers.map((u) => u._id);

  await Promise.all([
    Wallet.deleteMany({ userId: { $in: demoUserIds } }),
    Transaction.deleteMany({ userId: { $in: demoUserIds } }),
    Budget.deleteMany({ userId: { $in: demoUserIds } }),
    Goal.deleteMany({ userId: { $in: demoUserIds } }),
    GoalContribution.deleteMany({ userId: { $in: demoUserIds } }),
    BillReminder.deleteMany({ userId: { $in: demoUserIds } }),
    P2PTransfer.deleteMany({
      $or: [{ senderId: { $in: demoUserIds } }, { receiverId: { $in: demoUserIds } }],
    }),
    PaymentIntent.deleteMany({ userId: { $in: demoUserIds } }),
    NetWorthSnapshot.deleteMany({ userId: { $in: demoUserIds } }),
    ChatConversation.deleteMany({ userId: { $in: demoUserIds } }),
    ChatAction.deleteMany({ userId: { $in: demoUserIds } }),
    User.deleteMany({ _id: { $in: demoUserIds } }),
  ]);

  return demoUserIds.length;
}

/**
 * Seed dữ liệu trình diễn hoàn chỉnh, idempotent cho 3 tài khoản showcase.
 * @param {{ connect?: boolean }} options
 */
async function seedDemoShowcase({ connect = true } = {}) {
  let didConnect = false;

  if (connect && mongoose.connection.readyState === 0) {
    require('dotenv').config();
    const connectDB = require('../config/db');
    await connectDB();
    didConnect = true;
  }

  try {
    const now = new Date();
    const m0 = getMonthInfo(now, 0);
    const m1 = getMonthInfo(now, -1);
    const m2 = getMonthInfo(now, -2);

    // 1. Đảm bảo danh mục mặc định
    const categoryMap = await ensureDefaultCategories();

    // 2. Dọn sạch dữ liệu cũ của riêng 3 tài khoản demo
    await cleanupDemoUsers();

    // 3. Tạo 3 tài khoản demo
    const demoMeta = DEMO_ACCOUNTS.find((a) => a.email === 'demo@financeflow.vn');
    const partnerMeta = DEMO_ACCOUNTS.find((a) => a.email === 'partner@financeflow.vn');
    const adminMeta = DEMO_ACCOUNTS.find((a) => a.email === 'admin@financeflow.vn');

    const [demoPasswordHash, partnerPasswordHash, adminPasswordHash, sharedPinHash] =
      await Promise.all([
        bcrypt.hash(demoMeta.password, 10),
        bcrypt.hash(partnerMeta.password, 10),
        bcrypt.hash(adminMeta.password, 10),
        bcrypt.hash(demoMeta.pin, 10),
      ]);

    const [demoUser, partnerUser, adminUser] = await User.create([
      {
        email: demoMeta.email,
        passwordHash: demoPasswordHash,
        authProvider: 'local',
        nickname: demoMeta.nickname,
        username: demoMeta.username,
        phone: demoMeta.phone,
        role: 'user',
        status: 'active',
        baseCurrency: 'VND',
        startOfWeek: 'monday',
        salaryDay: 5,
        theme: 'dark',
        transactionPinHash: sharedPinHash,
        failedPinAttempts: 0,
        pinLockedUntil: null,
        biometricEnabled: false,
      },
      {
        email: partnerMeta.email,
        passwordHash: partnerPasswordHash,
        authProvider: 'local',
        nickname: partnerMeta.nickname,
        username: partnerMeta.username,
        phone: partnerMeta.phone,
        role: 'user',
        status: 'active',
        baseCurrency: 'VND',
        startOfWeek: 'monday',
        salaryDay: 5,
        theme: 'dark',
        transactionPinHash: sharedPinHash,
        failedPinAttempts: 0,
        pinLockedUntil: null,
        biometricEnabled: false,
      },
      {
        email: adminMeta.email,
        passwordHash: adminPasswordHash,
        authProvider: 'local',
        nickname: adminMeta.nickname,
        username: adminMeta.username,
        phone: adminMeta.phone,
        role: 'admin',
        status: 'active',
        baseCurrency: 'VND',
        startOfWeek: 'monday',
        salaryDay: 5,
        theme: 'dark',
      },
    ]);

    // 4. Tạo ví (bank có STK 10 số + cash không đặt accountNumber)
    const [demoBankWallet, demoCashWallet, partnerBankWallet, partnerCashWallet] =
      await Wallet.create([
        {
          userId: demoUser._id,
          name: 'Tài khoản MB Bank',
          type: 'bank',
          balance: demoMeta.bankBalance,
          currency: 'VND',
          accountNumber: demoMeta.bankAccountNumber,
          bankName: demoMeta.bankName,
          isExcludedFromNetWorth: false,
          isArchived: false,
        },
        {
          userId: demoUser._id,
          name: 'Ví tiền mặt',
          type: 'cash',
          balance: demoMeta.cashBalance,
          currency: 'VND',
          isExcludedFromNetWorth: false,
          isArchived: false,
        },
        {
          userId: partnerUser._id,
          name: 'Tài khoản Techcombank',
          type: 'bank',
          balance: partnerMeta.bankBalance,
          currency: 'VND',
          accountNumber: partnerMeta.bankAccountNumber,
          bankName: partnerMeta.bankName,
          isExcludedFromNetWorth: false,
          isArchived: false,
        },
        {
          userId: partnerUser._id,
          name: 'Ví tiền mặt',
          type: 'cash',
          balance: partnerMeta.cashBalance,
          currency: 'VND',
          isExcludedFromNetWorth: false,
          isArchived: false,
        },
      ]);

    // 5. Tạo giao dịch trải dài 3 tháng (tháng hiện tại, -1, -2) cho demo@financeflow.vn
    // Lưu ý: Tổng chi 'Ăn uống' tháng hiện tại = 850k + 650k + 550k + 500k = 2,550,000 VND
    // So với ngân sách 3,000,000 VND => 85% (đạt ngưỡng cảnh báo 80%–95%)
    const demoTxSpecs = [
      // --- Tháng hiện tại (offset 0) ---
      {
        offset: 0,
        day: 1,
        hour: 3,
        type: 'income',
        category: 'Lương',
        amount: 20000000,
        wallet: demoBankWallet._id,
        note: `Lương tháng ${m0.ym}`,
      },
      {
        offset: 0,
        day: 5,
        hour: 4,
        type: 'income',
        category: 'Công việc phụ',
        amount: 2500000,
        wallet: demoBankWallet._id,
        note: 'Thu nhập dự án freelance',
      },
      {
        offset: 0,
        day: 2,
        hour: 5,
        type: 'expense',
        category: 'Ăn uống',
        amount: 850000,
        wallet: demoCashWallet._id,
        note: 'Siêu thị thực phẩm tuần 1',
      },
      {
        offset: 0,
        day: 4,
        hour: 6,
        type: 'expense',
        category: 'Ăn uống',
        amount: 650000,
        wallet: demoBankWallet._id,
        note: 'Lẩu cuối tuần cùng bạn bè',
      },
      {
        offset: 0,
        day: 7,
        hour: 5,
        type: 'expense',
        category: 'Ăn uống',
        amount: 550000,
        wallet: demoCashWallet._id,
        note: 'Cơm văn phòng & cà phê',
      },
      {
        offset: 0,
        day: 10,
        hour: 6,
        type: 'expense',
        category: 'Ăn uống',
        amount: 500000,
        wallet: demoCashWallet._id,
        note: 'Đặt đồ ăn & siêu thị tuần 2',
      },
      {
        offset: 0,
        day: 3,
        hour: 5,
        type: 'expense',
        category: 'Nhà ở',
        amount: 4500000,
        wallet: demoBankWallet._id,
        note: `Tiền thuê căn hộ ${m0.ym}`,
      },
      {
        offset: 0,
        day: 6,
        hour: 5,
        type: 'expense',
        category: 'Đi lại',
        amount: 600000,
        wallet: demoCashWallet._id,
        note: 'Đổ xăng & phí gửi xe tháng',
      },
      {
        offset: 0,
        day: 8,
        hour: 5,
        type: 'expense',
        category: 'Hóa đơn & Tiện ích',
        amount: 750000,
        wallet: demoBankWallet._id,
        note: 'Tiền điện, nước & Internet',
      },
      {
        offset: 0,
        day: 9,
        hour: 6,
        type: 'expense',
        category: 'Mua sắm',
        amount: 1100000,
        wallet: demoBankWallet._id,
        note: 'Mua đồ gia dụng',
      },
      {
        offset: 0,
        day: 11,
        hour: 7,
        type: 'expense',
        category: 'Giải trí',
        amount: 350000,
        wallet: demoCashWallet._id,
        note: 'Xem phim & nghe nhạc',
      },

      // --- Tháng trước (offset -1) ---
      {
        offset: -1,
        day: 5,
        hour: 4,
        type: 'income',
        category: 'Lương',
        amount: 20000000,
        wallet: demoBankWallet._id,
        note: `Lương tháng ${m1.ym}`,
      },
      {
        offset: -1,
        day: 15,
        hour: 5,
        type: 'income',
        category: 'Thưởng',
        amount: 3000000,
        wallet: demoBankWallet._id,
        note: 'Thưởng hiệu suất công việc',
      },
      {
        offset: -1,
        day: 6,
        hour: 5,
        type: 'expense',
        category: 'Nhà ở',
        amount: 4500000,
        wallet: demoBankWallet._id,
        note: `Tiền thuê căn hộ ${m1.ym}`,
      },
      {
        offset: -1,
        day: 9,
        hour: 5,
        type: 'expense',
        category: 'Ăn uống',
        amount: 1400000,
        wallet: demoCashWallet._id,
        note: 'Chi phí ăn uống nửa đầu tháng',
      },
      {
        offset: -1,
        day: 21,
        hour: 5,
        type: 'expense',
        category: 'Ăn uống',
        amount: 1300000,
        wallet: demoCashWallet._id,
        note: 'Chi phí ăn uống nửa cuối tháng',
      },
      {
        offset: -1,
        day: 12,
        hour: 5,
        type: 'expense',
        category: 'Đi lại',
        amount: 700000,
        wallet: demoCashWallet._id,
        note: 'Xăng xe & bảo dưỡng định kỳ',
      },
      {
        offset: -1,
        day: 14,
        hour: 5,
        type: 'expense',
        category: 'Hóa đơn & Tiện ích',
        amount: 800000,
        wallet: demoBankWallet._id,
        note: `Hóa đơn tiện ích ${m1.ym}`,
      },
      {
        offset: -1,
        day: 18,
        hour: 5,
        type: 'expense',
        category: 'Mua sắm',
        amount: 1600000,
        wallet: demoBankWallet._id,
        note: 'Mua phụ kiện công nghệ',
      },
      {
        offset: -1,
        day: 24,
        hour: 5,
        type: 'expense',
        category: 'Sức khỏe & Y tế',
        amount: 450000,
        wallet: demoCashWallet._id,
        note: 'Khám sức khỏe & vitamin',
      },

      // --- 2 tháng trước (offset -2) ---
      {
        offset: -2,
        day: 5,
        hour: 4,
        type: 'income',
        category: 'Lương',
        amount: 19500000,
        wallet: demoBankWallet._id,
        note: `Lương tháng ${m2.ym}`,
      },
      {
        offset: -2,
        day: 16,
        hour: 5,
        type: 'income',
        category: 'Đầu tư',
        amount: 1500000,
        wallet: demoBankWallet._id,
        note: 'Cổ tức quỹ ETF định kỳ',
      },
      {
        offset: -2,
        day: 6,
        hour: 5,
        type: 'expense',
        category: 'Nhà ở',
        amount: 4500000,
        wallet: demoBankWallet._id,
        note: `Tiền thuê căn hộ ${m2.ym}`,
      },
      {
        offset: -2,
        day: 10,
        hour: 5,
        type: 'expense',
        category: 'Ăn uống',
        amount: 1250000,
        wallet: demoCashWallet._id,
        note: 'Chi phí ăn uống đầu tháng',
      },
      {
        offset: -2,
        day: 22,
        hour: 5,
        type: 'expense',
        category: 'Ăn uống',
        amount: 1150000,
        wallet: demoCashWallet._id,
        note: 'Chi phí ăn uống cuối tháng',
      },
      {
        offset: -2,
        day: 11,
        hour: 5,
        type: 'expense',
        category: 'Đi lại',
        amount: 650000,
        wallet: demoCashWallet._id,
        note: 'Xăng xe & di chuyển công tác',
      },
      {
        offset: -2,
        day: 14,
        hour: 5,
        type: 'expense',
        category: 'Hóa đơn & Tiện ích',
        amount: 720000,
        wallet: demoBankWallet._id,
        note: `Hóa đơn tiện ích ${m2.ym}`,
      },
      {
        offset: -2,
        day: 19,
        hour: 5,
        type: 'expense',
        category: 'Giáo dục',
        amount: 1200000,
        wallet: demoBankWallet._id,
        note: 'Khóa học chuyên sâu tài chính cá nhân',
      },
      {
        offset: -2,
        day: 25,
        hour: 5,
        type: 'expense',
        category: 'Du lịch',
        amount: 2200000,
        wallet: demoBankWallet._id,
        note: 'Du lịch cuối tuần cùng gia đình',
      },
    ];

    const demoTxDocs = demoTxSpecs.map((spec) => ({
      userId: demoUser._id,
      walletId: spec.wallet,
      categoryId: categoryMap[spec.category],
      amount: spec.amount,
      type: spec.type,
      source: 'manual',
      transactionDate: buildTxDate(now, spec.offset, spec.day, spec.hour),
      note: spec.note,
    }));

    // Giao dịch mẫu cho partner@financeflow.vn
    const partnerTxDocs = [
      {
        userId: partnerUser._id,
        walletId: partnerBankWallet._id,
        categoryId: categoryMap['Lương'],
        amount: 16000000,
        type: 'income',
        source: 'manual',
        transactionDate: buildTxDate(now, 0, 1, 3),
        note: `Lương tháng ${m0.ym}`,
      },
      {
        userId: partnerUser._id,
        walletId: partnerCashWallet._id,
        categoryId: categoryMap['Ăn uống'],
        amount: 320000,
        type: 'expense',
        source: 'manual',
        transactionDate: buildTxDate(now, 0, 2, 5),
        note: 'Cà phê và ăn tối',
      },
    ];

    await Transaction.insertMany([...demoTxDocs, ...partnerTxDocs]);

    // 6. Tạo ngân sách tháng hiện tại cho demo@financeflow.vn
    await Budget.insertMany([
      {
        userId: demoUser._id,
        categoryId: categoryMap['Ăn uống'],
        limitAmount: 3000000,
        month: m0.ym,
        period: 'monthly',
        alertThreshold50: true,
        alertThreshold80: true,
        alertThreshold100: true,
        notifiedThresholds: [50, 80],
      },
      {
        userId: demoUser._id,
        categoryId: categoryMap['Đi lại'],
        limitAmount: 1200000,
        month: m0.ym,
        period: 'monthly',
        alertThreshold50: true,
        alertThreshold80: true,
        alertThreshold100: true,
        notifiedThresholds: [50],
      },
      {
        userId: demoUser._id,
        categoryId: categoryMap['Mua sắm'],
        limitAmount: 2000000,
        month: m0.ym,
        period: 'monthly',
        alertThreshold50: true,
        alertThreshold80: true,
        alertThreshold100: true,
        notifiedThresholds: [50],
      },
    ]);

    // 7. Tạo mục tiêu tiết kiệm cho demo@financeflow.vn
    //    - 1 mục tiêu đạt 95% (9,500,000 / 10,000,000) sẵn sàng demo nạp nốt 500k -> hoàn thành 100%
    //    - 1 mục tiêu quá hạn ở trạng thái overdueStage: 'decision_required' sẵn sàng demo gia hạn/đóng hoàn 100%
    //    - 1 mục tiêu dài hạn đang tích lũy
    await Goal.insertMany([
      {
        userId: demoUser._id,
        name: 'Mua MacBook Pro M4',
        targetAmount: 10000000,
        currentAmount: 9500000,
        deadline: daysOffset(now, 30),
        icon: 'laptop',
        color: '#10B981',
        status: 'active',
        overdueStage: 'none',
        targetWalletId: demoBankWallet._id,
      },
      {
        userId: demoUser._id,
        name: 'Quỹ du lịch Đà Lạt',
        targetAmount: 6000000,
        currentAmount: 3200000,
        deadline: daysOffset(now, -4),
        icon: 'plane',
        color: '#F59E0B',
        status: 'active',
        overdueStage: 'decision_required',
        overdueNotifiedAt: daysOffset(now, -3),
        decisionRequiredAt: daysOffset(now, -2),
        notifiedStages: ['d-7', 'd-3', 'd0'],
        targetWalletId: demoBankWallet._id,
      },
      {
        userId: demoUser._id,
        name: 'Quỹ dự phòng 6 tháng',
        targetAmount: 50000000,
        currentAmount: 15000000,
        deadline: daysOffset(now, 180),
        icon: 'shield',
        color: '#3B82F6',
        status: 'active',
        overdueStage: 'none',
        targetWalletId: demoBankWallet._id,
      },
    ]);

    // 8. Tạo nhắc hóa đơn định kỳ cho demo@financeflow.vn
    await BillReminder.insertMany([
      {
        userId: demoUser._id,
        title: 'Tiền thuê căn hộ',
        amount: 4500000,
        dueDate: daysOffset(now, 3),
        repeatCycle: 'monthly',
        status: 'pending',
      },
      {
        userId: demoUser._id,
        title: 'Tiền điện sinh hoạt',
        amount: 520000,
        dueDate: daysOffset(now, 7),
        repeatCycle: 'monthly',
        status: 'pending',
      },
      {
        userId: demoUser._id,
        title: 'Internet Fiber & Truyền hình',
        amount: 250000,
        dueDate: daysOffset(now, 12),
        repeatCycle: 'monthly',
        status: 'pending',
      },
    ]);

    // 9. Tạo lịch sử Net Worth Snapshot 3 tháng cho demo@financeflow.vn
    await NetWorthSnapshot.insertMany([
      {
        userId: demoUser._id,
        month: m2.ym,
        totalAssets: 16500000,
        totalLiabilities: 0,
        netWorth: 16500000,
        calculatedAt: buildTxDate(now, -2, 28, 12),
      },
      {
        userId: demoUser._id,
        month: m1.ym,
        totalAssets: 19200000,
        totalLiabilities: 0,
        netWorth: 19200000,
        calculatedAt: buildTxDate(now, -1, 28, 12),
      },
      {
        userId: demoUser._id,
        month: m0.ym,
        totalAssets: demoMeta.bankBalance + demoMeta.cashBalance,
        totalLiabilities: 0,
        netWorth: demoMeta.bankBalance + demoMeta.cashBalance,
        calculatedAt: now,
      },
    ]);

    return {
      users: {
        demo: demoUser._id,
        partner: partnerUser._id,
        admin: adminUser._id,
      },
      months: [m2.ym, m1.ym, m0.ym],
    };
  } finally {
    if (didConnect) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  (async () => {
    require('dotenv').config();
    const connectDB = require('../config/db');
    try {
      await connectDB();
      await seedDemoShowcase({ connect: false });
      console.log('✅ Seed demo showcase hoàn tất (idempotent)!');
      console.log('   - demo@financeflow.vn / Demo@1234 (PIN: 123456, MB Bank: 0987654321)');
      console.log('   - partner@financeflow.vn / Demo@1234 (PIN: 123456, Techcombank: 0123456789)');
      console.log('   - admin@financeflow.vn / admin123 (role: admin)');
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('❌ Seed demo showcase thất bại:', err);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = {
  seedDemoShowcase,
  DEMO_ACCOUNTS,
};

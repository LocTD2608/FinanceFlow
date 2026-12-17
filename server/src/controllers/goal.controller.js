const mongoose = require('mongoose');
const Goal = require('../models/Goal');
const GoalContribution = require('../models/GoalContribution');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const dbTx = require('../utils/dbTransaction');
const runInTransaction = dbTx.runInTransaction;
const sessionOpts =
  dbTx.sessionOpts || ((session, extra = {}) => (session ? { ...extra, session } : { ...extra }));
const withSession =
  dbTx.withSession ||
  ((query, session) =>
    session && query && typeof query.session === 'function' ? query.session(session) : query);
const createDoc =
  dbTx.createDoc ||
  (async (Model, doc, session) => {
    if (session) {
      const created = await Model.create([doc], { session });
      return Array.isArray(created) ? created[0] : created;
    }
    return Model.create(doc);
  });
const { insufficientBody } = require('../utils/walletBalance');
const pushService = require('../services/push.service');
const realtimeService = require('../services/realtime.service');
const goalLifecycleService = require('../services/goalLifecycle.service');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const fail = (res, status, message, extra = {}) =>
  res.status(status).json({ success: false, message, ...extra });
const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Phát Push Notification và Realtime Socket chúc mừng khi mục tiêu đạt 100% (KAN-71).
 * Lỗi gửi thông báo không làm fail giao dịch đã commit.
 */
async function notifyGoalCompleted(userId, result, fallbackWalletId) {
  const goal = result?.goal;
  if (!goal) return;

  const refundWalletId = result?.refundWalletId || fallbackWalletId || goal.targetWalletId || null;
  let refundWallet = null;
  if (refundWalletId) {
    try {
      refundWallet = await Wallet.findById(refundWalletId).select('name balance').lean();
    } catch {
      refundWallet = null;
    }
  }

  const refundAmount = Number(goal.refundAmount || goal.currentAmount || 0);
  const walletName = refundWallet?.name || 'Ví chính';
  const title = 'Chúc mừng hoàn thành mục tiêu! 🎉';
  const body = `Mục tiêu "${goal.name}" đã đạt 100% (${refundAmount.toLocaleString('vi-VN')} đ) và đã hoàn tiền 100% về ${walletName}.`;

  try {
    await pushService.sendToUser(String(userId), {
      title,
      body,
      data: {
        type: 'goal_completed',
        goalId: String(goal._id),
        goalName: goal.name,
        refundAmount,
        walletId: refundWalletId ? String(refundWalletId) : '',
      },
    });
  } catch (pushErr) {
    console.error('[goal] Gửi push notification hoàn thành lỗi:', pushErr.message);
  }

  realtimeService.emitBalanceChange(String(userId), {
    ...(result?.refundTransactionId ? { transactionId: String(result.refundTransactionId) } : {}),
    type: 'income',
    direction: 'in',
    amount: refundAmount,
    walletId: refundWalletId ? String(refundWalletId) : '',
    walletName,
    newBalance: refundWallet?.balance ?? 0,
    note: `Hoàn thành 100% mục tiêu "${goal.name}"`,
  });

  realtimeService.emitFinancialAlert(String(userId), {
    type: 'goal_completed',
    level: 'success',
    title,
    body,
    data: {
      goalId: String(goal._id),
      goalName: goal.name,
      status: 'completed',
      refundAmount,
      walletId: refundWalletId ? String(refundWalletId) : '',
    },
  });
}

/**
 * Tìm ví khả dụng (không bị archive) để hoàn tiền / giải ngân mục tiêu.
 * Thứ tự ưu tiên: targetWalletId -> fallbackWalletId -> ví bank cũ nhất -> ví active cũ nhất.
 */
async function resolveActiveRefundWallet(userId, targetWalletId, fallbackWalletId, session) {
  if (targetWalletId) {
    const target = await withSession(
      Wallet.findOne({ _id: targetWalletId, userId, isArchived: { $ne: true } }),
      session
    );
    if (target) return target;
  }

  if (fallbackWalletId) {
    const fallback = await withSession(
      Wallet.findOne({ _id: fallbackWalletId, userId, isArchived: { $ne: true } }),
      session
    );
    if (fallback) return fallback;
  }

  const oldestBank = await withSession(
    Wallet.findOne({ userId, type: 'bank', isArchived: { $ne: true } }).sort({ createdAt: 1 }),
    session
  );
  if (oldestBank) return oldestBank;

  return withSession(
    Wallet.findOne({ userId, isArchived: { $ne: true } }).sort({ createdAt: 1 }),
    session
  );
}

/**
 * GET /api/goals/pending-decision
 * Lấy danh sách mục tiêu đã hết hạn sau 24h cần người dùng chọn Gia hạn hoặc Dừng (KAN-70)
 */
exports.getPendingDecision = async (req, res) => {
  try {
    const userId = req.user.id;
    const now = new Date();
    await goalLifecycleService.promoteExpiredGraceGoalsForUser(userId, now);

    const goals = await Goal.find({
      userId,
      status: 'active',
      overdueStage: 'decision_required',
    })
      .populate('targetWalletId', 'name type currency')
      .sort({ decisionRequiredAt: 1, deadline: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: goals,
    });
  } catch (error) {
    return fail(res, 500, 'Lỗi server: ' + error.message);
  }
};

/**
 * POST /api/goals/:id/extend
 * Gia hạn mục tiêu quá hạn sang ngày mới (KAN-70)
 */
exports.extend = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { newDeadline } = req.body || {};

    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');
    if (!newDeadline) return fail(res, 400, 'Vui lòng chọn ngày gia hạn mới.');

    const parsedDeadline = new Date(newDeadline);
    if (Number.isNaN(parsedDeadline.getTime()) || parsedDeadline <= new Date()) {
      return fail(res, 400, 'Ngày gia hạn mới phải lớn hơn thời điểm hiện tại.');
    }

    const goal = await Goal.findOne({ _id: id, userId });
    if (!goal) return fail(res, 404, 'Không tìm thấy mục tiêu.');
    if (goal.status !== 'active') {
      return fail(res, 400, 'Chỉ có thể gia hạn mục tiêu đang hoạt động.');
    }

    goal.deadline = parsedDeadline;
    goal.overdueStage = 'none';
    goal.overdueNotifiedAt = null;
    goal.decisionRequiredAt = null;
    goal.notifiedStages = [];
    goal.extensionCount = (goal.extensionCount || 0) + 1;
    await goal.save();

    return res.status(200).json({
      success: true,
      message: 'Đã gia hạn mục tiêu thành công!',
      data: goal,
    });
  } catch (error) {
    return fail(res, 500, 'Lỗi server: ' + error.message);
  }
};

/**
 * POST /api/goals/:id/expire-close
 * Dừng gia hạn -> Hoàn 100% tiền (0% phí phạt) về ví chính và đóng mục tiêu thành expired (KAN-70)
 */
exports.expireClose = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');

    const result = await runInTransaction(async (session) => {
      const goal = await Goal.findOne({ _id: id, userId }).session(session);
      if (!goal) {
        const err = new Error('Không tìm thấy mục tiêu.');
        err.status = 404;
        throw err;
      }
      if (goal.status !== 'active') {
        const err = new Error('Chỉ có thể đóng mục tiêu đang hoạt động.');
        err.status = 400;
        throw err;
      }

      const refundAmount = goal.currentAmount || 0;
      let targetWallet = null;

      if (refundAmount > 0) {
        if (goal.targetWalletId) {
          targetWallet = await Wallet.findOne({
            _id: goal.targetWalletId,
            userId,
            isArchived: false,
          }).session(session);
        }
        if (!targetWallet) {
          targetWallet = await Wallet.findOne({
            userId,
            isArchived: false,
            type: 'cash',
          }).session(session);
        }
        if (!targetWallet) {
          targetWallet = await Wallet.findOne({
            userId,
            isArchived: false,
          }).session(session);
        }
        if (!targetWallet) {
          const err = new Error('Không tìm thấy ví chính khả dụng để hoàn tiền.');
          err.status = 400;
          throw err;
        }

        targetWallet = await Wallet.findByIdAndUpdate(
          targetWallet._id,
          { $inc: { balance: refundAmount } },
          sessionOpts(session, { new: true })
        );

        let incomeCat = await withSession(
          Category.findOne({
            type: 'income',
            isDefault: true,
          }),
          session
        );
        if (!incomeCat) {
          incomeCat = await createDoc(
            Category,
            { name: 'Khác (Thu)', type: 'income', isDefault: true },
            session
          );
        }

        const refundTx = await createDoc(
          Transaction,
          {
            userId,
            walletId: targetWallet._id,
            categoryId: incomeCat._id,
            type: 'income',
            amount: refundAmount,
            date: new Date(),
            goalId: goal._id,
            note: `Hoàn 100% tiền mục tiêu hết hạn "${goal.name}"`,
          },
          session
        );
        if (refundTx && refundTx._id) {
          goal._expireRefundTxId = String(refundTx._id);
        }
      }

      goal.status = 'expired';
      goal.expiredAt = new Date();
      goal.overdueStage = 'none';
      goal.penaltyFee = 0;
      goal.refundAmount = refundAmount;
      await goal.save(sessionOpts(session));

      return {
        goal,
        refundAmount,
        penaltyFee: 0,
        ...(goal._expireRefundTxId ? { refundTransactionId: goal._expireRefundTxId } : {}),
        refundWallet: targetWallet
          ? { _id: targetWallet._id, name: targetWallet.name, balance: targetWallet.balance }
          : null,
      };
    });

    if (result.refundAmount > 0 && result.refundWallet) {
      realtimeService.emitBalanceChange(String(userId), {
        ...(result.refundTransactionId ? { transactionId: result.refundTransactionId } : {}),
        type: 'income',
        direction: 'in',
        amount: result.refundAmount,
        walletId: String(result.refundWallet._id),
        walletName: result.refundWallet.name,
        newBalance: result.refundWallet.balance,
        note: `Hoàn 100% tiền mục tiêu hết hạn "${result.goal.name}"`,
      });

      try {
        await pushService.sendToUser(String(userId), {
          title: 'Đã hoàn 100% tiền mục tiêu hết hạn',
          body: `Mục tiêu "${result.goal.name}" đã đóng và hoàn ${result.refundAmount.toLocaleString('vi-VN')} đ về ${result.refundWallet.name}.`,
          data: {
            type: 'goal_expired',
            goalId: String(result.goal._id),
            refundAmount: result.refundAmount,
          },
        });
      } catch (pushErr) {
        console.error('[goal] Gửi push notification expireClose lỗi:', pushErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Đã đóng mục tiêu hết hạn và hoàn 100% tiền về ví chính.',
      data: result,
    });
  } catch (error) {
    if (error.status) return fail(res, error.status, error.message);
    return fail(res, 500, 'Lỗi server: ' + error.message);
  }
};

/**
 * GET /api/goals?status=active|completed|cancelled|expired
 * Danh sách mục tiêu của người dùng
 */
exports.list = async (req, res) => {
  try {
    const userId = req.user.id;
    const { status } = req.query;

    const filter = { userId };
    if (status && ['active', 'completed', 'cancelled', 'expired'].includes(status)) {
      filter.status = status;
    }

    const goals = await Goal.find(filter)
      .sort({ createdAt: -1 })
      .populate('targetWalletId', 'name type currency')
      .lean();

    const now = Date.now();
    const formatted = goals.map((g) => {
      const progressPercent =
        g.targetAmount > 0 ? round2(Math.min(100, (g.currentAmount / g.targetAmount) * 100)) : 0;
      const remaining = Math.max(0, g.targetAmount - g.currentAmount);

      let daysLeft = null;
      if (g.deadline) {
        const diffMs = new Date(g.deadline).getTime() - now;
        daysLeft = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
      }

      return {
        ...g,
        progressPercent,
        remaining,
        daysLeft,
      };
    });

    return res.json({ success: true, data: formatted });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * POST /api/goals
 * Tạo mục tiêu tài chính mới
 */
exports.create = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, targetAmount, deadline, icon, color, targetWalletId } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return fail(res, 400, 'Tên mục tiêu là bắt buộc.');
    }

    const numericTarget = Number(targetAmount);
    if (!Number.isFinite(numericTarget) || numericTarget <= 0) {
      return fail(res, 400, 'Số tiền mục tiêu phải là số lớn hơn 0.');
    }

    if (targetWalletId) {
      if (!isValidId(targetWalletId)) return fail(res, 400, 'ID ví thụ hưởng không hợp lệ.');
      const w = await Wallet.findOne({ _id: targetWalletId, userId });
      if (!w) return fail(res, 404, 'Ví thụ hưởng không tồn tại.');
    }

    const goal = await Goal.create({
      userId,
      name: name.trim(),
      targetAmount: numericTarget,
      currentAmount: 0,
      deadline: deadline ? new Date(deadline) : null,
      icon: icon ? String(icon).trim() : 'target',
      color: color ? String(color).trim() : '#F59E0B',
      targetWalletId: targetWalletId || null,
      status: 'active',
    });

    return res.status(201).json({
      success: true,
      message: 'Tạo mục tiêu tài chính thành công!',
      data: goal,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * GET /api/goals/:id
 * Chi tiết mục tiêu và lịch sử đóng góp
 */
exports.getById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');

    const goal = await Goal.findOne({ _id: id, userId })
      .populate('targetWalletId', 'name type currency')
      .lean();

    if (!goal) return fail(res, 404, 'Không tìm thấy mục tiêu tài chính.');

    const contributions = await GoalContribution.find({ goalId: id, userId })
      .sort({ date: -1 })
      .limit(50)
      .populate('walletId', 'name type currency')
      .lean();

    const progressPercent =
      goal.targetAmount > 0
        ? round2(Math.min(100, (goal.currentAmount / goal.targetAmount) * 100))
        : 0;
    const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

    let daysLeft = null;
    if (goal.deadline) {
      const diffMs = new Date(goal.deadline).getTime() - Date.now();
      daysLeft = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
    }

    return res.json({
      success: true,
      data: {
        ...goal,
        progressPercent,
        remaining,
        daysLeft,
        contributions,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * PATCH /api/goals/:id
 * Sửa thông tin mục tiêu
 */
exports.update = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');

    const goal = await Goal.findOne({ _id: id, userId });
    if (!goal) return fail(res, 404, 'Không tìm thấy mục tiêu tài chính.');

    const body = req.body || {};
    const updates = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim()) {
        return fail(res, 400, 'Tên mục tiêu không được để trống.');
      }
      updates.name = body.name.trim();
    }

    if (body.targetAmount !== undefined) {
      const n = Number(body.targetAmount);
      if (!Number.isFinite(n) || n <= 0) {
        return fail(res, 400, 'Số tiền mục tiêu phải là số lớn hơn 0.');
      }
      if (n < goal.currentAmount) {
        return fail(
          res,
          400,
          `Số tiền mục tiêu không thể nhỏ hơn số tiền đã tiết kiệm được (${goal.currentAmount.toLocaleString('vi-VN')} đ).`
        );
      }
      updates.targetAmount = n;
    }

    if (body.deadline !== undefined) {
      updates.deadline = body.deadline ? new Date(body.deadline) : null;
    }

    if (body.icon !== undefined) updates.icon = String(body.icon).trim();
    if (body.color !== undefined) updates.color = String(body.color).trim();

    if (body.targetWalletId !== undefined) {
      if (body.targetWalletId === null) {
        updates.targetWalletId = null;
      } else {
        if (!isValidId(body.targetWalletId)) return fail(res, 400, 'ID ví thụ hưởng không hợp lệ.');
        const w = await Wallet.findOne({ _id: body.targetWalletId, userId });
        if (!w) return fail(res, 404, 'Ví thụ hưởng không tồn tại.');
        updates.targetWalletId = body.targetWalletId;
      }
    }

    if (Object.keys(updates).length === 0) {
      return fail(res, 400, 'Không có thông tin nào để cập nhật.');
    }

    const updated = await Goal.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return res.json({ success: true, message: 'Cập nhật mục tiêu thành công!', data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * POST /api/goals/:id/contributions
 * Đóng góp tiền tiết kiệm vào mục tiêu (trừ tiền ví thật, hạch toán chi Tiết kiệm).
 * Khi đạt target: tự động hoàn trả 100% về ví.
 */
exports.contribute = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { amount, walletId, note, idempotencyKey } = req.body;

    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');
    if (!walletId || !isValidId(walletId)) return fail(res, 400, 'ID ví không hợp lệ.');

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return fail(res, 400, 'Số tiền tiết kiệm phải lớn hơn 0.');
    }

    const result = await runInTransaction(async (session) => {
      // 1. Kiểm tra mục tiêu
      const goal = await Goal.findOne({ _id: id, userId }).session(session);
      if (!goal) {
        const err = new Error('Không tìm thấy mục tiêu tài chính.');
        err.status = 404;
        throw err;
      }
      if (goal.status !== 'active') {
        const err = new Error('Mục tiêu này đã hoàn thành hoặc đã bị hủy.');
        err.status = 400;
        throw err;
      }

      // 2. Kiểm tra ví trích tiền
      const wallet = await Wallet.findOne({
        _id: walletId,
        userId,
        isArchived: { $ne: true },
      }).session(session);

      if (!wallet) {
        const err = new Error('Ví trích tiền không tồn tại.');
        err.status = 404;
        throw err;
      }

      if (wallet.balance < numericAmount) {
        const err = new Error('Số dư ví không đủ để tiết kiệm.');
        err.status = 400;
        err.body = insufficientBody(wallet.balance, numericAmount);
        throw err;
      }

      // 3. Trừ tiền ví thực tế
      const deducted = await Wallet.findOneAndUpdate(
        {
          _id: wallet._id,
          balance: { $gte: numericAmount },
        },
        { $inc: { balance: -numericAmount } },
        sessionOpts(session, { new: true })
      );

      if (!deducted) {
        const err = new Error('Số dư ví không đủ.');
        err.status = 400;
        err.body = insufficientBody(wallet.balance, numericAmount);
        throw err;
      }

      // 4. Tìm danh mục chi "Tiết kiệm"
      let savingCat = await withSession(
        Category.findOne({
          type: 'expense',
          name: 'Tiết kiệm',
        }),
        session
      );

      if (!savingCat) {
        savingCat = await withSession(
          Category.findOne({ type: 'expense', isDefault: true }),
          session
        );
      }

      // 5. Ghi nhận giao dịch chi "Tiết kiệm"
      const tx = await createDoc(
        Transaction,
        {
          userId,
          walletId: wallet._id,
          categoryId: savingCat ? savingCat._id : undefined,
          amount: numericAmount,
          type: 'expense',
          source: 'goal',
          goalId: goal._id,
          note: note ? note.trim() : `Tiết kiệm cho mục tiêu: ${goal.name}`,
          transactionDate: new Date(),
          idempotencyKey: idempotencyKey ? String(idempotencyKey).trim() : undefined,
        },
        session
      );

      // 6. Ghi lịch sử GoalContribution
      await createDoc(
        GoalContribution,
        {
          goalId: goal._id,
          userId,
          walletId: wallet._id,
          transactionId: tx._id,
          amount: numericAmount,
          note: note ? note.trim() : '',
          date: new Date(),
        },
        session
      );

      // 7. Cập nhật số tiền tích lũy của mục tiêu
      const newAmount = goal.currentAmount + numericAmount;
      goal.currentAmount = newAmount;

      let isCompleted = false;
      let reachedTarget = false;
      let refundWalletId = null;
      const deferCompletion = req.body?.deferCompletion === true;

      // 8. Nếu đạt mốc mục tiêu -> hoàn tiền 100% về ví (trừ khi deferCompletion === true)
      if (newAmount >= goal.targetAmount) {
        reachedTarget = true;
        if (!deferCompletion) {
          const refundWallet = await resolveActiveRefundWallet(
            userId,
            goal.targetWalletId,
            wallet._id,
            session
          );
          if (!refundWallet) {
            const err = new Error('Không tìm thấy ví khả dụng để hoàn tiền.');
            err.status = 400;
            throw err;
          }

          isCompleted = true;
          goal.status = 'completed';
          goal.completedAt = new Date();
          goal.refundAmount = newAmount;
          refundWalletId = String(refundWallet._id);

          // Hoàn trả 100% số tiền tích lũy về ví
          await Wallet.findByIdAndUpdate(
            refundWallet._id,
            { $inc: { balance: newAmount } },
            sessionOpts(session, { new: true })
          );

          // Danh mục thu "Khác (Thu)"
          let incomeCat = await withSession(
            Category.findOne({
              type: 'income',
              name: 'Khác (Thu)',
            }),
            session
          );

          if (!incomeCat) {
            incomeCat = await withSession(
              Category.findOne({ type: 'income', isDefault: true }),
              session
            );
          }

          // Tạo giao dịch thu hoàn tiền
          const refundTx = await createDoc(
            Transaction,
            {
              userId,
              walletId: refundWallet._id,
              categoryId: incomeCat ? incomeCat._id : undefined,
              amount: newAmount,
              type: 'income',
              source: 'goal',
              goalId: goal._id,
              note: `Hoàn trả tiền cho mục tiêu "${goal.name}" đã hoàn thành`,
              transactionDate: new Date(),
            },
            session
          );
          if (refundTx && refundTx._id) {
            goal._refundTxId = String(refundTx._id);
          }
        }
      }

      await goal.save(sessionOpts(session));

      return {
        goal,
        transaction: tx,
        completed: isCompleted,
        ...(goal._refundTxId ? { refundTransactionId: goal._refundTxId } : {}),
        ...(reachedTarget ? { reachedTarget: true } : {}),
        ...(refundWalletId ? { refundWalletId } : {}),
      };
    });

    if (result.completed) {
      await notifyGoalCompleted(userId, result, result.refundWalletId || walletId);
    }

    const msg = result.completed
      ? 'Chúc mừng! Bạn đã hoàn thành mục tiêu. Tiền đã được hoàn trả 100% về ví của bạn.'
      : 'Đã đóng góp tiết kiệm thành công!';

    return res.status(201).json({
      success: true,
      message: msg,
      data: result,
    });
  } catch (error) {
    if (error.body) return res.status(error.status || 400).json(error.body);
    const status = error.status || 500;
    return res.status(status).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/goals/:id/disburse
 * Giải ngân 100% tiền đã tích lũy về ví khả dụng và đánh dấu mục tiêu hoàn thành.
 */
exports.disburse = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');

    const result = await runInTransaction(async (session) => {
      const goal = await Goal.findOne({ _id: id, userId }).session(session);
      if (!goal) {
        const err = new Error('Không tìm thấy mục tiêu tài chính.');
        err.status = 404;
        throw err;
      }
      if (goal.status !== 'active') {
        const err = new Error('Chỉ có thể giải ngân mục tiêu đang ở trạng thái hoạt động.');
        err.status = 400;
        throw err;
      }
      if ((goal.currentAmount || 0) <= 0) {
        const err = new Error('Mục tiêu chưa có số dư tích lũy để giải ngân.');
        err.status = 400;
        throw err;
      }

      const refundWallet = await resolveActiveRefundWallet(
        userId,
        goal.targetWalletId,
        null,
        session
      );
      if (!refundWallet) {
        const err = new Error('Không tìm thấy ví khả dụng để giải ngân.');
        err.status = 400;
        throw err;
      }

      const refundAmount = goal.currentAmount;

      await Wallet.findByIdAndUpdate(
        refundWallet._id,
        { $inc: { balance: refundAmount } },
        sessionOpts(session, { new: true })
      );

      let incomeCat = await withSession(
        Category.findOne({ type: 'income', name: 'Khác (Thu)' }),
        session
      );
      if (!incomeCat) {
        incomeCat = await withSession(
          Category.findOne({ type: 'income', isDefault: true }),
          session
        );
      }

      const refundTx = await createDoc(
        Transaction,
        {
          userId,
          walletId: refundWallet._id,
          categoryId: incomeCat ? incomeCat._id : undefined,
          amount: refundAmount,
          type: 'income',
          source: 'goal',
          goalId: goal._id,
          note: `Giải ngân mục tiêu "${goal.name}" đã hoàn thành`,
          transactionDate: new Date(),
        },
        session
      );

      goal.status = 'completed';
      goal.completedAt = new Date();
      goal.refundAmount = refundAmount;
      await goal.save(sessionOpts(session));

      return {
        goal,
        refundAmount,
        refundWalletId: String(refundWallet._id),
        refundTransactionId: refundTx && refundTx._id ? String(refundTx._id) : undefined,
      };
    });

    await notifyGoalCompleted(
      userId,
      {
        goal: result.goal,
        refundAmount: result.refundAmount,
        refundWalletId: result.refundWalletId,
        refundTransactionId: result.refundTransactionId,
      },
      result.refundWalletId
    );

    return res.status(200).json({
      success: true,
      message: 'Đã giải ngân mục tiêu về ví thành công!',
      data: result,
    });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/goals/:id/cancel
 * Hủy mục tiêu tài chính: Hoàn 100% tiền đã tiết kiệm về số dư ví, không phạt phí.
 */
exports.cancel = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');

    const result = await runInTransaction(async (session) => {
      const goal = await Goal.findOne({ _id: id, userId }).session(session);
      if (!goal) {
        const err = new Error('Không tìm thấy mục tiêu tài chính.');
        err.status = 404;
        throw err;
      }
      if (goal.status !== 'active') {
        const err = new Error('Chỉ có thể hủy mục tiêu đang ở trạng thái hoạt động.');
        err.status = 400;
        throw err;
      }

      const totalSaved = goal.currentAmount || 0;

      // Nếu chưa tiết kiệm được đồng nào → hủy ngay, không cần tạo transaction
      if (totalSaved === 0) {
        goal.status = 'cancelled';
        goal.cancelledAt = new Date();
        goal.penaltyFee = 0;
        goal.refundAmount = 0;
        await goal.save(sessionOpts(session));
        return { goal, penaltyFee: 0, refundAmount: 0 };
      }

      // Hoàn 100% — không phạt phí
      const refundAmount = totalSaved;

      // Xác định ví hoàn tiền (ưu tiên targetWalletId, fallback ví mặc định)
      let targetWallet = null;
      if (goal.targetWalletId) {
        targetWallet = await withSession(
          Wallet.findOne({
            _id: goal.targetWalletId,
            userId,
            isArchived: { $ne: true },
          }),
          session
        );
      }
      if (!targetWallet) {
        targetWallet = await withSession(
          Wallet.findOne({ userId, isArchived: { $ne: true } }).sort({ createdAt: 1 }),
          session
        );
      }

      if (!targetWallet) {
        const err = new Error('Không tìm thấy ví khả dụng để hoàn tiền.');
        err.status = 400;
        throw err;
      }

      // Cộng 100% vào ví
      const updatedWallet = await Wallet.findByIdAndUpdate(
        targetWallet._id,
        { $inc: { balance: refundAmount } },
        sessionOpts(session, { new: true })
      );

      // Tìm danh mục thu
      let incomeCat = await withSession(
        Category.findOne({ type: 'income', name: 'Khác (Thu)' }),
        session
      );
      if (!incomeCat) {
        incomeCat = await withSession(
          Category.findOne({ type: 'income', isDefault: true }),
          session
        );
      }

      // Tạo giao dịch thu hoàn tiền 100%
      await createDoc(
        Transaction,
        {
          userId,
          walletId: targetWallet._id,
          categoryId: incomeCat ? incomeCat._id : undefined,
          amount: refundAmount,
          type: 'income',
          source: 'goal',
          goalId: goal._id,
          note: `Hoàn trả 100% tiền khi hủy mục tiêu "${goal.name}"`,
          transactionDate: new Date(),
        },
        session
      );

      goal.status = 'cancelled';
      goal.cancelledAt = new Date();
      goal.penaltyFee = 0;
      goal.refundAmount = refundAmount;
      await goal.save(sessionOpts(session));

      return {
        goal,
        penaltyFee: 0,
        refundAmount,
        refundWallet: updatedWallet,
      };
    });

    const msg =
      result.refundAmount > 0
        ? `Đã hủy mục tiêu. Toàn bộ ${result.refundAmount.toLocaleString('vi-VN')}đ đã được hoàn trả 100% về ví.`
        : 'Đã hủy mục tiêu.';

    return res.json({ success: true, message: msg, data: result });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      success: false,
      ...(error.code ? { code: error.code } : {}),
      message: error.message,
    });
  }
};

/**
 * GET /api/goals/:id/contributions
 * Lịch sử đóng góp vào mục tiêu
 */
exports.listContributions = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');

    const contributions = await GoalContribution.find({ goalId: id, userId })
      .sort({ date: -1 })
      .populate('walletId', 'name type currency')
      .lean();

    return res.json({ success: true, data: contributions });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};


/**
 * POST /api/goals/:id/withdraw
 * Rút tiền khỏi mục tiêu: User nhập số tiền muốn rút (> 0 và <= currentAmount).
 * Atomic: cộng tiền vào ví + trừ currentAmount mục tiêu + ghi lịch sử.
 */
exports.withdraw = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { amount, walletId, note } = req.body || {};

    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');
    if (!walletId || !isValidId(walletId)) return fail(res, 400, 'ID ví nhận tiền không hợp lệ.');

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return fail(res, 400, 'Số tiền rút phải lớn hơn 0.');
    }

    const result = await runInTransaction(async (session) => {
      // 1. Kiểm tra mục tiêu
      const goal = await Goal.findOne({ _id: id, userId }).session(session);
      if (!goal) {
        const err = new Error('Không tìm thấy mục tiêu tài chính.');
        err.status = 404;
        throw err;
      }
      if (goal.status !== 'active') {
        const err = new Error('Chỉ có thể rút tiền từ mục tiêu đang hoạt động.');
        err.status = 400;
        throw err;
      }
      if (numericAmount > goal.currentAmount) {
        const err = new Error(
          `Số tiền rút (${numericAmount.toLocaleString('vi-VN')}đ) vượt quá số tiền đã tiết kiệm (${goal.currentAmount.toLocaleString('vi-VN')}đ).`
        );
        err.status = 400;
        err.code = 'EXCEEDS_SAVED_AMOUNT';
        throw err;
      }

      // 2. Kiểm tra ví nhận
      const wallet = await Wallet.findOne({
        _id: walletId,
        userId,
        isArchived: { $ne: true },
      }).session(session);
      if (!wallet) {
        const err = new Error('Ví nhận tiền không tồn tại.');
        err.status = 404;
        throw err;
      }

      // 3. Cộng tiền vào ví
      const updatedWallet = await Wallet.findByIdAndUpdate(
        wallet._id,
        { $inc: { balance: numericAmount } },
        sessionOpts(session, { new: true })
      );

      // 4. Trừ currentAmount của mục tiêu
      goal.currentAmount -= numericAmount;
      await goal.save(sessionOpts(session));

      // 5. Tìm danh mục thu để ghi transaction
      let incomeCat = await withSession(
        Category.findOne({ type: 'income', name: 'Khác (Thu)' }),
        session
      );
      if (!incomeCat) {
        incomeCat = await withSession(
          Category.findOne({ type: 'income', isDefault: true }),
          session
        );
      }

      // 6. Ghi transaction thu (tiền về ví)
      const tx = await createDoc(
        Transaction,
        {
          userId,
          walletId: wallet._id,
          categoryId: incomeCat ? incomeCat._id : undefined,
          amount: numericAmount,
          type: 'income',
          source: 'goal',
          goalId: goal._id,
          note: note ? note.trim() : `Rút tiền từ mục tiêu: ${goal.name}`,
          transactionDate: new Date(),
        },
        session
      );

      // 7. Ghi lịch sử GoalContribution (amount âm = rút)
      await createDoc(
        GoalContribution,
        {
          goalId: goal._id,
          userId,
          walletId: wallet._id,
          transactionId: tx._id,
          amount: -numericAmount,
          note: note ? note.trim() : `Rút tiền từ mục tiêu`,
          date: new Date(),
        },
        session
      );

      return {
        goal,
        withdrawn: numericAmount,
        newWalletBalance: updatedWallet.balance,
      };
    });

    return res.json({
      success: true,
      message: `Đã rút ${result.withdrawn.toLocaleString('vi-VN')}đ từ mục tiêu về ví thành công!`,
      data: result,
    });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      success: false,
      ...(error.code ? { code: error.code } : {}),
      message: error.message,
    });
  }
};

/**
 * DELETE /api/goals/:id
 * Xóa mục tiêu tài chính (chỉ được xóa khi status = 'cancelled' hoặc 'completed').
 * Xóa luôn các GoalContribution liên quan.
 */
exports.remove = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID mục tiêu không hợp lệ.');

    const goal = await Goal.findOne({ _id: id, userId });
    if (!goal) return fail(res, 404, 'Không tìm thấy mục tiêu tài chính.');

    if (goal.status === 'active') {
      return fail(
        res,
        400,
        'Không thể xóa mục tiêu đang hoạt động. Vui lòng hủy mục tiêu trước khi xóa.'
      );
    }

    // Xóa lịch sử đóng góp liên quan
    await GoalContribution.deleteMany({ goalId: goal._id });

    // Xóa mục tiêu
    await Goal.deleteOne({ _id: goal._id });

    return res.json({ success: true, message: 'Đã xóa mục tiêu thành công.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

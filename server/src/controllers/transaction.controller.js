const realtimeService = require('../services/realtime.service');
const financialAlertService = require('../services/financialAlert.service');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Wallet = require('../models/Wallet');
const { deltasFor, applyDeltas, insufficientBody } = require('../utils/walletBalance');
const { runInTransaction, sessionOpts, withSession, createDoc } = require('../utils/dbTransaction');
const {
  validateNoteForCategory,
  findCategoryForType,
} = require('../utils/categoryRules');

const VALID_TYPES = ['expense', 'income', 'transfer'];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const fail = (res, status, message) => res.status(status).json({ success: false, message });

const rollbackDeltas = async (deltas) => {
  for (const d of deltas) {
    await Wallet.findByIdAndUpdate(d.walletId, { $inc: { balance: -d.delta } }, { new: true });
  }
};

// ──────────────────────────────────────────────
// POST /api/transactions - Tạo giao dịch mới
// ──────────────────────────────────────────────
exports.create = async (req, res) => {
  try {
    const userId = req.user.id;
    const { amount, type, walletId, categoryId, destinationWalletId, transactionDate, note, receiptImageUrl } = req.body;

    // 1. Kiểm tra số tiền
    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return fail(res, 400, 'Số tiền phải là số lớn hơn 0.');
    }

    // 2. Kiểm tra loại giao dịch
    if (!type || !VALID_TYPES.includes(type)) {
      return fail(res, 400, 'Loại giao dịch không hợp lệ (expense, income, transfer).');
    }

    // 3. Kiểm tra ví nguồn
    if (!walletId || !isValidId(walletId)) {
      return fail(res, 400, 'ID ví không hợp lệ.');
    }
    const sourceWallet = await Wallet.findOne({ _id: walletId, userId });
    if (!sourceWallet) {
      return fail(res, 404, 'Không tìm thấy ví nguồn hoặc bạn không có quyền truy cập.');
    }
    if (sourceWallet.isArchived) {
      return fail(res, 400, 'Ví này đã bị lưu trữ, không thể phát sinh giao dịch mới.');
    }

    // 4. Xử lý theo từng loại giao dịch
    let finalCategoryId = null;
    let finalDestWalletId = null;

    if (type === 'transfer') {
      if (!destinationWalletId || !isValidId(destinationWalletId)) {
        return fail(res, 400, 'Giao dịch chuyển khoản yêu cầu chọn ví đích hợp lệ.');
      }
      if (String(destinationWalletId) === String(walletId)) {
        return fail(res, 400, 'Ví đích phải khác ví nguồn chuyển tiền.');
      }
      const destWallet = await Wallet.findOne({ _id: destinationWalletId, userId });
      if (!destWallet) {
        return fail(res, 404, 'Không tìm thấy ví đích hoặc bạn không có quyền truy cập.');
      }
      if (destWallet.isArchived) {
        return fail(res, 400, 'Ví đích đã bị lưu trữ, không thể nhận tiền chuyển.');
      }
      finalDestWalletId = destWallet._id;
      if (categoryId && isValidId(categoryId)) {
        finalCategoryId = categoryId;
      }
    } else {
      // expense hoặc income -> cần categoryId hợp lệ và cùng type
      if (!categoryId || !isValidId(categoryId)) {
        return fail(res, 400, 'Vui lòng chọn danh mục hợp lệ.');
      }
      const found = await findCategoryForType(userId, categoryId, type);
      if (found.message) return fail(res, found.status, found.message);

      // Danh mục "Khác" bắt buộc ghi chú
      const noteError = validateNoteForCategory(found.category, note);
      if (noteError) return fail(res, 400, noteError);

      finalCategoryId = found.category._id;
    }

    // 5. Kiểm tra đủ số dư (mọi loại ví đều không được âm)
    const spendsFromSource = type === 'expense' || type === 'transfer';
    if (spendsFromSource && sourceWallet.balance < numericAmount) {
      return res.status(400).json(insufficientBody(sourceWallet.balance, numericAmount));
    }

    // 6-7. Cập nhật số dư ví và lưu Transaction trong cùng Database Transaction
    const deltas = deltasFor({
      type,
      amount: numericAmount,
      walletId: sourceWallet._id,
      destinationWalletId: finalDestWalletId,
    });
    const transaction = await runInTransaction(async (session) => {
      const applied = await applyDeltas(deltas, sessionOpts(session));
      if (!applied.ok) {
        const fresh = await withSession(Wallet.findById(sourceWallet._id), session);
        const current = fresh ? fresh.balance : sourceWallet.balance;
        const err = new Error('Số dư trong ví không đủ để thực hiện giao dịch.');
        err.status = 400;
        err.body = insufficientBody(current, numericAmount);
        throw err;
      }

      try {
        return await createDoc(
          Transaction,
          {
            userId,
            walletId: sourceWallet._id,
            categoryId: finalCategoryId,
            destinationWalletId: finalDestWalletId,
            amount: numericAmount,
            type,
            transactionDate: transactionDate ? new Date(transactionDate) : new Date(),
            note: typeof note === 'string' ? note.trim() : '',
            receiptImageUrl: receiptImageUrl || null,
          },
          session
        );
      } catch (err) {
        if (!session) await rollbackDeltas(deltas);
        throw err;
      }
    });

    try {
      const updatedWallet = await Wallet.findById(sourceWallet._id);
      realtimeService.emitBalanceChange(userId, {
        transactionId: transaction && transaction._id ? String(transaction._id) : undefined,
        type,
        direction: type === 'income' ? 'in' : 'out',
        amount: numericAmount,
        walletId: sourceWallet._id,
        walletName: sourceWallet.name,
        newBalance: updatedWallet ? updatedWallet.balance : undefined,
        note: transaction.note || '',
      });
    } catch (e) {
      // ignore
    }

    // 8. Tự động kiểm tra ngưỡng ngân sách tức thì khi chi tiêu (KAN-33)
    if (type === 'expense' && finalCategoryId && financialAlertService && typeof financialAlertService.checkExpenseBudget === 'function') {
      try {
        Promise.resolve(
          financialAlertService.checkExpenseBudget(
            userId,
            finalCategoryId,
            transaction && transaction.transactionDate ? transaction.transactionDate : new Date()
          )
        ).catch((err) => console.error('[financialAlert] Lỗi kiểm tra ngân sách tức thì:', err.message));
      } catch (e) {
        // non-blocking
      }
    }

    return res.status(201).json({
      success: true,
      message: 'Ghi nhận giao dịch thành công!',
      data: transaction,
    });
  } catch (error) {
    if (error && error.body) return res.status(error.status || 400).json(error.body);
    return res.status(error.status || 500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// ──────────────────────────────────────────────
// GET /api/transactions - Danh sách giao dịch
// ──────────────────────────────────────────────
exports.list = async (req, res) => {
  try {
    const userId = req.user.id;
    const { walletId, categoryId, type, month, startDate, endDate, page = 1, limit = 20 } = req.query;

    const filter = { userId };

    if (type && VALID_TYPES.includes(type)) {
      filter.type = type;
    }
    if (walletId && isValidId(walletId)) {
      filter.$or = [{ walletId }, { destinationWalletId: walletId }];
    }
    if (categoryId && isValidId(categoryId)) {
      filter.categoryId = categoryId;
    }

    // Lọc theo tháng YYYY-MM
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [year, m] = month.split('-').map(Number);
      const start = new Date(Date.UTC(year, m - 1, 1, 0, 0, 0));
      const end = new Date(Date.UTC(year, m, 0, 23, 59, 59, 999));
      filter.transactionDate = { $gte: start, $lte: end };
    } else if (startDate || endDate) {
      filter.transactionDate = {};
      if (startDate) filter.transactionDate.$gte = new Date(startDate);
      if (endDate) filter.transactionDate.$lte = new Date(endDate);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const total = await Transaction.countDocuments(filter);
    const transactions = await Transaction.find(filter)
      .sort({ transactionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('walletId', 'name type currency')
      .populate('destinationWalletId', 'name type currency')
      .populate('categoryId', 'name icon color type')
      .lean();

    return res.json({
      success: true,
      data: transactions,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// ──────────────────────────────────────────────
// GET /api/transactions/:id - Chi tiết giao dịch
// ──────────────────────────────────────────────
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return fail(res, 400, 'ID giao dịch không hợp lệ.');
    }

    const transaction = await Transaction.findOne({ _id: id, userId: req.user.id })
      .populate('walletId', 'name type currency accountNumber bankName')
      .populate('destinationWalletId', 'name type currency accountNumber bankName')
      .populate('categoryId', 'name icon color type')
      .lean();

    if (!transaction) {
      return fail(res, 404, 'Không tìm thấy giao dịch.');
    }

    return res.json({ success: true, data: transaction });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// ──────────────────────────────────────────────
// PUT /api/transactions/:id - Cập nhật giao dịch
// ──────────────────────────────────────────────
exports.update = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) {
      return fail(res, 400, 'ID giao dịch không hợp lệ.');
    }

    const transaction = await Transaction.findOne({ _id: id, userId });
    if (!transaction) {
      return fail(res, 404, 'Không tìm thấy giao dịch.');
    }

    const isProtectedTx =
      ['p2p', 'goal'].includes(transaction.source) ||
      ['p2p_out', 'p2p_in', 'transfer_out', 'transfer_in'].includes(transaction.type);
    if (isProtectedTx) {
      return fail(res, 400, 'Không thể xóa/chỉnh sửa giao dịch P2P hoặc giao dịch gắn liền với mục tiêu tài chính.');
    }

    const {
      amount,
      type,
      walletId,
      categoryId,
      destinationWalletId,
      transactionDate,
      note,
      receiptImageUrl,
    } = req.body;

    const newAmount = amount !== undefined ? Number(amount) : transaction.amount;
    const newType = type !== undefined ? type : transaction.type;
    const newWalletId = walletId !== undefined ? walletId : transaction.walletId;
    const newDestWalletId = destinationWalletId !== undefined ? destinationWalletId : transaction.destinationWalletId;

    if (isNaN(newAmount) || newAmount <= 0) {
      return fail(res, 400, 'Số tiền phải lớn hơn 0.');
    }
    if (!VALID_TYPES.includes(newType)) {
      return fail(res, 400, 'Loại giao dịch không hợp lệ.');
    }

    // Kiểm tra ví mới nếu có thay đổi
    if (walletId && isValidId(walletId)) {
      const w = await Wallet.findOne({ _id: walletId, userId });
      if (!w) return fail(res, 404, 'Không tìm thấy ví đã chọn.');
    }

    // Quy tắc danh mục "Khác" bắt buộc ghi chú (chỉ kiểm tra khi sửa danh mục hoặc ghi chú)
    if (newType !== 'transfer' && (categoryId !== undefined || note !== undefined)) {
      const effectiveCategoryId = categoryId !== undefined ? categoryId : transaction.categoryId;
      if (!effectiveCategoryId || !isValidId(String(effectiveCategoryId))) {
        return fail(res, 400, 'Vui lòng chọn danh mục hợp lệ.');
      }
      const found = await findCategoryForType(userId, effectiveCategoryId, newType);
      if (found.message) return fail(res, found.status, found.message);
      const effectiveNote = note !== undefined ? note : transaction.note;
      const noteError = validateNoteForCategory(found.category, effectiveNote);
      if (noteError) return fail(res, 400, noteError);
    }

    // Hoàn tác số dư cũ + áp số dư mới và lưu giao dịch trong cùng Database Transaction
    const oldDeltas = deltasFor(
      {
        type: transaction.type,
        amount: transaction.amount,
        walletId: transaction.walletId,
        destinationWalletId: transaction.destinationWalletId,
      },
      true
    );
    const newDeltas = deltasFor({
      type: newType,
      amount: newAmount,
      walletId: newWalletId,
      destinationWalletId: newDestWalletId,
    });
    const allDeltas = [...oldDeltas, ...newDeltas];

    await runInTransaction(async (session) => {
      const applied = await applyDeltas(allDeltas, sessionOpts(session));
      if (!applied.ok) {
        const err = new Error('Không thể cập nhật vì số dư ví không đủ cho thay đổi này.');
        err.status = 400;
        err.body = {
          success: false,
          code: 'INSUFFICIENT_BALANCE',
          message: 'Không thể cập nhật vì số dư ví không đủ cho thay đổi này.',
        };
        throw err;
      }

      transaction.amount = newAmount;
      transaction.type = newType;
      transaction.walletId = newWalletId;
      transaction.destinationWalletId = newDestWalletId;
      if (categoryId !== undefined) transaction.categoryId = categoryId;
      if (transactionDate) transaction.transactionDate = new Date(transactionDate);
      if (note !== undefined) transaction.note = typeof note === 'string' ? note.trim() : '';
      if (receiptImageUrl !== undefined) transaction.receiptImageUrl = receiptImageUrl;

      try {
        await transaction.save(sessionOpts(session));
      } catch (err) {
        if (!session) await rollbackDeltas(allDeltas);
        throw err;
      }
    });

    return res.status(200).json({
      success: true,
      message: 'Cập nhật giao dịch thành công!',
      data: transaction,
    });
  } catch (error) {
    if (error && error.body) return res.status(error.status || 400).json(error.body);
    return res.status(error.status || 500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// ──────────────────────────────────────────────
// DELETE /api/transactions/:id - Xóa giao dịch
// ──────────────────────────────────────────────
exports.remove = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) {
      return fail(res, 400, 'ID giao dịch không hợp lệ.');
    }

    const transaction = await Transaction.findOne({ _id: id, userId });
    if (!transaction) {
      return fail(res, 404, 'Không tìm thấy giao dịch.');
    }

    const isProtectedTx =
      ['p2p', 'goal'].includes(transaction.source) ||
      ['p2p_out', 'p2p_in', 'transfer_out', 'transfer_in'].includes(transaction.type);
    if (isProtectedTx) {
      return fail(res, 400, 'Không thể xóa/chỉnh sửa giao dịch P2P hoặc giao dịch gắn liền với mục tiêu tài chính.');
    }

    // Hoàn tác lại số dư và xóa giao dịch trong cùng Database Transaction
    const deltas = deltasFor(
      {
        type: transaction.type,
        amount: transaction.amount,
        walletId: transaction.walletId,
        destinationWalletId: transaction.destinationWalletId,
      },
      true
    );

    await runInTransaction(async (session) => {
      const applied = await applyDeltas(deltas, sessionOpts(session));
      if (!applied.ok) {
        const err = new Error('Không thể xóa vì số dư ví hiện tại không đủ để hoàn tác giao dịch này.');
        err.status = 400;
        err.body = {
          success: false,
          code: 'INSUFFICIENT_BALANCE',
          message: 'Không thể xóa vì số dư ví hiện tại không đủ để hoàn tác giao dịch này.',
        };
        throw err;
      }

      try {
        await transaction.deleteOne(sessionOpts(session));
      } catch (err) {
        if (!session) await rollbackDeltas(deltas);
        throw err;
      }
    });

    return res.status(200).json({
      success: true,
      message: 'Xóa giao dịch thành công và đã hoàn tất khôi phục số dư ví!',
    });
  } catch (error) {
    if (error && error.body) return res.status(error.status || 400).json(error.body);
    return res.status(error.status || 500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// ──────────────────────────────────────────────
// GET /api/transactions/summary - Tổng thu, chi, dòng tiền ròng
// ──────────────────────────────────────────────
exports.summary = async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const { month } = req.query;

    const match = { userId };
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [year, m] = month.split('-').map(Number);
      const start = new Date(Date.UTC(year, m - 1, 1, 0, 0, 0));
      const end = new Date(Date.UTC(year, m, 0, 23, 59, 59, 999));
      match.transactionDate = { $gte: start, $lte: end };
    }

    const stats = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$type',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]);

    let totalIncome = 0;
    let totalExpense = 0;

    stats.forEach((item) => {
      if (['income', 'transfer_in', 'p2p_in'].includes(item._id)) totalIncome += item.totalAmount;
      if (['expense', 'transfer_out', 'p2p_out'].includes(item._id)) totalExpense += item.totalAmount;
    });

    return res.json({
      success: true,
      data: {
        totalIncome,
        totalExpense,
        netCashFlow: totalIncome - totalExpense,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const visibleCategoryFilter = (userId) => ({
  $or: [{ userId: null }, { userId }],
  isDeleted: { $ne: true },
});

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Tính toán các chỉ số tiến độ ngân sách
 */
const computeBudgetProgress = (limitAmount, spentAmount) => {
  const limit = Number(limitAmount || 0);
  const spent = Number(spentAmount || 0);
  const remainingAmount = limit - spent;
  const usagePercent =
    limit > 0
      ? Math.round((spent / limit) * 10000) / 100
      : spent > 0
      ? 100
      : 0;
  let status = 'safe';
  if (usagePercent >= 100) {
    status = 'exceeded';
  } else if (usagePercent >= 80) {
    status = 'warning_80';
  }
  return {
    spentAmount: spent,
    remainingAmount,
    usagePercent,
    status,
  };
};

/**
 * Aggregate tổng chi tiêu theo từng categoryId trong tháng YYYY-MM
 */
const getSpentMapByMonth = async (userId, monthStr) => {
  const spentMap = new Map();
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return spentMap;
  if (!Transaction || typeof Transaction.aggregate !== 'function') return spentMap;
  if (!isValidId(userId)) return spentMap;

  const [year, m] = monthStr.split('-').map(Number);
  const startDate = new Date(Date.UTC(year, m - 1, 1, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, m, 1, 0, 0, 0, 0));

  try {
    const rows = await Transaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(String(userId)),
          type: { $in: ['expense', 'transfer_out', 'p2p_out'] },
          transactionDate: { $gte: startDate, $lt: endDate },
        },
      },
      {
        $group: {
          _id: '$categoryId',
          spentAmount: { $sum: '$amount' },
        },
      },
    ]);

    if (Array.isArray(rows)) {
      rows.forEach((r) => {
        if (r && r._id) {
          spentMap.set(String(r._id), Number(r.spentAmount || 0));
        }
      });
    }
  } catch {
    // Fallback an toàn nếu mock hoặc aggregate lỗi
  }
  return spentMap;
};

const extractCategoryIdStr = (categoryIdField) => {
  if (!categoryIdField) return '';
  if (typeof categoryIdField === 'object' && categoryIdField._id) {
    return String(categoryIdField._id);
  }
  return String(categoryIdField);
};

/**
 * GET /api/budgets - Danh sách ngân sách của user (kèm tiến độ chi tiêu)
 */
exports.list = async (req, res) => {
  try {
    const userId = req.user.id;
    const { month } = req.query;

    const filter = { userId };
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      filter.month = month;
    }

    const budgets = await Budget.find(filter)
      .populate('categoryId', 'name icon color type')
      .sort({ createdAt: -1 })
      .lean();

    const distinctMonths = Array.from(
      new Set(
        (budgets || [])
          .map((b) => b.month)
          .filter((m) => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m))
      )
    );

    const monthMaps = new Map();
    await Promise.all(
      distinctMonths.map(async (m) => {
        const map = await getSpentMapByMonth(userId, m);
        monthMaps.set(m, map);
      })
    );

    const enriched = (budgets || []).map((b) => {
      const catIdStr = extractCategoryIdStr(b.categoryId);
      const map = monthMaps.get(b.month);
      const spent = map && catIdStr ? map.get(catIdStr) || 0 : 0;
      return {
        ...b,
        ...computeBudgetProgress(b.limitAmount, spent),
      };
    });

    return res.json({ success: true, data: enriched });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * GET /api/budgets/:id - Chi tiết ngân sách (kèm tiến độ chi tiêu)
 */
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'ID ngân sách không hợp lệ.' });
    }

    const budget = await Budget.findOne({ _id: id, userId: req.user.id })
      .populate('categoryId', 'name icon color type')
      .lean();

    if (!budget) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy ngân sách.' });
    }

    const spentMap = await getSpentMapByMonth(req.user.id, budget.month);
    const catIdStr = extractCategoryIdStr(budget.categoryId);
    const spent = catIdStr ? spentMap.get(catIdStr) || 0 : 0;

    return res.json({
      success: true,
      data: {
        ...budget,
        ...computeBudgetProgress(budget.limitAmount, spent),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * POST /api/budgets - Tạo mới ngân sách (chặn trùng kỳ hoặc upsert)
 */
exports.create = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      categoryId,
      categoryName,
      limitAmount,
      month,
      period,
      alertThreshold50,
      alertThreshold80,
      alertThreshold100,
      upsert,
    } = req.body;

    const numericAmount = Number(limitAmount);
    if (isNaN(numericAmount) || numericAmount < 0) {
      return res.status(400).json({ success: false, message: 'Hạn mức ngân sách phải là số >= 0.' });
    }

    // Xác định tháng (mặc định tháng hiện tại nếu không truyền)
    let targetMonth = month;
    if (!targetMonth || !/^\d{4}-\d{2}$/.test(targetMonth)) {
      const d = new Date();
      targetMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }

    // Tìm category chính xác (chỉ cho danh mục chi tiêu, không dùng $or: [{ type: 'expense' }])
    let finalCategoryId = null;
    if (categoryId && isValidId(categoryId)) {
      const cat = await Category.findOne({
        _id: categoryId,
        type: 'expense',
        ...visibleCategoryFilter(userId),
      });
      if (cat) finalCategoryId = cat._id;
    }

    if (!finalCategoryId && categoryName && String(categoryName).trim()) {
      const cleanName = String(categoryName).trim();
      const cat = await Category.findOne({
        ...visibleCategoryFilter(userId),
        type: 'expense',
        name: new RegExp(`^${escapeRegex(cleanName)}$`, 'i'),
      });
      if (cat) finalCategoryId = cat._id;
    }

    if (!finalCategoryId) {
      return res.status(400).json({
        success: false,
        message: 'Không tìm thấy danh mục chi tiêu phù hợp để tạo ngân sách.',
      });
    }

    // Kiểm tra trùng ngân sách cùng user + tháng + danh mục (US-BDG-03)
    const existing = await Budget.findOne({
      userId,
      month: targetMonth,
      categoryId: finalCategoryId,
    });

    if (existing) {
      if (upsert === true) {
        existing.limitAmount = numericAmount;
        if (period) existing.period = period;
        if (alertThreshold50 !== undefined) existing.alertThreshold50 = Boolean(alertThreshold50);
        if (alertThreshold80 !== undefined) existing.alertThreshold80 = Boolean(alertThreshold80);
        if (alertThreshold100 !== undefined) existing.alertThreshold100 = Boolean(alertThreshold100);
        await existing.save();

        const updatedDoc = await Budget.findById(existing._id).populate(
          'categoryId',
          'name icon color type'
        );
        return res.status(200).json({
          success: true,
          upserted: true,
          message: 'Đã cập nhật hạn mức ngân sách cho danh mục này!',
          data: updatedDoc,
        });
      }

      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_BUDGET',
        message: 'Danh mục này đã có ngân sách trong kỳ. Vui lòng chỉnh sửa hạn mức hiện có.',
      });
    }

    const newBudget = await Budget.create({
      userId,
      categoryId: finalCategoryId,
      limitAmount: numericAmount,
      month: targetMonth,
      period: period || 'monthly',
      alertThreshold50: alertThreshold50 !== undefined ? Boolean(alertThreshold50) : true,
      alertThreshold80: alertThreshold80 !== undefined ? Boolean(alertThreshold80) : true,
      alertThreshold100: alertThreshold100 !== undefined ? Boolean(alertThreshold100) : true,
    });

    const populated = await Budget.findById(newBudget._id).populate('categoryId', 'name icon color type');

    return res.status(201).json({
      success: true,
      message: 'Kích hoạt ngân sách thành công!',
      data: populated,
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_BUDGET',
        message: 'Danh mục này đã có ngân sách trong kỳ. Vui lòng chỉnh sửa hạn mức hiện có.',
      });
    }
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * PUT /api/budgets/:id - Cập nhật ngân sách
 */
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'ID ngân sách không hợp lệ.' });
    }

    const budget = await Budget.findOne({ _id: id, userId: req.user.id });
    if (!budget) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy ngân sách.' });
    }

    const { limitAmount, period, alertThreshold50, alertThreshold80, alertThreshold100 } = req.body;
    if (limitAmount !== undefined) {
      const num = Number(limitAmount);
      if (isNaN(num) || num < 0) {
        return res.status(400).json({ success: false, message: 'Hạn mức ngân sách phải là số >= 0.' });
      }
      budget.limitAmount = num;
    }
    if (period) budget.period = period;
    if (alertThreshold50 !== undefined) budget.alertThreshold50 = Boolean(alertThreshold50);
    if (alertThreshold80 !== undefined) budget.alertThreshold80 = Boolean(alertThreshold80);
    if (alertThreshold100 !== undefined) budget.alertThreshold100 = Boolean(alertThreshold100);

    await budget.save();
    const updated = await Budget.findById(budget._id).populate('categoryId', 'name icon color type');

    return res.json({ success: true, message: 'Cập nhật ngân sách thành công!', data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * DELETE /api/budgets/:id - Xóa ngân sách
 */
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'ID ngân sách không hợp lệ.' });
    }

    const budget = await Budget.findOneAndDelete({ _id: id, userId: req.user.id });
    if (!budget) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy ngân sách.' });
    }

    return res.json({ success: true, message: 'Xóa ngân sách thành công!' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

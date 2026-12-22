const User = require('../models/User');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const ChatConversation = require('../models/ChatConversation');
const ChatAction = require('../models/ChatAction');
const ChatPolicy = require('../models/ChatPolicy');
const { validateCategoryPayload } = require('../utils/categoryValidation');
const {
  getEffectivePolicy,
  getPublicPolicySummary,
} = require('../services/chat/policy');
const { isConfigured: isAiConfigured, getApiKeys } = require('../services/chat/gemini');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAME_COLLATION = { locale: 'vi', strength: 2 };

const serializeUser = (u) => {
  if (!u) return u;
  const obj = typeof u.toObject === 'function' ? u.toObject() : { ...u };
  const id = String(obj._id || obj.id || '');
  return { ...obj, id };
};

const serializeCategory = (c) => {
  if (!c) return c;
  const obj = typeof c.toObject === 'function' ? c.toObject() : { ...c };
  const id = String(obj._id || obj.id || '');
  return {
    ...obj,
    id,
    _id: id,
  };
};

async function findDuplicateDefaultCategory(name, type, excludeId = null) {
  if (!Category || typeof Category.findOne !== 'function') return null;
  const filter = {
    isDefault: true,
    isDeleted: { $ne: true },
    name,
    type,
  };
  if (excludeId) filter._id = { $ne: excludeId };
  const q = Category.findOne(filter);
  if (!q) return null;
  if (typeof q.collation === 'function') {
    const res = q.collation(NAME_COLLATION);
    return res && typeof res.lean === 'function' ? res.lean() : res;
  }
  return typeof q.lean === 'function' ? q.lean() : q;
}

/**
 * 1. Thống kê tổng quan hệ thống (Metrics)
 */
exports.getMetrics = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ status: 'active' });
    const lockedUsers = await User.countDocuments({ status: 'locked' });
    const adminUsers = await User.countDocuments({ role: 'admin' });
    const regularUsers = totalUsers - adminUsers;

    const totalTransactions = await Transaction.countDocuments();
    const totalCategories = await Category.countDocuments({
      isDefault: true,
      isDeleted: { $ne: true },
    });

    return res.json({
      success: true,
      metrics: {
        totalUsers,
        activeUsers,
        lockedUsers,
        adminUsers,
        regularUsers,
        totalTransactions,
        totalDefaultCategories: totalCategories,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 2. Lấy danh sách người dùng (Users List) có tìm kiếm và phân trang
 */
exports.getUsers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const { search, role, status } = req.query;
    const filter = {};

    if (role && ['user', 'admin'].includes(role)) {
      filter.role = role;
    }
    if (status && ['active', 'locked'].includes(status)) {
      filter.status = status;
    }

    if (search && String(search).trim()) {
      const q = escapeRegex(String(search).trim());
      filter.$or = [
        { email: { $regex: q, $options: 'i' } },
        { username: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
      ];
    }

    const total = await User.countDocuments(filter);
    const rawUsers = await User.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const users = (rawUsers || []).map(serializeUser);

    return res.json({
      success: true,
      users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 3. Khóa hoặc Mở khóa tài khoản người dùng
 */
exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['active', 'locked'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ. Chỉ chấp nhận active hoặc locked.' });
    }

    // Bảo vệ an toàn: Admin không thể tự khóa chính mình
    if (id === req.user.id || id === req.user._id?.toString()) {
      return res.status(400).json({ success: false, message: 'Không thể tự khóa tài khoản của chính mình.' });
    }

    if (status === 'locked' && typeof User.findById === 'function') {
      const targetQuery = User.findById(id);
      const target = targetQuery && typeof targetQuery.select === 'function'
        ? await targetQuery.select('role status')
        : await targetQuery;
      if (target && target.role === 'admin' && target.status === 'active') {
        const activeAdminCount = await User.countDocuments({ role: 'admin', status: 'active' });
        if (activeAdminCount <= 1) {
          return res.status(400).json({
            success: false,
            message: 'Hệ thống phải duy trì ít nhất 1 Quản trị viên đang hoạt động.',
          });
        }
      }
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true }
    ).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng.' });
    }

    return res.json({
      success: true,
      message: status === 'locked' ? 'Đã khóa tài khoản người dùng.' : 'Đã mở khóa tài khoản người dùng.',
      user: serializeUser(user),
    });
  } catch (error) {
    if (error && error.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'ID người dùng không hợp lệ.' });
    }
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 4. Nâng quyền hoặc Hạ quyền người dùng (Role Management)
 */
exports.updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Vai trò không hợp lệ. Chỉ chấp nhận user hoặc admin.' });
    }

    // Bảo vệ an toàn: Admin không thể tự tước quyền của chính mình
    if ((id === req.user.id || id === req.user._id?.toString()) && role === 'user') {
      return res.status(400).json({ success: false, message: 'Không thể tự tước quyền Quản trị của chính mình.' });
    }

    // Bảo vệ Admin cuối cùng: Không được hạ quyền Admin cuối cùng trong hệ thống
    if (role === 'user') {
      const activeAdminCount = await User.countDocuments({ role: 'admin', status: 'active' });
      if (activeAdminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Hệ thống phải duy trì ít nhất 1 Quản trị viên đang hoạt động.',
        });
      }
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { role } },
      { new: true }
    ).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng.' });
    }

    return res.json({
      success: true,
      message: role === 'admin' ? 'Đã nâng cấp tài khoản thành Quản trị viên (Admin).' : 'Đã chuyển tài khoản về Người dùng (User).',
      user: serializeUser(user),
    });
  } catch (error) {
    if (error && error.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'ID người dùng không hợp lệ.' });
    }
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 5. Lấy danh sách danh mục hệ thống mặc định
 */
exports.getCategories = async (req, res) => {
  try {
    const filter = { isDefault: true, isDeleted: { $ne: true } };
    if (req.query.type && ['expense', 'income'].includes(req.query.type)) {
      filter.type = req.query.type;
    }

    const q = Category.find(filter);
    let rawCategories;
    if (q && typeof q.sort === 'function') {
      const sorted = q.sort({ type: 1, name: 1 });
      rawCategories = sorted && typeof sorted.lean === 'function' ? await sorted.lean() : await sorted;
    } else {
      rawCategories = await q;
    }

    const categories = (rawCategories || []).map(serializeCategory);
    return res.json({
      success: true,
      categories,
      data: categories,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 6. Thêm danh mục hệ thống mặc định (Default Category)
 */
exports.createCategory = async (req, res) => {
  try {
    const check = validateCategoryPayload(req.body || {}, {
      defaultIcon: 'tag',
      defaultColor: '#0284C7',
    });
    if (!check.valid) {
      return res.status(400).json({ success: false, message: check.error });
    }

    const { name, type, icon, color } = check.value;
    const existing = await findDuplicateDefaultCategory(name, type);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Danh mục hệ thống cùng tên và loại đã tồn tại.',
      });
    }

    const category = await Category.create({
      name,
      type,
      icon,
      color,
      isDefault: true,
      userId: null,
      isDeleted: false,
    });

    const serialized = serializeCategory(category);
    return res.status(201).json({
      success: true,
      message: 'Tạo danh mục hệ thống thành công!',
      category: serialized,
      data: serialized,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 7. Sửa danh mục hệ thống mặc định
 */
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const check = validateCategoryPayload(req.body || {}, { partial: true });
    if (!check.valid) {
      return res.status(400).json({ success: false, message: check.error });
    }

    if (Object.keys(check.value).length === 0) {
      return res.status(400).json({ success: false, message: 'Không có dữ liệu cần cập nhật.' });
    }

    const current = typeof Category.findOne === 'function'
      ? await Category.findOne({ _id: id, isDefault: true, isDeleted: { $ne: true } })
      : null;

    if (typeof Category.findOne === 'function' && !current) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy danh mục hệ thống.' });
    }

    const targetName = check.value.name || current?.name;
    const targetType = check.value.type || current?.type;
    if (targetName && targetType && (check.value.name || check.value.type)) {
      const dup = await findDuplicateDefaultCategory(targetName, targetType, id);
      if (dup) {
        return res.status(409).json({
          success: false,
          message: 'Danh mục hệ thống cùng tên và loại đã tồn tại.',
        });
      }
    }

    const category = await Category.findOneAndUpdate(
      { _id: id, isDefault: true, isDeleted: { $ne: true } },
      { $set: check.value },
      { new: true }
    );

    if (!category) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy danh mục hệ thống.' });
    }

    const serialized = serializeCategory(category);
    return res.json({
      success: true,
      message: 'Cập nhật danh mục hệ thống thành công!',
      category: serialized,
      data: serialized,
    });
  } catch (error) {
    if (error && error.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'ID danh mục không hợp lệ.' });
    }
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 8. Xóa mềm danh mục hệ thống mặc định (an toàn với Transaction & Budget đang tham chiếu)
 */
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const category = typeof Category.findOne === 'function'
      ? await Category.findOne({ _id: id, isDefault: true, isDeleted: { $ne: true } })
      : null;

    if (!category) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy danh mục hệ thống.' });
    }

    const [referencedTransactions, referencedBudgets] = await Promise.all([
      typeof Transaction.countDocuments === 'function'
        ? Transaction.countDocuments({ categoryId: category._id })
        : 0,
      Budget && typeof Budget.countDocuments === 'function'
        ? Budget.countDocuments({ categoryId: category._id })
        : 0,
    ]);

    category.isDeleted = true;
    category.deletedAt = new Date();
    await category.save();

    return res.json({
      success: true,
      softDeleted: true,
      referencedTransactions,
      referencedBudgets,
      message:
        referencedTransactions > 0 || referencedBudgets > 0
          ? `Đã ẩn danh mục hệ thống (giữ nguyên ${referencedTransactions} giao dịch và ${referencedBudgets} ngân sách lịch sử).`
          : 'Đã xóa mềm danh mục hệ thống.',
    });
  } catch (error) {
    if (error && error.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'ID danh mục không hợp lệ.' });
    }
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 9. Tổng quan giám sát Chatbot AI & Quy tắc / Phân quyền (Admin Governance)
 */
exports.getChatbotOverview = async (req, res) => {
  try {
    const since24h = new Date(Date.now() - 24 * 3600 * 1000);
    const [
      policy,
      totalConversations,
      conversations24h,
      pendingActions,
      confirmedActions,
      cancelledActions,
    ] = await Promise.all([
      getEffectivePolicy(),
      typeof ChatConversation.countDocuments === 'function' ? ChatConversation.countDocuments() : 0,
      typeof ChatConversation.countDocuments === 'function'
        ? ChatConversation.countDocuments({ updatedAt: { $gte: since24h } })
        : 0,
      typeof ChatAction.countDocuments === 'function'
        ? ChatAction.countDocuments({ status: 'pending' })
        : 0,
      typeof ChatAction.countDocuments === 'function'
        ? ChatAction.countDocuments({ status: 'confirmed' })
        : 0,
      typeof ChatAction.countDocuments === 'function'
        ? ChatAction.countDocuments({ status: 'cancelled' })
        : 0,
    ]);

    const summary = getPublicPolicySummary(policy);
    return res.json({
      success: true,
      data: {
        status: {
          aiConfigured: isAiConfigured(),
          configuredKeyCount: getApiKeys().length,
          modelName: process.env.GEMINI_MODEL || 'Chưa cấu hình',
        },
        stats: {
          totalConversations,
          conversations24h,
          pendingActions,
          confirmedActions,
          cancelledActions,
        },
        ...summary,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * 10. Đọc / Cập nhật cấu hình Rule & Quota Chatbot
 */
exports.getChatbotPolicy = async (req, res) => {
  try {
    const policy = await getEffectivePolicy();
    return res.json({ success: true, data: getPublicPolicySummary(policy) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

exports.updateChatbotPolicy = async (req, res) => {
  try {
    const body = req.body || {};
    const update = {};

    for (const key of ['enabled', 'allowBillOcr', 'allowDraftTransactions', 'allowDraftBudgets']) {
      if (body[key] !== undefined) {
        if (typeof body[key] !== 'boolean') {
          return res.status(400).json({ success: false, message: `Trường ${key} phải là boolean.` });
        }
        update[key] = body[key];
      }
    }

    if (body.messageQuotaPerMinute !== undefined) {
      const q = Number(body.messageQuotaPerMinute);
      if (!Number.isInteger(q) || q < 1 || q > 60) {
        return res.status(400).json({
          success: false,
          message: 'Giới hạn tin nhắn/phút phải là số nguyên từ 1 đến 60.',
        });
      }
      update.messageQuotaPerMinute = q;
    }

    if (body.actionQuotaPerMinute !== undefined) {
      const q = Number(body.actionQuotaPerMinute);
      if (!Number.isInteger(q) || q < 1 || q > 120) {
        return res.status(400).json({
          success: false,
          message: 'Giới hạn xác nhận/phút phải là số nguyên từ 1 đến 120.',
        });
      }
      update.actionQuotaPerMinute = q;
    }

    if (Object.keys(update).length === 0) {
      return res.status(400).json({ success: false, message: 'Không có cấu hình nào được gửi lên.' });
    }

    if (req.user?.id && /^[0-9a-fA-F]{24}$/.test(String(req.user.id))) {
      update.updatedBy = req.user.id;
    }

    const updated = await ChatPolicy.findOneAndUpdate(
      { key: 'default' },
      { $set: update, $setOnInsert: { key: 'default' } },
      { upsert: true, new: true }
    ).lean();

    const effective = {
      enabled: Boolean(updated?.enabled),
      allowBillOcr: Boolean(updated?.allowBillOcr),
      allowDraftTransactions: Boolean(updated?.allowDraftTransactions),
      allowDraftBudgets: Boolean(updated?.allowDraftBudgets),
      messageQuotaPerMinute: Number(updated?.messageQuotaPerMinute) || 10,
      actionQuotaPerMinute: Number(updated?.actionQuotaPerMinute) || 30,
    };

    return res.json({
      success: true,
      message: 'Đã cập nhật quy tắc & giới hạn Chatbot thành công!',
      data: getPublicPolicySummary(effective),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

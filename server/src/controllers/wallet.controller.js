const realtimeService = require('../services/realtime.service');
const mongoose = require('mongoose');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const { generateAccountNumber, generatePrettyAccountNumber, isAccountNumberTaken } = require('../utils/accountNumber');
const { validateNoteForCategory } = require('../utils/categoryRules');
const { runInTransaction, sessionOpts, withSession, createDoc } = require('../utils/dbTransaction');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const WALLET_TYPES = ['cash', 'bank', 'savings'];
const WALLET_CURRENCIES = ['VND', 'USD', 'EUR'];
const INITIAL_BALANCE_NOTE = 'Số dư ban đầu';
const INITIAL_BALANCE_CATEGORY = 'Khác (Thu)';

// Danh mục thu cho phép chọn khi nạp tiền (mặc định: Lương)
const TOPUP_CATEGORY_NAMES = ['Lương', 'Thưởng', 'Công việc phụ', 'Vay mượn', 'Đầu tư', 'Kinh doanh', 'Khác (Thu)'];
const DEFAULT_TOPUP_CATEGORY = 'Lương';
const TOPUP_MAX_AMOUNT = 100000000;
const IDEMPOTENCY_KEY_MAX = 100;

const fail = (res, status, message) => res.status(status).json({ success: false, message });

/**
 * Chuyển giá trị balance về số hữu hạn. Trả về null nếu không hợp lệ.
 * Chỉ nhận number hoặc chuỗi số (không rỗng), từ chối NaN/Infinity/boolean/null.
 */
const parseBalance = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

// Tất cả các loại ví (cash, bank, savings) đều bắt buộc số dư >= 0.

/**
 * GET /api/wallets - Lấy danh sách ví của người dùng
 */
exports.list = async (req, res) => {
  try {
    const userId = req.user.id;
    // Tự động chuẩn hóa an toàn ví loại cũ (credit_card, investment) nếu còn sót trong DB về 'bank' và kẹp balance >= 0
    if (typeof Wallet.updateMany === 'function') {
      try {
        await Wallet.updateMany(
          { userId, type: { $nin: WALLET_TYPES } },
          [{ $set: { type: 'bank', balance: { $max: ['$balance', 0] } } }]
        );
      } catch {
        // Bỏ qua nếu mock hoặc phiên bản Mongo không hỗ trợ pipeline update
      }
    }
    let wallets = await Wallet.find({ userId, isArchived: { $ne: true } }).sort({ createdAt: 1 });

    // Nếu user chưa có ví nào, tự động tạo 1 ví tiền mặt mặc định (chưa có STK – user sẽ tự chọn sau)
    if (wallets.length === 0) {
      const defaultWallet = await Wallet.create({
        userId,
        name: 'Ví tiền mặt',
        type: 'cash',
        balance: 0,
        currency: 'VND',
        // accountNumber để null → app sẽ bắt user tự chọn qua AccountSetupModal
      });
      wallets = [defaultWallet];
    }

    return res.json({ success: true, data: wallets });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * GET /api/wallets/default - Lấy ví mặc định đầu tiên
 */
exports.getDefault = async (req, res) => {
  try {
    const userId = req.user.id;
    let wallet = await Wallet.findOne({ userId, isArchived: { $ne: true } }).sort({ createdAt: 1 });

    if (!wallet) {
      wallet = await Wallet.create({
        userId,
        name: 'Ví tiền mặt',
        type: 'cash',
        balance: 0,
        currency: 'VND',
        // accountNumber để null → app sẽ bắt user tự chọn
      });
    }

    return res.json({ success: true, data: wallet });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * POST /api/wallets - Tạo ví mới (tự sinh STK 10 chữ số nếu không truyền)
 */
exports.create = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, type, balance, currency, accountNumber, bankName } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return fail(res, 400, 'Tên ví là bắt buộc.');
    }

    const walletType = type === undefined ? 'cash' : type;
    if (!WALLET_TYPES.includes(walletType)) {
      return fail(res, 400, 'Loại ví không hợp lệ.');
    }

    let finalCurrency = 'VND';
    if (currency !== undefined) {
      if (!WALLET_CURRENCIES.includes(currency)) {
        return fail(res, 400, 'Loại tiền tệ không hợp lệ (VND, USD, EUR).');
      }
      finalCurrency = currency;
    }

    let initialBalance = 0;
    if (balance !== undefined && balance !== null && balance !== '') {
      initialBalance = parseBalance(balance);
      if (initialBalance === null) return fail(res, 400, 'Số dư phải là một số hợp lệ.');
    }
    if (initialBalance < 0) {
      return fail(res, 400, 'Số dư không được âm.');
    }

    if (walletType === 'cash') {
      const existingCash = await Wallet.findOne({
        userId,
        type: 'cash',
        isArchived: { $ne: true },
      });
      if (existingCash) {
        return fail(res, 409, 'Bạn đã có Ví tiền mặt. Mỗi tài khoản chỉ có tối đa 1 Ví tiền mặt.');
      }
    }

    let finalAccountNumber = null;
    if (accountNumber !== undefined && accountNumber !== null && String(accountNumber).trim() !== '') {
      const accStr = String(accountNumber).trim();
      if (!/^\d{10}$/.test(accStr)) {
        return fail(res, 400, 'Số tài khoản phải gồm đúng 10 chữ số.');
      }
      const existing = await Wallet.findOne({ accountNumber: accStr });
      if (existing) {
        return fail(res, 409, 'Số tài khoản đã tồn tại trên hệ thống.');
      }
      finalAccountNumber = accStr;
    }
    // Không tự cấp STK ngẫu nhiên nữa – user sẽ chọn qua AccountSetupModal

    const wallet = await runInTransaction(async (session) => {
      const createdWallet = await createDoc(
        Wallet,
        {
          userId,
          name: name.trim(),
          type: walletType,
          balance: initialBalance,
          currency: finalCurrency,
          // Chỉ gán accountNumber khi thực sự có giá trị – tránh lưu null vào index unique
          ...(finalAccountNumber ? { accountNumber: finalAccountNumber } : {}),
          bankName: bankName ? String(bankName).trim() : null,
        },
        session
      );

      // Ghi nhận số dư ban đầu thành giao dịch thu để sổ sách khớp trong cùng transaction
      if (initialBalance > 0) {
        const category = await withSession(
          Category.findOne({
            userId: null,
            isDefault: true,
            type: 'income',
            name: INITIAL_BALANCE_CATEGORY,
          }),
          session
        );
        if (category) {
          try {
            await createDoc(
              Transaction,
              {
                userId,
                walletId: createdWallet._id,
                categoryId: category._id,
                amount: initialBalance,
                type: 'income',
                note: INITIAL_BALANCE_NOTE,
                transactionDate: new Date(),
              },
              session
            );
          } catch (txErr) {
            if (!session) await Wallet.deleteOne({ _id: createdWallet._id });
            throw txErr;
          }
        }
      }

      return createdWallet;
    });

    return res.status(201).json({ success: true, message: 'Tạo ví thành công!', data: wallet });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * GET /api/wallets/:id - Chi tiết một ví
 */
exports.getById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID ví không hợp lệ.');

    const wallet = await Wallet.findOne({ _id: id, userId, isArchived: { $ne: true } });
    if (!wallet) return fail(res, 404, 'Không tìm thấy ví.');

    return res.json({ success: true, data: wallet });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * PATCH /api/wallets/:id - Cập nhật ví
 */
exports.update = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID ví không hợp lệ.');

    const wallet = await Wallet.findOne({ _id: id, userId, isArchived: { $ne: true } });
    if (!wallet) return fail(res, 404, 'Không tìm thấy ví.');

    const body = req.body || {};
    const updates = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim()) {
        return fail(res, 400, 'Tên ví là bắt buộc.');
      }
      updates.name = body.name.trim();
    }

    let nextType = wallet.type;
    if (body.type !== undefined) {
      if (!WALLET_TYPES.includes(body.type)) return fail(res, 400, 'Loại ví không hợp lệ.');
      if (body.type === 'cash' && wallet.type !== 'cash') {
        const existingCash = await Wallet.findOne({
          _id: { $ne: id },
          userId,
          type: 'cash',
          isArchived: { $ne: true },
        });
        if (existingCash) {
          return fail(res, 409, 'Bạn đã có Ví tiền mặt. Mỗi tài khoản chỉ có tối đa 1 Ví tiền mặt.');
        }
      }
      nextType = body.type;
      updates.type = body.type;
    }

    if (body.currency !== undefined) {
      if (!WALLET_CURRENCIES.includes(body.currency)) {
        return fail(res, 400, 'Loại tiền tệ không hợp lệ (VND, USD, EUR).');
      }
      updates.currency = body.currency;
    }

    let nextBalance = wallet.balance;
    if (body.balance !== undefined) {
      const parsed = parseBalance(body.balance);
      if (parsed === null) return fail(res, 400, 'Số dư phải là một số hợp lệ.');
      nextBalance = parsed;
    }

    if (nextBalance < 0) {
      return fail(res, 400, 'Số dư không được âm.');
    }
    if (body.balance !== undefined && nextBalance !== wallet.balance) {
      updates.balance = nextBalance;
      updates.lastManualAdjustment = { from: wallet.balance, to: nextBalance, at: new Date() };
    }

    if (body.bankName !== undefined) {
      updates.bankName = body.bankName ? String(body.bankName).trim() : null;
    }

    if (body.accountNumber !== undefined) {
      if (body.accountNumber === null || String(body.accountNumber).trim() === '') {
        // Xóa field accountNumber hoàn toàn thay vì gán null – tránh vi phạm partial unique index
        updates.$unset = { accountNumber: '' };
      } else {
        const accStr = String(body.accountNumber).trim();
        if (!/^\d{10}$/.test(accStr)) {
          return fail(res, 400, 'Số tài khoản phải gồm đúng 10 chữ số.');
        }
        const existing = await Wallet.findOne({ _id: { $ne: id }, accountNumber: accStr });
        if (existing) {
          return fail(res, 409, 'Số tài khoản đã tồn tại trên hệ thống.');
        }
        updates.accountNumber = accStr;
      }
    }

    if (body.isExcludedFromNetWorth !== undefined) {
      if (typeof body.isExcludedFromNetWorth !== 'boolean') {
        return fail(res, 400, 'isExcludedFromNetWorth phải là true hoặc false.');
      }
      updates.isExcludedFromNetWorth = body.isExcludedFromNetWorth;
    }

    if (Object.keys(updates).length === 0) {
      return fail(res, 400, 'Không có thông tin nào để cập nhật.');
    }

    const updated = await Wallet.findOneAndUpdate(
      { _id: id, userId, isArchived: { $ne: true } },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!updated) return fail(res, 404, 'Không tìm thấy ví.');

    return res.json({ success: true, message: 'Cập nhật ví thành công!', data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * DELETE /api/wallets/:id - Lưu trữ (soft delete) ví
 */
exports.remove = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID ví không hợp lệ.');

    const wallet = await Wallet.findOne({ _id: id, userId, isArchived: { $ne: true } });
    if (!wallet) return fail(res, 404, 'Không tìm thấy ví.');

    const activeCount = await Wallet.countDocuments({ userId, isArchived: { $ne: true } });
    if (activeCount <= 1) {
      return fail(res, 400, 'Không thể xóa ví cuối cùng. Hãy tạo ví khác trước.');
    }

    if (Number(wallet.balance || 0) > 0) {
      return res.status(400).json({
        success: false,
        code: 'WALLET_BALANCE_NOT_ZERO',
        message: 'Không thể xóa ví đang còn số dư. Vui lòng chuyển hết tiền sang ví khác trước khi xóa.',
      });
    }

    if (wallet.accountNumber) {
      await Wallet.updateOne(
        { _id: id, userId },
        { $set: { isArchived: true }, $unset: { accountNumber: '' } }
      );
      if (wallet.type === 'bank') {
        const remainingBankWallet = await Wallet.findOne(
          {
            _id: { $ne: id },
            userId,
            type: 'bank',
            isArchived: { $ne: true },
          },
          null,
          { sort: { createdAt: 1 } }
        );
        if (remainingBankWallet) {
          await Wallet.updateOne(
            { _id: remainingBankWallet._id, userId },
            { $set: { accountNumber: wallet.accountNumber } }
          );
        }
      }
    } else {
      await Wallet.updateOne({ _id: id, userId }, { $set: { isArchived: true } });
    }
    return res.json({ success: true, message: 'Đã xóa ví.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};


/**
 * POST /api/wallets/:id/topup - Nạp tiền vào ví
 */
exports.topup = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID ví không hợp lệ.');

    const body = req.body || {};
    const amount = parseBalance(body.amount);
    if (amount === null || amount <= 0) return fail(res, 400, 'Số tiền nạp phải là số lớn hơn 0.');
    if (amount > TOPUP_MAX_AMOUNT) {
      return fail(res, 400, `Số tiền nạp tối đa mỗi lần là ${TOPUP_MAX_AMOUNT.toLocaleString('vi-VN')} đ.`);
    }

    let idempotencyKey;
    if (body.idempotencyKey !== undefined && body.idempotencyKey !== null) {
      if (
        typeof body.idempotencyKey !== 'string' ||
        !body.idempotencyKey.trim() ||
        body.idempotencyKey.length > IDEMPOTENCY_KEY_MAX
      ) {
        return fail(res, 400, 'idempotencyKey không hợp lệ.');
      }
      idempotencyKey = body.idempotencyKey.trim();
    }

    // Gửi lại cùng khóa: trả kết quả cũ, không nạp lần nữa
    const replay = async () => {
      const existing = await Transaction.findOne({ userId, idempotencyKey });
      if (!existing) return null;
      if (String(existing.walletId) !== String(id)) {
        fail(res, 409, 'idempotencyKey đã được dùng cho một ví khác.');
        return true;
      }
      const current = await Wallet.findOne({ _id: id, userId });
      res.json({
        success: true,
        message: 'Giao dịch nạp tiền này đã được ghi nhận trước đó.',
        idempotent: true,
        data: { wallet: current, transaction: existing },
      });
      return true;
    };
    if (idempotencyKey && (await replay())) return;

    const wallet = await Wallet.findOne({ _id: id, userId, isArchived: { $ne: true } });
    if (!wallet) return fail(res, 404, 'Không tìm thấy ví.');

    // Danh mục: mặc định "Lương"; chỉ nhận danh mục thu mặc định trong danh sách cho phép
    let category;
    if (body.categoryId !== undefined && body.categoryId !== null && body.categoryId !== '') {
      if (typeof body.categoryId !== 'string' || !isValidId(body.categoryId)) {
        return fail(res, 400, 'ID danh mục không hợp lệ.');
      }
      category = await Category.findOne({
        _id: body.categoryId,
        userId: null,
        isDefault: true,
        type: 'income',
        isDeleted: { $ne: true },
      });
      if (!category || !TOPUP_CATEGORY_NAMES.includes(category.name)) {
        return fail(res, 400, 'Danh mục không hợp lệ cho việc nạp tiền.');
      }
    } else {
      category = await Category.findOne({
        userId: null,
        isDefault: true,
        type: 'income',
        name: DEFAULT_TOPUP_CATEGORY,
      });
      if (!category) return fail(res, 500, 'Chưa có danh mục mặc định "Lương". Hãy chạy seed danh mục.');
    }

    const note = typeof body.note === 'string' ? body.note.trim() : '';
    const noteError = validateNoteForCategory(category, note);
    if (noteError) return fail(res, 400, noteError);

    // Cộng số dư và ghi giao dịch thu trong cùng Database Transaction
    let updatedWallet;
    let transaction;
    try {
      const txResult = await runInTransaction(async (session) => {
        const nextWallet = await Wallet.findOneAndUpdate(
          { _id: id, userId, isArchived: { $ne: true } },
          { $inc: { balance: amount } },
          sessionOpts(session, { new: true })
        );
        if (!nextWallet) {
          const notFoundErr = new Error('Không tìm thấy ví.');
          notFoundErr.status = 404;
          throw notFoundErr;
        }

        try {
          const createdTx = await createDoc(
            Transaction,
            {
              userId,
              walletId: wallet._id,
              categoryId: category._id,
              amount,
              type: 'income',
              note,
              transactionDate: new Date(),
              ...(idempotencyKey ? { idempotencyKey } : {}),
            },
            session
          );
          return { updatedWallet: nextWallet, transaction: createdTx };
        } catch (txErr) {
          if (!session) {
            await Wallet.findByIdAndUpdate(wallet._id, { $inc: { balance: -amount } }, { new: true });
          }
          throw txErr;
        }
      });
      updatedWallet = txResult.updatedWallet;
      transaction = txResult.transaction;
    } catch (err) {
      if (err && err.status === 404) return fail(res, 404, err.message);
      // Hai request cùng khóa chạy song song: request đến sau trả kết quả của request trước
      if (err && err.code === 11000 && idempotencyKey && (await replay())) return;
      throw err;
    }

    realtimeService.emitBalanceChange(userId, {
      transactionId: transaction && transaction._id ? String(transaction._id) : undefined,
      type: 'income',
      direction: 'in',
      amount,
      walletId: updatedWallet._id,
      walletName: updatedWallet.name,
      newBalance: updatedWallet.balance,
      note: note || `Nạp tiền vào ví ${updatedWallet.name}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Nạp tiền thành công!',
      data: { wallet: updatedWallet, transaction },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * GET /api/wallets/suggest-account
 * Trả về 1 số tài khoản "đẹp" (dễ nhớ) chưa tồn tại trong DB.
 * Dùng cho option "Để hệ thống chọn số đẹp" trong AccountSetupModal.
 */
exports.suggestAccount = async (req, res) => {
  try {
    const pretty = await generatePrettyAccountNumber();
    return res.json({ success: true, data: { accountNumber: pretty } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * POST /api/wallets/check-account
 * Kiểm tra số tài khoản người dùng tự nhập có bị trùng hoặc sai định dạng không.
 * Body: { accountNumber: string }
 */
exports.checkAccount = async (req, res) => {
  try {
    const { accountNumber } = req.body || {};
    if (!accountNumber || typeof accountNumber !== 'string') {
      return res.status(400).json({ success: false, code: 'MISSING', message: 'Vui lòng nhập số tài khoản.' });
    }
    const acc = String(accountNumber).trim();
    if (!/^\d{10}$/.test(acc)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_FORMAT',
        message: 'Số tài khoản phải gồm đúng 10 chữ số.',
      });
    }
    const taken = await isAccountNumberTaken(acc);
    if (taken) {
      return res.status(409).json({
        success: false,
        code: 'TAKEN',
        message: 'Số tài khoản này đã được sử dụng. Vui lòng chọn số khác.',
      });
    }
    return res.json({ success: true, message: 'Số tài khoản hợp lệ và chưa được sử dụng.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * POST /api/wallets/:id/set-account
 * Gán số tài khoản cho ví (chỉ dùng 1 lần – khi ví chưa có STK).
 * Body: { accountNumber: string } – số đã được validate từ client/check-account
 */
exports.setAccount = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID ví không hợp lệ.');

    const wallet = await Wallet.findOne({ _id: id, userId, isArchived: { $ne: true } });
    if (!wallet) return fail(res, 404, 'Không tìm thấy ví.');

    if (wallet.accountNumber) {
      return res.status(400).json({
        success: false,
        code: 'ALREADY_SET',
        message: 'Ví này đã có số tài khoản. Không thể thay đổi.',
      });
    }

    const { accountNumber } = req.body || {};
    if (!accountNumber || typeof accountNumber !== 'string') {
      return fail(res, 400, 'Vui lòng cung cấp số tài khoản.');
    }
    const acc = String(accountNumber).trim();
    if (!/^\d{10}$/.test(acc)) {
      return fail(res, 400, 'Số tài khoản phải gồm đúng 10 chữ số.');
    }
    const taken = await isAccountNumberTaken(acc, wallet._id);
    if (taken) {
      return res.status(409).json({
        success: false,
        code: 'TAKEN',
        message: 'Số tài khoản này đã được sử dụng. Vui lòng chọn số khác.',
      });
    }

    wallet.accountNumber = acc;
    await wallet.save();

    return res.json({
      success: true,
      message: 'Đã cài đặt số tài khoản thành công!',
      data: wallet,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};


/**
 * GET /api/wallets/:id/detail
 * Trả về thông tin chi tiết ví kèm thống kê tổng thu/chi/số lượng giao dịch toàn lịch sử.
 */
exports.getWalletDetail = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID ví không hợp lệ.');

    const wallet = await Wallet.findOne({ _id: id, userId, isArchived: { $ne: true } }).lean();
    if (!wallet) return fail(res, 404, 'Không tìm thấy ví.');

    const walletObjId = new mongoose.Types.ObjectId(id);
    const userObjId = new mongoose.Types.ObjectId(userId);

    // Tính tổng thu/chi toàn lịch sử theo ví
    const statsAgg = await Transaction.aggregate([
      {
        $match: {
          userId: userObjId,
          $or: [{ walletId: walletObjId }, { destinationWalletId: walletObjId }],
        },
      },
      {
        $group: {
          _id: null,
          totalIncome: {
            $sum: {
              $cond: [
                {
                  $or: [
                    // Thu trực tiếp vào ví
                    { $and: [{ $in: ['$type', ['income', 'p2p_in', 'transfer_in']] }, { $eq: ['$walletId', walletObjId] }] },
                    // Transfer_out từ ví khác đến ví này
                    { $and: [{ $in: ['$type', ['transfer', 'transfer_out']] }, { $eq: ['$destinationWalletId', walletObjId] }] },
                  ],
                },
                '$amount',
                0,
              ],
            },
          },
          totalExpense: {
            $sum: {
              $cond: [
                {
                  $or: [
                    // Chi trực tiếp từ ví
                    { $and: [{ $in: ['$type', ['expense', 'p2p_out', 'transfer_out']] }, { $eq: ['$walletId', walletObjId] }] },
                    // Transfer_in đến ví khác (tức ví này bị trừ)
                    { $and: [{ $in: ['$type', ['transfer', 'transfer_in']] }, { $eq: ['$walletId', walletObjId] }] },
                  ],
                },
                '$amount',
                0,
              ],
            },
          },
          transactionCount: { $sum: 1 },
        },
      },
    ]);

    const stats = statsAgg[0]
      ? {
          totalIncome: statsAgg[0].totalIncome || 0,
          totalExpense: statsAgg[0].totalExpense || 0,
          transactionCount: statsAgg[0].transactionCount || 0,
        }
      : { totalIncome: 0, totalExpense: 0, transactionCount: 0 };

    return res.json({ success: true, data: { ...wallet, stats } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

/**
 * GET /api/wallets/:id/transactions
 * Lịch sử giao dịch của 1 ví cụ thể. Hỗ trợ filter + phân trang + summary thu/chi trong khoảng filter.
 * Query: page, limit, month (YYYY-MM), type, startDate, endDate
 */
exports.getWalletTransactions = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    if (!isValidId(id)) return fail(res, 400, 'ID ví không hợp lệ.');

    const wallet = await Wallet.findOne({ _id: id, userId, isArchived: { $ne: true } }).lean();
    if (!wallet) return fail(res, 404, 'Không tìm thấy ví.');

    const walletObjId = new mongoose.Types.ObjectId(id);
    const userObjId = new mongoose.Types.ObjectId(userId);
    const { type, month, startDate, endDate, page = 1, limit = 20 } = req.query;

    // Base filter: giao dịch liên quan đến ví (gửi hoặc nhận)
    const baseFilter = {
      userId: userObjId,
      $or: [{ walletId: walletObjId }, { destinationWalletId: walletObjId }],
    };

    // Lọc theo loại giao dịch
    if (type) {
      const VALID = ['expense', 'income', 'transfer', 'transfer_in', 'transfer_out', 'p2p_in', 'p2p_out'];
      if (VALID.includes(type)) baseFilter.type = type;
    }

    // Lọc theo tháng YYYY-MM
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [year, m] = month.split('-').map(Number);
      const start = new Date(Date.UTC(year, m - 1, 1, 0, 0, 0));
      const end = new Date(Date.UTC(year, m, 0, 23, 59, 59, 999));
      baseFilter.transactionDate = { $gte: start, $lte: end };
    } else if (startDate || endDate) {
      baseFilter.transactionDate = {};
      if (startDate) baseFilter.transactionDate.$gte = new Date(startDate);
      if (endDate) baseFilter.transactionDate.$lte = new Date(endDate);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    // Chạy song song: đếm tổng, lấy danh sách, tính summary
    const [total, transactions, summaryAgg] = await Promise.all([
      Transaction.countDocuments(baseFilter),
      Transaction.find(baseFilter)
        .sort({ transactionDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('walletId', 'name type currency accountNumber bankName')
        .populate('destinationWalletId', 'name type currency accountNumber bankName')
        .populate('categoryId', 'name icon color type')
        .lean(),
      Transaction.aggregate([
        { $match: baseFilter },
        {
          $group: {
            _id: null,
            totalIncome: {
              $sum: {
                $cond: [{ $in: ['$type', ['income', 'transfer_in', 'p2p_in']] }, '$amount', 0],
              },
            },
            totalExpense: {
              $sum: {
                $cond: [{ $in: ['$type', ['expense', 'transfer_out', 'p2p_out']] }, '$amount', 0],
              },
            },
          },
        },
      ]),
    ]);

    const summary = summaryAgg[0]
      ? {
          totalIncome: summaryAgg[0].totalIncome || 0,
          totalExpense: summaryAgg[0].totalExpense || 0,
          netCashFlow: (summaryAgg[0].totalIncome || 0) - (summaryAgg[0].totalExpense || 0),
        }
      : { totalIncome: 0, totalExpense: 0, netCashFlow: 0 };

    return res.json({
      success: true,
      data: transactions,
      summary,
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

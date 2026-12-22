const mongoose = require('mongoose');

const sessionOpts = (session, extra = {}) => (session ? { ...extra, session } : { ...extra });

const withSession = (query, session) =>
  session && query && typeof query.session === 'function' ? query.session(session) : query;

const createDoc = async (Model, doc, session) => {
  if (session) {
    const created = await Model.create([doc], { session });
    return Array.isArray(created) ? created[0] : created;
  }
  return Model.create(doc);
};

/**
 * Thực thi một hàm trong MongoDB Transaction.
 * Tự động tạo session, start transaction, commit hoặc abort khi có lỗi, và kết thúc session.
 * Khi mongoose chưa kết nối DB (ví dụ unit test mock model với readyState === 0), thực thi trực tiếp với session = null.
 *
 * @param {Function} workFn - Hàm async nhận (session), chứa các thao tác DB cần chạy transaction
 * @returns {Promise<any>} - Kết quả trả về từ workFn
 */
async function runInTransaction(workFn, options = {}) {
  const { requireReplicaSet = false } = options;
  if (!mongoose.connection || mongoose.connection.readyState !== 1) {
    return workFn(null);
  }

  const session = await mongoose.startSession();
  let ended = false;
  const closeSession = async () => {
    if (!ended) {
      ended = true;
      await session.endSession();
    }
  };

  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } catch (error) {
    const isStandaloneUnsupported =
      error &&
      ((error.message &&
        (error.message.includes('Transactions are not supported') ||
          error.message.includes('Transaction numbers are only allowed') ||
          error.message.includes('replica set'))) ||
        error.code === 20 ||
        error.codeName === 'IllegalOperation');

    if (isStandaloneUnsupported) {
      await closeSession();
      if (requireReplicaSet) {
        const err = new Error(
          'Database hiện tại chưa hỗ trợ Transaction (yêu cầu MongoDB Atlas hoặc Replica Set).'
        );
        err.status = 503;
        err.code = 'TRANSACTION_UNSUPPORTED';
        throw err;
      }
      // Fallback an toàn cho MongoDB local standalone (dev machine)
      return workFn(null);
    }
    throw error;
  } finally {
    await closeSession();
  }
}

module.exports = {
  runInTransaction,
  sessionOpts,
  withSession,
  createDoc,
};

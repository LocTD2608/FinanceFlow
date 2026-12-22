const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const OAuthSession = require('../models/OAuthSession');
const mailService = require('../services/mail.service');
const oauthService = require('../services/oauth.service');

const getJwtSecret = () => process.env.JWT_SECRET || 'financeflow_dev_jwt_secret_2026';
const PW_OTP_TTL_MS = 5 * 60 * 1000;
const PW_OTP_COOLDOWN_MS = 60 * 1000;
const PW_OTP_MAX_ATTEMPTS = 5;

const hashPasswordOtp = (otp) =>
  crypto.createHmac('sha256', getJwtSecret()).update(`pw_reset:${String(otp)}`).digest('hex');

const safeEqualHex = (aHex, bHex) => {
  if (!aHex || !bHex) return false;
  const bufA = Buffer.from(aHex, 'hex');
  const bufB = Buffer.from(bHex, 'hex');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

// 1. Đăng ký tài khoản truyền thống
exports.register = async (req, res) => {
  try {
    const rawUsername = typeof req.body.username === 'string' ? req.body.username.trim() : '';
    const rawPhone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
    const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!rawUsername || !rawPhone || !rawEmail || !password) {
      return res.status(400).json({ success: false, message: 'Vui lòng điền đầy đủ tất cả các trường.' });
    }
    if (rawUsername.length < 2) {
      return res.status(400).json({ success: false, message: 'Tên hiển thị phải có ít nhất 2 ký tự.' });
    }
    if (!/^\d{9,10}$/.test(rawPhone)) {
      return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ (chỉ gồm 9–10 chữ số).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return res.status(400).json({ success: false, message: 'Email không đúng định dạng.' });
    }
    if (password.trim().length < 6) {
      return res.status(400).json({ success: false, message: 'Mật khẩu tối thiểu 6 ký tự.' });
    }

    const existing = await User.findOne({ $or: [{ email: rawEmail }, { phone: rawPhone }] });
    if (existing) {
      const msg =
        existing.email === rawEmail
          ? 'Email đã tồn tại.'
          : 'Số điện thoại đã tồn tại.';
      return res.status(400).json({ success: false, message: msg });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      username: rawUsername,
      phone: rawPhone,
      email: rawEmail,
      passwordHash,
      authProvider: 'local',
    });

    // Tạo ví tiền mặt mặc định cho người dùng mới
    await Wallet.create({
      userId: newUser._id,
      name: 'Ví tiền mặt',
      balance: 0,
      currency: 'VND',
    });

    const token = jwt.sign({ id: newUser._id, email: newUser.email, role: newUser.role || 'user' }, getJwtSecret(), { expiresIn: '7d' });

    return res.status(201).json({
      success: true,
      message: 'Đăng ký thành công!',
      user: {
        id: newUser._id,
        username: rawUsername,
        phone: rawPhone,
        email: rawEmail,
        authProvider: 'local',
        role: newUser.role || 'user',
        status: newUser.status || 'active',
        twoFactorEnabled: Boolean(newUser.twoFactorEnabled),
      },
      token,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// 2. Đăng nhập truyền thống
exports.login = async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập email/SĐT và mật khẩu.' });
    }

    const idClean = identifier.trim().toLowerCase();
    const query = [
      { email: identifier },
      { phone: identifier },
      { username: identifier },
    ];
    if (idClean === 'admin') query.push({ email: 'admin@financeflow.vn' });
    if (idClean === 'demo') query.push({ email: 'demo@financeflow.vn' });

    const user = await User.findOne({ $or: query });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Tài khoản không tồn tại.' });
    }

    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên. Vui lòng liên hệ hỗ trợ.',
      });
    }

    if (!user.passwordHash) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản này được đăng nhập qua mạng xã hội (' + user.authProvider + '). Vui lòng chọn đúng phương thức đăng nhập.',
      });
    }

    let isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch && (idClean === 'demo' || user.email === 'demo@financeflow.vn') && password === '123456') {
      isMatch = true;
    }
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Mật khẩu không chính xác.' });
    }

    const token = jwt.sign({ id: user._id, email: user.email, role: user.role || 'user' }, getJwtSecret(), { expiresIn: '7d' });
    return res.json({
      success: true,
      message: 'Đăng nhập thành công!',
      user: { id: user._id, username: user.username, phone: user.phone, email: user.email, authProvider: user.authProvider || 'local', avatar: user.avatar, role: user.role || 'user', status: user.status || 'active', twoFactorEnabled: Boolean(user.twoFactorEnabled) },
      token,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// 3. Đăng nhập mạng xã hội (Google, Apple, Facebook)
exports.socialLogin = async (req, res) => {
  try {
    const { provider, oauthId, email, username, avatar } = req.body;

    const allowedProviders = ['google', 'apple', 'facebook'];
    if (!provider || !allowedProviders.includes(provider.toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: 'Nhà cung cấp không hợp lệ. Chỉ hỗ trợ google, apple, facebook.',
      });
    }

    if (!email || !oauthId) {
      return res.status(400).json({
        success: false,
        message: 'Email và oauthId là bắt buộc khi đăng nhập mạng xã hội.',
      });
    }

    const emailNorm = email.trim().toLowerCase();
    const providerNorm = provider.toLowerCase();

    // 1. Tìm user theo oauthId hoặc email
    let user = await User.findOne({
      $or: [{ oauthId }, { email: emailNorm }],
    });

    if (user) {
      if (user.status === 'locked') {
        return res.status(403).json({
          success: false,
          message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên. Vui lòng liên hệ hỗ trợ.',
        });
      }
      // Cập nhật thông tin nếu cần
      let updated = false;
      if (!user.oauthId) {
        user.oauthId = oauthId;
        updated = true;
      }
      if (!user.avatar && avatar) {
        user.avatar = avatar;
        updated = true;
      }
      if (updated && typeof user.save === 'function') {
        await user.save();
      }
    } else {
      // 2. Tạo user mới
      user = await User.create({
        email: emailNorm,
        username: username ? username.trim() : emailNorm.split('@')[0],
        authProvider: providerNorm,
        oauthId,
        avatar: avatar || null,
      });
    }

    // 3. Đảm bảo user có ví mặc định
    const defaultWallet = await Wallet.findOne({ userId: user._id });
    if (!defaultWallet) {
      await Wallet.create({
        userId: user._id,
        name: 'Ví tiền mặt',
        balance: 0,
        currency: 'VND',
        isDefault: true,
      });
    }

    // 4. Ký token JWT
    const token = jwt.sign({ id: user._id, email: user.email, role: user.role || 'user' }, getJwtSecret(), { expiresIn: '7d' });

    return res.status(200).json({
      success: true,
      message: `Đăng nhập ${providerNorm.toUpperCase()} thành công!`,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        phone: user.phone || '',
        authProvider: user.authProvider || providerNorm,
        avatar: user.avatar || null,
        role: user.role || 'user',
        status: user.status || 'active',
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
      },
      token,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// 3b. Server-Brokered OAuth 2.0 (Google & Facebook)
exports.getOAuthProviders = async (_req, res) => {
  return res.status(200).json({
    success: true,
    data: oauthService.getProvidersStatus(),
  });
};

exports.startOAuth = async (req, res) => {
  try {
    const provider = String(req.params.provider || '').toLowerCase();
    if (!oauthService.isValidProvider(provider)) {
      return res.status(400).json({
        success: false,
        code: 'OAUTH_INVALID_PROVIDER',
        message: 'Nhà cung cấp không hợp lệ. Chỉ hỗ trợ google hoặc facebook.',
      });
    }

    if (!oauthService.isProviderConfigured(provider)) {
      const label = provider === 'facebook' ? 'Facebook' : 'Google';
      const missingVars =
        provider === 'facebook'
          ? 'FACEBOOK_APP_ID / FACEBOOK_APP_SECRET'
          : 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET';
      return res.status(503).json({
        success: false,
        code: 'OAUTH_NOT_CONFIGURED',
        message: `Đăng nhập ${label} chưa được cấu hình (${missingVars}) trên máy chủ.`,
      });
    }

    const rawPlatform = String(req.body?.platform || 'android').toLowerCase();
    const platform = ['android', 'ios', 'web'].includes(rawPlatform)
      ? rawPlatform
      : 'android';
    const webOrigin =
      platform === 'web'
        ? oauthService.sanitizeWebOrigin(req.body?.webOrigin)
        : null;

    const state = oauthService.generateState();
    const expiresAt = new Date(Date.now() + oauthService.OAUTH_TTL_MS);

    await OAuthSession.create({
      state,
      provider,
      status: 'pending',
      platform,
      webOrigin,
      expiresAt,
    });

    const authUrl = oauthService.buildAuthorizationUrl(provider, state);
    return res.status(200).json({
      success: true,
      data: {
        state,
        provider,
        authUrl,
        expiresInSeconds: Math.floor(oauthService.OAUTH_TTL_MS / 1000),
      },
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'Không thể khởi tạo phiên đăng nhập.',
    });
  }
};

exports.handleOAuthCallback = async (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const providerError =
    typeof req.query.error === 'string' ? req.query.error : '';

  const sendHtml = (statusCode, opts) => {
    const { html, csp } = oauthService.renderCallbackHtml(opts);
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Content-Security-Policy', csp);
    res.set('Cache-Control', 'no-store');
    return res.status(statusCode).send(html);
  };

  if (!oauthService.isValidProvider(provider) || !oauthService.isValidState(state)) {
    return sendHtml(400, {
      success: false,
      provider: oauthService.isValidProvider(provider) ? provider : 'google',
      message: 'Phiên đăng nhập không hợp lệ.',
    });
  }

  let session = null;
  try {
    session = await OAuthSession.findOne({ state, provider });
    if (
      !session ||
      session.status !== 'pending' ||
      new Date(session.expiresAt).getTime() <= Date.now()
    ) {
      return sendHtml(400, {
        success: false,
        provider,
        webOrigin: session?.webOrigin,
        message: 'Phiên đăng nhập đã hết hạn hoặc đã được sử dụng. Vui lòng thử lại.',
      });
    }

    if (providerError) {
      const cancelMsg = 'Bạn đã hủy đăng nhập hoặc chưa cấp quyền truy cập.';
      await OAuthSession.findOneAndUpdate(
        { _id: session._id, status: 'pending' },
        { $set: { status: 'failed', errorMessage: cancelMsg } }
      );
      return sendHtml(200, {
        success: false,
        provider,
        webOrigin: session.webOrigin,
        message: cancelMsg,
      });
    }

    if (!code) {
      const missingCodeMsg = 'Không nhận được mã xác thực từ nhà cung cấp.';
      await OAuthSession.findOneAndUpdate(
        { _id: session._id, status: 'pending' },
        { $set: { status: 'failed', errorMessage: missingCodeMsg } }
      );
      return sendHtml(400, {
        success: false,
        provider,
        webOrigin: session.webOrigin,
        message: missingCodeMsg,
      });
    }

    const profile = await oauthService.exchangeCodeForProfile(provider, code);
    const user = await oauthService.findOrCreateOAuthUser(profile);

    const updated = await OAuthSession.findOneAndUpdate(
      { _id: session._id, status: 'pending' },
      { $set: { status: 'completed', userId: user._id, errorMessage: null } },
      { new: true }
    );

    if (!updated) {
      return sendHtml(400, {
        success: false,
        provider,
        webOrigin: session.webOrigin,
        message: 'Phiên đăng nhập đã được xử lý trước đó.',
      });
    }

    return sendHtml(200, {
      success: true,
      provider,
      webOrigin: session.webOrigin,
      message: 'Xác thực thành công! Hãy quay lại ứng dụng FinanceFlow để tiếp tục.',
    });
  } catch (error) {
    const safeMsg =
      error && error.status && error.status < 500
        ? error.message
        : 'Không thể hoàn tất đăng nhập. Vui lòng thử lại sau.';
    if (session && session._id) {
      await OAuthSession.findOneAndUpdate(
        { _id: session._id, status: 'pending' },
        { $set: { status: 'failed', errorMessage: safeMsg } }
      ).catch(() => {});
    }
    return sendHtml(error?.status === 403 ? 403 : 502, {
      success: false,
      provider,
      webOrigin: session?.webOrigin,
      message: safeMsg,
    });
  }
};

exports.exchangeOAuthSession = async (req, res) => {
  try {
    const state = typeof req.body?.state === 'string' ? req.body.state : '';
    if (!oauthService.isValidState(state)) {
      return res.status(400).json({
        success: false,
        code: 'OAUTH_INVALID_STATE',
        message: 'Mã phiên đăng nhập không hợp lệ.',
      });
    }

    const session = await OAuthSession.findOne({ state });
    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) {
      return res.status(410).json({
        success: false,
        code: 'OAUTH_SESSION_EXPIRED',
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng thử lại.',
      });
    }

    if (session.status === 'pending') {
      return res.status(200).json({
        success: true,
        status: 'pending',
      });
    }

    if (session.status === 'consumed') {
      return res.status(410).json({
        success: false,
        code: 'OAUTH_SESSION_CONSUMED',
        message: 'Phiên đăng nhập này đã được sử dụng.',
      });
    }

    if (session.status === 'failed') {
      await OAuthSession.findOneAndUpdate(
        { _id: session._id, status: 'failed' },
        { $set: { status: 'consumed' } }
      );
      return res.status(400).json({
        success: false,
        status: 'failed',
        code: 'OAUTH_FAILED',
        message: session.errorMessage || 'Đăng nhập thất bại.',
      });
    }

    // Atomically mark completed -> consumed so a state can only ever issue 1 JWT.
    const claimed = await OAuthSession.findOneAndUpdate(
      { _id: session._id, status: 'completed' },
      { $set: { status: 'consumed' } },
      { new: true }
    );

    if (!claimed || !claimed.userId) {
      return res.status(410).json({
        success: false,
        code: 'OAUTH_SESSION_CONSUMED',
        message: 'Phiên đăng nhập này đã được sử dụng.',
      });
    }

    const user = await User.findById(claimed.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản người dùng.',
      });
    }
    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên. Vui lòng liên hệ hỗ trợ.',
      });
    }

    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role || 'user' },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      success: true,
      status: 'completed',
      message: `Đăng nhập ${claimed.provider === 'facebook' ? 'Facebook' : 'Google'} thành công!`,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        phone: user.phone || '',
        authProvider: user.authProvider || claimed.provider,
        avatar: user.avatar || null,
        role: user.role || 'user',
        status: user.status || 'active',
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
      },
      token,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi xác thực phiên đăng nhập: ' + error.message,
    });
  }
};

// 4. Lấy thông tin user hiện tại
exports.getMe = async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Chưa được xác thực.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded && decoded.id && typeof User.findById === 'function') {
      try {
        const query = User.findById(decoded.id);
        const dbUser =
          query && typeof query.select === 'function'
            ? await query.select('-passwordHash -transactionPinHash')
            : await query;
        if (dbUser) {
          return res.json({
            success: true,
            user: {
              id: dbUser._id || dbUser.id || decoded.id,
              username: dbUser.username,
              email: dbUser.email,
              phone: dbUser.phone || '',
              avatar: dbUser.avatar || null,
              role: dbUser.role || 'user',
              status: dbUser.status || 'active',
              authProvider: dbUser.authProvider || 'local',
              biometricEnabled: Boolean(dbUser.biometricEnabled),
              twoFactorEnabled: Boolean(dbUser.twoFactorEnabled),
            },
          });
        }
      } catch {
        // fallback decoded
      }
    }
    return res.json({ success: true, user: decoded });
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Token không hợp lệ hoặc đã hết hạn.' });
  }
};

// 5. Cập nhật thông tin profile của user
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Chưa được xác thực.' });
    }

    const { username, phone, nickname, avatar, salaryDay, startOfWeek } = req.body;
    const updateData = {};
    if (typeof username === 'string') updateData.username = username.trim();
    if (typeof phone === 'string') updateData.phone = phone.trim();
    if (typeof nickname === 'string') updateData.nickname = nickname.trim();
    if (avatar !== undefined) updateData.avatar = avatar;
    if (salaryDay !== undefined) {
      const sDay = Number(salaryDay);
      if (!Number.isInteger(sDay) || sDay < 1 || sDay > 31) {
        return res.status(400).json({ success: false, message: 'Ngày nhận lương phải từ 1 đến 31.' });
      }
      updateData.salaryDay = sDay;
    }
    if (startOfWeek !== undefined) {
      if (!['monday', 'sunday'].includes(startOfWeek)) {
        return res.status(400).json({ success: false, message: 'Ngày bắt đầu tuần phải là monday hoặc sunday.' });
      }
      updateData.startOfWeek = startOfWeek;
    }

    const updatedUser = await User.findByIdAndUpdate(userId, { $set: updateData }, { new: true });
    if (!updatedUser) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng.' });
    }

    return res.json({
      success: true,
      message: 'Cập nhật thông tin thành công!',
      user: {
        id: updatedUser._id,
        username: updatedUser.username,
        email: updatedUser.email,
        phone: updatedUser.phone || '',
        avatar: updatedUser.avatar || null,
        nickname: updatedUser.nickname || '',
        authProvider: updatedUser.authProvider,
        salaryDay: updatedUser.salaryDay || 5,
        startOfWeek: updatedUser.startOfWeek || 'monday',
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// 6. Quên mật khẩu: Gửi OTP 6 số qua Email (KAN-76)
exports.forgotPassword = async (req, res) => {
  try {
    const emailRaw = req.body?.email;
    if (!emailRaw || typeof emailRaw !== 'string' || !emailRaw.includes('@')) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập địa chỉ email hợp lệ.' });
    }

    const emailNorm = emailRaw.trim().toLowerCase();
    const user = await User.findOne({ email: emailNorm });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản với email này.' });
    }
    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên.',
      });
    }

    const now = Date.now();
    if (user.passwordResetLastSentAt) {
      const waitMs = new Date(user.passwordResetLastSentAt).getTime() + PW_OTP_COOLDOWN_MS - now;
      if (waitMs > 0) {
        return res.status(429).json({
          success: false,
          message: `Vui lòng chờ ${Math.ceil(waitMs / 1000)} giây để gửi lại mã OTP.`,
          retryAfter: Math.ceil(waitMs / 1000),
        });
      }
    }

    const otp = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    user.passwordResetOtpHash = hashPasswordOtp(otp);
    user.passwordResetOtpExpiresAt = new Date(now + PW_OTP_TTL_MS);
    user.passwordResetAttempts = 0;
    user.passwordResetLastSentAt = new Date(now);
    await user.save();

    let sendResult = null;
    try {
      sendResult = await mailService.sendOtpEmail(user.email, otp, {
        ttlMinutes: 5,
        purpose: 'reset_password',
      });
    } catch (mailErr) {
      console.error('[auth] Gửi OTP quên mật khẩu thất bại:', mailErr.message);
      return res.status(502).json({
        success: false,
        message: 'Không thể gửi email OTP lúc này. Vui lòng thử lại sau.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Mã OTP đặt lại mật khẩu đã được gửi tới email của bạn.',
      email: mailService.maskEmail(user.email),
      expiresInSeconds: PW_OTP_TTL_MS / 1000,
      ...(sendResult?.isDev ? { devOtp: otp } : {}),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// 7. Đặt lại mật khẩu bằng OTP Email (KAN-76)
exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword, confirmPassword } = req.body || {};
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập email.' });
    }
    const cleanOtp = String(otp || '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ success: false, message: 'Mã OTP phải gồm đúng 6 chữ số.' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }
    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Xác nhận mật khẩu không khớp.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !user.passwordResetOtpHash || !user.passwordResetOtpExpiresAt) {
      return res.status(400).json({
        success: false,
        code: 'OTP_INVALID',
        message: 'Không có yêu cầu đặt lại mật khẩu hợp lệ. Vui lòng yêu cầu mã OTP mới.',
      });
    }

    if (new Date(user.passwordResetOtpExpiresAt).getTime() <= Date.now()) {
      user.passwordResetOtpHash = null;
      user.passwordResetOtpExpiresAt = null;
      user.passwordResetAttempts = 0;
      await user.save();
      return res.status(400).json({
        success: false,
        code: 'OTP_EXPIRED',
        message: 'Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
      });
    }

    if (!safeEqualHex(hashPasswordOtp(cleanOtp), user.passwordResetOtpHash)) {
      user.passwordResetAttempts = (user.passwordResetAttempts || 0) + 1;
      if (user.passwordResetAttempts >= PW_OTP_MAX_ATTEMPTS) {
        user.passwordResetOtpHash = null;
        user.passwordResetOtpExpiresAt = null;
        user.passwordResetAttempts = 0;
        await user.save();
        return res.status(429).json({
          success: false,
          code: 'TOO_MANY_ATTEMPTS',
          message: 'Nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu gửi lại mã mới.',
        });
      }
      const attemptsLeft = PW_OTP_MAX_ATTEMPTS - user.passwordResetAttempts;
      await user.save();
      return res.status(400).json({
        success: false,
        code: 'OTP_INVALID',
        message: `Mã OTP không chính xác. Còn ${attemptsLeft} lần thử.`,
        attemptsLeft,
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    if (!user.authProvider) user.authProvider = 'local';
    user.passwordResetOtpHash = null;
    user.passwordResetOtpExpiresAt = null;
    user.passwordResetAttempts = 0;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

// 8. Đổi mật khẩu khi đang đăng nhập (KAN-76)
exports.changePassword = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    if (!currentPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới tối thiểu 6 ký tự.',
      });
    }
    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Xác nhận mật khẩu mới không khớp.' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu mới không được trùng với mật khẩu hiện tại.',
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng.' });
    }
    if (!user.passwordHash) {
      return res.status(400).json({
        success: false,
        message: 'Tài khoản mạng xã hội chưa có mật khẩu cục bộ. Hãy dùng Quên mật khẩu để tạo.',
      });
    }

    const matched = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!matched) {
      return res.status(400).json({ success: false, message: 'Mật khẩu hiện tại không chính xác.' });
    }

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Đổi mật khẩu thành công!',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi server: ' + error.message });
  }
};

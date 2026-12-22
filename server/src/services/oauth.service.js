const crypto = require('crypto');
const User = require('../models/User');
const Wallet = require('../models/Wallet');

const DEFAULT_PUBLIC_API_URL = 'https://financeflow-api-production-9e9302e7.up.railway.app';
const ALLOWED_PROVIDERS = ['google', 'facebook'];
const FACEBOOK_GRAPH_VERSION = 'v20.0';
const OAUTH_TTL_MS = 5 * 60 * 1000;
const OAUTH_FETCH_TIMEOUT_MS = 12000;

function getPublicApiBaseUrl() {
  const configured = (process.env.PUBLIC_API_URL || '').trim();
  const base = configured || DEFAULT_PUBLIC_API_URL;
  return base.replace(/\/+$/, '');
}

function getCallbackUrl(provider) {
  return `${getPublicApiBaseUrl()}/api/auth/oauth/${provider}/callback`;
}

function isProviderConfigured(provider) {
  if (provider === 'google') {
    return Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    );
  }
  if (provider === 'facebook') {
    return Boolean(
      process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET
    );
  }
  return false;
}

function getProvidersStatus() {
  return {
    google: isProviderConfigured('google'),
    facebook: isProviderConfigured('facebook'),
  };
}

function isValidProvider(provider) {
  return typeof provider === 'string' && ALLOWED_PROVIDERS.includes(provider);
}

function isValidState(state) {
  return typeof state === 'string' && /^[a-f0-9]{64}$/.test(state);
}

function generateState() {
  return crypto.randomBytes(32).toString('hex');
}

function sanitizeWebOrigin(origin) {
  if (!origin || typeof origin !== 'string') return null;
  try {
    const parsed = new URL(origin.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function buildAuthorizationUrl(provider, state) {
  const redirectUri = getCallbackUrl(provider);

  if (provider === 'google') {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
      access_type: 'online',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  if (provider === 'facebook') {
    const params = new URLSearchParams({
      client_id: process.env.FACEBOOK_APP_ID,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'public_profile,email',
      state,
    });
    return `https://www.facebook.com/${FACEBOOK_GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
  }

  throw Object.assign(new Error('Nhà cung cấp OAuth không hợp lệ.'), { status: 400 });
}

async function fetchJsonWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OAUTH_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw Object.assign(new Error('Không thể xác thực với nhà cung cấp.'), {
        status: 502,
      });
    }
    return data;
  } catch (err) {
    if (err && err.status) throw err;
    throw Object.assign(new Error('Kết nối tới nhà cung cấp đăng nhập bị gián đoạn.'), {
      status: 502,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function exchangeCodeForProfile(provider, code) {
  const redirectUri = getCallbackUrl(provider);

  if (provider === 'google') {
    const body = new URLSearchParams({
      code: String(code),
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });

    const tokenData = await fetchJsonWithTimeout('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    if (!tokenData.access_token) {
      throw Object.assign(new Error('Không nhận được mã truy cập từ Google.'), {
        status: 502,
      });
    }

    const profile = await fetchJsonWithTimeout(
      'https://openidconnect.googleapis.com/v1/userinfo',
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!profile.sub || !profile.email) {
      throw Object.assign(new Error('Google không trả về đủ thông tin tài khoản.'), {
        status: 502,
      });
    }
    if (profile.email_verified === false) {
      throw Object.assign(new Error('Email Google chưa được xác minh.'), {
        status: 403,
      });
    }

    const email = String(profile.email).trim().toLowerCase();
    return {
      provider: 'google',
      oauthId: String(profile.sub),
      email,
      username: String(profile.name || email.split('@')[0]).trim(),
      avatar: typeof profile.picture === 'string' ? profile.picture : null,
    };
  }

  if (provider === 'facebook') {
    const tokenParams = new URLSearchParams({
      client_id: process.env.FACEBOOK_APP_ID,
      client_secret: process.env.FACEBOOK_APP_SECRET,
      redirect_uri: redirectUri,
      code: String(code),
    });

    const tokenData = await fetchJsonWithTimeout(
      `https://graph.facebook.com/${FACEBOOK_GRAPH_VERSION}/oauth/access_token?${tokenParams.toString()}`
    );

    if (!tokenData.access_token) {
      throw Object.assign(new Error('Không nhận được mã truy cập từ Facebook.'), {
        status: 502,
      });
    }

    const profile = await fetchJsonWithTimeout(
      `https://graph.facebook.com/${FACEBOOK_GRAPH_VERSION}/me?fields=id,name,email,picture.type(large)`,
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!profile.id) {
      throw Object.assign(new Error('Facebook không trả về định danh tài khoản.'), {
        status: 502,
      });
    }

    const fbId = String(profile.id);
    // Facebook accounts registered by phone or declining email scope omit email.
    const email = profile.email
      ? String(profile.email).trim().toLowerCase()
      : `fb_${fbId}@facebook.financeflow.local`;
    const avatarUrl =
      profile.picture &&
      profile.picture.data &&
      typeof profile.picture.data.url === 'string'
        ? profile.picture.data.url
        : null;

    return {
      provider: 'facebook',
      oauthId: fbId,
      email,
      username: String(profile.name || `Facebook User ${fbId.slice(-4)}`).trim(),
      avatar: avatarUrl,
    };
  }

  throw Object.assign(new Error('Nhà cung cấp OAuth không hợp lệ.'), { status: 400 });
}

async function findOrCreateOAuthUser(profile) {
  const emailNorm = String(profile.email).trim().toLowerCase();
  const providerNorm = String(profile.provider).toLowerCase();

  let user = await User.findOne({
    $or: [{ oauthId: profile.oauthId }, { email: emailNorm }],
  });

  if (user) {
    if (user.status === 'locked') {
      throw Object.assign(
        new Error('Tài khoản của bạn đã bị khóa bởi Quản trị viên. Vui lòng liên hệ hỗ trợ.'),
        { status: 403 }
      );
    }

    let updated = false;
    if (!user.oauthId) {
      user.oauthId = profile.oauthId;
      updated = true;
    }
    if (!user.avatar && profile.avatar) {
      user.avatar = profile.avatar;
      updated = true;
    }
    if (updated && typeof user.save === 'function') {
      await user.save();
    }
  } else {
    user = await User.create({
      email: emailNorm,
      username: profile.username ? String(profile.username).trim() : emailNorm.split('@')[0],
      authProvider: providerNorm,
      oauthId: profile.oauthId,
      avatar: profile.avatar || null,
    });
  }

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

  return user;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderCallbackHtml({ success, provider, message, webOrigin }) {
  const nonce = crypto.randomBytes(16).toString('base64');
  const providerLabel = provider === 'facebook' ? 'Facebook' : 'Google';
  const safeTitle = success
    ? `Đăng nhập ${providerLabel} thành công`
    : `Đăng nhập ${providerLabel} chưa hoàn tất`;
  const safeMessage = escapeHtml(
    message ||
      (success
        ? 'Bạn có thể đóng cửa sổ này và quay lại ứng dụng FinanceFlow.'
        : 'Vui lòng quay lại ứng dụng FinanceFlow và thử lại.')
  );
  const accentColor = success ? '#15803d' : '#b91c1c';
  const badgeBg = success ? '#dcfce7' : '#fee2e2';
  const safeOrigin = sanitizeWebOrigin(webOrigin);
  const postScript = safeOrigin
    ? `<script nonce="${nonce}">
(function () {
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(${JSON.stringify({
        type: 'financeflow_oauth_done',
        provider,
        success: Boolean(success),
      })}, ${JSON.stringify(safeOrigin)});
      setTimeout(function () { window.close(); }, 600);
    }
  } catch (e) {}
})();
</script>`
    : '';

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)} - FinanceFlow</title>
  <style nonce="${nonce}">
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f5f2fa; color: #2b2139; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
    .card { width: 100%; max-width: 420px; background: #ffffff; border-radius: 20px; padding: 28px 24px; text-align: center; box-shadow: 0 16px 40px rgba(72, 49, 102, 0.14); }
    .badge { display: inline-block; padding: 6px 14px; border-radius: 999px; background: ${badgeBg}; color: ${accentColor}; font-weight: 700; font-size: 13px; margin-bottom: 14px; }
    h1 { font-size: 20px; margin: 0 0 10px; color: #3a2352; }
    p { font-size: 14px; line-height: 1.5; margin: 0; color: #5b5269; }
    .hint { margin-top: 18px; padding-top: 14px; border-top: 1px solid #ede8f5; font-size: 12px; color: #7a708a; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">${success ? 'Đã xác thực' : 'Chưa hoàn tất'}</div>
    <h1>${escapeHtml(safeTitle)}</h1>
    <p>${safeMessage}</p>
    <div class="hint">FinanceFlow • Bạn có thể quay lại ứng dụng ngay bây giờ.</div>
  </div>
  ${postScript}
</body>
</html>`;

  const csp = [
    "default-src 'none'",
    `style-src 'nonce-${nonce}'`,
    safeOrigin ? `script-src 'nonce-${nonce}'` : "script-src 'none'",
    "frame-ancestors 'none'",
  ].join('; ');

  return { html, csp };
}

module.exports = {
  ALLOWED_PROVIDERS,
  OAUTH_TTL_MS,
  getPublicApiBaseUrl,
  getCallbackUrl,
  isProviderConfigured,
  getProvidersStatus,
  isValidProvider,
  isValidState,
  generateState,
  sanitizeWebOrigin,
  buildAuthorizationUrl,
  exchangeCodeForProfile,
  findOrCreateOAuthUser,
  renderCallbackHtml,
};

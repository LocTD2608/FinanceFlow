require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
if (process.env.FORCE_PUBLIC_DNS === 'true') {
  require('dns').setServers(['8.8.8.8', '1.1.1.1']);
}
const fs = require('fs');
const http = require('http');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const { initSocket } = require('./socket');
const cors = require('cors');

// Connect to MongoDB
const connectDB = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const categoryRoutes = require('./routes/category.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const transactionRoutes = require('./routes/transaction.routes');
const walletRoutes = require('./routes/wallet.routes');
const budgetRoutes = require('./routes/budget.routes');
const paymentRoutes = require('./routes/payment.routes');
const netWorthRoutes = require('./routes/netWorth.routes');
const billReminderRoutes = require('./routes/billReminder.routes');
const adminRoutes = require('./routes/admin.routes');
const securityRoutes = require('./routes/security.routes');
const p2pRoutes = require('./routes/p2p.routes');
const reportRoutes = require('./routes/report.routes');
const goalRoutes = require('./routes/goal.routes');
const chatRoutes = require('./routes/chat.routes');
const uploadRoutes = require('./routes/upload.routes');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsMiddleware =
  allowedOrigins.length > 0
    ? cors({
        origin: (origin, callback) => {
          if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
          }
          return callback(null, false);
        },
      })
    : cors();

app.use(corsMiddleware);

const createLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () =>
      process.env.NODE_ENV === 'test' &&
      process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true',
    handler: (_req, res) =>
      res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        message,
      }),
  });

const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 30,
  message: 'Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau 15 phút.',
});

const oauthPollLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.OAUTH_POLL_RATE_LIMIT_MAX) || 180,
  message: 'Quá nhiều yêu cầu kiểm tra đăng nhập OAuth. Vui lòng thử lại sau.',
});

const paymentsLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.PAYMENTS_RATE_LIMIT_MAX) || 20,
  message: 'Quá nhiều yêu cầu thanh toán. Vui lòng thử lại sau 15 phút.',
});

const chatLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.CHAT_RATE_LIMIT_MAX) || 40,
  message: 'Quá nhiều yêu cầu trợ lý AI. Vui lòng thử lại sau 15 phút.',
});

const jsonParser = express.json();
app.use((req, res, next) =>
  req.path.startsWith('/api/chat') || req.path.startsWith('/api/uploads')
    ? next()
    : jsonParser(req, res, next)
);
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.get('/uploads/:folder/:filename', async (req, res) => {
  const { folder, filename } = req.params;
  if (!['avatars', 'receipts'].includes(folder) || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return res.status(400).json({ success: false, message: 'Đường dẫn tệp không hợp lệ.' });
  }
  if (mongoose.connection.readyState !== 1) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy tệp.' });
  }
  try {
    const UploadedAsset = require('./models/UploadedAsset');
    const asset = await UploadedAsset.findOne({ relativePath: `/uploads/${folder}/${filename}` }).lean();
    if (!asset || !asset.data) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy tệp.' });
    }
    const buf = Buffer.isBuffer(asset.data)
      ? asset.data
      : Buffer.from(asset.data.buffer || asset.data);
    res.set('Content-Type', asset.mimeType || 'application/octet-stream');
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(buf);
  } catch {
    return res.status(404).json({ success: false, message: 'Không tìm thấy tệp.' });
  }
});

const swaggerPath = path.resolve(__dirname, '../../docs/swagger.json');
let swaggerDoc = null;
try {
  swaggerDoc = JSON.parse(fs.readFileSync(swaggerPath, 'utf8'));
} catch (err) {
  console.warn('⚠️ Không thể tải docs/swagger.json:', err.message);
}

if (swaggerDoc) {
  app.get('/api-docs.json', (_req, res) => {
    res.json(swaggerDoc);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc));
}

// ──────────────────────────────────────────────
// Rate Limiters (trước khi mount routes)
// ──────────────────────────────────────────────
app.use('/api/auth/oauth/exchange', oauthPollLimiter);
app.use('/api/auth', (req, res, next) =>
  req.path === '/oauth/exchange' || req.path === '/oauth/providers'
    ? next()
    : authLimiter(req, res, next)
);
app.use('/api/payments', paymentsLimiter);
app.use('/api/chat', chatLimiter);

// ──────────────────────────────────────────────
// Routes
// ──────────────────────────────────────────────

// 1. Xác thực người dùng (Đăng ký, Đăng nhập thường & Mạng xã hội, Hồ sơ)
app.use('/api/auth', authRoutes);

// 2. Quản lý danh mục (CRUD, yêu cầu đăng nhập)
app.use('/api/categories', categoryRoutes);

// 3. Quản lý giao dịch thu / chi / chuyển khoản & số dư ví
app.use('/api/transactions', transactionRoutes);

// 4. Quản lý ví tài khoản & số dư
app.use('/api/wallets', walletRoutes);

// 5. Quản lý ngân sách (Budgets)
app.use('/api/budgets', budgetRoutes);

// 6. Thống kê Dashboard (tổng thu/chi, số dư, biểu đồ theo danh mục)
app.use('/api/dashboard', dashboardRoutes);

// 7. Thanh toán QR có xác thực OTP qua email
app.use('/api/payments', paymentRoutes);

// 8. Tài sản ròng theo tháng (snapshot)
app.use('/api/networth', netWorthRoutes);

// 9. Nhắc hóa đơn định kỳ
app.use('/api/bill-reminders', billReminderRoutes);

// 10. Quản trị hệ thống & Phân quyền (RBAC - Yêu cầu role: admin)
app.use('/api/admin', adminRoutes);

// 11. Quản lý bảo mật ví, mã PIN & xác thực sinh trắc học
app.use('/api/security/pin', securityRoutes);
// 10. Chuyển tiền nội bộ P2P
app.use('/api/p2p', p2pRoutes);

// 11. Báo cáo tài chính & Biểu đồ
app.use('/api/reports', reportRoutes);

// 12. Quản lý mục tiêu tài chính (Tiết kiệm)
app.use('/api/goals', goalRoutes);
app.use('/api/chat', express.json({ limit: '8mb' }), chatRoutes);
app.use('/api/uploads', express.json({ limit: '8mb' }), uploadRoutes);

// Health check (dùng cho Render/Railway/Docker/kết nối từ APK)
const healthHandler = (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    success: true,
    status: dbConnected ? 'ok' : 'degraded',
    db: dbConnected ? 'connected' : 'disconnected',
    uptimeSec: Math.round(process.uptime()),
    env: process.env.NODE_ENV || 'development',
    aiConfigured: Boolean(
      process.env.GEMINI_API_KEY && /^[a-zA-Z0-9.-]+$/.test(process.env.GEMINI_MODEL || '')
    ),
    storageMode: 'disk+mongodb-fallback',
    message: 'FinanceFlow API đang hoạt động ✅',
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

// ──────────────────────────────────────────────
// Khởi động server
// ──────────────────────────────────────────────
const server = http.createServer(app);
initSocket(server);

const start = async () => {
  await connectDB(); // Kết nối MongoDB trước khi mở cổng
  if (process.env.ENABLE_CRON !== 'false') {
    require('./jobs/netWorth.job').start();
    require('./jobs/billReminder.job').start();
    require('./jobs/financialAlert.job').start();
    require('./jobs/goalLifecycle.job').start();
  }
  server.listen(PORT, () => {
    console.log(`🚀 FinanceFlow Backend & WebSocket đang chạy tại http://localhost:${PORT}`);
  });
};

if (require.main === module) {
  start();
}

module.exports = app;

require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const http = require('http');
const path = require('path');
const express = require('express');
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
const PORT = process.env.PORT || 5000;

app.use(cors());
const jsonParser = express.json();
app.use((req, res, next) =>
  req.path.startsWith('/api/chat') || req.path.startsWith('/api/uploads')
    ? next()
    : jsonParser(req, res, next)
);
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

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

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'FinanceFlow API đang hoạt động ✅', env: process.env.NODE_ENV });
});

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
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 FinanceFlow Backend & WebSocket đang chạy tại http://localhost:${PORT}`);
  });
};

if (require.main === module) {
  start();
}

module.exports = app;

const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const authController = require('../controllers/auth.controller');
const pushTokenController = require('../controllers/pushToken.controller');

// Đăng ký
router.post('/register', authController.register);

// Đăng nhập truyền thống (email/phone/username + password)
router.post('/login', authController.login);

// Đăng nhập mạng xã hội (Google, Apple, Facebook)
router.post('/social-login', authController.socialLogin);

// Server-Brokered OAuth 2.0 (Google & Facebook cho Mobile APK, iOS & Web)
router.get('/oauth/providers', authController.getOAuthProviders);
router.post('/oauth/:provider/start', authController.startOAuth);
router.get('/oauth/:provider/callback', authController.handleOAuthCallback);
router.post('/oauth/exchange', authController.exchangeOAuthSession);

// Quên mật khẩu OTP Email & Đổi mật khẩu (KAN-76)
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.post('/change-password', auth, authController.changePassword);

// Lấy thông tin user hiện tại
router.get('/me', authController.getMe);

// Cập nhật thông tin profile
router.put('/profile', auth, authController.updateProfile);

// Đăng ký / hủy Expo push token của thiết bị
router.post('/push-token', auth, pushTokenController.register);
router.delete('/push-token', auth, pushTokenController.unregister);

module.exports = router;

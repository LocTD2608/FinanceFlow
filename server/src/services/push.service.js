/**
 * Gửi Expo Push Notification. Cần thiết bị thật / dev build (Expo Go SDK 53+ không hỗ trợ push từ xa trên Android).
 */
const User = require('../models/User');

let expoModule = null;
let expo = null;

const getExpoModule = async () => {
  if (!expoModule) {
    try {
      expoModule = require('expo-server-sdk');
    } catch (err) {
      if (
        err?.code === 'ERR_REQUIRE_ESM' ||
        err instanceof SyntaxError ||
        /Cannot use import statement outside a module/i.test(err?.message || '')
      ) {
        expoModule = await import('expo-server-sdk');
      } else {
        throw err;
      }
    }
  }
  return expoModule;
};

const getExpo = async () => {
  const mod = await getExpoModule();
  const ExpoClass = mod.Expo || mod.default?.Expo || mod.default;
  if (!expo) {
    expo = new ExpoClass(
      process.env.EXPO_ACCESS_TOKEN ? { accessToken: process.env.EXPO_ACCESS_TOKEN } : {}
    );
  }
  return { ExpoClass, client: expo };
};

/**
 * Gửi thông báo tới tất cả thiết bị của user. Tự xóa token không còn hợp lệ.
 * @returns {Promise<number>} số thông báo đã gửi thành công (được Expo nhận)
 */
const sendToUser = async (userId, { title, body, data = {} }) => {
  const user = await User.findById(userId);
  if (!user || !user.pushTokens || !user.pushTokens.length) return 0;

  const { ExpoClass, client } = await getExpo();
  const tokens = user.pushTokens.map((t) => t.token).filter((t) => ExpoClass.isExpoPushToken(t));
  if (!tokens.length) return 0;

  const messages = tokens.map((to) => ({ to, sound: 'default', title, body, data }));
  const invalid = [];
  let ok = 0;

  for (const chunk of client.chunkPushNotifications(messages)) {
    try {
      const tickets = await client.sendPushNotificationsAsync(chunk);
      tickets.forEach((ticket, i) => {
        if (ticket.status === 'ok') ok += 1;
        else if (ticket.details && ticket.details.error === 'DeviceNotRegistered') invalid.push(chunk[i].to);
      });
    } catch (e) {
      console.error('[push] gửi lỗi:', e.message);
    }
  }

  if (invalid.length) {
    await User.updateOne({ _id: userId }, { $pull: { pushTokens: { token: { $in: invalid } } } });
  }
  return ok;
};

module.exports = { sendToUser };

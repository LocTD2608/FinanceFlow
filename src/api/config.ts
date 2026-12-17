import Constants from 'expo-constants';
import { Platform } from 'react-native';

const getExplicitApiOrigin = (): string | null => {
  const envUrl =
    typeof process !== 'undefined' && process.env
      ? process.env.EXPO_PUBLIC_API_URL
      : undefined;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  const extraUrl = (Constants?.expoConfig?.extra as Record<string, any> | undefined)?.apiUrl;
  if (typeof extraUrl === 'string' && extraUrl.trim()) {
    return extraUrl.trim().replace(/\/+$/, '');
  }

  return null;
};

let warnedMissingProdOrigin = false;

export const isApiOriginConfigured = (): boolean => {
  if (getExplicitApiOrigin()) return true;
  if (typeof __DEV__ !== 'undefined' && __DEV__) return true;
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test') return true;
  return false;
};

export const getApiOrigin = (): string => {
  const explicit = getExplicitApiOrigin();
  if (explicit) {
    return explicit;
  }

  const isDevOrTest =
    (typeof __DEV__ !== 'undefined' && __DEV__) ||
    (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test');

  if (!isDevOrTest && !warnedMissingProdOrigin) {
    warnedMissingProdOrigin = true;
    console.warn(
      '[FinanceFlow] Thiếu EXPO_PUBLIC_API_URL trong bản build release/APK. App sẽ không thể kết nối backend khác mạng.'
    );
  }

  const hostUri =
    Constants?.expoConfig?.hostUri ||
    (Constants as any)?.expoGoConfig?.debuggerHost ||
    (Constants as any)?.manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any)?.manifest?.debuggerHost;

  if (hostUri) {
    const ip = String(hostUri).split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
      return `http://${ip}:5000`;
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000';
  }

  return 'http://localhost:5000';
};

export const getApiBaseUrl = (): string => `${getApiOrigin()}/api`;

export const API_BASE_URL = getApiBaseUrl();

export const isMockToken = (token: string | null | undefined): boolean =>
  !token || token.startsWith('mock_jwt_token_') || token.startsWith('mock_social_jwt_');

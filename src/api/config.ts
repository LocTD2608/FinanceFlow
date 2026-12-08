import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const getApiOrigin = (): string => {
  const envUrl =
    typeof process !== 'undefined' && process.env
      ? process.env.EXPO_PUBLIC_API_URL
      : undefined;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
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

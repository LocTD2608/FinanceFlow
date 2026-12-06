import { Platform } from 'react-native';

export const getApiOrigin = (): string => {
  const envUrl =
    typeof process !== 'undefined' && process.env
      ? process.env.EXPO_PUBLIC_API_URL
      : undefined;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000';
  }
  return 'http://localhost:5000';
};

export const isMockToken = (token: string | null | undefined): boolean =>
  !token || token.startsWith('mock_jwt_token_');

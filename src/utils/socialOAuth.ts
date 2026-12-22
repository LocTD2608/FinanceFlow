import { Linking, Platform } from 'react-native';
import { authApi, type OAuthProvider } from '../api/auth';

const ALLOWED_OAUTH_HOSTS = new Set([
  'accounts.google.com',
  'www.facebook.com',
  'm.facebook.com',
]);

export function isValidOAuthUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && ALLOWED_OAUTH_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export interface StartedOAuthSession {
  state: string;
  authUrl: string;
  provider: OAuthProvider;
  expiresInSeconds: number;
  popup?: Window | null;
}

/**
 * Initiates server-brokered OAuth 2.0 flow on Android APK, iOS Expo Go, and Web.
 * Client never handles OAuth secrets or sends unverified identity fields.
 */
export async function startSocialOAuthSession(
  provider: OAuthProvider
): Promise<StartedOAuthSession> {
  const platform: 'android' | 'ios' | 'web' =
    Platform.OS === 'web' ? 'web' : Platform.OS === 'ios' ? 'ios' : 'android';
  const webOrigin =
    platform === 'web' && typeof window !== 'undefined' ? window.location.origin : undefined;

  const startRes = await authApi.startOAuth(provider, platform, webOrigin);
  if (!startRes.success || !startRes.data?.state || !startRes.data?.authUrl) {
    throw new Error(
      startRes.message ||
        `Không thể bắt đầu đăng nhập ${provider === 'facebook' ? 'Facebook' : 'Google'}.`
    );
  }

  const { state, authUrl, expiresInSeconds } = startRes.data;
  if (!isValidOAuthUrl(authUrl)) {
    throw new Error('Liên kết xác thực trả về từ máy chủ không hợp lệ.');
  }

  if (platform === 'web' && typeof window !== 'undefined') {
    const width = 500;
    const height = 640;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    const popup = window.open(
      authUrl,
      `${provider}_oauth_popup`,
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes,status=yes`
    );
    if (!popup) {
      throw new Error(
        'Trình duyệt đã chặn cửa sổ Popup. Vui lòng cho phép popup để tiếp tục đăng nhập.'
      );
    }
    return { state, authUrl, provider, expiresInSeconds, popup };
  }

  // Skip Linking.canOpenURL on Android 11+ because package visibility blocks https queries without <queries>,
  // while Linking.openURL still launches the default browser directly.
  try {
    await Linking.openURL(authUrl);
  } catch {
    throw new Error('Không mở được trình duyệt trên thiết bị. Vui lòng kiểm tra trình duyệt mặc định và thử lại.');
  }
  return { state, authUrl, provider, expiresInSeconds, popup: null };
}

export async function reopenOAuthUrl(authUrl: string): Promise<void> {
  if (!isValidOAuthUrl(authUrl)) {
    throw new Error('Liên kết đăng nhập không hợp lệ.');
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(authUrl, '_blank', 'noopener,noreferrer');
    return;
  }
  await Linking.openURL(authUrl);
}

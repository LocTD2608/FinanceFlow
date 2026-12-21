import { Platform } from 'react-native';

export const APP_VERSION = '1.0.0';
export const APP_BUILD_TAG = 'dev-ota-2026-12-21';

export interface UpdatesLike {
  isEnabled?: boolean;
  isEmbeddedLaunch?: boolean;
  channel?: string | null;
  runtimeVersion?: string | null;
  updateId?: string | null;
  createdAt?: Date | string | null;
  checkForUpdateAsync?: () => Promise<{ isAvailable?: boolean }>;
  fetchUpdateAsync?: () => Promise<{ isNew?: boolean }>;
  reloadAsync?: () => Promise<void>;
}

export interface AppBuildInfo {
  appVersion: string;
  buildTag: string;
  channel: string;
  runtimeVersion: string;
  updateId: string | null;
  shortUpdateId: string;
  isEmbeddedLaunch: boolean;
  createdAt: string | null;
  isSupported: boolean;
}

export interface OtaCheckResult {
  status: 'unsupported' | 'up-to-date' | 'reloaded' | 'ready' | 'error';
  message: string;
  updateId?: string | null;
}

export const loadUpdatesModule = (): UpdatesLike | null => {
  try {
    // Dynamic require keeps Web, Jest, and Expo Go safe when native module is absent
    const mod = require('expo-updates');
    return (mod?.default ?? mod) as UpdatesLike;
  } catch {
    return null;
  }
};

export const getAppBuildInfo = (updatesModule?: UpdatesLike | null): AppBuildInfo => {
  const updates = updatesModule === undefined ? loadUpdatesModule() : updatesModule;
  const updateId = typeof updates?.updateId === 'string' && updates.updateId.trim()
    ? updates.updateId.trim()
    : null;
  const createdAtRaw = updates?.createdAt;
  const createdAt =
    createdAtRaw instanceof Date
      ? createdAtRaw.toISOString()
      : typeof createdAtRaw === 'string' && createdAtRaw.trim()
      ? createdAtRaw.trim()
      : null;

  return {
    appVersion: APP_VERSION,
    buildTag: APP_BUILD_TAG,
    channel: (typeof updates?.channel === 'string' && updates.channel.trim()) || 'local',
    runtimeVersion:
      (typeof updates?.runtimeVersion === 'string' && updates.runtimeVersion.trim()) || 'dev',
    updateId,
    shortUpdateId: updateId ? updateId.slice(0, 8) : 'embedded',
    isEmbeddedLaunch: updates?.isEmbeddedLaunch !== false,
    createdAt,
    isSupported: Platform.OS !== 'web' && Boolean(updates?.isEnabled),
  };
};

export const checkAndApplyOtaUpdate = async (options?: {
  reloadImmediately?: boolean;
  updatesModule?: UpdatesLike | null;
  isDev?: boolean;
  platformOS?: string;
}): Promise<OtaCheckResult> => {
  const os = options?.platformOS ?? Platform.OS;
  const isDev = options?.isDev ?? (typeof __DEV__ !== 'undefined' ? __DEV__ : false);
  const updates =
    options?.updatesModule === undefined ? loadUpdatesModule() : options.updatesModule;

  if (os === 'web' || isDev || !updates?.isEnabled) {
    return {
      status: 'unsupported',
      message: 'Cập nhật OTA chỉ hoạt động trên bản cài đặt Android/iOS.',
      updateId: updates?.updateId ?? null,
    };
  }

  if (
    typeof updates.checkForUpdateAsync !== 'function' ||
    typeof updates.fetchUpdateAsync !== 'function'
  ) {
    return {
      status: 'unsupported',
      message: 'Thiết bị chưa hỗ trợ kiểm tra cập nhật OTA.',
      updateId: updates?.updateId ?? null,
    };
  }

  try {
    const check = await updates.checkForUpdateAsync();
    if (!check?.isAvailable) {
      return {
        status: 'up-to-date',
        message: 'Ứng dụng đang ở phiên bản mới nhất.',
        updateId: updates?.updateId ?? null,
      };
    }

    const fetched = await updates.fetchUpdateAsync();
    if (
      options?.reloadImmediately !== false &&
      fetched?.isNew !== false &&
      typeof updates.reloadAsync === 'function'
    ) {
      await updates.reloadAsync();
      return {
        status: 'reloaded',
        message: 'Đã tải bản cập nhật mới và khởi động lại.',
        updateId: updates?.updateId ?? null,
      };
    }

    return {
      status: 'ready',
      message: 'Đã tải bản cập nhật mới. Khởi động lại ứng dụng để áp dụng.',
      updateId: updates?.updateId ?? null,
    };
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message
        ? err.message
        : 'Không thể kiểm tra cập nhật lúc này.';
    return {
      status: 'error',
      message: msg,
      updateId: updates?.updateId ?? null,
    };
  }
};

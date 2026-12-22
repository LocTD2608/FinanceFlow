import { authApi, User } from '../api/auth';
import { isMockToken } from '../api/config';
import { securityApi } from '../api/security';
import { resolveAssetUrl, uploadApi, UploadMimeType } from '../api/upload';

export interface UploadAvatarInput {
  imageBase64: string;
  mimeType: UploadMimeType;
}

export interface UploadAvatarResult {
  success: boolean;
  rawUrl?: string;
  resolvedUrl?: string;
  user?: User;
  message?: string;
}

export interface ToggleBiometricResult {
  success: boolean;
  enabled?: boolean;
  message?: string;
}

export interface UploadAvatarOptions {
  syncProfile?: boolean;
}

export async function uploadAvatarAndSync(
  token: string | undefined,
  input: UploadAvatarInput,
  options: UploadAvatarOptions = {}
): Promise<UploadAvatarResult> {
  const shouldSyncProfile = options.syncProfile !== false;
  try {
    const cleanBase64 = input.imageBase64
      .replace(/^data:image\/[^;]+;base64,/i, '')
      .trim();

    if (!cleanBase64) {
      return {
        success: false,
        message: 'Dữ liệu ảnh không hợp lệ.',
      };
    }

    const uploadRes = await uploadApi.uploadImage(token, {
      imageBase64: cleanBase64,
      mimeType: input.mimeType,
      folder: 'avatars',
    });

    if (!uploadRes.success || !uploadRes.rawUrl) {
      return {
        success: false,
        message: uploadRes.message || 'Không thể tải ảnh đại diện lên.',
      };
    }

    const rawUrl = uploadRes.rawUrl;
    let updatedUser: User | undefined;

    if (shouldSyncProfile && token && !isMockToken(token)) {
      const updateRes = await authApi.updateProfile(token, { avatar: rawUrl });
      if (!updateRes.success) {
        return {
          success: false,
          message: updateRes.message || 'Không thể đồng bộ ảnh đại diện với hồ sơ.',
        };
      }
      updatedUser = updateRes.user;
    }

    const resolvedUrl = resolveAssetUrl(rawUrl) || uploadRes.url || rawUrl;

    return {
      success: true,
      rawUrl,
      resolvedUrl,
      user: updatedUser,
      message: uploadRes.message,
    };
  } catch (err: unknown) {
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Không thể tải ảnh đại diện.',
    };
  }
}

export async function toggleBiometricPreference(
  token: string | undefined,
  enabled: boolean
): Promise<ToggleBiometricResult> {
  try {
    const res = await securityApi.toggleBiometric(token, enabled);
    if (!res.success) {
      return {
        success: false,
        message: res.message || 'Không thể cập nhật cài đặt sinh trắc học.',
      };
    }

    const nextEnabled =
      typeof res.biometricEnabled === 'boolean' ? res.biometricEnabled : enabled;

    return {
      success: true,
      enabled: nextEnabled,
      message: res.message,
    };
  } catch (err: unknown) {
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Không thể cập nhật cài đặt sinh trắc học.',
    };
  }
}

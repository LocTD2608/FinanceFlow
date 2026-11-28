import { API_BASE_URL } from './config';

export type UploadFolder = 'avatars' | 'receipts';
export type UploadMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export const getServerOrigin = (): string => API_BASE_URL.replace(/\/api\/?$/, '');

export const resolveAssetUrl = (url?: string | null): string | null => {
  if (!url || typeof url !== 'string') return null;
  if (/^(https?:|data:|file:|blob:)/i.test(url)) return url;
  const origin = getServerOrigin();
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
};

export interface UploadImageInput {
  imageBase64: string;
  mimeType: UploadMimeType;
  folder?: UploadFolder;
}

export interface UploadImageResponse {
  success: boolean;
  url?: string;
  rawUrl?: string;
  message?: string;
}

export const uploadApi = {
  async uploadImage(
    token: string | undefined,
    input: UploadImageInput
  ): Promise<UploadImageResponse> {
    try {
      const res = await fetch(`${API_BASE_URL}/uploads/image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          imageBase64: input.imageBase64,
          mimeType: input.mimeType,
          folder: input.folder || 'receipts',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        return {
          success: false,
          message: json?.message || 'Không thể tải ảnh lên máy chủ.',
        };
      }
      const rawUrl = json.data?.url as string;
      return {
        success: true,
        rawUrl,
        url: resolveAssetUrl(rawUrl) || rawUrl,
        message: json.message,
      };
    } catch {
      const clean = input.imageBase64.replace(/^data:image\/\w+;base64,/i, '').trim();
      const dataUrl = `data:${input.mimeType};base64,${clean}`;
      return {
        success: true,
        rawUrl: dataUrl,
        url: dataUrl,
        message: 'Đã lưu ảnh tạm ở chế độ ngoại tuyến.',
      };
    }
  },
};

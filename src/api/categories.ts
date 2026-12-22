import { getApiOrigin, isMockToken } from './config';

export interface BackendCategory {
  id: string;
  name: string;
  type: 'expense' | 'income';
  icon?: string;
  color?: string;
  isDefault?: boolean;
}

export interface CategoryApiResult<T = BackendCategory> {
  success: boolean;
  offline?: boolean;
  status?: number;
  message?: string;
  data?: T;
}

const getCategoriesBaseUrl = () => `${getApiOrigin()}/api/categories`;

const authHeaders = (token: string) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`,
});

const REQUEST_TIMEOUT_MS = 12000;

async function parseCategoryResponse<T>(res: Response): Promise<CategoryApiResult<T>> {
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    return {
      success: false,
      status: res.status,
      message: body?.message || `Lỗi máy chủ (${res.status}).`,
    };
  }
  if (body && typeof body === 'object') {
    return { ...body, status: res.status } as CategoryApiResult<T>;
  }
  return { success: false, status: res.status, message: 'Phản hồi không hợp lệ.' };
}

export const categoriesApi = {
  async list(
    token: string | null,
    type?: 'expense' | 'income'
  ): Promise<CategoryApiResult<BackendCategory[]>> {
    if (isMockToken(token)) {
      return { success: false, offline: true };
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const query = type ? `?type=${type}` : '';
      const res = await fetch(`${getCategoriesBaseUrl()}${query}`, {
        headers: authHeaders(token as string),
        signal: controller.signal,
      });
      return await parseCategoryResponse<BackendCategory[]>(res);
    } catch {
      return { success: false, offline: true, message: 'Không thể kết nối máy chủ.' };
    } finally {
      clearTimeout(timeoutId);
    }
  },

  async create(
    token: string | null,
    payload: { name: string; type: 'expense' | 'income'; icon?: string; color?: string }
  ): Promise<CategoryApiResult<BackendCategory>> {
    if (isMockToken(token)) {
      return { success: false, offline: true };
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(getCategoriesBaseUrl(), {
        method: 'POST',
        headers: authHeaders(token as string),
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      return await parseCategoryResponse<BackendCategory>(res);
    } catch {
      return { success: false, offline: true, message: 'Không thể kết nối máy chủ khi tạo danh mục.' };
    } finally {
      clearTimeout(timeoutId);
    }
  },

  async update(
    token: string | null,
    id: string,
    payload: { name?: string; type?: 'expense' | 'income'; icon?: string; color?: string }
  ): Promise<CategoryApiResult<BackendCategory>> {
    if (isMockToken(token)) {
      return { success: false, offline: true };
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${getCategoriesBaseUrl()}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: authHeaders(token as string),
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      return await parseCategoryResponse<BackendCategory>(res);
    } catch {
      return { success: false, offline: true, message: 'Không thể kết nối máy chủ khi cập nhật danh mục.' };
    } finally {
      clearTimeout(timeoutId);
    }
  },

  async remove(
    token: string | null,
    id: string,
    reassignTo = 'other'
  ): Promise<CategoryApiResult<null>> {
    if (isMockToken(token)) {
      return { success: false, offline: true };
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${getCategoriesBaseUrl()}/${encodeURIComponent(id)}?reassignTo=${encodeURIComponent(reassignTo)}`, {
        method: 'DELETE',
        headers: authHeaders(token as string),
        signal: controller.signal,
      });
      return await parseCategoryResponse<null>(res);
    } catch {
      return { success: false, offline: true, message: 'Không thể kết nối máy chủ khi xóa danh mục.' };
    } finally {
      clearTimeout(timeoutId);
    }
  },
};

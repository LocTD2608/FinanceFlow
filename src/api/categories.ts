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
  message?: string;
  data?: T;
}

const getCategoriesBaseUrl = () => `${getApiOrigin()}/api/categories`;

const authHeaders = (token: string) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`,
});

export const categoriesApi = {
  async list(
    token: string | null,
    type?: 'expense' | 'income'
  ): Promise<CategoryApiResult<BackendCategory[]>> {
    if (isMockToken(token)) {
      return { success: false, offline: true };
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const query = type ? `?type=${type}` : '';
      const res = await fetch(`${getCategoriesBaseUrl()}${query}`, {
        headers: authHeaders(token as string),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return (await res.json()) as CategoryApiResult<BackendCategory[]>;
    } catch {
      return { success: false, offline: true };
    }
  },

  async create(
    token: string | null,
    payload: { name: string; type: 'expense' | 'income'; icon?: string; color?: string }
  ): Promise<CategoryApiResult<BackendCategory>> {
    if (isMockToken(token)) {
      return { success: false, offline: true };
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(getCategoriesBaseUrl(), {
        method: 'POST',
        headers: authHeaders(token as string),
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return (await res.json()) as CategoryApiResult<BackendCategory>;
    } catch {
      return { success: false, offline: true };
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
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${getCategoriesBaseUrl()}/${id}`, {
        method: 'PUT',
        headers: authHeaders(token as string),
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return (await res.json()) as CategoryApiResult<BackendCategory>;
    } catch {
      return { success: false, offline: true };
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
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${getCategoriesBaseUrl()}/${id}?reassignTo=${reassignTo}`, {
        method: 'DELETE',
        headers: authHeaders(token as string),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return (await res.json()) as CategoryApiResult<null>;
    } catch {
      return { success: false, offline: true };
    }
  },
};

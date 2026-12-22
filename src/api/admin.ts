import { getApiBaseUrl } from './config';
import { User } from './auth';

export interface AdminMetrics {
  totalUsers: number;
  activeUsers: number;
  lockedUsers: number;
  adminUsers: number;
  regularUsers: number;
  totalTransactions: number;
  totalDefaultCategories: number;
}

export interface SystemCategory {
  _id: string;
  id?: string;
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
  isDefault: boolean;
}

export interface AdminUsersResponse {
  success: boolean;
  users: User[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  message?: string;
}

export interface ChatbotPolicyConfig {
  enabled: boolean;
  allowBillOcr: boolean;
  allowDraftTransactions: boolean;
  allowDraftBudgets: boolean;
  messageQuotaPerMinute: number;
  actionQuotaPerMinute: number;
}

export interface ChatbotRuleSummary {
  id: string;
  title: string;
  description: string;
}

export interface ChatbotRoleSummary {
  label: string;
  canChat: boolean;
  canManageSessions: boolean;
  allowedTools: string[];
  canDraftWrite: boolean;
  canReadOtherUsers: boolean;
  governanceAccess?: boolean;
}

export interface ChatbotOverviewData {
  status: {
    aiConfigured: boolean;
    modelName: string;
  };
  stats: {
    totalConversations: number;
    conversations24h: number;
    pendingActions: number;
    confirmedActions: number;
    cancelledActions: number;
  };
  policy: ChatbotPolicyConfig;
  roleMatrix: Record<string, ChatbotRoleSummary>;
  rules: ChatbotRuleSummary[];
}

export class AdminApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'AdminApiError';
  }
}

const REQUEST_TIMEOUT_MS = 15000;
const getAdminBaseUrl = () => `${getApiBaseUrl()}/admin`;

async function adminFetch<T>(
  path: string,
  token: string | null,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown } = {}
): Promise<T> {
  if (!token) {
    throw new AdminApiError('Bạn cần đăng nhập bằng tài khoản Quản trị viên.', 401, 'UNAUTHORIZED');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${getAdminBaseUrl()}${path}`, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: controller.signal,
    });

    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok || !data?.success) {
      throw new AdminApiError(
        data?.message || `Máy chủ trả về lỗi (${res.status}).`,
        res.status,
        data?.code
      );
    }

    return data as T;
  } catch (err: any) {
    if (err instanceof AdminApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new AdminApiError('Kết nối máy chủ quản trị quá thời gian chờ.', 408, 'TIMEOUT');
    }
    throw new AdminApiError(
      'Không thể kết nối tới máy chủ quản trị. Vui lòng kiểm tra mạng.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

const normalizeUser = (u: any): User => ({
  ...u,
  id: String(u?.id || u?._id || ''),
});

const normalizeCategory = (c: any): SystemCategory => {
  const id = String(c?._id || c?.id || '');
  return {
    ...c,
    _id: id,
    id,
  };
};

export const adminApi = {
  /**
   * 1. Lấy dữ liệu thống kê tổng quan hệ thống
   */
  async getMetrics(token: string | null): Promise<{ success: boolean; metrics: AdminMetrics }> {
    return adminFetch<{ success: boolean; metrics: AdminMetrics }>('/metrics', token);
  },

  /**
   * 2. Lấy danh sách người dùng
   */
  async getUsers(
    token: string | null,
    query?: { search?: string; role?: string; status?: string; page?: number; limit?: number }
  ): Promise<AdminUsersResponse> {
    const params = new URLSearchParams();
    if (query?.search?.trim()) params.append('search', query.search.trim());
    if (query?.role && query.role !== 'all') params.append('role', query.role);
    if (query?.status && query.status !== 'all') params.append('status', query.status);
    if (query?.page) params.append('page', String(query.page));
    if (query?.limit) params.append('limit', String(query.limit));

    const qs = params.toString();
    const res = await adminFetch<AdminUsersResponse>(`/users${qs ? `?${qs}` : ''}`, token);
    return {
      ...res,
      users: Array.isArray(res.users) ? res.users.map(normalizeUser) : [],
    };
  },

  /**
   * 3. Khóa / Mở khóa tài khoản
   */
  async updateUserStatus(
    token: string | null,
    userId: string,
    status: 'active' | 'locked'
  ): Promise<{ success: boolean; message: string; user?: User }> {
    try {
      const res = await adminFetch<{ success: boolean; message: string; user?: User }>(
        `/users/${encodeURIComponent(userId)}/status`,
        token,
        { method: 'PATCH', body: { status } }
      );
      return {
        ...res,
        ...(res.user ? { user: normalizeUser(res.user) } : {}),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Không thể cập nhật trạng thái tài khoản.',
      };
    }
  },

  /**
   * 4. Nâng / Hạ quyền (Role toggle)
   */
  async updateUserRole(
    token: string | null,
    userId: string,
    role: 'user' | 'admin'
  ): Promise<{ success: boolean; message: string; user?: User }> {
    try {
      const res = await adminFetch<{ success: boolean; message: string; user?: User }>(
        `/users/${encodeURIComponent(userId)}/role`,
        token,
        { method: 'PATCH', body: { role } }
      );
      return {
        ...res,
        ...(res.user ? { user: normalizeUser(res.user) } : {}),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Không thể cập nhật vai trò người dùng.',
      };
    }
  },

  /**
   * 5. Lấy danh sách danh mục hệ thống mặc định
   */
  async getCategories(token: string | null): Promise<{ success: boolean; categories: SystemCategory[] }> {
    const res = await adminFetch<{
      success: boolean;
      categories?: SystemCategory[];
      data?: SystemCategory[];
    }>('/categories', token);
    const list = Array.isArray(res.categories)
      ? res.categories
      : Array.isArray(res.data)
      ? res.data
      : [];
    return {
      success: true,
      categories: list.map(normalizeCategory),
    };
  },

  /**
   * 6. Thêm danh mục hệ thống mặc định
   */
  async createCategory(
    token: string | null,
    data: { name: string; type: 'expense' | 'income'; icon: string; color: string }
  ): Promise<{ success: boolean; message: string; category?: SystemCategory }> {
    try {
      const res = await adminFetch<{
        success: boolean;
        message: string;
        category?: SystemCategory;
        data?: SystemCategory;
      }>('/categories', token, { method: 'POST', body: data });
      const rawCat = res.category || res.data;
      return {
        success: true,
        message: res.message,
        ...(rawCat ? { category: normalizeCategory(rawCat) } : {}),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Không thể tạo danh mục hệ thống.',
      };
    }
  },

  /**
   * 7. Sửa danh mục hệ thống mặc định
   */
  async updateCategory(
    token: string | null,
    id: string,
    data: { name?: string; type?: 'expense' | 'income'; icon?: string; color?: string }
  ): Promise<{ success: boolean; message: string; category?: SystemCategory }> {
    try {
      const res = await adminFetch<{
        success: boolean;
        message: string;
        category?: SystemCategory;
        data?: SystemCategory;
      }>(`/categories/${encodeURIComponent(id)}`, token, { method: 'PUT', body: data });
      const rawCat = res.category || res.data;
      return {
        success: true,
        message: res.message,
        ...(rawCat ? { category: normalizeCategory(rawCat) } : {}),
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Không thể cập nhật danh mục hệ thống.',
      };
    }
  },

  /**
   * 8. Xóa mềm danh mục hệ thống
   */
  async deleteCategory(token: string | null, id: string): Promise<{ success: boolean; message: string }> {
    try {
      return await adminFetch<{ success: boolean; message: string }>(
        `/categories/${encodeURIComponent(id)}`,
        token,
        { method: 'DELETE' }
      );
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Không thể xóa danh mục hệ thống.',
      };
    }
  },

  /**
   * 9. Tổng quan giám sát Chatbot AI & Rule/RBAC
   */
  async getChatbotOverview(
    token: string | null
  ): Promise<{ success: boolean; data: ChatbotOverviewData }> {
    return adminFetch<{ success: boolean; data: ChatbotOverviewData }>(
      '/chatbot/overview',
      token
    );
  },

  /**
   * 10. Cập nhật chính sách & hạn mức Chatbot AI
   */
  async updateChatbotPolicy(
    token: string | null,
    payload: Partial<ChatbotPolicyConfig>
  ): Promise<{
    success: boolean;
    message?: string;
    data?: {
      policy: ChatbotPolicyConfig;
      roleMatrix: Record<string, ChatbotRoleSummary>;
      rules: ChatbotRuleSummary[];
    };
  }> {
    try {
      return await adminFetch('/chatbot/policy', token, {
        method: 'PATCH',
        body: payload,
      });
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Không thể cập nhật chính sách Chatbot.',
      };
    }
  },
};

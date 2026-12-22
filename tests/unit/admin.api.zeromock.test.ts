jest.mock('../../src/api/config', () => ({
  getApiBaseUrl: () => 'https://api.financeflow.test/api',
  API_BASE_URL: 'https://api.financeflow.test/api',
}));

import { adminApi, AdminApiError } from '../../src/api/admin';

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  jest.clearAllMocks();
});

describe('adminApi Zero-Mock & Contract Tests', () => {
  test('never falls back to mock data when server returns 403 or network fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ success: false, message: 'Không có quyền Admin.' }),
    });

    await expect(adminApi.getMetrics('user_jwt')).rejects.toThrow(AdminApiError);
    await expect(adminApi.getMetrics('user_jwt')).rejects.toMatchObject({
      status: 403,
      message: 'Không có quyền Admin.',
    });

    global.fetch = jest.fn().mockRejectedValue(new Error('Network down'));
    await expect(adminApi.getUsers('admin_jwt')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  test('getCategories calls /api/admin/categories and normalizes _id and id', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: [
          {
            _id: 'cat_1',
            name: 'Ăn uống',
            type: 'expense',
            icon: 'utensils',
            color: '#EF4444',
            isDefault: true,
          },
        ],
      }),
    });

    const res = await adminApi.getCategories('admin_jwt');
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.financeflow.test/api/admin/categories',
      expect.objectContaining({ method: 'GET' })
    );
    expect(res.categories).toHaveLength(1);
    expect(res.categories[0]).toMatchObject({ _id: 'cat_1', id: 'cat_1', icon: 'utensils' });
  });

  test('updateCategory sends PUT /api/admin/categories/:id with color & icon', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        message: 'Đã cập nhật',
        category: {
          _id: 'cat_1',
          name: 'Cà phê',
          type: 'expense',
          icon: 'coffee',
          color: '#10B981',
          isDefault: true,
        },
      }),
    });

    const res = await adminApi.updateCategory('admin_jwt', 'cat_1', {
      name: 'Cà phê',
      icon: 'coffee',
      color: '#10B981',
    });

    expect(res.success).toBe(true);
    expect(res.category?.color).toBe('#10B981');
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.financeflow.test/api/admin/categories/cat_1',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ name: 'Cà phê', icon: 'coffee', color: '#10B981' }),
      })
    );
  });

  test('getChatbotOverview and updateChatbotPolicy hit governance endpoints', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            status: { aiConfigured: true, modelName: 'gemini-3.1-flash-lite' },
            stats: {
              totalConversations: 12,
              conversations24h: 4,
              pendingActions: 1,
              confirmedActions: 5,
              cancelledActions: 2,
            },
            policy: {
              enabled: true,
              allowBillOcr: true,
              allowDraftTransactions: true,
              allowDraftBudgets: true,
              messageQuotaPerMinute: 10,
              actionQuotaPerMinute: 30,
            },
            roleMatrix: {},
            rules: [],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          message: 'Đã lưu',
          data: {
            policy: {
              enabled: false,
              allowBillOcr: true,
              allowDraftTransactions: true,
              allowDraftBudgets: true,
              messageQuotaPerMinute: 10,
              actionQuotaPerMinute: 30,
            },
            roleMatrix: {},
            rules: [],
          },
        }),
      });

    const overview = await adminApi.getChatbotOverview('admin_jwt');
    expect(overview.data.stats.totalConversations).toBe(12);

    const updated = await adminApi.updateChatbotPolicy('admin_jwt', { enabled: false });
    expect(updated.success).toBe(true);
    expect(updated.data?.policy.enabled).toBe(false);
  });
});

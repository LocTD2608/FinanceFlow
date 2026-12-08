import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL as ROOT_API_URL } from './config';

export interface BudgetCategoryRef {
  _id?: string;
  id?: string;
  name: string;
  icon?: string;
  color?: string;
  type?: string;
}

export type BudgetStatus = 'safe' | 'warning_80' | 'exceeded';

export interface BudgetItem {
  _id: string;
  id?: string;
  userId: string;
  categoryId: string | BudgetCategoryRef;
  limitAmount: number;
  month: string;
  period: 'monthly' | 'salary_cycle';
  alertThreshold50?: boolean;
  alertThreshold80?: boolean;
  alertThreshold100?: boolean;
  spentAmount?: number;
  remainingAmount?: number;
  usagePercent?: number;
  status?: BudgetStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateBudgetInput {
  categoryId?: string;
  categoryName?: string;
  limitAmount: number;
  month?: string;
  period?: 'monthly' | 'salary_cycle';
  alertThreshold50?: boolean;
  alertThreshold80?: boolean;
  alertThreshold100?: boolean;
  upsert?: boolean;
}

export interface UpdateBudgetInput {
  limitAmount?: number;
  period?: 'monthly' | 'salary_cycle';
  alertThreshold50?: boolean;
  alertThreshold80?: boolean;
  alertThreshold100?: boolean;
}

const API_BASE_URL = `${ROOT_API_URL}/budgets`;
const LOCAL_BUDGETS_KEY = '@financeflow_local_budgets';

const computeLocalProgress = (limitAmount: number, spentAmount = 0) => {
  const limit = Number(limitAmount || 0);
  const spent = Number(spentAmount || 0);
  const remainingAmount = limit - spent;
  const usagePercent =
    limit > 0 ? Math.round((spent / limit) * 10000) / 100 : spent > 0 ? 100 : 0;
  const status: BudgetStatus =
    usagePercent >= 100 ? 'exceeded' : usagePercent >= 80 ? 'warning_80' : 'safe';
  return { spentAmount: spent, remainingAmount, usagePercent, status };
};

export const budgetApi = {
  async getBudgets(token?: string, month?: string) {
    try {
      const qs = new URLSearchParams();
      if (month) qs.append('month', month);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(`${API_BASE_URL}?${qs.toString()}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return await res.json();
    } catch {
      const raw = await AsyncStorage.getItem(LOCAL_BUDGETS_KEY);
      const items: BudgetItem[] = raw ? JSON.parse(raw) : [];
      let filtered = [...items];
      if (month) {
        filtered = filtered.filter((b) => b.month === month);
      }
      const enriched = filtered.map((b) => ({
        ...b,
        ...computeLocalProgress(b.limitAmount, b.spentAmount || 0),
      }));
      return { success: true, data: enriched };
    }
  },

  async createBudget(token: string | undefined, input: CreateBudgetInput) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return await res.json();
    } catch {
      const d = new Date();
      const currentMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const targetMonth = input.month || currentMonth;

      const raw = await AsyncStorage.getItem(LOCAL_BUDGETS_KEY);
      const budgets: BudgetItem[] = raw ? JSON.parse(raw) : [];

      const existingIdx = budgets.findIndex((b) => {
        const bCatName =
          typeof b.categoryId === 'object' ? b.categoryId.name : '';
        const bCatId =
          typeof b.categoryId === 'object' ? b.categoryId._id : b.categoryId;
        return (
          b.month === targetMonth &&
          ((input.categoryId && bCatId === input.categoryId) ||
            (input.categoryName && bCatName.toLowerCase() === input.categoryName.toLowerCase()))
        );
      });

      if (existingIdx !== -1) {
        if (input.upsert) {
          budgets[existingIdx].limitAmount = input.limitAmount;
          await AsyncStorage.setItem(LOCAL_BUDGETS_KEY, JSON.stringify(budgets));
          return {
            success: true,
            upserted: true,
            message: 'Đã cập nhật hạn mức ngân sách cho danh mục này!',
            data: budgets[existingIdx],
          };
        }
        return {
          success: false,
          code: 'DUPLICATE_BUDGET',
          message: 'Danh mục này đã có ngân sách trong kỳ. Vui lòng chỉnh sửa hạn mức hiện có.',
        };
      }

      const newBudget: BudgetItem = {
        _id: `b_${Date.now()}`,
        userId: 'local_user',
        categoryId: {
          _id: input.categoryId,
          name: input.categoryName || 'Ăn uống',
        },
        limitAmount: input.limitAmount,
        month: targetMonth,
        period: input.period || 'monthly',
        alertThreshold50: input.alertThreshold50 !== undefined ? input.alertThreshold50 : true,
        alertThreshold80: input.alertThreshold80 !== undefined ? input.alertThreshold80 : true,
        alertThreshold100: input.alertThreshold100 !== undefined ? input.alertThreshold100 : true,
        ...computeLocalProgress(input.limitAmount, 0),
        createdAt: new Date().toISOString(),
      };

      budgets.unshift(newBudget);
      await AsyncStorage.setItem(LOCAL_BUDGETS_KEY, JSON.stringify(budgets));

      return {
        success: true,
        message: 'Kích hoạt ngân sách thành công!',
        data: newBudget,
      };
    }
  },

  async updateBudget(token: string | undefined, id: string, input: UpdateBudgetInput) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(`${API_BASE_URL}/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return await res.json();
    } catch {
      const raw = await AsyncStorage.getItem(LOCAL_BUDGETS_KEY);
      const budgets: BudgetItem[] = raw ? JSON.parse(raw) : [];
      const idx = budgets.findIndex((b) => (b._id || b.id) === id);
      if (idx === -1) return { success: false, message: 'Không tìm thấy ngân sách.' };
      if (input.limitAmount !== undefined) budgets[idx].limitAmount = input.limitAmount;
      if (input.period) budgets[idx].period = input.period;
      if (input.alertThreshold80 !== undefined) budgets[idx].alertThreshold80 = input.alertThreshold80;
      if (input.alertThreshold100 !== undefined) budgets[idx].alertThreshold100 = input.alertThreshold100;
      await AsyncStorage.setItem(LOCAL_BUDGETS_KEY, JSON.stringify(budgets));
      return {
        success: true,
        message: 'Cập nhật ngân sách thành công!',
        data: budgets[idx],
      };
    }
  },

  async deleteBudget(token: string | undefined, id: string) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(`${API_BASE_URL}/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return await res.json();
    } catch {
      const raw = await AsyncStorage.getItem(LOCAL_BUDGETS_KEY);
      const budgets: BudgetItem[] = raw ? JSON.parse(raw) : [];
      const next = budgets.filter((b) => (b._id || b.id) !== id);
      await AsyncStorage.setItem(LOCAL_BUDGETS_KEY, JSON.stringify(next));
      return {
        success: true,
        message: 'Xóa ngân sách thành công!',
      };
    }
  },
};

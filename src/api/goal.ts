import { API_BASE_URL as ROOT_API_URL } from './config';

export interface PendingDecisionGoal {
  _id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  overdueStage: 'none' | 'grace_24h' | 'decision_required';
  decisionRequiredAt?: string | null;
  extensionCount?: number;
  targetWalletId?: {
    _id: string;
    name: string;
    type?: string;
    currency?: string;
  } | null;
}

export interface BackendGoalContribution {
  _id: string;
  goalId: string;
  walletId?: {
    _id: string;
    name: string;
    type?: string;
    currency?: string;
  } | string | null;
  amount: number;
  note?: string;
  date: string;
}

export interface BackendGoal {
  _id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string | null;
  icon?: string;
  color?: string;
  status: 'active' | 'completed' | 'cancelled' | 'expired';
  targetWalletId?: {
    _id: string;
    name: string;
    type?: string;
    currency?: string;
  } | string | null;
  progressPercent?: number;
  remaining?: number;
  daysLeft?: number | null;
  contributions?: BackendGoalContribution[];
}

export interface CreateGoalPayload {
  name: string;
  targetAmount: number;
  deadline?: string | null;
  icon?: string;
  color?: string;
  targetWalletId?: string | null;
}

export interface UpdateGoalPayload {
  name?: string;
  targetAmount?: number;
  deadline?: string | null;
  icon?: string;
  color?: string;
  targetWalletId?: string | null;
  status?: 'active' | 'completed' | 'cancelled' | 'expired';
}

export interface GoalTxPayload {
  amount: number;
  walletId: string;
  note?: string;
  deferCompletion?: boolean;
}

const API_BASE_URL = `${ROOT_API_URL}/goals`;

async function requestGoalApi<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<{ success: boolean; message?: string; data?: T }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || 'Không thể xử lý yêu cầu mục tiêu.');
    }
    return json;
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface BackendGoalItem {
  _id: string;
  id?: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  status?: 'active' | 'completed' | 'cancelled' | 'expired';
  icon?: string;
  color?: string;
  targetWalletId?: string | { _id: string; name: string; type?: string } | null;
}

export const goalApi = {
  async list(
    token: string,
    status?: 'active' | 'completed' | 'cancelled' | 'expired'
  ): Promise<BackendGoal[]> {
    const query = status ? `?status=${status}` : '';
    const res = await requestGoalApi<BackendGoal[]>(query, token, { method: 'GET' });
    return Array.isArray(res.data) ? res.data : [];
  },

  async listGoals(token: string): Promise<BackendGoal[]> {
    try {
      const res = await requestGoalApi<BackendGoal[]>('', token, { method: 'GET' });
      return Array.isArray(res.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  async getById(token: string, goalId: string): Promise<BackendGoal | null> {
    const res = await requestGoalApi<BackendGoal>(`/${goalId}`, token, { method: 'GET' });
    return res.data || null;
  },

  async create(token: string, payload: CreateGoalPayload) {
    return requestGoalApi<BackendGoal>('', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async createGoal(token: string, input: CreateGoalPayload) {
    return requestGoalApi<BackendGoal>('', token, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async update(token: string, goalId: string, payload: UpdateGoalPayload) {
    return requestGoalApi<BackendGoal>(`/${goalId}`, token, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async updateGoal(token: string, goalId: string, input: UpdateGoalPayload) {
    return requestGoalApi<BackendGoal>(`/${goalId}`, token, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async contribute(token: string, goalId: string, payload: GoalTxPayload) {
    return requestGoalApi<{
      goal: BackendGoal;
      newWalletBalance?: number;
      isCompleted?: boolean;
      reachedTarget?: boolean;
      completed?: boolean;
      refundAmount?: number;
    }>(`/${goalId}/contributions`, token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async contributeGoal(
    token: string,
    goalId: string,
    input: { amount: number; walletId: string; note?: string }
  ) {
    return requestGoalApi<{
      goal: BackendGoal;
      newWalletBalance?: number;
      isCompleted?: boolean;
      refundAmount?: number;
    }>(`/${goalId}/contributions`, token, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async withdraw(token: string, goalId: string, payload: GoalTxPayload) {
    return requestGoalApi<{
      goal: BackendGoal;
      withdrawn: number;
      newWalletBalance?: number;
    }>(`/${goalId}/withdraw`, token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async withdrawGoal(
    token: string,
    goalId: string,
    input: { amount: number; walletId?: string; note?: string }
  ) {
    return requestGoalApi<{
      goal: BackendGoal;
      withdrawn: number;
      newWalletBalance?: number;
    }>(`/${goalId}/withdraw`, token, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async cancel(token: string, goalId: string) {
    return requestGoalApi<{
      goal: BackendGoal;
      refundAmount?: number;
    }>(`/${goalId}/cancel`, token, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async cancelGoal(token: string, goalId: string) {
    return requestGoalApi<{
      goal: BackendGoal;
      refundAmount?: number;
    }>(`/${goalId}/cancel`, token, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async disburse(token: string, goalId: string) {
    return requestGoalApi<{
      goal: BackendGoal;
      refundAmount?: number;
    }>(`/${goalId}/disburse`, token, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async remove(token: string, goalId: string) {
    return requestGoalApi<null>(`/${goalId}`, token, {
      method: 'DELETE',
    });
  },

  async getPendingDecisions(token: string): Promise<PendingDecisionGoal[]> {
    const res = await requestGoalApi<PendingDecisionGoal[]>('/pending-decision', token, {
      method: 'GET',
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async extendGoal(token: string, goalId: string, newDeadline: string) {
    return requestGoalApi<PendingDecisionGoal>(`/${goalId}/extend`, token, {
      method: 'POST',
      body: JSON.stringify({ newDeadline }),
    });
  },

  async expireCloseGoal(token: string, goalId: string) {
    return requestGoalApi<{
      goal: PendingDecisionGoal;
      refundAmount: number;
      penaltyFee: number;
    }>(`/${goalId}/expire-close`, token, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
};

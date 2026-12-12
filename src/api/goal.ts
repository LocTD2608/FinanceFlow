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

const API_BASE_URL = `${ROOT_API_URL}/goals`;

async function requestGoalApi<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<{ success: boolean; message?: string; data?: T }> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.message || 'Không thể xử lý yêu cầu mục tiêu.');
  }
  return json;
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
  async listGoals(token: string): Promise<BackendGoalItem[]> {
    try {
      const res = await requestGoalApi<BackendGoalItem[]>('', token, { method: 'GET' });
      return Array.isArray(res.data) ? res.data : [];
    } catch {
      return [];
    }
  },

  async createGoal(
    token: string,
    input: { name: string; targetAmount: number; deadline: string; targetWalletId?: string }
  ) {
    return requestGoalApi<BackendGoalItem>('', token, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateGoal(
    token: string,
    goalId: string,
    input: { name?: string; targetAmount?: number; deadline?: string }
  ) {
    return requestGoalApi<BackendGoalItem>(`/${goalId}`, token, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async contributeGoal(
    token: string,
    goalId: string,
    input: { amount: number; walletId: string; note?: string }
  ) {
    return requestGoalApi<any>(`/${goalId}/contributions`, token, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async withdrawGoal(
    token: string,
    goalId: string,
    input: { amount: number; walletId?: string; note?: string }
  ) {
    return requestGoalApi<any>(`/${goalId}/withdraw`, token, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async cancelGoal(token: string, goalId: string) {
    return requestGoalApi<any>(`/${goalId}/cancel`, token, {
      method: 'POST',
      body: JSON.stringify({}),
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

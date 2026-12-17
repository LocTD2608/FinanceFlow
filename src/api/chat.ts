import { API_BASE_URL, getApiBaseUrl } from './config';

export interface ChatAction {
  id: string;
  kind: 'create_transaction' | 'create_budget';
  preview: {
    type?: 'income' | 'expense';
    amount?: number;
    walletName?: string;
    categoryName: string;
    date?: string;
    note?: string;
    limitAmount?: number;
    month?: string;
    currency: 'VND';
  };
  status: 'pending' | 'confirmed' | 'cancelled' | 'expired';
  expiresAt: string;
}

export interface ChatReply {
  conversationId: string;
  title?: string;
  reply: string;
  facts: Record<string, unknown>[];
  pendingAction: ChatAction | null;
}

export interface ChatConversation {
  conversationId: string;
  title?: string;
  updatedAt?: string;
  messages: { role: 'user' | 'model'; text: string }[];
  pendingAction: ChatAction | null;
}

export interface ChatSessionSummary {
  conversationId: string;
  title: string;
  messageCount: number;
  lastMessagePreview: string;
  hasPendingAction: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChatPolicySummary {
  policy: {
    enabled: boolean;
    allowBillOcr: boolean;
    allowDraftTransactions: boolean;
    allowDraftBudgets: boolean;
    messageQuotaPerMinute: number;
    actionQuotaPerMinute: number;
  };
  roleMatrix: Record<
    string,
    {
      label: string;
      canChat: boolean;
      canManageSessions: boolean;
      allowedTools: string[];
      canDraftWrite: boolean;
      canReadOtherUsers: boolean;
    }
  >;
  rules: Array<{
    id: string;
    title: string;
    description: string;
  }>;
}

export interface ChatConfirmation {
  kind: ChatAction['kind'];
  resultId: string;
  record: Record<string, unknown>;
}

export class ChatApiError extends Error {
  constructor(message: string, public readonly code: string, public readonly status: number) {
    super(message);
    this.name = 'ChatApiError';
  }
}

const getChatBaseUrl = () =>
  typeof getApiBaseUrl === 'function' ? getApiBaseUrl() : API_BASE_URL;

async function request<T>(
  token: string,
  path: string,
  body?: object,
  methodOverride?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
): Promise<T> {
  if (!token) throw new ChatApiError('Bạn cần đăng nhập để dùng chatbot.', 'UNAUTHORIZED', 401);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  const method = methodOverride || (body === undefined ? 'GET' : 'POST');
  try {
    const res = await fetch(`${getChatBaseUrl()}/chat${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: controller.signal,
    });
    const result = await res.json();
    if (!res.ok || !result.success) {
      throw new ChatApiError(
        result.message || 'Không thể xử lý yêu cầu chat.',
        result.code || 'CHAT_ERROR',
        res.status
      );
    }
    return result.data as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const chatApi = {
  sendMessage: (
    token: string,
    input: {
      message: string;
      conversationId?: string;
      imageBase64?: string;
      imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    }
  ) => request<ChatReply>(token, '/messages', input),
  getPolicy: (token: string) => request<ChatPolicySummary>(token, '/policy'),
  listConversations: (token: string, limit = 30) =>
    request<ChatSessionSummary[]>(token, `/conversations?limit=${limit}`),
  createConversation: (token: string, title?: string) =>
    request<ChatConversation>(
      token,
      '/conversations',
      title !== undefined ? { title } : {},
      'POST'
    ),
  getConversation: (token: string, id: string) =>
    request<ChatConversation>(token, `/conversations/${encodeURIComponent(id)}`),
  renameConversation: (token: string, id: string, title: string) =>
    request<{ conversationId: string; title: string; updatedAt?: string }>(
      token,
      `/conversations/${encodeURIComponent(id)}`,
      { title },
      'PATCH'
    ),
  deleteConversation: (token: string, id: string) =>
    request<{ conversationId: string; deleted: boolean }>(
      token,
      `/conversations/${encodeURIComponent(id)}`,
      undefined,
      'DELETE'
    ),
  // Call only from an explicit confirmation button. On uncertain network results,
  // retry this SAME action ID; never create a replacement transaction automatically.
  confirm: (token: string, id: string) =>
    request<ChatConfirmation>(token, `/actions/${encodeURIComponent(id)}/confirm`, {}),
  cancel: (token: string, id: string) =>
    request<{ id: string; status: ChatAction['status'] }>(
      token,
      `/actions/${encodeURIComponent(id)}/cancel`,
      {}
    ),
};

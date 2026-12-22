import { io, Socket } from 'socket.io-client';
import { API_BASE_URL, getApiOrigin } from '../api/config';
import { useNotificationStore } from '../store/useNotificationStore';

export interface BalanceNotificationPayload {
  id?: string;
  transactionId?: string;
  type?: 'income' | 'expense' | 'transfer' | string;
  direction: 'in' | 'out';
  amount: number;
  walletName: string;
  newBalance: number;
  note?: string;
  senderName?: string;
  recipientName?: string;
  timestamp?: string;
}

export interface FinancialAlertPayload {
  id?: string;
  type: 'budget_alert' | 'savings_reminder' | 'goal_completed' | 'goal_overdue' | 'goal_expired';
  level?: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  body: string;
  threshold?: number;
  data?: any;
  timestamp?: string;
}

export interface AguiEventPayload {
  type:
    | 'RUN_STARTED'
    | 'STEP_STARTED'
    | 'STEP_FINISHED'
    | 'TOOL_CALL_START'
    | 'TOOL_CALL_RESULT'
    | 'TEXT_MESSAGE_CONTENT'
    | 'STATE_DELTA'
    | 'RUN_FINISHED'
    | 'RUN_ERROR';
  runId: string;
  threadId?: string;
  stepName?: string;
  toolName?: string;
  label?: string;
  delta?: Record<string, any>;
  content?: string;
  message?: string;
  timestamp?: string;
}

const aguiListeners = new Set<(event: AguiEventPayload) => void>();

export const subscribeAguiEvents = (listener: (event: AguiEventPayload) => void) => {
  aguiListeners.add(listener);
  return () => {
    aguiListeners.delete(listener);
  };
};

let socket: Socket | null = null;

const hydrateFinanceIfAuthenticated = () => {
  try {
    const { isMockToken } = require('../api/config');
    const { useAuthStore } = require('../store/useAuthStore');
    const { useFinanceStore } = require('../store/useFinanceStore');
    const token = useAuthStore.getState().token;
    if (token && !isMockToken(token)) {
      const financeStore = useFinanceStore.getState();
      if (typeof financeStore.hydrateFinanceData === 'function') {
        financeStore.hydrateFinanceData(token).catch(() => {});
      }
    }
  } catch {
    // Không làm gián đoạn UI nếu lỗi store refresh
  }
};

/**
 * Xử lý thông báo cảnh báo tài chính (ngân sách, tiết kiệm) tập trung (KAN-33)
 */
export const dispatchFinancialAlert = (data: FinancialAlertPayload) => {
  const level = data.level || (data.threshold === 100 ? 'danger' : data.threshold === 80 ? 'warning' : 'info');
  useNotificationStore.getState().notify({
    id: data.id || `alert_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    kind: 'financial_alert',
    type: data.type,
    level,
    title: data.title,
    body: data.body,
    threshold: data.threshold,
    data: data.data,
    timestamp: data.timestamp || new Date().toISOString(),
  });

  if (data.type === 'goal_completed' || data.type === 'goal_expired') {
    hydrateFinanceIfAuthenticated();
  }
};

/**
 * Xử lý thông báo biến động số dư tập trung:
 * 1. Phát âm thanh "Ting Ting" (C6-E6 hoặc A5) nếu người dùng bật
 * 2. Đưa vào hàng đợi Toast banner nổi trên màn hình nếu bật
 * 3. Tự động trigger refresh dữ liệu dòng tiền & giao dịch Dashboard
 */
export const dispatchBalanceNotification = (data: BalanceNotificationPayload) => {
  const notifType: 'income' | 'expense' | 'transfer' =
    data.type === 'expense' ? 'expense' : data.type === 'transfer' ? 'transfer' : 'income';

  useNotificationStore.getState().notify({
    id:
      data.transactionId ||
      data.id ||
      `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    transactionId: data.transactionId,
    type: notifType,
    direction: data.direction,
    amount: data.amount,
    walletName: data.walletName,
    newBalance: data.newBalance,
    note: data.note,
    timestamp: data.timestamp || new Date().toISOString(),
  });

  // 3. Tự động làm mới dữ liệu giao dịch & tổng quan trên Dashboard
  try {
    const { useAuthStore } = require('../store/useAuthStore');
    const { useTransactionStore } = require('../store/useTransactionStore');
    const token = useAuthStore.getState().token || undefined;
    const txStore = useTransactionStore.getState();
    if (typeof txStore.fetchSummary === 'function') {
      txStore.fetchSummary(token).catch(() => {});
    }
    if (typeof txStore.fetchTransactions === 'function') {
      txStore.fetchTransactions(token).catch(() => {});
    }
  } catch {
    // Không làm gián đoạn UI nếu lỗi store refresh
  }

  hydrateFinanceIfAuthenticated();
};

/**
 * Khởi tạo kết nối Socket.io với máy chủ kèm JWT token xác thực
 */
export const initSocketConnection = (token?: string): Socket | null => {
  const currentToken = token || (() => { try { return require('../store/useAuthStore').useAuthStore.getState().token || ''; } catch { return ''; } })();
  if (!currentToken) {
    return null;
  }

  if (socket && (socket.connected || (socket as any).active)) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  const socketUrl =
    typeof getApiOrigin === 'function'
      ? getApiOrigin()
      : API_BASE_URL.replace(/\/api\/?$/, '');

  socket = io(socketUrl, {
    auth: {
      token: currentToken,
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 10000,
    timeout: 15000,
  });

  socket.on('connect', () => {
    // Connected
  });

  socket.on('balance:change', (payload: BalanceNotificationPayload) => {
    dispatchBalanceNotification(payload);
  });

  socket.on('financial:alert', (payload: FinancialAlertPayload) => {
    dispatchFinancialAlert(payload);
  });

  socket.on('agui:event', (payload: AguiEventPayload) => {
    aguiListeners.forEach((listener) => {
      try {
        listener(payload);
      } catch {
        // ignore listener error
      }
    });
  });

  socket.on('connect_error', () => {
    // Lỗi kết nối âm thầm chuyển sang cơ chế polling hoặc offline fallback
  });

  return socket;
};

/**
 * Ngắt kết nối Socket.io
 */
export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const getSocket = (): Socket | null => socket;

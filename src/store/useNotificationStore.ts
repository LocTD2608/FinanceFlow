import { create } from 'zustand';

export interface BalanceNotification {
  id: string;
  transactionId?: string;
  kind?: 'balance' | 'financial_alert';
  type?: 'income' | 'expense' | 'transfer' | 'budget_alert' | 'savings_reminder' | string;
  direction?: 'in' | 'out';
  amount?: number;
  walletName?: string;
  newBalance?: number;
  note?: string;
  timestamp?: string;
  // Financial Alert fields (KAN-33)
  level?: 'info' | 'warning' | 'danger' | 'success';
  title?: string;
  body?: string;
  threshold?: number;
  data?: any;
}

export type FinancialAlertNotification = BalanceNotification;
export type AppNotification = BalanceNotification;

interface NotificationState {
  currentNotification: BalanceNotification | null;
  notifications: BalanceNotification[];
  readIds: string[];
  notify: (notification: BalanceNotification) => void;
  dismiss: () => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearHistory: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  currentNotification: null,
  notifications: [],
  readIds: [],

  notify: (notification: BalanceNotification) => {
    set((state) => ({
      currentNotification: notification,
      notifications: [
        notification,
        ...state.notifications.filter((n) => n.id !== notification.id),
      ].slice(0, 50),
    }));
  },

  dismiss: () => {
    set({ currentNotification: null });
  },

  markAsRead: (id: string) => {
    set((state) => ({
      readIds: state.readIds.includes(id) ? state.readIds : [...state.readIds, id],
    }));
  },

  markAllAsRead: () => {
    set((state) => ({
      readIds: Array.from(
        new Set([...state.notifications.map((n) => n.id), ...state.readIds])
      ),
    }));
  },

  clearHistory: () => {
    set({ notifications: [], readIds: [] });
  },
}));

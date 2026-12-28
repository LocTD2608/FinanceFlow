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

let holdFailsafeTimer: ReturnType<typeof setTimeout> | null = null;
let releaseDelayTimer: ReturnType<typeof setTimeout> | null = null;

const clearTimer = (t: ReturnType<typeof setTimeout> | null) => {
  if (t) {
    clearTimeout(t);
  }
  return null;
};

const unrefTimer = (t: ReturnType<typeof setTimeout>) => {
  if (t && typeof (t as any).unref === 'function') {
    (t as any).unref();
  }
  return t;
};

/**
 * Stable priority ordering: balance change notifications appear BEFORE
 * financial_alert (e.g. budget_alert) while keeping FIFO order within each group.
 */
const isAlertNotification = (n: BalanceNotification): boolean => n.kind === 'financial_alert';

const sortNotificationPriority = (list: BalanceNotification[]): BalanceNotification[] => {
  const balances: BalanceNotification[] = [];
  const alerts: BalanceNotification[] = [];
  for (const item of list) {
    if (isAlertNotification(item)) {
      alerts.push(item);
    } else {
      balances.push(item);
    }
  }
  return [...balances, ...alerts];
};

const enqueueWithPriority = (
  queue: BalanceNotification[],
  incoming: BalanceNotification
): BalanceNotification[] => {
  const deduped = queue.filter((n) => n.id !== incoming.id);
  if (isAlertNotification(incoming)) {
    return [...deduped, incoming];
  }
  const firstAlertIdx = deduped.findIndex((n) => isAlertNotification(n));
  if (firstAlertIdx === -1) {
    return [...deduped, incoming];
  }
  return [
    ...deduped.slice(0, firstAlertIdx),
    incoming,
    ...deduped.slice(firstAlertIdx),
  ];
};

interface NotificationState {
  currentNotification: BalanceNotification | null;
  queue: BalanceNotification[];
  heldQueue: BalanceNotification[];
  paymentHoldCount: number;
  notifications: BalanceNotification[];
  readIds: string[];
  notify: (notification: BalanceNotification) => void;
  dismiss: () => void;
  holdPaymentNotifications: (failsafeMs?: number) => void;
  releasePaymentNotifications: (delayMs?: number) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearHistory: () => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => {
  const flushHeld = () => {
    releaseDelayTimer = clearTimer(releaseDelayTimer);
    set((state) => {
      if (state.heldQueue.length === 0) return state;
      const ordered = sortNotificationPriority(state.heldQueue);
      let nextCurrent = state.currentNotification;
      let nextQueue = [...state.queue];

      for (const item of ordered) {
        if (!nextCurrent) {
          nextCurrent = item;
        } else if (nextCurrent.id === item.id) {
          nextCurrent = item;
        } else {
          nextQueue = enqueueWithPriority(nextQueue, item);
        }
      }

      return {
        currentNotification: nextCurrent,
        queue: nextQueue,
        heldQueue: [],
      };
    });
  };

  return {
    currentNotification: null,
    queue: [],
    heldQueue: [],
    paymentHoldCount: 0,
    notifications: [],
    readIds: [],

    notify: (notification: BalanceNotification) => {
      set((state) => {
        // Always record immediately into notification history so nothing is ever lost
        const nextHistory = [
          notification,
          ...state.notifications.filter((n) => n.id !== notification.id),
        ].slice(0, 50);

        if (state.paymentHoldCount > 0) {
          return {
            notifications: nextHistory,
            heldQueue: enqueueWithPriority(state.heldQueue, notification),
          };
        }

        if (!state.currentNotification) {
          return {
            notifications: nextHistory,
            currentNotification: notification,
          };
        }

        if (state.currentNotification.id === notification.id) {
          return {
            notifications: nextHistory,
            currentNotification: notification,
          };
        }

        return {
          notifications: nextHistory,
          queue: enqueueWithPriority(state.queue, notification),
        };
      });
    },

    dismiss: () => {
      set((state) => {
        if (state.queue.length > 0) {
          const [next, ...rest] = state.queue;
          return {
            currentNotification: next,
            queue: rest,
          };
        }
        return { currentNotification: null };
      });
    },

    holdPaymentNotifications: (failsafeMs = 7000) => {
      releaseDelayTimer = clearTimer(releaseDelayTimer);
      holdFailsafeTimer = clearTimer(holdFailsafeTimer);

      set((state) => ({
        paymentHoldCount: state.paymentHoldCount + 1,
      }));

      holdFailsafeTimer = unrefTimer(
        setTimeout(() => {
          holdFailsafeTimer = null;
          set({ paymentHoldCount: 0 });
          flushHeld();
        }, failsafeMs)
      );
    },

    releasePaymentNotifications: (delayMs = 400) => {
      const currentCount = get().paymentHoldCount;
      const nextCount = Math.max(0, currentCount - 1);
      set({ paymentHoldCount: nextCount });

      if (nextCount > 0) {
        return;
      }

      holdFailsafeTimer = clearTimer(holdFailsafeTimer);
      releaseDelayTimer = clearTimer(releaseDelayTimer);

      if (delayMs > 0) {
        releaseDelayTimer = unrefTimer(
          setTimeout(() => {
            releaseDelayTimer = null;
            flushHeld();
          }, delayMs)
        );
      } else {
        flushHeld();
      }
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
      holdFailsafeTimer = clearTimer(holdFailsafeTimer);
      releaseDelayTimer = clearTimer(releaseDelayTimer);
      set({
        notifications: [],
        readIds: [],
        queue: [],
        heldQueue: [],
        currentNotification: null,
        paymentHoldCount: 0,
      });
    },
  };
});

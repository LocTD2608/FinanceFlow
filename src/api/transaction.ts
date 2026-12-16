import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL as ROOT_API_URL } from './config';
import { dispatchBalanceNotification } from '../services/socketService';

export type TransactionType = 'expense' | 'income' | 'transfer' | 'transfer_in' | 'transfer_out' | 'p2p_in' | 'p2p_out';

export interface WalletRef {
  _id?: string;
  id?: string;
  name: string;
  type: string;
  currency: string;
}

export interface CategoryRef {
  _id?: string;
  id?: string;
  name: string;
  icon: string;
  color: string;
  type: string;
}

export interface TransactionItem {
  _id: string;
  id?: string;
  userId: string;
  walletId: string | WalletRef;
  destinationWalletId?: string | WalletRef | null;
  categoryId?: string | CategoryRef | null;
  source?: string;
  amount: number;
  type: TransactionType;
  transactionDate: string;
  note?: string;
  receiptImageUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTransactionInput {
  amount: number;
  type: TransactionType;
  walletId: string;
  categoryId?: string;
  destinationWalletId?: string;
  transactionDate?: string;
  note?: string;
  receiptImageUrl?: string;
}

export interface CashFlowSummary {
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
}

const API_BASE_URL = `${ROOT_API_URL}/transactions`;
const LOCAL_TX_KEY = '@financeflow_local_transactions';
const LOCAL_WALLETS_KEY = '@financeflow_local_wallets';

const getUserIdFromToken = (token?: string): string => {
  if (!token) return 'local_user';
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return 'local_user';
    let payloadStr: string;
    if (typeof atob === 'function') {
      payloadStr = atob(parts[1]);
    } else {
      payloadStr = Buffer.from(parts[1], 'base64').toString('utf8');
    }
    const payload = JSON.parse(payloadStr);
    return payload.id || payload.sub || payload.userId || 'local_user';
  } catch {
    return 'local_user';
  }
};
const localTxKey = (token?: string) => `${LOCAL_TX_KEY}_${getUserIdFromToken(token)}`;
const localWalletsKey = (token?: string) => `${LOCAL_WALLETS_KEY}_${getUserIdFromToken(token)}`;

export const transactionApi = {
  /**
   * Lấy danh sách giao dịch có phân trang và lọc theo tháng
   */
  async getTransactions(token?: string, query?: { month?: string; page?: number; limit?: number; type?: string }) {
    try {
      const qs = new URLSearchParams();
      if (query?.month) qs.append('month', query.month);
      if (query?.page) qs.append('page', String(query.page));
      if (query?.limit) qs.append('limit', String(query.limit));
      if (query?.type) qs.append('type', query.type);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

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
      // Offline fallback: lấy từ AsyncStorage
      const raw = await AsyncStorage.getItem(localTxKey(token));
      const items: TransactionItem[] = raw ? JSON.parse(raw) : [];
      let filtered = [...items];
      if (query?.type) {
        filtered = filtered.filter((t) => t.type === query.type);
      }
      if (query?.month) {
        filtered = filtered.filter((t) => (t.transactionDate || '').startsWith(query.month!));
      }
      return {
        success: true,
        data: filtered,
        pagination: { total: filtered.length, page: 1, limit: 50, totalPages: 1 },
      };
    }
  },

  /**
   * Tạo mới giao dịch (tự động cộng/trừ số dư ví)
   */
  async createTransaction(token: string | undefined, input: CreateTransactionInput) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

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
      // Offline fallback: Cập nhật số dư trong local wallets
      const rawWallets = await AsyncStorage.getItem(localWalletsKey(token));
      const wallets = rawWallets ? JSON.parse(rawWallets) : [
        { id: input.walletId, name: 'Ví mặc định', balance: 10000000, type: 'cash' },
      ];

      const sourceWallet = wallets.find((w: { id: string }) => w.id === input.walletId);
      // Mọi loại ví đều không được âm số dư
      if (
        sourceWallet &&
        (input.type === 'expense' || input.type === 'transfer') &&
        sourceWallet.balance < input.amount
      ) {
        return {
          success: false,
          code: 'INSUFFICIENT_BALANCE',
          message: 'Số dư trong ví không đủ để thực hiện giao dịch.',
          currentBalance: sourceWallet.balance,
          requiredAmount: input.amount,
          shortfall: input.amount - sourceWallet.balance,
        };
      }
      if (sourceWallet) {
        if (input.type === 'expense') {
          sourceWallet.balance -= input.amount;
          dispatchBalanceNotification({
            type: 'expense',
            direction: 'out',
            amount: input.amount,
            walletName: sourceWallet.name,
            newBalance: sourceWallet.balance,
            note: input.note || 'Chi tiêu',
          });
        } else if (input.type === 'income') {
          sourceWallet.balance += input.amount;
          dispatchBalanceNotification({
            type: 'income',
            direction: 'in',
            amount: input.amount,
            walletName: sourceWallet.name,
            newBalance: sourceWallet.balance,
            note: input.note || 'Thu nhập',
          });
        } else if (input.type === 'transfer' && input.destinationWalletId) {
          sourceWallet.balance -= input.amount;
          const destWallet = wallets.find((w: { id: string }) => w.id === input.destinationWalletId);
          if (destWallet) destWallet.balance += input.amount;
          dispatchBalanceNotification({
            type: 'transfer',
            direction: 'out',
            amount: input.amount,
            walletName: sourceWallet.name,
            newBalance: sourceWallet.balance,
            note: input.note || 'Chuyển tiền',
          });
        }
      }
      await AsyncStorage.setItem(localWalletsKey(token), JSON.stringify(wallets));

      const newTx: TransactionItem = {
        _id: `tx_${Date.now()}`,
        userId: 'local_user',
        walletId: input.walletId,
        destinationWalletId: input.destinationWalletId || null,
        categoryId: input.categoryId || null,
        amount: input.amount,
        type: input.type,
        transactionDate: input.transactionDate || new Date().toISOString(),
        note: input.note || '',
        createdAt: new Date().toISOString(),
      };

      const rawTx = await AsyncStorage.getItem(localTxKey(token));
      const transactions: TransactionItem[] = rawTx ? JSON.parse(rawTx) : [];
      transactions.unshift(newTx);
      await AsyncStorage.setItem(localTxKey(token), JSON.stringify(transactions));

      return {
        success: true,
        message: 'Ghi nhận giao dịch thành công (offline)!',
        data: newTx,
      };
    }
  },

  /**
   * Cập nhật giao dịch (PUT /api/transactions/:id)
   */
  async updateTransaction(token: string | undefined, id: string, input: Partial<CreateTransactionInput>) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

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
    } catch (err: any) {
      return { success: false, message: err?.message || 'Không thể cập nhật giao dịch.' };
    }
  },

  /**
   * Xóa giao dịch (tự động hoàn tác số dư ví)
   */
  async deleteTransaction(token: string | undefined, id: string) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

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
      // Offline fallback: Hoàn tác số dư
      const rawTx = await AsyncStorage.getItem(localTxKey(token));
      let transactions: TransactionItem[] = rawTx ? JSON.parse(rawTx) : [];
      const tx = transactions.find((t) => t._id === id);
      if (tx) {
        const rawWallets = await AsyncStorage.getItem(localWalletsKey(token));
        const wallets = rawWallets ? JSON.parse(rawWallets) : [];
        const sourceWallet = wallets.find((w: { id: string }) => w.id === (typeof tx.walletId === 'string' ? tx.walletId : tx.walletId?.id));
        if (sourceWallet) {
          if (tx.type === 'expense') sourceWallet.balance += tx.amount;
          if (tx.type === 'income') sourceWallet.balance -= tx.amount;
          if (tx.type === 'transfer' && tx.destinationWalletId) {
            sourceWallet.balance += tx.amount;
            const destId = typeof tx.destinationWalletId === 'string' ? tx.destinationWalletId : tx.destinationWalletId.id;
            const destWallet = wallets.find((w: { id: string }) => w.id === destId);
            if (destWallet) destWallet.balance -= tx.amount;
          }
          await AsyncStorage.setItem(localWalletsKey(token), JSON.stringify(wallets));
        }
        transactions = transactions.filter((t) => t._id !== id);
        await AsyncStorage.setItem(localTxKey(token), JSON.stringify(transactions));
      }
      return { success: true, message: 'Đã xóa giao dịch và hoàn tác số dư (offline)!' };
    }
  },

  /**
   * Lấy tổng kết dòng tiền (Tiền vào, Tiền ra, Dòng tiền ròng)
   */
  async getSummary(token?: string, month?: string): Promise<{ success: boolean; data: CashFlowSummary }> {
    try {
      const qs = month ? `?month=${month}` : '';
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const res = await fetch(`${API_BASE_URL}/summary${qs}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return await res.json();
    } catch {
      // Offline fallback
      const raw = await AsyncStorage.getItem(localTxKey(token));
      const items: TransactionItem[] = raw ? JSON.parse(raw) : [];
      let totalIncome = 0;
      let totalExpense = 0;

      items.forEach((t) => {
        if (!month || (t.transactionDate || '').startsWith(month)) {
          if (t.type === 'income') totalIncome += t.amount;
          if (t.type === 'expense') totalExpense += t.amount;
        }
      });

      return {
        success: true,
        data: {
          totalIncome,
          totalExpense,
          netCashFlow: totalIncome - totalExpense,
        },
      };
    }
  },
};

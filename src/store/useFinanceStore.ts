import { create } from 'zustand';
import { categoriesApi, type BackendCategory } from '../api/categories';
import { isMockToken } from '../api/config';
import { goalApi, type BackendGoal, type BackendGoalContribution } from '../api/goal';
import { walletApi, type WalletItem } from '../api/wallet';
import {
  INITIAL_BUDGETS,
  INITIAL_GOALS,
  INITIAL_TX,
  KNOWN_STK_DIRECTORY,
  PERIOD_ANALYTICS_META,
  QUICK_CONTACTS,
} from '../constants/seedData';
import { fmtVND, getInitials, ICON_MAP } from '../constants/theme';
import type {
  AnalyticsPeriod,
  BudgetItem,
  ChatMessage,
  ContextItemKind,
  ContextMenuItemData,
  EditingListItemData,
  GoalCompletionPopupData,
  GoalItem,
  GoalWithdrawConfirmData,
  IconKey,
  PeriodExpenseItem,
  QuickContact,
  ReportMode,
  ScreenId,
  SuccessPopupData,
  TextConfirmModalData,
  TransactionItem,
  ValidationPopupData,
  VerifiedNewContact,
  VerifiedRecipient,
} from '../types/finance';
import { useAuthStore } from './useAuthStore';

const mapBackendIcon = (iconName?: string): IconKey => {
  if (iconName && iconName in ICON_MAP) return iconName as IconKey;
  return 'coffee';
};

const formatGoalDeadline = (iso?: string | null): string => {
  if (!iso) return '12/2027';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '12/2027';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${mm}/${yyyy}`;
};

const parseDeadlineToIso = (deadlineStr?: string): string | null => {
  if (!deadlineStr) return null;
  const parts = deadlineStr.trim().split('/');
  if (parts.length !== 2) return null;
  const mm = parseInt(parts[0], 10);
  const yyyy = parseInt(parts[1], 10);
  if (!Number.isFinite(mm) || !Number.isFinite(yyyy) || mm < 1 || mm > 12 || yyyy < 2024) {
    return null;
  }
  return new Date(yyyy, mm - 1, 28, 12, 0, 0).toISOString();
};

const extractWalletId = (
  ref?: { _id?: string; name?: string } | string | null
): string | null => {
  if (!ref) return null;
  return typeof ref === 'string' ? ref : ref._id || null;
};

const mapContributionsToHistory = (list?: BackendGoalContribution[]) => {
  if (!Array.isArray(list)) return [];
  return list.map((c) => {
    const isDeposit = c.amount >= 0;
    const wName =
      c.walletId && typeof c.walletId === 'object' && c.walletId.name
        ? c.walletId.name
        : 'Ví chính';
    const d = new Date(c.date);
    const timeStr = Number.isNaN(d.getTime())
      ? 'Vừa xong'
      : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    return {
      id: c._id,
      type: isDeposit ? 'Nạp tiền' : 'Rút tiền',
      source: isDeposit ? `${wName} (-${fmtVND(c.amount)} ₫)` : wName,
      time: timeStr,
      amount: c.amount,
    };
  });
};

const mapBackendGoalToItem = (g: BackendGoal, existing?: GoalItem): GoalItem => ({
  id: g._id,
  backendId: g._id,
  status: g.status,
  targetWalletId: extractWalletId(g.targetWalletId),
  name: g.name,
  current: Number(g.currentAmount) || 0,
  target: Number(g.targetAmount) || 1,
  deadline: formatGoalDeadline(g.deadline),
  iconKey: mapBackendIcon(g.icon || 'target'),
  history: g.contributions ? mapContributionsToHistory(g.contributions) : existing?.history || [],
});

interface FinanceStoreState {
  activeScreen: ScreenId;
  navDirection: 'forward' | 'back';
  screenHistory: ScreenId[];
  elevated: boolean;
  showFlowMapModal: boolean;

  virtualBalance: number;
  cashBalance: number;
  transactions: TransactionItem[];
  goals: GoalItem[];
  budgets: BudgetItem[];
  quickContacts: QuickContact[];

  showAddContactModal: boolean;
  newContactName: string;
  newContactStk: string;
  newContactTag: string;
  verifiedNewContact: VerifiedNewContact | null;
  newContactStkError: string;

  validationPopup: ValidationPopupData | null;
  successPopup: SuccessPopupData | null;

  contactSearch: string;
  homeBudgetMonth: string;
  showHomeMonthMenu: boolean;
  homeTxPeriod: string;
  showHomeTxMenu: boolean;
  txDatePreset: string;
  showDateDropdown: boolean;
  showCatDropdown: boolean;
  txHistoryCategory: string;
  txHistoryWallet: string;
  txHistorySearch: string;
  showTxSearchBar: boolean;

  qrRail: string;
  qrMerchant: string;
  qrAmount: string;
  qrCategory: string;

  recipientStkInput: string;
  verifiedRecipient: VerifiedRecipient | null;
  recipientError: string;
  transferAmount: string;
  transferCategory: string;
  transferNote: string;
  transferOtpDigits: string[];

  cashAmount: string;
  cashSource: string;
  cashCategory: string;
  cashNote: string;

  reportMode: ReportMode;
  reportPeriod: AnalyticsPeriod;
  selectedCategoryId: string;
  catSourceFilter: string;

  contextMenuItem: ContextMenuItemData | null;
  multiSelectMode: boolean;
  selectedItemIds: string[];
  editingListItem: EditingListItemData | null;
  textConfirmModal: TextConfirmModalData | null;
  customPeriodExpenses: Partial<Record<AnalyticsPeriod, PeriodExpenseItem[]>>;

  globalSearchQuery: string;
  notifFilter: 'all' | 'balance' | 'limit';
  showNotifFilterMenu: boolean;
  readNotifIds: string[];
  hiddenNotifIds: string[];
  notifMultiSelect: boolean;
  selectedNotifIds: string[];

  draftBudgetName: string;
  draftBudgetLimit: string;
  draftBudgetIcon: IconKey;
  draftBudgetColor: string;
  draftBudgetSource: string;

  selectedGoalId: string;
  primaryWalletId: string | null;
  goalsLoading: boolean;
  goalsSubmitting: boolean;
  goalActionMode: 'deposit' | 'withdraw';
  goalActionAmount: string;
  goalSearch: string;
  newGoalName: string;
  newGoalTarget: string;
  newGoalDeadline: string;
  autoSaveGoalEnabled: boolean;
  goalCompletionPopup: GoalCompletionPopupData | null;
  goalWithdrawConfirm: GoalWithdrawConfirmData | null;

  aiInput: string;
  messages: ChatMessage[];

  setField: <K extends keyof FinanceStoreState>(key: K, value: FinanceStoreState[K]) => void;
  setActiveScreen: (screen: ScreenId) => void;
  triggerSuccessPopup: (opts: Omit<SuccessPopupData, 'id'>) => void;
  syncCategoriesFromBackend: (token: string | null) => Promise<void>;
  syncGoalsFromBackend: (token: string | null) => Promise<void>;
  fetchGoalDetail: (goalId: string) => Promise<void>;
  toggleMultiSelectId: (id: string) => void;
  toggleNotifSelectId: (id: string) => void;
  verifyRecipientAccount: (rawInput?: string) => void;
  proceedTransfer: () => void;
  confirmTransferAfterOtp: () => void;
  commitCash: (isIncome: boolean) => void;
  commitBudget: () => Promise<void>;
  confirmQrPayment: () => void;
  creditSavingsToVirtual: (amountVnd: number, titleText: string) => void;
  executeGoalTransaction: (
    goalObj: GoalItem,
    mode: 'deposit' | 'withdraw',
    amountVal: number,
    skipConfirm?: boolean
  ) => Promise<void>;
  commitGoalAction: () => void;
  disburseCompletedGoal: () => void;
  extendCompletedGoal: () => Promise<void>;
  createGoal: (name: string, target: number, deadline: string) => Promise<void>;
  askAI: (preset?: string) => void;
  verifyNewContactStk: () => void;
  createQuickContact: () => void;
  deleteContextTarget: (target: ContextMenuItemData) => void;
  bulkDeleteSelected: (kind: ContextItemKind) => void;
  saveEditedListItem: () => void;
}

export const useFinanceStore = create<FinanceStoreState>((set, get) => ({
  activeScreen: '01_welcome',
  navDirection: 'forward',
  screenHistory: ['01_welcome'],
  elevated: true,
  showFlowMapModal: false,

  virtualBalance: 31850000,
  cashBalance: 4300000,
  transactions: INITIAL_TX,
  goals: INITIAL_GOALS,
  budgets: INITIAL_BUDGETS,
  quickContacts: QUICK_CONTACTS,

  showAddContactModal: false,
  newContactName: '',
  newContactStk: '',
  newContactTag: 'Bạn bè',
  verifiedNewContact: null,
  newContactStkError: '',

  validationPopup: null,
  successPopup: null,

  contactSearch: '',
  homeBudgetMonth: 'T11',
  showHomeMonthMenu: false,
  homeTxPeriod: 'Tất cả',
  showHomeTxMenu: false,
  txDatePreset: 'Tháng 11/2026',
  showDateDropdown: false,
  showCatDropdown: false,
  txHistoryCategory: 'Tất cả',
  txHistoryWallet: 'Tất cả',
  txHistorySearch: '',
  showTxSearchBar: false,

  qrRail: 'VietQR',
  qrMerchant: 'ShopeePay Mall',
  qrAmount: '738000',
  qrCategory: 'Mua sắm',

  recipientStkInput: '8888 1122',
  verifiedRecipient: null,
  recipientError: '',
  transferAmount: '1200000',
  transferCategory: '',
  transferNote: '',
  transferOtpDigits: ['6', '2', '9', '4', '1', '8'],

  cashAmount: '500000',
  cashSource: '',
  cashCategory: '',
  cashNote: '',

  reportMode: 'spending',
  reportPeriod: '1M',
  selectedCategoryId: 'b1',
  catSourceFilter: 'Tất cả',

  contextMenuItem: null,
  multiSelectMode: false,
  selectedItemIds: [],
  editingListItem: null,
  textConfirmModal: null,
  customPeriodExpenses: {},

  globalSearchQuery: '',
  notifFilter: 'all',
  showNotifFilterMenu: false,
  readNotifIds: ['tx-3', 'tx-4', 'tx-5'],
  hiddenNotifIds: [],
  notifMultiSelect: false,
  selectedNotifIds: [],

  draftBudgetName: 'Cafe cuối tuần',
  draftBudgetLimit: '1500000',
  draftBudgetIcon: 'coffee',
  draftBudgetColor: '#6E4B8E',
  draftBudgetSource: 'Sổ tiền mặt bóp',

  selectedGoalId: 'g1',
  primaryWalletId: null,
  goalsLoading: false,
  goalsSubmitting: false,
  goalActionMode: 'deposit',
  goalActionAmount: '1000000',
  goalSearch: '',
  newGoalName: 'Mua xe máy điện',
  newGoalTarget: '32000000',
  newGoalDeadline: '10/2027',
  autoSaveGoalEnabled: true,
  goalCompletionPopup: null,
  goalWithdrawConfirm: null,

  aiInput: '',
  messages: [
    {
      id: 'm1',
      role: 'ai',
      text: 'Chào bạn! Chiikawa đã tổng hợp dòng tiền từ Ví tiền ảo và Sổ tiền mặt bóp. Bạn muốn kiểm tra báo cáo tháng hay tối ưu ngân sách?',
      highlight: {
        label: 'Tổng tài sản thanh khoản',
        value: '36.15',
        unit: 'M ₫',
        sub: 'Ví tiền ảo 31.85M ₫ • Tiền mặt 4.30M ₫',
      },
    },
  ],

  setField: (key, value) => set({ [key]: value } as Partial<FinanceStoreState>),

  setActiveScreen: (screen) =>
    set((s) => {
      if (screen === s.activeScreen) return s;
      const rootScreens: ScreenId[] = ['01_welcome', '05_home'];
      const prevIdx = s.screenHistory.lastIndexOf(screen);
      const isBack =
        (prevIdx !== -1 && prevIdx < s.screenHistory.length - 1) ||
        (rootScreens.includes(screen) && !rootScreens.includes(s.activeScreen));
      const nextHistory = isBack
        ? s.screenHistory.slice(0, prevIdx !== -1 ? prevIdx + 1 : 1)
        : [...s.screenHistory.slice(-15), screen];
      return {
        activeScreen: screen,
        navDirection: isBack ? 'back' : 'forward',
        screenHistory: nextHistory.length > 0 ? nextHistory : [screen],
        showHomeMonthMenu: false,
        showHomeTxMenu: false,
        showDateDropdown: false,
        showCatDropdown: false,
        showNotifFilterMenu: false,
      };
    }),

  triggerSuccessPopup: (opts) =>
    set({
      successPopup: {
        id: Date.now(),
        ...opts,
      },
    }),

  syncCategoriesFromBackend: async (token) => {
    const res = await categoriesApi.list(token, 'expense');
    if (!res.success || !Array.isArray(res.data)) return;

    const currentBudgets = get().budgets;
    const mapped: BudgetItem[] = res.data.map((cat: BackendCategory, idx: number) => {
      const existing = currentBudgets.find(
        (b) =>
          b.backendId === cat.id ||
          b.name.trim().toLowerCase() === cat.name.trim().toLowerCase()
      );
      if (existing) {
        return {
          ...existing,
          backendId: cat.id,
          isDefault: cat.isDefault,
          color: cat.color || existing.color,
          iconKey: mapBackendIcon(cat.icon || existing.iconKey),
        };
      }
      return {
        id: cat.id,
        backendId: cat.id,
        isDefault: !!cat.isDefault,
        name: cat.name,
        spent: 0,
        limit: 1500000 + idx * 0,
        color: cat.color || '#6E4B8E',
        iconKey: mapBackendIcon(cat.icon),
        txCount: 0,
      };
    });

    if (mapped.length > 0) {
      set({ budgets: mapped, selectedCategoryId: mapped[0].id });
    }
  },

  syncGoalsFromBackend: async (token) => {
    if (isMockToken(token)) return;
    set({ goalsLoading: true });
    try {
      const [backendGoals, walletsRes] = await Promise.all([
        goalApi.list(token as string, 'active'),
        walletApi.getWallets(token as string),
      ]);

      let primaryWalletId = get().primaryWalletId;
      if (walletsRes.success && Array.isArray(walletsRes.data) && walletsRes.data.length > 0) {
        const activeWallets = (walletsRes.data as WalletItem[]).filter((w) => !w.isArchived);
        const bankWallet = activeWallets.find((w) => w.type === 'bank');
        const cashWallet = activeWallets.find((w) => w.type === 'cash');
        const preferred = bankWallet || cashWallet || activeWallets[0];
        if (preferred) {
          primaryWalletId = preferred._id || preferred.id || primaryWalletId;
          set({
            primaryWalletId,
            virtualBalance:
              typeof preferred.balance === 'number' ? preferred.balance : get().virtualBalance,
            ...(cashWallet && typeof cashWallet.balance === 'number'
              ? { cashBalance: cashWallet.balance }
              : {}),
          });
        }
      }

      const existing = get().goals;
      const mapped = backendGoals.map((bg: BackendGoal) =>
        mapBackendGoalToItem(
          bg,
          existing.find((g) => g.backendId === bg._id || g.id === bg._id)
        )
      );

      set((state) => ({
        goals: mapped,
        selectedGoalId:
          state.selectedGoalId === 'all' || mapped.some((g: GoalItem) => g.id === state.selectedGoalId)
            ? state.selectedGoalId
            : mapped[0]?.id || 'all',
      }));
    } catch {
      // Keep existing local goals if backend is unreachable
    } finally {
      set({ goalsLoading: false });
    }
  },

  fetchGoalDetail: async (goalId) => {
    const token = useAuthStore.getState().token;
    const target = get().goals.find((g) => g.id === goalId);
    const backendId = target?.backendId || goalId;
    if (isMockToken(token) || !backendId) return;
    try {
      const detail = await goalApi.getById(token as string, backendId);
      if (!detail) return;
      const mapped = mapBackendGoalToItem(detail, target);
      set((state) => ({
        goals: state.goals.map((g) => (g.id === goalId || g.backendId === backendId ? mapped : g)),
      }));
    } catch {
      // ignore network error
    }
  },

  toggleMultiSelectId: (id) =>
    set((s) => ({
      selectedItemIds: s.selectedItemIds.includes(id)
        ? s.selectedItemIds.filter((item) => item !== id)
        : [...s.selectedItemIds, id],
    })),

  toggleNotifSelectId: (id) =>
    set((s) => ({
      selectedNotifIds: s.selectedNotifIds.includes(id)
        ? s.selectedNotifIds.filter((x) => x !== id)
        : [...s.selectedNotifIds, id],
    })),

  verifyRecipientAccount: (rawInput) => {
    const s = get();
    const query = (rawInput ?? s.recipientStkInput).trim();
    if (!query) {
      set({
        verifiedRecipient: null,
        recipientError: 'Vui lòng nhập số tài khoản người nhận.',
      });
      return;
    }
    const normalizedDigits = query.replace(/\s+/g, '');
    const matched = s.quickContacts.find(
      (c) =>
        c.handle.replace(/\s+/g, '') === normalizedDigits ||
        c.name.toLowerCase() === query.toLowerCase()
    );
    if (matched) {
      set({
        verifiedRecipient: {
          name: matched.name,
          stk: matched.handle,
          tag: matched.tag,
        },
        recipientError: '',
      });
      return;
    }
    if (/^\d{6,14}$/.test(normalizedDigits)) {
      set({
        verifiedRecipient: {
          name: 'Tài khoản FinanceFlow',
          stk: query,
          tag: 'Đã xác thực hệ thống',
        },
        recipientError: '',
      });
      return;
    }
    set({
      verifiedRecipient: null,
      recipientError:
        'Không tìm thấy số tài khoản hợp lệ. Vui lòng nhập 6–14 chữ số hoặc chọn người nhận đã lưu.',
    });
  },

  proceedTransfer: () => {
    const s = get();
    const val = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;
    if (!s.verifiedRecipient) {
      set({
        validationPopup: {
          title: 'Chưa xác nhận người nhận',
          message:
            'Vui lòng nhập hoặc chọn người nhận và bấm "Kiểm tra STK" xác nhận tồn tại trước khi nhập số tiền.',
        },
      });
      return;
    }
    if (val <= 0) {
      set({
        validationPopup: {
          title: 'Số tiền không hợp lệ',
          message: 'Vui lòng nhập số tiền cần chuyển lớn hơn 0 ₫.',
        },
      });
      return;
    }
    if (val > s.virtualBalance) {
      set({
        validationPopup: {
          title: 'Số dư Ví tiền ảo không đủ',
          message: `Ví tiền ảo hiện chỉ còn ${fmtVND(s.virtualBalance)} ₫ (không thể lấy từ Sổ tiền mặt bóp).`,
        },
      });
      return;
    }
    if (!s.transferCategory) {
      set({
        validationPopup: {
          title: 'Bắt buộc chọn danh mục',
          message:
            'Vui lòng chọn một danh mục cho khoản chuyển này hoặc chọn mục "Khác" kèm ghi chú.',
        },
      });
      return;
    }
    if (s.transferCategory === 'Khác' && !s.transferNote.trim()) {
      set({
        validationPopup: {
          title: 'Bắt buộc nhập ghi chú',
          message: 'Khi chọn danh mục "Khác", bạn bắt buộc phải nhập nội dung ghi chú cụ thể.',
        },
      });
      return;
    }
    set({ activeScreen: '13_transfer_confirm' });
  },

  confirmTransferAfterOtp: () => {
    const s = get();
    const val = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;
    const targetName = s.verifiedRecipient ? s.verifiedRecipient.name : 'Người nhận';
    if (val > 0) {
      set((state) => ({
        virtualBalance: Math.max(state.virtualBalance - val, 0),
        transactions: [
          {
            id: `tx-${Date.now()}`,
            title: `Chuyển ${targetName}`,
            source: 'Ví tiền ảo',
            category: state.transferCategory || 'Chuyển khoản',
            time: 'Vừa xong',
            amount: -val,
            unit: '₫',
            iconKey: 'send',
            group: 'Hôm nay',
          },
          ...state.transactions,
        ],
        activeScreen: '14_transfer_success',
      }));
    } else {
      set({ activeScreen: '14_transfer_success' });
    }
  },

  commitCash: (isIncome) => {
    const s = get();
    const val = parseInt(String(s.cashAmount).replace(/[^\d]/g, ''), 10) || 0;
    const pickedCategory = isIncome ? s.cashSource : s.cashCategory;

    if (val <= 0) {
      set({
        validationPopup: {
          title: 'Số tiền không hợp lệ',
          message: 'Vui lòng nhập số tiền mặt lớn hơn 0 ₫.',
        },
      });
      return;
    }
    if (!isIncome && val > s.cashBalance) {
      set({
        validationPopup: {
          title: 'Số dư bóp không đủ',
          message: `Sổ tiền mặt bóp hiện chỉ còn ${fmtVND(s.cashBalance)} ₫.`,
        },
      });
      return;
    }
    if (!pickedCategory) {
      set({
        validationPopup: {
          title: 'Bắt buộc chọn danh mục',
          message: `Vui lòng chọn ${
            isIncome ? 'nguồn thu' : 'danh mục chi'
          } hoặc chọn mục "Khác" kèm ghi chú bắt buộc.`,
        },
      });
      return;
    }
    if (pickedCategory === 'Khác' && !s.cashNote.trim()) {
      set({
        validationPopup: {
          title: 'Bắt buộc nhập ghi chú',
          message:
            'Bạn đã chọn mục "Khác" — vui lòng nhập ghi chú mô tả giao dịch trước khi lưu.',
        },
      });
      return;
    }

    const nextCash = isIncome ? s.cashBalance + val : Math.max(s.cashBalance - val, 0);
    set((state) => ({
      cashBalance: nextCash,
      transactions: [
        {
          id: `tx-${Date.now()}`,
          title:
            state.cashNote.trim() ||
            (isIncome ? `Thu từ ${pickedCategory}` : `Chi ${pickedCategory}`),
          source: 'Tiền mặt',
          category: pickedCategory,
          time: 'Vừa xong',
          amount: isIncome ? val : -val,
          unit: '₫',
          iconKey: isIncome ? 'banknote' : 'coffee',
          group: 'Hôm nay',
        },
        ...state.transactions,
      ],
      activeScreen: '05_home',
    }));

    get().triggerSuccessPopup({
      badge: isIncome ? 'Ghi nhận khoản thu' : 'Ghi nhận khoản chi',
      tagLeft: '#TiềnMặtBóp',
      tagRight: `#${pickedCategory.replace(/\s+/g, '')}`,
      title: isIncome ? 'Đã thêm tiền vào bóp!' : 'Đã trừ chi tiêu tiền mặt!',
      amountText: `${isIncome ? '+' : '-'}${fmtVND(val)} ₫`,
      detail: `Số dư bóp hiện tại còn ${fmtVND(nextCash)} ₫ • Đã cập nhật vào sao kê`,
      actionLabel: 'Xem lịch sử giao dịch',
      onAction: () => get().setActiveScreen('05c_tx_history'),
    });
  },

  commitBudget: async () => {
    const s = get();
    const limitVal = parseInt(String(s.draftBudgetLimit).replace(/[^\d]/g, ''), 10) || 1000000;
    const finalName = s.draftBudgetName.trim() || 'Danh mục mới';
    const token = useAuthStore.getState().token;

    const apiRes = await categoriesApi.create(token, {
      name: finalName,
      type: 'expense',
      icon: s.draftBudgetIcon,
      color: s.draftBudgetColor,
    });

    if (!apiRes.offline && !apiRes.success && apiRes.message) {
      set({
        validationPopup: {
          title: 'Không thể tạo danh mục',
          message: apiRes.message,
        },
      });
      return;
    }

    const backendId = apiRes.success && apiRes.data ? apiRes.data.id : undefined;

    set((state) => ({
      budgets: [
        ...state.budgets,
        {
          id: backendId || `b-${Date.now()}`,
          backendId,
          isDefault: false,
          name: finalName,
          spent: 0,
          limit: limitVal,
          color: state.draftBudgetColor,
          iconKey: state.draftBudgetIcon,
          txCount: 0,
        },
      ],
      activeScreen: '05_home',
    }));

    get().triggerSuccessPopup({
      badge: 'Tạo danh mục mới',
      tagLeft: '#NgânSách',
      tagRight: `#${finalName.replace(/\s+/g, '')}`,
      title: `Đã thêm "${finalName}"`,
      amountText: `${fmtVND(limitVal)} ₫ / tháng`,
      detail: `Nguồn áp dụng: ${s.draftBudgetSource} • Đã hiển thị trên biểu đồ`,
      actionLabel: 'Xem phân bổ ngân sách',
      onAction: () => get().setActiveScreen('20_budget_limits'),
    });
  },

  confirmQrPayment: () => {
    const s = get();
    const val = parseInt(String(s.qrAmount).replace(/[^\d]/g, ''), 10) || 0;
    if (val > 0) {
      set((state) => ({
        virtualBalance: Math.max(state.virtualBalance - val, 0),
        transactions: [
          {
            id: `tx-${Date.now()}`,
            title: state.qrMerchant,
            source: `Ví tiền ảo (${state.qrRail})`,
            category: state.qrCategory,
            time: 'Vừa xong',
            amount: -val,
            unit: '₫',
            iconKey: 'bag',
            group: 'Hôm nay',
          },
          ...state.transactions,
        ],
        activeScreen: '05_home',
      }));
    } else {
      set({ activeScreen: '05_home' });
    }

    get().triggerSuccessPopup({
      badge: `Thanh toán ${s.qrRail}`,
      tagLeft: '#QuétQR',
      tagRight: `#${s.qrCategory.replace(/\s+/g, '')}`,
      title: `Đã thanh toán ${s.qrMerchant}`,
      amountText: `-${fmtVND(val)} ₫`,
      detail: 'Xác thực OTP hoàn tất • Đã trừ vào Ví tiền ảo',
      actionLabel: 'Xem lịch sử giao dịch',
      onAction: () => get().setActiveScreen('05c_tx_history'),
    });
  },

  creditSavingsToVirtual: (amountVnd, titleText) => {
    set((state) => ({
      virtualBalance: state.virtualBalance + amountVnd,
      transactions: [
        {
          id: `tx-${Date.now()}`,
          title: titleText,
          source: 'Ví tiền ảo',
          category: 'Tích lũy',
          time: 'Vừa xong',
          amount: amountVnd,
          unit: '₫',
          iconKey: 'shield',
          group: 'Hôm nay',
        },
        ...state.transactions,
      ],
    }));
  },

  executeGoalTransaction: async (goalObj, mode, amountVal, skipConfirm = false) => {
    const s = get();
    if (mode === 'deposit') {
      if (amountVal <= 0) {
        set({
          validationPopup: {
            title: 'Số tiền không hợp lệ',
            message: 'Vui lòng nhập số tiền lớn hơn 0 ₫.',
          },
        });
        return;
      }

      const token = useAuthStore.getState().token;
      if (!isMockToken(token) && goalObj.backendId) {
        set({ goalsSubmitting: true });
        try {
          let walletId = goalObj.targetWalletId || s.primaryWalletId;
          if (!walletId) {
            const wRes = await walletApi.getWallets(token as string);
            const activeWallets: WalletItem[] = Array.isArray(wRes.data)
              ? (wRes.data as WalletItem[]).filter((w) => !w.isArchived)
              : [];
            const picked =
              activeWallets.find((w) => w.type === 'bank') ||
              activeWallets.find((w) => w.type === 'cash') ||
              activeWallets[0];
            walletId = picked ? picked._id || picked.id || null : null;
            if (walletId) set({ primaryWalletId: walletId });
          }
          if (!walletId) {
            set({
              validationPopup: {
                title: 'Chưa có ví nguồn',
                message: 'Vui lòng tạo ít nhất một ví trước khi nạp tiền vào mục tiêu.',
              },
            });
            return;
          }

          const res = await goalApi.contribute(token as string, goalObj.backendId, {
            amount: amountVal,
            walletId,
          });
          const updatedGoal = res.data?.goal;
          const nextWalletBal =
            typeof res.data?.newWalletBalance === 'number'
              ? res.data.newWalletBalance
              : Math.max(s.virtualBalance - amountVal, 0);
          const nextCurrent = updatedGoal ? updatedGoal.currentAmount : goalObj.current + amountVal;

          set((state) => ({
            virtualBalance: nextWalletBal,
            goals: state.goals.map((g) =>
              g.id === goalObj.id
                ? {
                    ...g,
                    current: nextCurrent,
                    status: updatedGoal?.status || g.status,
                    history: [
                      {
                        id: `gh-${Date.now()}`,
                        type: 'Nạp tiền',
                        source: `Ví chính (-${fmtVND(amountVal)} ₫)`,
                        time: 'Vừa xong',
                        amount: amountVal,
                      },
                      ...g.history,
                    ],
                  }
                : g
            ),
            transactions: [
              {
                id: `tx-${Date.now()}`,
                title: `Nạp quỹ: ${goalObj.name}`,
                source: 'Ví tiền ảo',
                category: 'Tích lũy',
                time: 'Vừa xong',
                amount: -amountVal,
                unit: '₫',
                iconKey: 'target',
                group: 'Hôm nay',
              },
              ...state.transactions,
            ],
          }));

          if (res.data?.isCompleted || nextCurrent >= goalObj.target) {
            set({
              goalCompletionPopup: {
                goalId: goalObj.id,
                goalName: goalObj.name,
                current: nextCurrent,
                target: goalObj.target,
              },
            });
          } else {
            set({ activeScreen: '29_goals' });
            get().triggerSuccessPopup({
              badge: 'Nạp tích lũy thành công',
              tagLeft: '#TíchLũy',
              tagRight: '#VíChính',
              title: `Đã nạp vào "${goalObj.name}"`,
              amountText: `+${fmtVND(amountVal)} ₫`,
              detail: `Trừ trực tiếp ${fmtVND(amountVal)} ₫ từ ví và đã lưu lên máy chủ`,
              actionLabel: 'Xem chi tiết quỹ',
              onAction: () => get().setActiveScreen('30_goal_detail'),
            });
          }
          return;
        } catch (err: unknown) {
          set({
            validationPopup: {
              title: 'Không thể nạp vào mục tiêu',
              message: err instanceof Error ? err.message : 'Vui lòng thử lại.',
            },
          });
          return;
        } finally {
          set({ goalsSubmitting: false });
        }
      }

      if (amountVal > s.virtualBalance) {
        set({
          validationPopup: {
            title: 'Số dư Ví tiền ảo không đủ',
            message: `Cần ${fmtVND(amountVal)} ₫ nhưng Ví tiền ảo chỉ còn ${fmtVND(s.virtualBalance)} ₫.`,
          },
        });
        return;
      }

      const nextCurrent = goalObj.current + amountVal;
      set((state) => ({
        virtualBalance: Math.max(state.virtualBalance - amountVal, 0),
        goals: state.goals.map((g) =>
          g.id === goalObj.id
            ? {
                ...g,
                current: nextCurrent,
                history: [
                  {
                    id: `gh-${Date.now()}`,
                    type: 'Nạp tiền',
                    source: `Ví tiền ảo (-${fmtVND(amountVal)} ₫)`,
                    time: 'Vừa xong',
                    amount: amountVal,
                  },
                  ...g.history,
                ],
              }
            : g
        ),
        transactions: [
          {
            id: `tx-${Date.now()}`,
            title: `Nạp quỹ: ${goalObj.name}`,
            source: 'Ví tiền ảo',
            category: 'Tích lũy',
            time: 'Vừa xong',
            amount: -amountVal,
            unit: '₫',
            iconKey: 'target',
            group: 'Hôm nay',
          },
          ...state.transactions,
        ],
      }));

      if (nextCurrent >= goalObj.target) {
        set({
          goalCompletionPopup: {
            goalId: goalObj.id,
            goalName: goalObj.name,
            current: nextCurrent,
            target: goalObj.target,
          },
        });
      } else {
        set({ activeScreen: '29_goals' });
        get().triggerSuccessPopup({
          badge: 'Nạp tích lũy thành công',
          tagLeft: '#TíchLũy',
          tagRight: '#VíTiềnẢo',
          title: `Đã nạp vào "${goalObj.name}"`,
          amountText: `+${fmtVND(amountVal)} ₫`,
          detail: `Trừ trực tiếp ${fmtVND(amountVal)} ₫ từ Ví tiền ảo`,
          actionLabel: 'Xem chi tiết quỹ',
          onAction: () => get().setActiveScreen('30_goal_detail'),
        });
      }
      return;
    }

    if (amountVal > goalObj.current) {
      set({
        validationPopup: {
          title: 'Số dư quỹ không đủ',
          message: `Quỹ "${goalObj.name}" hiện chỉ có ${fmtVND(goalObj.current)} ₫.`,
        },
      });
      return;
    }

    if (goalObj.current < goalObj.target && !skipConfirm) {
      set({
        goalWithdrawConfirm: {
          goalId: goalObj.id,
          goalName: goalObj.name,
          amount: amountVal,
          current: goalObj.current,
          target: goalObj.target,
        },
      });
      return;
    }

    const token = useAuthStore.getState().token;
    if (!isMockToken(token) && goalObj.backendId) {
      set({ goalsSubmitting: true });
      try {
        let walletId = goalObj.targetWalletId || s.primaryWalletId;
        if (!walletId) {
          const wRes = await walletApi.getWallets(token as string);
          const activeWallets: WalletItem[] = Array.isArray(wRes.data)
            ? (wRes.data as WalletItem[]).filter((w) => !w.isArchived)
            : [];
          const picked =
            activeWallets.find((w) => w.type === 'bank') ||
            activeWallets.find((w) => w.type === 'cash') ||
            activeWallets[0];
          walletId = picked ? picked._id || picked.id || null : null;
          if (walletId) set({ primaryWalletId: walletId });
        }
        if (!walletId) {
          set({
            goalWithdrawConfirm: null,
            validationPopup: {
              title: 'Chưa có ví nhận tiền',
              message: 'Vui lòng tạo ít nhất một ví để nhận tiền rút từ mục tiêu.',
            },
          });
          return;
        }

        const res = await goalApi.withdraw(token as string, goalObj.backendId, {
          amount: amountVal,
          walletId,
        });
        const nextCurrent = res.data?.goal
          ? res.data.goal.currentAmount
          : Math.max(goalObj.current - amountVal, 0);
        const nextWalletBal =
          typeof res.data?.newWalletBalance === 'number'
            ? res.data.newWalletBalance
            : s.virtualBalance + amountVal;

        set((state) => ({
          virtualBalance: nextWalletBal,
          goals: state.goals.map((g) =>
            g.id === goalObj.id
              ? {
                  ...g,
                  current: nextCurrent,
                  history: [
                    {
                      id: `gh-${Date.now()}`,
                      type: 'Rút tiền',
                      source: 'Ví chính',
                      time: 'Vừa xong',
                      amount: -amountVal,
                    },
                    ...g.history,
                  ],
                }
              : g
          ),
          transactions: [
            {
              id: `tx-${Date.now()}`,
              title: `Rút quỹ: ${goalObj.name}`,
              source: 'Ví tiền ảo',
              category: 'Tích lũy',
              time: 'Vừa xong',
              amount: amountVal,
              unit: '₫',
              iconKey: 'shield',
              group: 'Hôm nay',
            },
            ...state.transactions,
          ],
          goalWithdrawConfirm: null,
          activeScreen: '29_goals',
        }));

        get().triggerSuccessPopup({
          badge: 'Rút quỹ thành công',
          tagLeft: '#RútQuỹ',
          tagRight: '#VíChính',
          title: `Đã rút từ "${goalObj.name}"`,
          amountText: `+${fmtVND(amountVal)} ₫`,
          detail: 'Số tiền đã được cộng thẳng vào ví và đồng bộ lên máy chủ',
          actionLabel: 'Xem số dư ví',
          onAction: () => get().setActiveScreen('05_home'),
        });
        return;
      } catch (err: unknown) {
        set({
          goalWithdrawConfirm: null,
          validationPopup: {
            title: 'Không thể rút tiền từ mục tiêu',
            message: err instanceof Error ? err.message : 'Vui lòng thử lại.',
          },
        });
        return;
      } finally {
        set({ goalsSubmitting: false });
      }
    }

    const nextCurrent = Math.max(goalObj.current - amountVal, 0);
    set((state) => ({
      goals: state.goals.map((g) =>
        g.id === goalObj.id
          ? {
              ...g,
              current: nextCurrent,
              history: [
                {
                  id: `gh-${Date.now()}`,
                  type: 'Rút tiền',
                  source: 'Ví tiền ảo',
                  time: 'Vừa xong',
                  amount: -amountVal,
                },
                ...g.history,
              ],
            }
          : g
      ),
      goalWithdrawConfirm: null,
      activeScreen: '29_goals',
    }));
    get().creditSavingsToVirtual(amountVal, `Rút quỹ: ${goalObj.name}`);
    get().triggerSuccessPopup({
      badge: 'Rút quỹ thành công',
      tagLeft: '#RútQuỹ',
      tagRight: '#VíTiềnẢo',
      title: `Đã rút từ "${goalObj.name}"`,
      amountText: `+${fmtVND(amountVal)} ₫`,
      detail: 'Số tiền đã được cộng thẳng vào Ví tiền ảo',
      actionLabel: 'Xem số dư ví',
      onAction: () => get().setActiveScreen('05_home'),
    });
  },

  commitGoalAction: () => {
    const s = get();
    const cleanDigits = String(s.goalActionAmount).replace(/[^\d]/g, '');
    const val = parseInt(cleanDigits, 10) || 0;
    if (val <= 0) {
      set({
        validationPopup: {
          title: 'Số tiền không hợp lệ',
          message: 'Vui lòng nhập số tiền lớn hơn 0 ₫.',
        },
      });
      return;
    }
    const goalObj = s.goals.find((g) => g.id === s.selectedGoalId) || s.goals[0];
    if (goalObj) {
      void s.executeGoalTransaction(goalObj, s.goalActionMode, val, false);
    }
  },

  disburseCompletedGoal: () => {
    const s = get();
    if (!s.goalCompletionPopup) return;
    const { goalId, goalName, current } = s.goalCompletionPopup;
    set((state) => ({
      goals: state.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              current: 0,
              history: [
                {
                  id: `gh-${Date.now()}`,
                  type: 'Giải ngân hoàn tất',
                  source: 'Ví tiền ảo',
                  time: 'Vừa xong',
                  amount: -current,
                },
                ...g.history,
              ],
            }
          : g
      ),
      goalCompletionPopup: null,
      activeScreen: '29_goals',
    }));
    get().creditSavingsToVirtual(current, `Giải ngân mục tiêu: ${goalName}`);
    get().triggerSuccessPopup({
      badge: 'Giải ngân hoàn tất',
      tagLeft: '#Đạt100%',
      tagRight: '#GiảiNgân',
      title: `Đã giải ngân "${goalName}"`,
      amountText: `+${fmtVND(current)} ₫`,
      detail: 'Toàn bộ tiền tích lũy đã được chuyển vào Ví tiền ảo',
      actionLabel: 'Xem số dư ví',
      onAction: () => get().setActiveScreen('05_home'),
    });
  },

  extendCompletedGoal: async () => {
    const s = get();
    if (!s.goalCompletionPopup) return;
    const { goalId, goalName, target } = s.goalCompletionPopup;
    const bump = Math.max(Math.round(target * 0.2), 5000000);
    const newTarget = target + bump;
    const found = s.goals.find((g) => g.id === goalId);
    const token = useAuthStore.getState().token;
    if (!isMockToken(token) && found?.backendId && found.status === 'active') {
      try {
        await goalApi.update(token as string, found.backendId, { targetAmount: newTarget });
      } catch {
        // ignore if already completed on backend
      }
    }
    set((state) => ({
      goals: state.goals.map((g) => (g.id === goalId ? { ...g, target: newTarget } : g)),
      goalCompletionPopup: null,
      activeScreen: '29_goals',
    }));
    get().triggerSuccessPopup({
      badge: 'Gia hạn mục tiêu',
      tagLeft: '#MụcTiêuMới',
      tagRight: '#TíchLũy',
      title: `Đã nâng hạn mức "${goalName}"`,
      amountText: `${fmtVND(newTarget)} ₫`,
      detail: `Tăng thêm +${fmtVND(bump)} ₫ để tiếp tục tích lũy`,
    });
  },

  createGoal: async (name, target, deadline) => {
    const s = get();
    const createdName = name.trim() || 'Mục tiêu mới';
    const tVal = target || 20000000;
    const token = useAuthStore.getState().token;

    if (!isMockToken(token)) {
      set({ goalsSubmitting: true });
      try {
        const res = await goalApi.create(token as string, {
          name: createdName,
          targetAmount: tVal,
          deadline: parseDeadlineToIso(deadline),
          icon: 'target',
          targetWalletId: s.primaryWalletId,
        });
        if (res.success && res.data) {
          const created = mapBackendGoalToItem(res.data);
          set((state) => ({
            goals: [created, ...state.goals],
            selectedGoalId: created.id,
            activeScreen: '29_goals',
          }));
          s.triggerSuccessPopup({
            badge: 'Tạo mục tiêu mới',
            tagLeft: '#TíchLũy',
            tagRight: `#Hạn${deadline.replace('/', '')}`,
            title: `Đã tạo "${createdName}"`,
            amountText: `${fmtVND(tVal)} ₫`,
            detail: `Ngày tới hạn: ${deadline} • Đã lưu lên máy chủ`,
          });
          return;
        }
      } catch (err: unknown) {
        set({
          validationPopup: {
            title: 'Không thể tạo mục tiêu',
            message: err instanceof Error ? err.message : 'Vui lòng kiểm tra lại thông tin.',
          },
        });
        return;
      } finally {
        set({ goalsSubmitting: false });
      }
    }

    const createdId = `g-${Date.now()}`;
    set((state) => ({
      goals: [
        ...state.goals,
        {
          id: createdId,
          name: createdName,
          current: 0,
          target: tVal,
          deadline,
          iconKey: 'target',
          history: [],
        },
      ],
      selectedGoalId: createdId,
      activeScreen: '29_goals',
    }));
    s.triggerSuccessPopup({
      badge: 'Tạo mục tiêu mới',
      tagLeft: '#TíchLũy',
      tagRight: `#Hạn${deadline.replace('/', '')}`,
      title: `Đã tạo "${createdName}"`,
      amountText: `${fmtVND(tVal)} ₫`,
      detail: `Ngày tới hạn: ${deadline} • ${
        s.autoSaveGoalEnabled ? 'Đã bật trích tự động 10%' : 'Trích tự động đang tắt'
      }`,
    });
  },

  askAI: (preset) => {
    const s = get();
    const text = (preset || s.aiInput).trim();
    if (!text) return;

    const userBubble: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    let reply: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'ai',
      text: `Hiện bạn có ${fmtVND(s.virtualBalance)} ₫ trong Ví tiền ảo và ${fmtVND(
        s.cashBalance
      )} ₫ tiền mặt. Nếu giữ mức chi bóp không quá 210.000 ₫/ngày, cuối tháng bạn sẽ dư thêm ~1.450.000 ₫ cho Quỹ khẩn cấp.`,
    };

    if (text.includes('Báo cáo')) {
      reply = {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        text: 'Tổng chi tháng 11 đạt 4.600.000 ₫ (giảm 12% so với tháng 10). Tỷ trọng cao nhất là Ăn uống (42%) và Mua sắm (28%).',
        highlight: {
          label: 'Tiết kiệm ròng tháng 11',
          value: '+12%',
          unit: 'vs T10',
          sub: `Ví tiền ảo ổn định ở mức ${fmtVND(s.virtualBalance)} ₫`,
        },
      };
    } else if (text.includes('Tiết kiệm')) {
      reply = {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        text: 'Danh mục Ăn uống đã dùng 2.300.000 / 2.500.000 ₫ (92%). Bạn chỉ còn 200.000 ₫ cho phần còn lại của tháng.',
      };
    }

    set((state) => ({
      messages: [...state.messages, userBubble, reply],
      aiInput: preset ? state.aiInput : '',
    }));
  },

  verifyNewContactStk: () => {
    const s = get();
    const customStk = useAuthStore.getState().customStk;
    const query = s.newContactStk.trim();
    const normalizedDigits = query.replace(/\s+/g, '');
    if (!query) {
      set({
        verifiedNewContact: null,
        newContactStkError: 'Vui lòng nhập số tài khoản cần kiểm tra.',
      });
      return;
    }
    if (!/^\d{6,14}$/.test(normalizedDigits)) {
      set({
        verifiedNewContact: null,
        newContactStkError: 'Không tìm thấy số tài khoản hợp lệ (cần 6–14 chữ số).',
      });
      return;
    }
    if (normalizedDigits === customStk.replace(/\s+/g, '')) {
      set({
        verifiedNewContact: null,
        newContactStkError: 'Không thể thêm chính số tài khoản của bạn.',
      });
      return;
    }
    const dup = s.quickContacts.find(
      (c) => c.handle.replace(/\s+/g, '') === normalizedDigits
    );
    if (dup) {
      set({
        verifiedNewContact: null,
        newContactStkError: `STK này đã được lưu với tên "${dup.name}".`,
      });
      return;
    }
    const resolvedOwner = KNOWN_STK_DIRECTORY[normalizedDigits] || 'Chủ TK FinanceFlow';
    set((state) => ({
      verifiedNewContact: { ownerName: resolvedOwner, stk: query },
      newContactName:
        !state.newContactName.trim() && KNOWN_STK_DIRECTORY[normalizedDigits]
          ? KNOWN_STK_DIRECTORY[normalizedDigits]
          : state.newContactName,
      newContactStkError: '',
    }));
  },

  createQuickContact: () => {
    const s = get();
    const cleanName = s.newContactName.trim();
    const cleanStk = s.newContactStk.trim();
    const cleanTag = s.newContactTag.trim() || 'Bạn bè';
    if (!s.verifiedNewContact) {
      set({
        newContactStkError:
          'Vui lòng bấm "Kiểm tra" để xác nhận tài khoản tồn tại trước khi thêm.',
      });
      return;
    }
    if (!cleanName) {
      set({
        validationPopup: {
          title: 'Thiếu tên gợi nhớ',
          message: 'Vui lòng nhập tên gợi nhớ của người muốn chuyển nhanh.',
        },
      });
      return;
    }
    const normalizedDigits = cleanStk.replace(/\s+/g, '');
    if (!/^\d{6,14}$/.test(normalizedDigits)) {
      set({ newContactStkError: 'Số tài khoản phải gồm 6 đến 14 chữ số.' });
      return;
    }
    const alreadyExists = s.quickContacts.some(
      (c) => c.handle.replace(/\s+/g, '') === normalizedDigits
    );
    if (alreadyExists) {
      set({ newContactStkError: 'Số tài khoản này đã có trong danh sách chuyển nhanh.' });
      return;
    }

    const newItem: QuickContact = {
      id: `c-${Date.now()}`,
      name: cleanName,
      initials: getInitials(cleanName),
      handle: cleanStk,
      tag: cleanTag,
    };

    set((state) => ({
      quickContacts: [newItem, ...state.quickContacts],
      showAddContactModal: false,
      newContactName: '',
      newContactStk: '',
      newContactTag: 'Bạn bè',
      verifiedNewContact: null,
      newContactStkError: '',
    }));

    get().triggerSuccessPopup({
      badge: 'Thêm chuyển nhanh',
      tagLeft: '#ChuyểnNhanh',
      tagRight: `#${cleanTag.replace(/\s+/g, '')}`,
      title: `Đã thêm "${cleanName}"`,
      detail: `STK: ${cleanStk} • Đã hiển thị ở mục Chuyển nhanh`,
    });
  },

  deleteContextTarget: (target) => {
    set({ contextMenuItem: null });
    const executeDelete = () => {
      const s = get();
      if (target.kind === 'contact') {
        set((state) => ({
          quickContacts: state.quickContacts.filter((c) => c.id !== target.id),
        }));
        s.triggerSuccessPopup({
          badge: 'Đã xóa người nhận',
          tagLeft: '#ChuyểnNhanh',
          tagRight: '#HoànTất',
          title: `Đã xóa "${target.title}"`,
          detail: 'Danh sách chuyển nhanh đã được cập nhật',
        });
        return;
      }
      if (target.kind === 'notif') {
        set((state) => ({
          hiddenNotifIds: [...state.hiddenNotifIds, target.id],
        }));
        s.triggerSuccessPopup({
          badge: 'Đã xóa thông báo',
          tagLeft: '#ThôngBáo',
          tagRight: '#HoànTất',
          title: 'Đã xóa thông báo đã chọn',
          detail: 'Danh sách thông báo đã được cập nhật',
        });
        return;
      }
      if (target.kind === 'goal') {
        const removedGoal = s.goals.find((g) => g.id === target.id);
        const refundAmount = removedGoal ? removedGoal.current : 0;
        const token = useAuthStore.getState().token;
        if (!isMockToken(token) && removedGoal?.backendId) {
          void (async () => {
            try {
              if (!removedGoal.status || removedGoal.status === 'active') {
                await goalApi.cancel(token as string, removedGoal.backendId as string);
              }
              await goalApi.remove(token as string, removedGoal.backendId as string);
            } catch {
              // ignore backend delete error if already removed
            }
          })();
        }
        set((state) => ({
          goals: state.goals.filter((g) => g.id !== target.id),
          selectedGoalId: state.selectedGoalId === target.id ? 'all' : state.selectedGoalId,
        }));
        if (refundAmount > 0) {
          get().creditSavingsToVirtual(refundAmount, `Hoàn tiền xóa quỹ: ${target.title}`);
        }
        get().triggerSuccessPopup({
          badge: 'Đã xóa mục tiêu',
          tagLeft: '#TíchLũy',
          tagRight: refundAmount > 0 ? '#HoànVíTiềnẢo' : '#HoànTất',
          title: `Đã xóa "${target.title}"`,
          amountText: refundAmount > 0 ? `+${fmtVND(refundAmount)} ₫` : '',
          detail:
            refundAmount > 0
              ? `Đã hoàn trả ${fmtVND(refundAmount)} ₫ đã tích lũy về Ví tiền ảo`
              : 'Mục tiêu đã được gỡ khỏi danh sách tích lũy',
        });
        return;
      }
      if (target.kind === 'budget') {
        const found = s.budgets.find((b) => b.id === target.id);
        if (found?.backendId && !found.isDefault) {
          void categoriesApi.remove(useAuthStore.getState().token, found.backendId, 'other');
        }
        set((state) => ({
          budgets: state.budgets.filter((b) => b.id !== target.id),
        }));
      } else {
        const period = s.reportPeriod;
        const meta = PERIOD_ANALYTICS_META[period] || PERIOD_ANALYTICS_META['1M'];
        const currentList = s.customPeriodExpenses[period] || meta.expenses || [];
        set((state) => ({
          customPeriodExpenses: {
            ...state.customPeriodExpenses,
            [period]: currentList.filter((e) => e.id !== target.id),
          },
        }));
      }
      get().triggerSuccessPopup({
        badge: 'Đã xóa mục',
        tagLeft: '#QuảnLý',
        tagRight: '#CậpNhật',
        title: `Đã xóa "${target.title}"`,
        detail: 'Dữ liệu biểu đồ và danh sách đã được cập nhật tự động',
      });
    };

    if (target.kind === 'notif') {
      set({
        textConfirmModal: {
          title: 'Xóa thông báo này?',
          message: `Bạn có chắc chắn muốn xóa thông báo "${target.title}" không?`,
          confirmLabel: 'Xóa',
          isDestructive: true,
          onConfirm: () => {
            set({ textConfirmModal: null });
            executeDelete();
          },
        },
      });
      return;
    }

    if (target.kind === 'contact') {
      set({
        textConfirmModal: {
          title: 'Xóa người chuyển nhanh?',
          message: `Bạn có chắc chắn muốn xóa "${target.title}" khỏi danh sách chuyển nhanh không?`,
          confirmLabel: 'Xóa',
          isDestructive: true,
          onConfirm: () => {
            set({ textConfirmModal: null });
            executeDelete();
          },
        },
      });
      return;
    }

    const refundInfo =
      target.kind === 'goal' && target.amount > 0
        ? ` Số tiền ${fmtVND(target.amount)} ₫ đã tích lũy sẽ được hoàn về Ví tiền ảo.`
        : '';

    set({
      textConfirmModal: {
        title:
          target.kind === 'goal'
            ? 'Xác nhận xóa mục tiêu?'
            : target.kind === 'budget'
            ? 'Xác nhận xóa danh mục?'
            : 'Xác nhận xóa khoản chi?',
        message: `Bạn có chắc chắn muốn xóa "${target.title}" không?${refundInfo}`,
        confirmLabel: 'Xóa',
        isDestructive: true,
        onConfirm: () => {
          set({ textConfirmModal: null });
          executeDelete();
        },
      },
    });
  },

  bulkDeleteSelected: (kind) => {
    const s = get();
    const count = kind === 'notif' ? s.selectedNotifIds.length : s.selectedItemIds.length;
    if (count === 0) return;

    const totalRefund =
      kind === 'goal'
        ? s.goals
            .filter((g) => s.selectedItemIds.includes(g.id))
            .reduce((sum, g) => sum + (g.current || 0), 0)
        : 0;

    const refundInfo =
      totalRefund > 0
        ? ` Tổng ${fmtVND(totalRefund)} ₫ đã tích lũy sẽ được hoàn về Ví tiền ảo.`
        : '';

    set({
      textConfirmModal: {
        title: `Xóa ${count} mục đã chọn?`,
        message: `Bạn có chắc chắn muốn xóa ${count} mục đang chọn không?${refundInfo}`,
        confirmLabel: 'Xóa tất cả',
        isDestructive: true,
        onConfirm: () => {
          const state = get();
          set({ textConfirmModal: null });

          if (kind === 'contact') {
            set({
              quickContacts: state.quickContacts.filter(
                (c) => !state.selectedItemIds.includes(c.id)
              ),
              selectedItemIds: [],
              multiSelectMode: false,
            });
            get().triggerSuccessPopup({
              badge: 'Xóa hàng loạt',
              tagLeft: `#ĐãChọn${count}Người`,
              tagRight: '#ChuyểnNhanh',
              title: `Đã xóa ${count} người nhận đã chọn`,
              detail: 'Danh sách chuyển nhanh đã được cập nhật',
            });
            return;
          }
          if (kind === 'notif') {
            set({
              hiddenNotifIds: Array.from(
                new Set([...state.hiddenNotifIds, ...state.selectedNotifIds])
              ),
              selectedNotifIds: [],
              notifMultiSelect: false,
            });
            get().triggerSuccessPopup({
              badge: 'Đã xóa thông báo',
              tagLeft: '#ThôngBáo',
              tagRight: '#HoànTất',
              title: 'Đã xóa các thông báo đã chọn',
              detail: 'Danh sách thông báo đã được làm gọn',
            });
            return;
          }
          if (kind === 'goal') {
            const token = useAuthStore.getState().token;
            if (!isMockToken(token)) {
              state.goals
                .filter((g) => state.selectedItemIds.includes(g.id) && g.backendId)
                .forEach((g) => {
                  void (async () => {
                    try {
                      if (!g.status || g.status === 'active') {
                        await goalApi.cancel(token as string, g.backendId as string);
                      }
                      await goalApi.remove(token as string, g.backendId as string);
                    } catch {
                      // ignore
                    }
                  })();
                });
            }
            set({
              goals: state.goals.filter((g) => !state.selectedItemIds.includes(g.id)),
              selectedGoalId: state.selectedItemIds.includes(state.selectedGoalId)
                ? 'all'
                : state.selectedGoalId,
              selectedItemIds: [],
              multiSelectMode: false,
            });
            if (totalRefund > 0) {
              get().creditSavingsToVirtual(
                totalRefund,
                `Hoàn tiền xóa ${count} quỹ tích lũy`
              );
            }
            get().triggerSuccessPopup({
              badge: 'Xóa hàng loạt mục tiêu',
              tagLeft: `#ĐãChọn${count}Quỹ`,
              tagRight: totalRefund > 0 ? '#HoànVíTiềnẢo' : '#HoànTất',
              title: `Đã xóa ${count} mục tiêu đã chọn`,
              amountText: totalRefund > 0 ? `+${fmtVND(totalRefund)} ₫` : '',
              detail:
                totalRefund > 0
                  ? `Đã hoàn trả tổng ${fmtVND(totalRefund)} ₫ về Ví tiền ảo`
                  : 'Danh sách quỹ tích lũy đã được cập nhật',
            });
            return;
          }
          if (kind === 'budget') {
            const token = useAuthStore.getState().token;
            state.budgets
              .filter((b) => state.selectedItemIds.includes(b.id) && b.backendId && !b.isDefault)
              .forEach((b) => {
                void categoriesApi.remove(token, b.backendId as string, 'other');
              });
            set({
              budgets: state.budgets.filter((b) => !state.selectedItemIds.includes(b.id)),
              selectedItemIds: [],
              multiSelectMode: false,
            });
          } else {
            const period = state.reportPeriod;
            const meta = PERIOD_ANALYTICS_META[period] || PERIOD_ANALYTICS_META['1M'];
            const currentList = state.customPeriodExpenses[period] || meta.expenses || [];
            set({
              customPeriodExpenses: {
                ...state.customPeriodExpenses,
                [period]: currentList.filter((e) => !state.selectedItemIds.includes(e.id)),
              },
              selectedItemIds: [],
              multiSelectMode: false,
            });
          }

          get().triggerSuccessPopup({
            badge: 'Xóa hàng loạt',
            tagLeft: `#ĐãChọn${count}Mục`,
            tagRight: '#CậpNhật',
            title: `Đã xóa ${count} mục đã chọn`,
            detail: 'Biểu đồ và danh sách đã được làm mới tự động',
          });
        },
      },
    });
  },

  saveEditedListItem: () => {
    const s = get();
    if (!s.editingListItem) return;
    const snapshot = { ...s.editingListItem };
    const cleanTitle = snapshot.title.trim() || 'Danh mục';
    const cleanAmount = Math.max(
      parseInt(String(snapshot.amount).replace(/[^\d]/g, ''), 10) || 0,
      0
    );

    set({
      editingListItem: null,
      textConfirmModal: {
        title: 'Lưu thay đổi vừa chỉnh sửa?',
        message:
          snapshot.kind === 'contact'
            ? `Xác nhận cập nhật người nhận "${cleanTitle}" (${snapshot.stk})?`
            : `Xác nhận cập nhật "${cleanTitle}" với số tiền ${fmtVND(cleanAmount)} ₫?`,
        confirmLabel: 'Lưu lại',
        isDestructive: false,
        onConfirm: () => {
          set({ textConfirmModal: null });
          const state = get();

          if (snapshot.kind === 'contact') {
            const cleanStk = (snapshot.stk || '').trim() || '8888 0000';
            const cleanTag = (snapshot.tag || '').trim() || 'Bạn bè';
            const initials = getInitials(cleanTitle);
            set({
              quickContacts: state.quickContacts.map((c) =>
                c.id === snapshot.id
                  ? { ...c, name: cleanTitle, initials, handle: cleanStk, tag: cleanTag }
                  : c
              ),
            });
            get().triggerSuccessPopup({
              badge: 'Cập nhật người nhận',
              tagLeft: '#ChuyểnNhanh',
              tagRight: '#ĐãLưu',
              title: `Đã cập nhật "${cleanTitle}"`,
              detail: `STK: ${cleanStk} • ${cleanTag}`,
            });
            return;
          }

          if (snapshot.kind === 'goal') {
            const cleanDeadline = (snapshot.deadline || '').trim() || '12/2027';
            const targetGoal = state.goals.find((g) => g.id === snapshot.id);
            const token = useAuthStore.getState().token;
            if (!isMockToken(token) && targetGoal?.backendId) {
              void goalApi.update(token as string, targetGoal.backendId, {
                name: cleanTitle,
                targetAmount: cleanAmount || targetGoal.target,
                deadline: parseDeadlineToIso(cleanDeadline),
              });
            }
            set({
              goals: state.goals.map((g) =>
                g.id === snapshot.id
                  ? {
                      ...g,
                      name: cleanTitle,
                      target: cleanAmount || g.target,
                      deadline: cleanDeadline,
                    }
                  : g
              ),
            });
            get().triggerSuccessPopup({
              badge: 'Cập nhật mục tiêu',
              tagLeft: '#TíchLũy',
              tagRight: `#Hạn${cleanDeadline.replace('/', '')}`,
              title: `Đã cập nhật "${cleanTitle}"`,
              amountText: `${fmtVND(cleanAmount)} ₫`,
              detail: `Ngày tới hạn mới: ${cleanDeadline}`,
            });
            return;
          }

          if (snapshot.kind === 'budget') {
            const targetBudget = state.budgets.find((b) => b.id === snapshot.id);
            if (targetBudget?.backendId && !targetBudget.isDefault) {
              void categoriesApi.update(useAuthStore.getState().token, targetBudget.backendId, {
                name: cleanTitle,
              });
            }
            set({
              budgets: state.budgets.map((b) =>
                b.id === snapshot.id
                  ? { ...b, name: cleanTitle, limit: cleanAmount || b.limit }
                  : b
              ),
            });
          } else {
            const period = state.reportPeriod;
            const meta = PERIOD_ANALYTICS_META[period] || PERIOD_ANALYTICS_META['1M'];
            const currentList = state.customPeriodExpenses[period] || meta.expenses || [];
            set({
              customPeriodExpenses: {
                ...state.customPeriodExpenses,
                [period]: currentList.map((e) =>
                  e.id === snapshot.id ? { ...e, title: cleanTitle, amount: cleanAmount } : e
                ),
              },
            });
          }

          get().triggerSuccessPopup({
            badge: 'Cập nhật thành công',
            tagLeft: '#ChỉnhSửa',
            tagRight: '#ĐãLưu',
            title: `Đã cập nhật "${cleanTitle}"`,
            amountText: `${fmtVND(cleanAmount)} ₫`,
            detail: 'Thay đổi đã được áp dụng ngay lập tức',
          });
        },
      },
    });
  },
}));

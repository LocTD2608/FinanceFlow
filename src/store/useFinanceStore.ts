import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { budgetApi } from '../api/budget';
import { categoriesApi, type BackendCategory } from '../api/categories';
import { chatApi, type ChatSessionSummary } from '../api/chat';
import { isMockToken } from '../api/config';
import { dashboardApi } from '../api/dashboard';
import { goalApi, type BackendGoal, type BackendGoalContribution } from '../api/goal';
import { p2pApi, type P2PRecipient } from '../api/p2p';
import { paymentApi } from '../api/payment';
import { securityApi } from '../api/security';
import { transactionApi, type TransactionItem as BackendTxItem } from '../api/transaction';
import { walletApi, type WalletItem } from '../api/wallet';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  INITIAL_BUDGETS,
  INITIAL_GOALS,
  INITIAL_TX,
  KNOWN_STK_DIRECTORY,
  QUICK_CONTACTS,
} from '../constants/seedData';
import { BUDGET_COLOR_POOL, fmtVND, getInitials, normalizeIconKey } from '../constants/theme';
import type {
  AnalyticsPeriod,
  BudgetItem,
  ChatMessage,
  ContextItemKind,
  ContextMenuItemData,
  EditingListItemData,
  ExpenseCategoryOption,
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
import {
  getCurrentMonthId,
  getDynamicTxDatePresets,
  normalizeExpenseCategoryDisplayName,
  normalizeExpenseCategoryKey,
} from '../utils/analyticsBuilder';
import {
  resolveScreenTransition,
  type TransitionKind,
} from '../utils/navigationTransition';
import {
  normalizePaymentCategoryName,
  resolveCachedCategoryId,
} from '../utils/paymentCategories';
import { parseQRPayload } from '../utils/qrPayload';
import { useAuthStore } from './useAuthStore';
import { useNotificationStore } from './useNotificationStore';

const QUICK_CONTACTS_STORAGE_PREFIX = '@financeflow_quick_contacts_';

let latestBudgetSyncSeq = 0;
let inFlightHydrate: { token: string; promise: Promise<void> } | null = null;

const mapBackendIcon = (iconName?: string): IconKey => normalizeIconKey(iconName);

const getWalletId = (w?: Partial<WalletItem> | null): string =>
  w ? String(w._id || w.id || '') : '';

const formatDateGroupAndTime = (iso?: string): { group: string; time: string; rawDate: string } => {
  const d = iso ? new Date(iso) : new Date();
  const valid = !Number.isNaN(d.getTime()) ? d : new Date();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(valid.getFullYear(), valid.getMonth(), valid.getDate()).getTime();
  const diffDays = Math.round((todayStart - targetStart) / (24 * 3600 * 1000));

  const hh = String(valid.getHours()).padStart(2, '0');
  const mm = String(valid.getMinutes()).padStart(2, '0');
  const dd = String(valid.getDate()).padStart(2, '0');
  const mo = String(valid.getMonth() + 1).padStart(2, '0');
  const yyyy = valid.getFullYear();

  const group =
    diffDays === 0 ? 'Hôm nay' : diffDays === 1 ? 'Hôm qua' : `${dd}/${mo}/${yyyy}`;
  return {
    group,
    time: `${group} • ${hh}:${mm}`,
    rawDate: valid.toISOString(),
  };
};

const formatGoalDeadline = (isoOrText?: string | null): string => {
  if (!isoOrText) return '12/2027';
  if (/^\d{1,2}\/\d{4}$/.test(isoOrText.trim())) return isoOrText.trim();
  const d = new Date(isoOrText);
  if (Number.isNaN(d.getTime())) return '12/2027';
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const validateGoalDeadline = (
  deadline?: string
): { valid: true } | { valid: false; message: string } => {
  const trimmed = String(deadline || '').trim();
  if (!trimmed) {
    return { valid: false, message: 'Vui lòng nhập ngày tới hạn (MM/YYYY).' };
  }
  const mmYyyyMatch = /^(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (mmYyyyMatch) {
    const m = parseInt(mmYyyyMatch[1], 10);
    const y = parseInt(mmYyyyMatch[2], 10);
    if (m < 1 || m > 12) {
      return { valid: false, message: 'Tháng tới hạn không hợp lệ (01-12).' };
    }
    const endOfMonth = new Date(y, m, 0, 23, 59, 59);
    if (endOfMonth.getTime() <= Date.now()) {
      return { valid: false, message: 'Ngày tới hạn phải ở trong tương lai.' };
    }
    return { valid: true };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, message: 'Ngày tới hạn không hợp lệ (định dạng MM/YYYY).' };
  }
  if (parsed.getTime() <= Date.now()) {
    return { valid: false, message: 'Ngày tới hạn phải ở trong tương lai.' };
  }
  return { valid: true };
};

const parseDeadlineToIso = (mmYyyy?: string): string => {
  if (!mmYyyy) return new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString();
  const parts = mmYyyy.trim().split('/');
  if (parts.length === 2) {
    const m = parseInt(parts[0], 10);
    const y = parseInt(parts[1], 10);
    if (m >= 1 && m <= 12 && y >= 2024) {
      return new Date(y, m, 0, 23, 59, 59).toISOString();
    }
  }
  const d = new Date(mmYyyy);
  if (!Number.isNaN(d.getTime())) return d.toISOString();
  return new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString();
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
        : 'Ví ngân hàng';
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
  id: String(g._id),
  backendId: String(g._id),
  status: g.status,
  targetWalletId: extractWalletId(g.targetWalletId),
  name: g.name,
  current: Number(g.currentAmount) || 0,
  target: Number(g.targetAmount) || 1,
  deadline: formatGoalDeadline(g.deadline),
  iconKey: mapBackendIcon(g.icon || 'target') === 'coffee' ? 'target' : mapBackendIcon(g.icon || 'target'),
  history: g.contributions ? mapContributionsToHistory(g.contributions) : existing?.history || [],
});

const mapBackendTransaction = (
  tx: BackendTxItem,
  walletsById: Map<string, WalletItem>
): TransactionItem => {
  const wObj = typeof tx.walletId === 'object' && tx.walletId ? tx.walletId : null;
  const wId = wObj ? String(wObj._id || wObj.id || '') : String(tx.walletId || '');
  const matchedWallet = walletsById.get(wId);
  const walletType = (wObj?.type || matchedWallet?.type || 'bank') as 'cash' | 'bank' | 'savings';
  const walletName =
    walletType === 'cash'
      ? 'Tiền mặt'
      : wObj?.name || matchedWallet?.name || 'Ví ngân hàng';

  const catObj = typeof tx.categoryId === 'object' && tx.categoryId ? tx.categoryId : null;
  const catId = catObj
    ? String(catObj._id || catObj.id || '')
    : typeof tx.categoryId === 'string'
    ? tx.categoryId
    : null;
  const isPositive =
    tx.type === 'income' || tx.type === 'transfer_in' || tx.type === 'p2p_in';
  const signedAmount = isPositive ? Math.abs(tx.amount) : -Math.abs(tx.amount);

  const defaultCatName =
    tx.type === 'p2p_in' || tx.type === 'p2p_out' || tx.type.startsWith('transfer')
      ? 'Chuyển khoản'
      : isPositive
      ? 'Thu nhập'
      : 'Chi tiêu';

  const categoryName = catObj?.name || defaultCatName;
  const defaultTitle =
    tx.type === 'p2p_out'
      ? 'Chuyển tiền P2P'
      : tx.type === 'p2p_in'
      ? 'Nhận tiền P2P'
      : tx.type === 'transfer'
      ? 'Chuyển tiền nội bộ'
      : `${isPositive ? 'Thu' : 'Chi'} ${categoryName}`;

  const iconKey: IconKey =
    tx.type === 'p2p_out' || tx.type === 'p2p_in' || tx.type.startsWith('transfer')
      ? 'send'
      : isPositive
      ? 'banknote'
      : mapBackendIcon(catObj?.icon);

  const { group, time, rawDate } = formatDateGroupAndTime(tx.transactionDate || tx.createdAt);

  return {
    id: String(tx._id || tx.id || `tx-${Date.now()}`),
    title: (tx.note || '').trim() || defaultTitle,
    source: walletName,
    walletId: wId,
    walletKind: walletType,
    backendType: tx.type,
    backendSource: tx.source,
    category: categoryName,
    categoryId: catId || null,
    time,
    rawDate,
    amount: signedAmount,
    unit: '₫',
    iconKey,
    group,
    receiptImageUrl: tx.receiptImageUrl ?? null,
  };
};

// Giải mã cơ bản chuỗi EMVCo / VietQR nếu quét mã QR ngân hàng/cửa hàng ngoài
const parseEmvQrFallback = (raw: string): { merchant: string; amount: string } | null => {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('000201')) return null;
  let idx = 0;
  let merchant = '';
  let amount = '';
  while (idx + 4 <= trimmed.length) {
    const tag = trimmed.slice(idx, idx + 2);
    const len = parseInt(trimmed.slice(idx + 2, idx + 4), 10);
    if (!Number.isFinite(len) || len < 0 || idx + 4 + len > trimmed.length) break;
    const val = trimmed.slice(idx + 4, idx + 4 + len);
    if (tag === '54' && /^\d+(\.\d+)?$/.test(val)) {
      amount = String(Math.round(Number(val)));
    } else if (tag === '59' && val.trim()) {
      merchant = val.trim();
    }
    idx += 4 + len;
  }
  return {
    merchant: merchant || 'Điểm chấp nhận VietQR',
    amount,
  };
};

export const isAuthExpiredMessage = (msg?: string): boolean => {
  if (!msg || typeof msg !== 'string') return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes('token không hợp lệ') ||
    lower.includes('đã hết hạn') ||
    lower.includes('chưa được xác thực')
  );
};

const saveContactsToStorage = async (contacts: QuickContact[]) => {
  const uid = useAuthStore.getState().user?.id;
  if (!uid) return;
  try {
    await AsyncStorage.setItem(
      `${QUICK_CONTACTS_STORAGE_PREFIX}${uid}`,
      JSON.stringify(contacts)
    );
  } catch {
    // ignore storage errors
  }
};

export interface PinActionResult {
  success: boolean;
  code?: string;
  message?: string;
  attemptsLeft?: number;
  lockRemainingSeconds?: number;
}

export interface InlineValidationResult {
  ok: boolean;
  field?: string;
  message?: string;
}

export interface InlineValidationOptions {
  inlineValidation?: boolean;
}

interface FinanceStoreState {
  activeScreen: ScreenId;
  navDirection: 'forward' | 'back';
  navTransitionKind: TransitionKind;
  screenHistory: ScreenId[];
  elevated: boolean;
  showFlowMapModal: boolean;
  isHydrating: boolean;
  hasHydratedRealSession: boolean;

  wallets: WalletItem[];
  bankWallets: WalletItem[];
  cashWalletId: string | null;
  selectedBankWalletId: string | null;

  virtualBalance: number;
  cashBalance: number;
  transactions: TransactionItem[];
  goals: GoalItem[];
  budgets: BudgetItem[];
  expenseCategories: ExpenseCategoryOption[];
  quickContacts: QuickContact[];

  showAddContactModal: boolean;
  newContactName: string;
  newContactStk: string;
  newContactTag: string;
  verifiedNewContact: VerifiedNewContact | null;
  newContactStkError: string;
  newContactNameError: string;
  editTxModalId: string | null;
  detailTxModalId: string | null;
  detailTxStartInEdit: boolean;
  budgetSubmitting: boolean;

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
  qrCategoryId: string | null;
  qrNote: string;
  qrP2pRecipient: P2PRecipient | null;
  qrRecipientBankId: string | null;

  recipientStkInput: string;
  verifiedRecipient: VerifiedRecipient | null;
  selectedRecipientBankId: string | null;
  recipientError: string;
  transferAmount: string;
  transferCategory: string;
  transferCategoryId: string | null;
  transferNote: string;
  transferOtpDigits: string[];
  lastTransferTxId: string;

  cashAmount: string;
  cashSource: string;
  cashCategory: string;
  cashCategoryId: string | null;
  cashNote: string;
  cashReceiptUrl: string | null;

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
  aiConversationId: string | null;
  aiCurrentTitle: string;
  aiConversations: ChatSessionSummary[];
  aiSessionsLoading: boolean;
  aiLastFailedInput: {
    text: string;
    imageBase64?: string;
    imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    imageUri?: string;
  } | null;
  aiLoading: boolean;
  aiStepStatus: string | null;
  confirmingActionId: string | null;
  messages: ChatMessage[];

  setField: <K extends keyof FinanceStoreState>(key: K, value: FinanceStoreState[K]) => void;
  setActiveScreen: (screen: ScreenId) => void;
  triggerSuccessPopup: (opts: Omit<SuccessPopupData, 'id'>) => void;
  hydrateFinanceData: (token: string | null) => Promise<void>;
  syncBudgetsByMonth: (token: string | null, month?: string) => Promise<void>;
  syncCategoriesFromBackend: (token: string | null) => Promise<void>;
  syncGoalsFromBackend: (token: string | null) => Promise<void>;
  fetchGoalDetail: (goalId: string) => Promise<void>;
  toggleMultiSelectId: (id: string) => void;
  toggleNotifSelectId: (id: string) => void;
  verifyRecipientAccount: (rawInput?: string) => Promise<void> | void;
  proceedTransfer: () => void;
  confirmTransferAfterOtp: () => void;
  submitTransferWithPin: (pin: string) => Promise<PinActionResult>;
  handleScannedQrPayload: (rawData: string) => Promise<{ valid: boolean; message?: string }>;
  submitQrPaymentWithPin: (pin: string) => Promise<PinActionResult>;
  requestQrEmailOtp: () => Promise<{
    success: boolean;
    intentId?: string;
    email?: string;
    devOtp?: string;
    code?: string;
    message?: string;
  }>;
  confirmQrEmailOtp: (
    intentId: string,
    otp: string
  ) => Promise<{
    success: boolean;
    code?: string;
    message?: string;
    attemptsLeft?: number;
  }>;
  commitCash: (
    isIncome: boolean,
    options?: InlineValidationOptions
  ) => Promise<InlineValidationResult | void> | InlineValidationResult | void;
  updateTransactionById: (
    id: string,
    input: { amount?: number; note?: string; categoryId?: string }
  ) => Promise<{ success: boolean; message?: string }>;
  deleteTransactionById: (id: string) => Promise<{ success: boolean; message?: string }>;
  openTransactionDetail: (txId: string, startInEditMode?: boolean) => void;
  closeTransactionDetail: () => void;
  openNewBudgetForm: () => void;
  commitBudget: () => Promise<void>;
  confirmQrPayment: () => void;
  creditSavingsToVirtual: (amountVnd: number, titleText: string) => void;
  executeGoalTransaction: (
    goalObj: GoalItem,
    mode: 'deposit' | 'withdraw',
    amountVal: number,
    skipConfirm?: boolean,
    options?: InlineValidationOptions
  ) => Promise<InlineValidationResult | void>;
  commitGoalAction: (
    options?: InlineValidationOptions
  ) => Promise<InlineValidationResult | void> | InlineValidationResult | void;
  disburseCompletedGoal: () => Promise<void>;
  extendCompletedGoal: () => Promise<void>;
  resetSessionState: () => void;
  createGoal: (
    name: string,
    target: number,
    deadline: string,
    options?: InlineValidationOptions
  ) => Promise<InlineValidationResult | void>;
  askAI: (preset?: string) => Promise<void> | void;
  beginImageChatMessage: (opts: { text?: string; imageUri: string }) => string | null;
  failImageChatMessage: (messageId: string, errorMessage: string) => void;
  sendChatMessage: (opts: {
    text?: string;
    imageBase64?: string;
    imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    imageUri?: string;
    existingMessageId?: string;
  }) => Promise<void>;
  confirmChatAction: (actionId: string) => Promise<void>;
  cancelChatAction: (actionId: string) => Promise<void>;
  loadChatSessions: () => Promise<void>;
  selectChatSession: (conversationId: string) => Promise<void>;
  startNewChatSession: () => Promise<void>;
  renameChatSession: (conversationId: string, title: string) => Promise<boolean>;
  deleteChatSession: (conversationId: string) => Promise<boolean>;
  retryLastChatMessage: () => Promise<void>;
  setAiStepStatus: (status: string | null) => void;
  verifyNewContactStk: () => Promise<void> | void;
  createQuickContact: () => void;
  deleteContextTarget: (target: ContextMenuItemData) => void;
  bulkDeleteSelected: (kind: ContextItemKind) => void;
  saveEditedListItem: () => void;
}

const resolveCategoryIdByName = async (
  token: string,
  type: 'income' | 'expense',
  categoryLabel: string,
  iconKey?: IconKey,
  color?: string,
  opts?: {
    allowAlias?: boolean;
    syncStyleIfCustom?: boolean;
    strictCreate?: boolean;
  }
): Promise<string | undefined> => {
  const clean = categoryLabel.trim();
  const listRes = await categoriesApi.list(token, type);
  const items: BackendCategory[] = listRes.success && Array.isArray(listRes.data) ? listRes.data : [];

  const exact = items.find((c) => c.name.trim().toLowerCase() === clean.toLowerCase());
  if (exact) {
    if (opts?.syncStyleIfCustom && !exact.isDefault && (iconKey || color)) {
      const nextIcon = iconKey || exact.icon;
      const nextColor = color || exact.color;
      if (nextIcon !== exact.icon || (nextColor && nextColor.toUpperCase() !== String(exact.color || '').toUpperCase())) {
        await categoriesApi.update(token, exact.id, {
          ...(iconKey ? { icon: iconKey } : {}),
          ...(color ? { color } : {}),
        });
      }
    }
    return exact.id;
  }

  if (clean === 'Khác') {
    const otherHit = items.find((c) => c.name.toLowerCase().startsWith('khác'));
    if (otherHit) return otherHit.id;
  }

  if (opts?.allowAlias !== false) {
    // Ánh xạ mềm một số nhãn hay dùng khi ghi giao dịch nhanh (không gộp Chuyển khoản vào Khác)
    const aliasMap: Record<string, string[]> = {
      'lương thưởng': ['lương', 'thưởng'],
      'di chuyển': ['đi lại', 'di chuyển'],
      'hóa đơn': ['hóa đơn & tiện ích', 'hóa đơn'],
    };
    const aliases = aliasMap[clean.toLowerCase()] || [];
    for (const al of aliases) {
      const hit = items.find((c) => c.name.trim().toLowerCase().includes(al));
      if (hit) return hit.id;
    }
  }

  const created = await categoriesApi.create(token, {
    name: clean,
    type,
    icon: iconKey || (type === 'income' ? 'banknote' : 'coffee'),
    color: color || BUDGET_COLOR_POOL[0].hex,
  });
  if (created.success && created.data?.id) return created.data.id;

  if (opts?.strictCreate) {
    throw new Error(created.message || 'Không thể tạo danh mục mới trên máy chủ.');
  }

  return items[0]?.id;
};

const INITIAL_CHIIKAWA_MESSAGE: ChatMessage = {
  id: 'm1',
  role: 'ai',
  text: 'Chào bạn! Snowe sẵn sàng phân tích số dư Ví ngân hàng, Sổ tiền mặt và Ngân sách thật của bạn. Bạn muốn xem báo cáo tháng hay kiểm tra hạn mức?',
};

export const useFinanceStore = create<FinanceStoreState>((set, get) => ({
  activeScreen: '01_welcome',
  navDirection: 'forward',
  navTransitionKind: 'none',
  screenHistory: ['01_welcome'],
  elevated: true,
  showFlowMapModal: false,
  isHydrating: false,
  hasHydratedRealSession: false,

  wallets: [],
  bankWallets: [],
  cashWalletId: null,
  selectedBankWalletId: null,

  virtualBalance: 31850000,
  cashBalance: 4300000,
  transactions: INITIAL_TX,
  goals: INITIAL_GOALS,
  budgets: INITIAL_BUDGETS,
  expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
  quickContacts: QUICK_CONTACTS,

  showAddContactModal: false,
  newContactName: '',
  newContactStk: '',
  newContactTag: 'Bạn bè',
  verifiedNewContact: null,
  newContactStkError: '',
  newContactNameError: '',
  editTxModalId: null,
  detailTxModalId: null,
  detailTxStartInEdit: false,
  budgetSubmitting: false,

  validationPopup: null,
  successPopup: null,

  contactSearch: '',
  homeBudgetMonth: getCurrentMonthId(),
  showHomeMonthMenu: false,
  homeTxPeriod: 'Tất cả',
  showHomeTxMenu: false,
  txDatePreset: getDynamicTxDatePresets()[0],
  showDateDropdown: false,
  showCatDropdown: false,
  txHistoryCategory: 'Tất cả',
  txHistoryWallet: 'Tất cả',
  txHistorySearch: '',
  showTxSearchBar: false,

  qrRail: 'VietQR',
  qrMerchant: '',
  qrAmount: '',
  qrCategory: 'Mua sắm',
  qrCategoryId: null,
  qrNote: '',
  qrP2pRecipient: null,
  qrRecipientBankId: null,

  recipientStkInput: '',
  verifiedRecipient: null,
  selectedRecipientBankId: null,
  recipientError: '',
  transferAmount: '',
  transferCategory: '',
  transferCategoryId: null,
  transferNote: '',
  transferOtpDigits: ['', '', '', '', '', ''],
  lastTransferTxId: '',

  cashAmount: '',
  cashSource: '',
  cashCategory: '',
  cashCategoryId: null,
  cashNote: '',
  cashReceiptUrl: null,

  reportMode: 'spending',
  reportPeriod: '1M',
  selectedCategoryId: '',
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
  readNotifIds: [],
  hiddenNotifIds: [],
  notifMultiSelect: false,
  selectedNotifIds: [],

  draftBudgetName: 'Ăn uống',
  draftBudgetLimit: '3000000',
  draftBudgetIcon: 'utensils',
  draftBudgetColor: '#6E4B8E',
  draftBudgetSource: 'Tất cả ví',

  selectedGoalId: 'all',
  primaryWalletId: null,
  goalsLoading: false,
  goalsSubmitting: false,
  goalActionMode: 'deposit',
  goalActionAmount: '500000',
  goalSearch: '',
  newGoalName: '',
  newGoalTarget: '10000000',
  newGoalDeadline: '12/2027',
  autoSaveGoalEnabled: true,
  goalCompletionPopup: null,
  goalWithdrawConfirm: null,

  aiInput: '',
  aiConversationId: null,
  aiCurrentTitle: 'Phiên hỏi đáp mới',
  aiConversations: [],
  aiSessionsLoading: false,
  aiLastFailedInput: null,
  aiLoading: false,
  aiStepStatus: null,
  confirmingActionId: null,
  messages: [INITIAL_CHIIKAWA_MESSAGE],

  resetSessionState: () =>
    set({
      messages: [INITIAL_CHIIKAWA_MESSAGE],
      aiConversationId: null,
      aiCurrentTitle: 'Phiên hỏi đáp mới',
      aiConversations: [],
      aiLastFailedInput: null,
      transactions: [],
      wallets: [],
      bankWallets: [],
      goals: [],
      budgets: [],
      expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
      readNotifIds: [],
      hiddenNotifIds: [],
      selectedBankWalletId: '',
      hasHydratedRealSession: false,
      verifiedRecipient: null,
      goalCompletionPopup: null,
      validationPopup: null,
      successPopup: null,
      txHistorySearch: '',
      catSourceFilter: 'Tất cả',
      homeTxPeriod: 'Tất cả',
    }),

  setField: (key, value) => set({ [key]: value } as Partial<FinanceStoreState>),

  setActiveScreen: (screen) =>
    set((s) => {
      if (screen === s.activeScreen) return s;
      const transition = resolveScreenTransition(s.activeScreen, screen, s.screenHistory);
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
        navTransitionKind: transition.kind,
        navDirection: transition.direction === 'left' ? 'back' : 'forward',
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

  syncBudgetsByMonth: async (token, month) => {
    if (!token) return;
    const rawMonth = month || get().homeBudgetMonth;
    const targetMonth = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : getCurrentMonthId();
    const requestSeq = ++latestBudgetSyncSeq;

    if (get().homeBudgetMonth !== targetMonth) {
      set({ homeBudgetMonth: targetMonth });
    }

    const [catRes, bdgRes, brkRes] = await Promise.all([
      categoriesApi.list(token, 'expense'),
      budgetApi.getBudgets(token, targetMonth),
      dashboardApi.getBreakdown(token, {
        type: 'expense',
        period: 'month',
        date: `${targetMonth}-01`,
      }),
    ]);

    if (requestSeq !== latestBudgetSyncSeq || get().homeBudgetMonth !== targetMonth) {
      return;
    }

    const categories: BackendCategory[] =
      catRes.success && Array.isArray(catRes.data) ? catRes.data : [];
    const backendBudgets: any[] =
      bdgRes?.success && Array.isArray(bdgRes.data) ? bdgRes.data : [];
    const breakdownItems =
      brkRes?.success && Array.isArray(brkRes.data?.items) ? brkRes.data!.items : [];

    const byCatKey = new Map<string, BudgetItem>();
    const palette = ['#6E4B8E', '#8F6AB2', '#B292D4', '#4B7B8E', '#D97706', '#059669'];

    categories.forEach((cat, idx) => {
      const key = normalizeExpenseCategoryKey(cat.name);
      byCatKey.set(key, {
        id: cat.id,
        backendId: cat.id,
        isDefault: !!cat.isDefault,
        name: normalizeExpenseCategoryDisplayName(cat.name),
        spent: 0,
        limit: 0,
        color: cat.color || palette[idx % palette.length],
        iconKey: mapBackendIcon(cat.icon),
        txCount: 0,
      });
    });

    backendBudgets.forEach((b, idx) => {
      const catRef = typeof b.categoryId === 'object' && b.categoryId ? b.categoryId : null;
      const catId = catRef ? String(catRef._id || catRef.id || '') : String(b.categoryId || '');
      const rawCatName =
        catRef?.name ||
        categories.find((c) => c.id === catId)?.name ||
        `Ngân sách ${idx + 1}`;
      const catName = normalizeExpenseCategoryDisplayName(rawCatName);
      const key = normalizeExpenseCategoryKey(catName);
      const prev = byCatKey.get(key);
      const bId = String(b._id || b.id || '');
      byCatKey.set(key, {
        id: prev?.id || catId || bId,
        backendId: prev?.backendId || catId || undefined,
        budgetBackendId: bId,
        isDefault: prev?.isDefault ?? false,
        name: catName,
        spent: Number(b.spentAmount ?? prev?.spent ?? 0),
        limit: Number(b.limitAmount ?? 0),
        color: catRef?.color || prev?.color || palette[idx % palette.length],
        iconKey: mapBackendIcon(catRef?.icon || prev?.iconKey),
        txCount: prev?.txCount || 0,
      });
    });

    breakdownItems.forEach((item, idx) => {
      const isUncategorizedTransfer =
        !item.categoryId && (!item.name || item.name.trim().toLowerCase() === 'khác');
      const displayName = isUncategorizedTransfer
        ? 'Chuyển khoản'
        : normalizeExpenseCategoryDisplayName(item.name || 'Khác');
      const key = isUncategorizedTransfer
        ? 'chuyển khoản'
        : normalizeExpenseCategoryKey(displayName);
      const prev = byCatKey.get(key);
      if (prev) {
        prev.spent = Math.max(prev.spent, Number(item.amount || 0));
        prev.txCount = Number(item.transactionCount || prev.txCount || 0);
      } else {
        const cId = item.categoryId || (isUncategorizedTransfer ? 'cat-transfer' : `brk-${idx}`);
        byCatKey.set(key, {
          id: cId,
          backendId: item.categoryId || undefined,
          isDefault: false,
          name: displayName,
          spent: Number(item.amount || 0),
          limit: 0,
          color: item.color || palette[idx % palette.length],
          iconKey: isUncategorizedTransfer ? 'send' : mapBackendIcon(item.icon),
          txCount: Number(item.transactionCount || 0),
        });
      }
    });

    const expenseCategories: ExpenseCategoryOption[] =
      categories.length > 0
        ? categories
            .map((cat, idx) => ({
              id: cat.id,
              backendId: cat.id,
              name: cat.name,
              color: cat.color || palette[idx % palette.length],
              iconKey: mapBackendIcon(cat.icon),
              isDefault: !!cat.isDefault,
            }))
            .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
        : DEFAULT_EXPENSE_CATEGORIES;

    const allItems = Array.from(byCatKey.values());
    const activeBudgets = allItems.filter((b) => b.limit > 0 || b.spent > 0);
    const finalBudgets = (activeBudgets.length > 0 ? activeBudgets : allItems).sort(
      (a, b) => (b.limit || 0) - (a.limit || 0) || (b.spent || 0) - (a.spent || 0)
    );

    const prevSelected = get().selectedCategoryId;
    const nextSelected =
      finalBudgets.find((b) => b.id === prevSelected)?.id || finalBudgets[0]?.id || '';

    set({
      homeBudgetMonth: targetMonth,
      budgets: finalBudgets,
      expenseCategories,
      selectedCategoryId: nextSelected,
    });
  },

  hydrateFinanceData: async (token) => {
    if (!token) return;
    if (inFlightHydrate && inFlightHydrate.token === token) {
      return inFlightHydrate.promise;
    }

    const promise = (async () => {
      if (!isMockToken(token) && !get().hasHydratedRealSession) {
        set({
          isHydrating: true,
          virtualBalance: 0,
          cashBalance: 0,
          transactions: [],
          goals: [],
          budgets: [],
        });
      } else {
        set({ isHydrating: true });
      }
      try {
        const uid = useAuthStore.getState().user?.id;
        let storedContacts: QuickContact[] = isMockToken(token) ? QUICK_CONTACTS : [];
        if (uid && !isMockToken(token)) {
          try {
            const rawC = await AsyncStorage.getItem(`${QUICK_CONTACTS_STORAGE_PREFIX}${uid}`);
            if (rawC) {
              const parsedC = JSON.parse(rawC);
              if (Array.isArray(parsedC)) storedContacts = parsedC;
            }
          } catch {
            storedContacts = [];
          }
        }

        const [walletsRes, txRes, goalsList] = await Promise.all([
          walletApi.getWallets(token),
          transactionApi.getTransactions(token, { page: 1, limit: 100 }),
          goalApi.listGoals(token),
        ]);

        if (
          (walletsRes?.success === false && isAuthExpiredMessage(walletsRes?.message)) ||
          (txRes?.success === false && isAuthExpiredMessage(txRes?.message))
        ) {
          await useAuthStore.getState().logout();
          set({
            activeScreen: '02_login',
            validationPopup: {
              title: 'Phiên đăng nhập đã hết hạn',
              message: 'Phiên đăng nhập cũ không còn hợp lệ. Vui lòng đăng nhập lại để tiếp tục.',
            },
          });
          return;
        }

        const rawWallets: WalletItem[] =
          walletsRes?.success && Array.isArray(walletsRes.data) ? walletsRes.data : [];
        const activeWallets = rawWallets.filter((w) => !w.isArchived);
        const walletsById = new Map<string, WalletItem>();
        rawWallets.forEach((w) => walletsById.set(getWalletId(w), w));

        const cashWallets = activeWallets.filter((w) => w.type === 'cash');
        const bankWallets = activeWallets.filter((w) => w.type === 'bank');

        const cashBalance = cashWallets.reduce((sum, w) => sum + (Number(w.balance) || 0), 0);
        const virtualBalance = bankWallets.reduce((sum, w) => sum + (Number(w.balance) || 0), 0);
        const cashWalletId = cashWallets[0] ? getWalletId(cashWallets[0]) : null;

        const currentSelectedBank = get().selectedBankWalletId;
        const selectedBankWalletId =
          bankWallets.find((w) => getWalletId(w) === currentSelectedBank)
            ? currentSelectedBank
            : bankWallets[0]
            ? getWalletId(bankWallets[0])
            : null;

        const sharedStk = activeWallets.find((w) => !!w.accountNumber)?.accountNumber;
        if (sharedStk) {
          useAuthStore.getState().setCustomStk(sharedStk);
        }

        let rawTxs: BackendTxItem[] =
          txRes?.success && Array.isArray(txRes.data) ? txRes.data : [];
        const totalTxPages = Math.min(Number(txRes?.pagination?.totalPages || 1), 5);
        if (txRes?.success && Array.isArray(txRes.data) && totalTxPages > 1) {
          const extraPages = await Promise.all(
            Array.from({ length: totalTxPages - 1 }, (_, i) =>
              transactionApi.getTransactions(token, { page: i + 2, limit: 100 })
            )
          );
          const seenTxIds = new Set<string>();
          const mergedTxs: BackendTxItem[] = [];
          for (const list of [rawTxs, ...extraPages.map((p) => (p?.success && Array.isArray(p.data) ? p.data : []))]) {
            for (const tx of list) {
              const idKey = String(tx._id || tx.id || '');
              if (idKey && seenTxIds.has(idKey)) continue;
              if (idKey) seenTxIds.add(idKey);
              mergedTxs.push(tx);
            }
          }
          rawTxs = mergedTxs;
        }
        const mappedTxs = rawTxs.map((tx) => mapBackendTransaction(tx, walletsById));

        const existingGoals = get().goals;
        const mappedGoals: GoalItem[] = (Array.isArray(goalsList) ? goalsList : [])
          .filter((g: BackendGoal) => g.status !== 'cancelled' && g.status !== 'expired')
          .map((g: BackendGoal) =>
            mapBackendGoalToItem(
              g,
              existingGoals.find((eg) => eg.backendId === g._id || eg.id === g._id)
            )
          );

        const presets = getDynamicTxDatePresets();
        const curPreset = get().txDatePreset;
        const validPreset = presets.includes(curPreset) ? curPreset : presets[0];

        set({
          wallets: activeWallets,
          bankWallets,
          cashWalletId,
          selectedBankWalletId,
          primaryWalletId: selectedBankWalletId || cashWalletId || null,
          cashBalance,
          virtualBalance,
          transactions: mappedTxs,
          goals: mappedGoals,
          quickContacts: storedContacts,
          customPeriodExpenses: {},
          txDatePreset: validPreset,
          hasHydratedRealSession: !isMockToken(token) ? true : get().hasHydratedRealSession,
        });

        await get().syncBudgetsByMonth(token, get().homeBudgetMonth);
      } finally {
        set({
          isHydrating: false,
          hasHydratedRealSession: !isMockToken(token) ? true : get().hasHydratedRealSession,
        });
      }
    })();

    inFlightHydrate = { token, promise };
    try {
      await promise;
    } finally {
      if (inFlightHydrate?.promise === promise) {
        inFlightHydrate = null;
      }
    }
  },

  syncCategoriesFromBackend: async (token) => {
    if (!token || isMockToken(token)) return;
    await get().hydrateFinanceData(token);
  },

  syncGoalsFromBackend: async (token) => {
    if (!token || isMockToken(token)) return;
    set({ goalsLoading: true });
    try {
      const backendGoals = await goalApi.listGoals(token);
      const existing = get().goals;
      const mapped = backendGoals
        .filter((bg: BackendGoal) => bg.status !== 'cancelled' && bg.status !== 'expired')
        .map((bg: BackendGoal) =>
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
        recipientError: 'Vui lòng nhập STK, SĐT, Email hoặc Username người nhận.',
      });
      return;
    }

    const token = useAuthStore.getState().token;
    const normalizedDigits = query.replace(/\s+/g, '');

    if (!token) {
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
      if (/^\d{6,14}$/.test(normalizedDigits) && KNOWN_STK_DIRECTORY[normalizedDigits]) {
        set({
          verifiedRecipient: {
            name: KNOWN_STK_DIRECTORY[normalizedDigits],
            stk: query,
            tag: 'Đã xác thực hệ thống',
          },
          recipientError: '',
        });
        return;
      }
      set({
        verifiedRecipient: null,
        recipientError: 'Không tìm thấy tài khoản người nhận hợp lệ.',
      });
      return;
    }

    const lookupQuery = /^\d+$/.test(normalizedDigits) ? normalizedDigits : query;
    return (async () => {
      const res = await p2pApi.lookupRecipient(token, lookupQuery);
      const rec = res.data || res.recipient;
      if (res.success && rec) {
        const bankWallets = Array.isArray(rec.bankWallets) ? rec.bankWallets : [];
        const resolvedAccountNumber =
          rec.accountNumber ||
          bankWallets.find((w) => w?.accountNumber)?.accountNumber ||
          '';
        set({
          verifiedRecipient: {
            id: String(rec.id || rec._id || ''),
            username: rec.username,
            phone: rec.phone,
            name: rec.nickname || rec.username || 'Người dùng FinanceFlow',
            stk:
              resolvedAccountNumber ||
              (/^\d{10}$/.test(normalizedDigits)
                ? normalizedDigits
                : rec.phone || `@${rec.username}`),
            tag: rec.username ? `@${rec.username}` : 'FinanceFlow',
            bankWallets,
          },
          selectedRecipientBankId: bankWallets[0]?.id || null,
          recipientError:
            bankWallets.length === 0
              ? 'Người nhận chưa mở Ví ngân hàng nên chưa thể nhận chuyển khoản.'
              : '',
        });
      } else {
        set({
          verifiedRecipient: null,
          selectedRecipientBankId: null,
          recipientError:
            res.message || 'Không tìm thấy người nhận tương ứng trên hệ thống.',
        });
      }
    })();
  },

  proceedTransfer: () => {
    const s = get();
    const val = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;
    const token = useAuthStore.getState().token;

    if (!s.verifiedRecipient) {
      set({
        validationPopup: {
          title: 'Chưa xác nhận người nhận',
          message:
            'Vui lòng nhập hoặc chọn người nhận và bấm "Kiểm tra" xác nhận tồn tại trước khi nhập số tiền.',
        },
      });
      return;
    }
    if (token && !s.verifiedRecipient.id) {
      set({
        validationPopup: {
          title: 'Người nhận chưa được xác thực',
          message:
            'Người nhận chưa được xác thực trên hệ thống. Vui lòng nhập STK/SĐT/Username và bấm "Kiểm tra".',
        },
      });
      return;
    }
    if (token && Array.isArray(s.verifiedRecipient.bankWallets)) {
      if (s.verifiedRecipient.bankWallets.length === 0) {
        set({
          validationPopup: {
            title: 'Người nhận chưa có Ví ngân hàng',
            message:
              'Người nhận chưa mở Ví ngân hàng trên hệ thống nên chưa thể nhận tiền chuyển khoản.',
          },
        });
        return;
      }
      if (!s.selectedRecipientBankId) {
        set({
          validationPopup: {
            title: 'Chưa chọn ngân hàng nhận',
            message: 'Vui lòng chọn ngân hàng của người nhận mà bạn muốn chuyển tiền vào.',
          },
        });
        return;
      }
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
    if (token && (val < 1000 || val > 10000000)) {
      set({
        validationPopup: {
          title: 'Hạn mức chuyển P2P',
          message: 'Số tiền chuyển P2P mỗi lần phải từ 1.000 ₫ đến 10.000.000 ₫.',
        },
      });
      return;
    }

    const activeBank = s.bankWallets.find((w) => getWalletId(w) === s.selectedBankWalletId);
    const availableBalance =
      token && s.bankWallets.length > 0
        ? Number(activeBank?.balance ?? 0)
        : s.virtualBalance;
    const walletLabel = activeBank?.name || 'Ví ngân hàng';

    if (token && s.bankWallets.length === 0) {
      set({
        validationPopup: {
          title: 'Chưa có Ví ngân hàng',
          message: 'Vui lòng tạo ít nhất 1 Ví ngân hàng ở màn hình Chính để chuyển khoản P2P.',
        },
      });
      return;
    }

    if (val > availableBalance) {
      set({
        validationPopup: {
          title: `Số dư ${walletLabel} không đủ`,
          message: `${walletLabel} hiện chỉ còn ${fmtVND(availableBalance)} ₫.`,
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
            source: 'Ví ngân hàng',
            walletKind: 'bank',
            category: state.transferCategory || 'Chuyển khoản',
            time: 'Hôm nay • Vừa xong',
            rawDate: new Date().toISOString(),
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

  submitTransferWithPin: async (pin) => {
    const s = get();
    const token = useAuthStore.getState().token;
    const val = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;

    if (!token) {
      get().confirmTransferAfterOtp();
      return { success: true };
    }

    const cleanStk = (s.verifiedRecipient?.stk || s.recipientStkInput || '').replace(/\s+/g, '');
    const categoryId =
      s.transferCategory && s.transferCategory !== 'Chuyển khoản'
        ? resolveCachedCategoryId(
            s.transferCategory,
            s.transferCategoryId,
            s.expenseCategories,
            s.budgets
          )
        : undefined;

    useNotificationStore.getState().holdPaymentNotifications(7000);
    let releaseDelayMs = 0;
    try {
      const res = await p2pApi.transfer(token, {
        recipientId: s.verifiedRecipient?.id || '',
        toAccountNumber: /^\d{10}$/.test(cleanStk) ? cleanStk : undefined,
        toWalletId: s.selectedRecipientBankId || undefined,
        fromWalletId: s.selectedBankWalletId || undefined,
        walletId: s.selectedBankWalletId || undefined,
        categoryId: categoryId || undefined,
        amount: val,
        note:
          s.transferNote.trim() ||
          `Chuyển tiền (${s.transferCategory || 'P2P'}) tới ${s.verifiedRecipient?.name || ''}`.trim(),
        pin,
        idempotencyKey: `p2p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      });

      if (!res.success) {
        return {
          success: false,
          code: res.code,
          message: res.message || 'Không thể thực hiện chuyển tiền.',
          attemptsLeft: res.attemptsLeft,
          lockRemainingSeconds: res.lockRemainingSeconds,
        };
      }

      const newBal = res.data?.newBalance;
      const canonicalCat = normalizePaymentCategoryName(s.transferCategory || '');
      set((state) => {
        const updatedBanks = state.bankWallets.map((w) =>
          getWalletId(w) === state.selectedBankWalletId
            ? { ...w, balance: typeof newBal === 'number' ? newBal : Math.max(w.balance - val, 0) }
            : w
        );
        const updatedWallets = state.wallets.map((w) =>
          getWalletId(w) === state.selectedBankWalletId
            ? { ...w, balance: typeof newBal === 'number' ? newBal : Math.max(w.balance - val, 0) }
            : w
        );
        const updatedBudgets = categoryId
          ? state.budgets.map((b) =>
              b.backendId === categoryId ||
              (canonicalCat && normalizePaymentCategoryName(b.name) === canonicalCat)
                ? { ...b, spent: (b.spent || 0) + val, txCount: (b.txCount || 0) + 1 }
                : b
            )
          : state.budgets;
        return {
          wallets: updatedWallets,
          bankWallets: updatedBanks,
          budgets: updatedBudgets,
          virtualBalance:
            updatedBanks.length > 0
              ? updatedBanks.reduce((sum, w) => sum + (Number(w.balance) || 0), 0)
              : Math.max(state.virtualBalance - val, 0),
          lastTransferTxId: res.data?.transactionId || '',
          activeScreen: '14_transfer_success',
        };
      });

      releaseDelayMs = 450;
      void get().hydrateFinanceData(token).catch(() => {});
      return { success: true };
    } finally {
      useNotificationStore.getState().releasePaymentNotifications(releaseDelayMs);
    }
  },

  handleScannedQrPayload: async (rawData) => {
    const trimmed = String(rawData || '').trim();
    if (!trimmed) {
      return { valid: false, message: 'Mã QR trống hoặc không đọc được dữ liệu.' };
    }

    // 1. Mã QR chuẩn nội bộ FinanceFlow (P2P_RECEIVE)
    const parsed = parseQRPayload(trimmed);
    const token = useAuthStore.getState().token;
    if (parsed.valid && parsed.data) {
      const p = parsed.data;
      let bankWallets: P2PRecipient['bankWallets'] = p.recipientWalletId
        ? [{ id: p.recipientWalletId, name: p.bankName || 'Ví ngân hàng', bankName: p.bankName || null }]
        : undefined;
      let displayName = p.nickname || p.username || 'Người dùng FinanceFlow';
      let phone = p.phone;

      if (token && p.recipientId) {
        try {
          const lookup = await p2pApi.lookupRecipient(token, p.recipientId);
          const rec = lookup.data || lookup.recipient;
          if (lookup.success && rec) {
            if (Array.isArray(rec.bankWallets)) {
              bankWallets = rec.bankWallets;
            }
            displayName = rec.nickname || rec.username || displayName;
            phone = rec.phone || phone;
          }
        } catch {
          // fallback to QR payload fields
        }
      }

      const pickedBankId =
        p.recipientWalletId &&
        (!Array.isArray(bankWallets) ||
          bankWallets.length === 0 ||
          bankWallets.some((b) => b.id === p.recipientWalletId))
          ? p.recipientWalletId
          : Array.isArray(bankWallets) && bankWallets.length > 0
          ? bankWallets[0].id
          : p.recipientWalletId || null;

      const amtStr = p.amount && p.amount > 0 ? String(p.amount) : '';
      set({
        qrRail: 'FinanceFlow QR',
        qrMerchant: displayName,
        qrAmount: amtStr,
        qrNote: p.note || '',
        qrCategory: 'Chuyển khoản',
        qrP2pRecipient: {
          id: p.recipientId,
          _id: p.recipientId,
          username: p.username,
          nickname: p.nickname,
          phone,
          bankWallets,
        },
        qrRecipientBankId: pickedBankId,
        activeScreen: amtStr ? '10_qr_confirm' : '09_qr_amount',
      });
      return { valid: true };
    }

    // 2. Mã QR chứa chuỗi STK 10 số / SĐT / Email / Username người dùng trong hệ thống
    const compact = trimmed.replace(/\s+/g, '');
    if (token && !trimmed.startsWith('000201') && compact.length <= 64) {
      const lookup = await p2pApi.lookupRecipient(token, compact);
      const rec = lookup.data || lookup.recipient;
      if (lookup.success && rec) {
        const bankWallets = Array.isArray(rec.bankWallets) ? rec.bankWallets : [];
        set({
          qrRail: 'FinanceFlow QR',
          qrMerchant: rec.nickname || rec.username || 'Người dùng FinanceFlow',
          qrAmount: '',
          qrNote: '',
          qrCategory: 'Chuyển khoản',
          qrP2pRecipient: { ...rec, bankWallets },
          qrRecipientBankId: bankWallets[0]?.id || null,
          activeScreen: '09_qr_amount',
        });
        return { valid: true };
      }
    }

    // 3. Mã VietQR (EMVCo 000201...) hoặc QR thanh toán cửa hàng bên ngoài
    const emv = parseEmvQrFallback(trimmed);
    if (emv) {
      set({
        qrRail: 'VietQR',
        qrMerchant: emv.merchant,
        qrAmount: emv.amount,
        qrNote: '',
        qrCategory: 'Mua sắm',
        qrP2pRecipient: null,
        qrRecipientBankId: null,
        activeScreen: emv.amount ? '10_qr_confirm' : '09_qr_amount',
      });
      return { valid: true };
    }

    // Chuỗi text/URL cửa hàng thông thường
    const cleanTitle = trimmed.replace(/^https?:\/\//i, '').slice(0, 40) || 'Điểm thanh toán QR';
    set({
      qrRail: 'QR Pay',
      qrMerchant: cleanTitle,
      qrAmount: '',
      qrNote: '',
      qrCategory: 'Mua sắm',
      qrP2pRecipient: null,
      qrRecipientBankId: null,
      activeScreen: '09_qr_amount',
    });
    return { valid: true };
  },

  submitQrPaymentWithPin: async (pin) => {
    const s = get();
    const token = useAuthStore.getState().token;
    const val = parseInt(String(s.qrAmount).replace(/[^\d]/g, ''), 10) || 0;

    if (val <= 0) {
      return { success: false, message: 'Số tiền thanh toán phải lớn hơn 0 ₫.' };
    }

    if (!token) {
      get().confirmQrPayment();
      return { success: true };
    }

    const sourceBank =
      s.bankWallets.find((w) => getWalletId(w) === s.selectedBankWalletId) || s.bankWallets[0];
    if (!sourceBank) {
      return {
        success: false,
        message: 'Bạn chưa có Ví ngân hàng khả dụng để thanh toán QR.',
      };
    }
    const sourceWalletId = getWalletId(sourceBank);

    if (s.qrP2pRecipient) {
      if (
        Array.isArray(s.qrP2pRecipient.bankWallets) &&
        s.qrP2pRecipient.bankWallets.length === 0
      ) {
        return {
          success: false,
          message: 'Người nhận chưa mở Ví ngân hàng để nhận chuyển khoản.',
        };
      }
    }
    const qrPickedCategory = s.qrCategory || 'Mua sắm';
    let resolvedQrCategoryId: string | undefined;
    let txCreatedId = '';

    useNotificationStore.getState().holdPaymentNotifications(7000);
    let releaseDelayMs = 0;
    try {
      if (s.qrP2pRecipient) {
        const p2pRes = await p2pApi.transfer(token, {
          recipientId: String(s.qrP2pRecipient.id || s.qrP2pRecipient._id || ''),
          toWalletId: s.qrRecipientBankId || undefined,
          fromWalletId: sourceWalletId,
          walletId: sourceWalletId,
          amount: val,
          note: s.qrNote.trim() || `Thanh toán QR cho ${s.qrMerchant}`,
          pin,
          idempotencyKey: `qr-p2p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        });
        if (!p2pRes.success) {
          return {
            success: false,
            code: p2pRes.code,
            message: p2pRes.message || 'Thanh toán QR P2P thất bại.',
            attemptsLeft: p2pRes.attemptsLeft,
            lockRemainingSeconds: p2pRes.lockRemainingSeconds,
          };
        }
        txCreatedId = String(p2pRes.data?.transactionId || '');
      } else {
        const pinRes = await securityApi.verifyPin(token, pin);
        if (!pinRes.success) {
          return {
            success: false,
            code: pinRes.code,
            message: pinRes.message || 'Mã PIN không chính xác.',
            attemptsLeft: pinRes.attemptsLeft,
            lockRemainingSeconds: pinRes.lockRemainingSeconds,
          };
        }

        const cachedCatId = resolveCachedCategoryId(
          qrPickedCategory,
          s.qrCategoryId,
          s.expenseCategories,
          s.budgets
        );
        resolvedQrCategoryId =
          cachedCatId ||
          (await resolveCategoryIdByName(token, 'expense', qrPickedCategory, 'bag'));

        const txRes = await transactionApi.createTransaction(token, {
          type: 'expense',
          walletId: sourceWalletId,
          categoryId: resolvedQrCategoryId,
          amount: val,
          note: s.qrNote.trim() || `Thanh toán ${s.qrRail}: ${s.qrMerchant}`,
        });
        if (!txRes?.success) {
          return {
            success: false,
            code: txRes?.code,
            message: txRes?.message || 'Không thể ghi nhận giao dịch thanh toán QR.',
          };
        }
        txCreatedId = String(txRes.data?._id || txRes.data?.id || '');
      }

      const canonicalCat = normalizePaymentCategoryName(qrPickedCategory);
      set((state) => {
        const updatedBanks = state.bankWallets.map((w) =>
          getWalletId(w) === sourceWalletId
            ? { ...w, balance: Math.max((Number(w.balance) || 0) - val, 0) }
            : w
        );
        const updatedWallets = state.wallets.map((w) =>
          getWalletId(w) === sourceWalletId
            ? { ...w, balance: Math.max((Number(w.balance) || 0) - val, 0) }
            : w
        );
        const updatedBudgets = state.qrP2pRecipient
          ? state.budgets
          : state.budgets.map((b) =>
              (resolvedQrCategoryId && b.backendId === resolvedQrCategoryId) ||
              (canonicalCat && normalizePaymentCategoryName(b.name) === canonicalCat)
                ? { ...b, spent: (b.spent || 0) + val, txCount: (b.txCount || 0) + 1 }
                : b
            );
        return {
          wallets: updatedWallets,
          bankWallets: updatedBanks,
          budgets: updatedBudgets,
          virtualBalance:
            updatedBanks.length > 0
              ? updatedBanks.reduce((sum, w) => sum + (Number(w.balance) || 0), 0)
              : Math.max(state.virtualBalance - val, 0),
          transactions: [
            {
              id: txCreatedId || `tx-${Date.now()}`,
              title: state.qrNote.trim() || `Thanh toán ${state.qrRail}: ${state.qrMerchant}`,
              source: sourceBank.name,
              walletId: sourceWalletId,
              walletKind: 'bank',
              backendType: 'expense',
              category: qrPickedCategory,
              categoryId: resolvedQrCategoryId ?? null,
              time: 'Hôm nay • Vừa xong',
              rawDate: new Date().toISOString(),
              amount: -val,
              unit: '₫',
              iconKey: state.qrP2pRecipient ? 'send' : 'bag',
              group: 'Hôm nay',
            },
            ...state.transactions,
          ],
          activeScreen: '05_home',
        };
      });

      get().triggerSuccessPopup({
        badge: `Thanh toán ${s.qrRail}`,
        tagLeft: '#QuétQR',
        tagRight: `#${qrPickedCategory.replace(/\s+/g, '')}`,
        title: `Đã thanh toán ${s.qrMerchant}`,
        amountText: `-${fmtVND(val)} ₫`,
        detail: `Xác thực mã PIN hoàn tất • Đã trừ từ ${sourceBank.name}`,
        actionLabel: 'Xem lịch sử giao dịch',
        onAction: () => get().setActiveScreen('05c_tx_history'),
      });
      releaseDelayMs = 450;
      void get().hydrateFinanceData(token).catch(() => {});
      return { success: true };
    } finally {
      useNotificationStore.getState().releasePaymentNotifications(releaseDelayMs);
    }
  },

  requestQrEmailOtp: async () => {
    const s = get();
    const token = useAuthStore.getState().token;
    if (!token || isMockToken(token)) {
      return {
        success: false,
        message: 'Cần đăng nhập tài khoản thật để xác thực OTP qua Email.',
      };
    }
    if (s.qrP2pRecipient) {
      return {
        success: false,
        message: 'Chuyển khoản P2P yêu cầu xác thực bằng mã PIN 6 số.',
      };
    }

    const val = parseInt(String(s.qrAmount).replace(/[^\d]/g, ''), 10) || 0;
    if (val <= 0) {
      return { success: false, message: 'Số tiền thanh toán phải lớn hơn 0 ₫.' };
    }

    const sourceBank =
      s.bankWallets.find((w) => getWalletId(w) === s.selectedBankWalletId) || s.bankWallets[0];
    if (!sourceBank) {
      return {
        success: false,
        message: 'Bạn chưa có Ví ngân hàng khả dụng để thanh toán QR.',
      };
    }
    const walletId = getWalletId(sourceBank);
    const qrPickedCategory = s.qrCategory || 'Mua sắm';
    const cachedCatId = resolveCachedCategoryId(
      qrPickedCategory,
      s.qrCategoryId,
      s.expenseCategories,
      s.budgets
    );
    const categoryId =
      cachedCatId ||
      (await resolveCategoryIdByName(token, 'expense', qrPickedCategory, 'bag'));
    if (!categoryId) {
      return {
        success: false,
        message: 'Không tìm thấy danh mục thanh toán hợp lệ.',
      };
    }

    const note = s.qrNote.trim() || `Thanh toán ${s.qrRail}: ${s.qrMerchant}`;
    const res = await paymentApi.createIntent(token, {
      walletId,
      categoryId,
      amount: val,
      note,
    });

    if (!res?.success || !res?.data?.intentId) {
      return {
        success: false,
        code: res?.code,
        message: res?.message || 'Không thể gửi mã OTP qua Email.',
      };
    }

    return {
      success: true,
      intentId: String(res.data.intentId),
      email: res.data.email,
      devOtp: res.data.devOtp,
    };
  },

  confirmQrEmailOtp: async (intentId, otp) => {
    const s = get();
    const token = useAuthStore.getState().token;
    if (!token || isMockToken(token)) {
      return { success: false, message: 'Phiên đăng nhập không hợp lệ.' };
    }

    useNotificationStore.getState().holdPaymentNotifications(7000);
    let releaseDelayMs = 0;
    try {
      const res = await paymentApi.confirm(token, intentId, otp);
      if (!res?.success) {
        return {
          success: false,
          ...(res?.code ? { code: res.code } : {}),
          message: res?.message || 'Mã OTP không đúng.',
          ...(typeof res?.attemptsLeft === 'number' ? { attemptsLeft: res.attemptsLeft } : {}),
        };
      }

      const val = parseInt(String(s.qrAmount).replace(/[^\d]/g, ''), 10) || 0;
      const sourceBank =
        s.bankWallets.find((w) => getWalletId(w) === s.selectedBankWalletId) || s.bankWallets[0];
      const sourceWalletId = sourceBank ? getWalletId(sourceBank) : s.selectedBankWalletId;
      const qrPickedCategory = s.qrCategory || 'Mua sắm';
      const canonicalCat = normalizePaymentCategoryName(qrPickedCategory);
      const txId = String(res.data?._id || res.data?.id || '');

      set((state) => {
        const updatedBanks = state.bankWallets.map((w) =>
          sourceWalletId && getWalletId(w) === sourceWalletId
            ? { ...w, balance: Math.max((Number(w.balance) || 0) - val, 0) }
            : w
        );
        const updatedWallets = state.wallets.map((w) =>
          sourceWalletId && getWalletId(w) === sourceWalletId
            ? { ...w, balance: Math.max((Number(w.balance) || 0) - val, 0) }
            : w
        );
        const updatedBudgets = state.budgets.map((b) =>
          (state.qrCategoryId && b.backendId === state.qrCategoryId) ||
          (canonicalCat && normalizePaymentCategoryName(b.name) === canonicalCat)
            ? { ...b, spent: (b.spent || 0) + val, txCount: (b.txCount || 0) + 1 }
            : b
        );
        return {
          wallets: updatedWallets,
          bankWallets: updatedBanks,
          budgets: updatedBudgets,
          virtualBalance:
            updatedBanks.length > 0
              ? updatedBanks.reduce((sum, w) => sum + (Number(w.balance) || 0), 0)
              : Math.max(state.virtualBalance - val, 0),
          transactions: [
            {
              id: txId || `tx-${Date.now()}`,
              title: state.qrNote.trim() || `Thanh toán ${state.qrRail}: ${state.qrMerchant}`,
              source: sourceBank?.name || 'Ví ngân hàng',
              walletId: sourceWalletId || undefined,
              walletKind: 'bank',
              backendType: 'expense',
              category: qrPickedCategory,
              categoryId: state.qrCategoryId ?? null,
              time: 'Hôm nay • Vừa xong',
              rawDate: new Date().toISOString(),
              amount: -val,
              unit: '₫',
              iconKey: 'bag',
              group: 'Hôm nay',
            },
            ...state.transactions,
          ],
          transferAmount: String(val),
          verifiedRecipient: {
            name: s.qrMerchant || 'Thanh toán QR',
            stk: s.qrRail || 'VietQR',
            tag: qrPickedCategory,
          },
          transferCategory: qrPickedCategory,
          transferNote: s.qrNote.trim() || `Thanh toán ${s.qrRail}: ${s.qrMerchant}`,
          lastTransferTxId: txId,
          activeScreen: '14_transfer_success',
        };
      });

      get().triggerSuccessPopup({
        badge: `Thanh toán ${s.qrRail}`,
        tagLeft: '#OTPEmail',
        tagRight: `#${qrPickedCategory.replace(/\s+/g, '')}`,
        title: `Đã thanh toán ${s.qrMerchant}`,
        amountText: `-${fmtVND(val)} ₫`,
        detail: `Xác thực OTP Email hoàn tất${sourceBank ? ` • Đã trừ từ ${sourceBank.name}` : ''}`,
        actionLabel: 'Xem lịch sử giao dịch',
        onAction: () => get().setActiveScreen('05c_tx_history'),
      });
      releaseDelayMs = 450;
      void get().hydrateFinanceData(token).catch(() => {});
      return { success: true };
    } finally {
      useNotificationStore.getState().releasePaymentNotifications(releaseDelayMs);
    }
  },

  commitCash: (isIncome, options) => {
    const s = get();
    const val = parseInt(String(s.cashAmount).replace(/[^\d]/g, ''), 10) || 0;
    const pickedCategory = isIncome ? s.cashSource : s.cashCategory;
    const inline = Boolean(options?.inlineValidation);

    if (val <= 0) {
      const msg = 'Vui lòng nhập số tiền mặt lớn hơn 0 ₫.';
      if (inline) return { ok: false, field: 'amount', message: msg };
      set({
        validationPopup: {
          title: 'Số tiền không hợp lệ',
          message: msg,
        },
      });
      return;
    }
    if (!isIncome && val > s.cashBalance) {
      const msg = `Số dư bóp không đủ (Sổ tiền mặt bóp hiện chỉ còn ${fmtVND(s.cashBalance)} ₫).`;
      if (inline) return { ok: false, field: 'amount', message: msg };
      set({
        validationPopup: {
          title: 'Số dư bóp không đủ',
          message: `Sổ tiền mặt bóp hiện chỉ còn ${fmtVND(s.cashBalance)} ₫.`,
        },
      });
      return;
    }
    if (!pickedCategory) {
      if (inline) {
        return {
          ok: false,
          field: 'category',
          message: isIncome ? 'Vui lòng chọn nguồn thu.' : 'Vui lòng chọn danh mục chi tiêu.',
        };
      }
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
      if (inline) {
        return {
          ok: false,
          field: 'note',
          message: 'Vui lòng nhập ghi chú khi chọn danh mục Khác.',
        };
      }
      set({
        validationPopup: {
          title: 'Bắt buộc nhập ghi chú',
          message:
            'Bạn đã chọn mục "Khác" — vui lòng nhập ghi chú mô tả giao dịch trước khi lưu.',
        },
      });
      return;
    }

    const token = useAuthStore.getState().token;
    if (!token) {
      const nextCash = isIncome ? s.cashBalance + val : Math.max(s.cashBalance - val, 0);
      set((state) => ({
        cashBalance: nextCash,
        cashReceiptUrl: null,
        transactions: [
          {
            id: `tx-${Date.now()}`,
            title:
              state.cashNote.trim() ||
              (isIncome ? `Thu từ ${pickedCategory}` : `Chi ${pickedCategory}`),
            source: 'Tiền mặt',
            walletKind: 'cash',
            category: pickedCategory,
            time: 'Hôm nay • Vừa xong',
            rawDate: new Date().toISOString(),
            amount: isIncome ? val : -val,
            unit: '₫',
            iconKey: isIncome ? 'banknote' : 'coffee',
            group: 'Hôm nay',
            receiptImageUrl: state.cashReceiptUrl ?? null,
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
      return inline ? { ok: true } : undefined;
    }

    return (async () => {
      useNotificationStore.getState().holdPaymentNotifications(7000);
      let releaseDelayMs = 0;
      try {
        let cashWId = get().cashWalletId;
        if (!cashWId) {
          const createdW = await walletApi.createWallet(token, {
            name: 'Ví tiền mặt',
            type: 'cash',
            balance: 0,
          });
          if (createdW.success && createdW.data) {
            cashWId = getWalletId(createdW.data);
          } else {
            const allW = await walletApi.getWallets(token);
            const foundCash = (allW?.data || []).find(
              (w: WalletItem) => !w.isArchived && w.type === 'cash'
            );
            if (foundCash) cashWId = getWalletId(foundCash);
          }
        }

        if (!cashWId) {
          set({
            validationPopup: {
              title: 'Không tìm thấy Ví tiền mặt',
              message: 'Không thể khởi tạo Ví tiền mặt lúc này. Vui lòng thử lại.',
            },
          });
          return;
        }

        const cachedCategoryId = !isIncome
          ? resolveCachedCategoryId(
              pickedCategory,
              s.cashCategoryId,
              s.expenseCategories,
              s.budgets
            )
          : undefined;
        const categoryId =
          cachedCategoryId ||
          (await resolveCategoryIdByName(
            token,
            isIncome ? 'income' : 'expense',
            pickedCategory,
            isIncome ? 'banknote' : 'coffee'
          ));

        const noteText =
          s.cashNote.trim() ||
          (isIncome ? `Thu tiền mặt: ${pickedCategory}` : `Chi tiền mặt: ${pickedCategory}`);

        const res = await transactionApi.createTransaction(token, {
          amount: val,
          type: isIncome ? 'income' : 'expense',
          walletId: cashWId,
          categoryId,
          note: noteText,
          ...(s.cashReceiptUrl ? { receiptImageUrl: s.cashReceiptUrl } : {}),
        });

        if (!res?.success) {
          set({
            validationPopup: {
              title: 'Ghi nhận giao dịch thất bại',
              message: res?.message || 'Không thể lưu giao dịch lên máy chủ.',
            },
          });
          return;
        }

        const prevCash = get().cashBalance;
        const nextCash = isIncome ? prevCash + val : Math.max(prevCash - val, 0);
        const createdTxId = String(res.data?._id || res.data?.id || `tx-${Date.now()}`);
        const canonicalCat = normalizePaymentCategoryName(pickedCategory);
        const receiptUrlSnapshot = s.cashReceiptUrl ?? null;

        set((state) => {
          const updatedWallets = state.wallets.map((w) =>
            getWalletId(w) === cashWId
              ? {
                  ...w,
                  balance: isIncome
                    ? (Number(w.balance) || 0) + val
                    : Math.max((Number(w.balance) || 0) - val, 0),
                }
              : w
          );
          const updatedBudgets = !isIncome
            ? state.budgets.map((b) =>
                (categoryId && b.backendId === categoryId) ||
                (canonicalCat && normalizePaymentCategoryName(b.name) === canonicalCat)
                  ? { ...b, spent: (b.spent || 0) + val, txCount: (b.txCount || 0) + 1 }
                  : b
              )
            : state.budgets;
          return {
            wallets: updatedWallets,
            budgets: updatedBudgets,
            cashBalance: nextCash,
            cashReceiptUrl: null,
            transactions: [
              {
                id: createdTxId,
                title: noteText,
                source: 'Tiền mặt',
                walletId: cashWId || undefined,
                walletKind: 'cash',
                backendType: isIncome ? 'income' : 'expense',
                category: pickedCategory,
                categoryId: categoryId ?? null,
                time: 'Hôm nay • Vừa xong',
                rawDate: new Date().toISOString(),
                amount: isIncome ? val : -val,
                unit: '₫',
                iconKey: isIncome ? 'banknote' : 'coffee',
                group: 'Hôm nay',
                receiptImageUrl: receiptUrlSnapshot,
              },
              ...state.transactions,
            ],
            activeScreen: '05_home',
          };
        });

        get().triggerSuccessPopup({
          badge: isIncome ? 'Ghi nhận khoản thu' : 'Ghi nhận khoản chi',
          tagLeft: '#TiềnMặtBóp',
          tagRight: `#${pickedCategory.replace(/\s+/g, '')}`,
          title: isIncome ? 'Đã thêm tiền vào bóp!' : 'Đã trừ chi tiêu tiền mặt!',
          amountText: `${isIncome ? '+' : '-'}${fmtVND(val)} ₫`,
          detail: `Số dư bóp hiện tại còn ${fmtVND(nextCash)} ₫ • Đã đồng bộ lên máy chủ`,
          actionLabel: 'Xem lịch sử giao dịch',
          onAction: () => get().setActiveScreen('05c_tx_history'),
        });

        releaseDelayMs = 450;
        void get().hydrateFinanceData(token).catch(() => {});
        return inline ? { ok: true } : undefined;
      } finally {
        useNotificationStore.getState().releasePaymentNotifications(releaseDelayMs);
      }
    })();
  },

  updateTransactionById: async (id, input) => {
    if (!id || !id.trim()) {
      return { success: false, message: 'ID giao dịch không hợp lệ.' };
    }
    if (input.amount !== undefined && (!Number.isFinite(input.amount) || input.amount <= 0)) {
      return { success: false, message: 'Số tiền phải lớn hơn 0.' };
    }
    const token = useAuthStore.getState().token;
    if (!token || isMockToken(token)) {
      return { success: false, message: 'Vui lòng đăng nhập tài khoản để chỉnh sửa giao dịch.' };
    }
    try {
      const res = await transactionApi.updateTransaction(token, id, input);
      if (!res?.success) {
        return { success: false, message: res?.message || 'Không thể cập nhật giao dịch.' };
      }
      try {
        await get().hydrateFinanceData(token);
      } catch {
        // Keep update result successful even if follow-up refresh fails
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Không thể cập nhật giao dịch.' };
    }
  },

  deleteTransactionById: async (id) => {
    if (!id || !id.trim()) {
      return { success: false, message: 'ID giao dịch không hợp lệ.' };
    }
    const token = useAuthStore.getState().token;
    if (!token || isMockToken(token)) {
      return { success: false, message: 'Vui lòng đăng nhập tài khoản để xóa giao dịch.' };
    }
    try {
      const res = await transactionApi.deleteTransaction(token, id);
      if (!res?.success) {
        return { success: false, message: res?.message || 'Không thể xóa giao dịch.' };
      }
      try {
        await get().hydrateFinanceData(token);
      } catch {
        // Keep delete result successful even if follow-up refresh fails
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Không thể xóa giao dịch.' };
    }
  },

  openTransactionDetail: (txId, startInEditMode = false) => {
    if (!txId) return;
    set({
      detailTxModalId: txId,
      detailTxStartInEdit: Boolean(startInEditMode),
    });
  },

  closeTransactionDetail: () => {
    set({
      detailTxModalId: null,
      detailTxStartInEdit: false,
    });
  },

  openNewBudgetForm: () => {
    set({
      draftBudgetName: '',
      draftBudgetLimit: '',
      draftBudgetIcon: 'utensils',
      draftBudgetColor: BUDGET_COLOR_POOL[0].hex,
      draftBudgetSource: 'Tất cả ví',
    });
    get().setActiveScreen('06_budget_form');
  },

  commitBudget: async () => {
    const s = get();
    if (s.budgetSubmitting) return;
    const limitVal = parseInt(String(s.draftBudgetLimit).replace(/[^\d]/g, ''), 10) || 0;
    const finalName = s.draftBudgetName.trim();
    const token = useAuthStore.getState().token;

    if (!finalName) {
      set({
        validationPopup: {
          title: 'Thiếu tên danh mục',
          message: 'Vui lòng nhập tên danh mục chi tiêu trước khi lưu.',
        },
      });
      return;
    }

    if (limitVal <= 0) {
      set({
        validationPopup: {
          title: 'Hạn mức chưa hợp lệ',
          message: 'Vui lòng nhập hạn mức ngân sách lớn hơn 0 ₫.',
        },
      });
      return;
    }

    if (!token) {
      set((state) => {
        const lowerName = finalName.trim().toLowerCase();
        const hasCat = state.expenseCategories.some(
          (c) => c.name.trim().toLowerCase() === lowerName
        );
        const nextExpenseCategories = hasCat
          ? state.expenseCategories.map((c) =>
              c.name.trim().toLowerCase() === lowerName
                ? { ...c, color: state.draftBudgetColor, iconKey: state.draftBudgetIcon }
                : c
            )
          : [
              ...state.expenseCategories,
              {
                id: `cat-${Date.now()}`,
                name: finalName,
                color: state.draftBudgetColor,
                iconKey: state.draftBudgetIcon,
                isDefault: false,
              },
            ];
        return {
          budgets: [
            ...state.budgets,
            {
              id: `b-${Date.now()}`,
              isDefault: false,
              name: finalName,
              spent: 0,
              limit: limitVal,
              color: state.draftBudgetColor,
              iconKey: state.draftBudgetIcon,
              txCount: 0,
            },
          ],
          expenseCategories: nextExpenseCategories,
          activeScreen: '05_home',
        };
      });
      return;
    }

    set({ budgetSubmitting: true });
    try {
      const normalizedDraftKey = normalizeExpenseCategoryKey(finalName);
      const cachedCat = s.expenseCategories.find(
        (c) => c.backendId && normalizeExpenseCategoryKey(c.name) === normalizedDraftKey
      );

      let categoryId: string | undefined = cachedCat?.backendId;
      if (categoryId) {
        if (
          cachedCat &&
          !cachedCat.isDefault &&
          (s.draftBudgetIcon !== cachedCat.iconKey ||
            s.draftBudgetColor.toUpperCase() !== String(cachedCat.color || '').toUpperCase())
        ) {
          void categoriesApi
            .update(token, categoryId, {
              icon: s.draftBudgetIcon,
              color: s.draftBudgetColor,
            })
            .catch(() => {});
        }
      } else {
        try {
          categoryId = await resolveCategoryIdByName(
            token,
            'expense',
            finalName,
            s.draftBudgetIcon,
            s.draftBudgetColor,
            { allowAlias: false, syncStyleIfCustom: true, strictCreate: true }
          );
        } catch (err: any) {
          set({
            validationPopup: {
              title: 'Không thể tạo danh mục',
              message: err?.message || 'Vui lòng kiểm tra tên, màu sắc hoặc kết nối máy chủ.',
            },
          });
          return;
        }
      }

      const targetMonth = /^\d{4}-\d{2}$/.test(s.homeBudgetMonth)
        ? s.homeBudgetMonth
        : getCurrentMonthId();

      const bdgRes = await budgetApi.createBudget(token, {
        categoryId,
        categoryName: finalName,
        limitAmount: limitVal,
        month: targetMonth,
        upsert: true,
      });

      if (!bdgRes?.success) {
        set({
          validationPopup: {
            title: 'Không thể lưu ngân sách',
            message: bdgRes?.message || 'Đã xảy ra lỗi khi lưu hạn mức ngân sách.',
          },
        });
        return;
      }

      // Cập nhật lạc quan ngay lập tức để hoàn tất lưu < 1s, đồng bộ nền phía sau
      set((state) => {
        const displayName = normalizeExpenseCategoryDisplayName(finalName);
        const targetKey = normalizeExpenseCategoryKey(displayName);
        const existingIdx = state.budgets.findIndex(
          (b) => normalizeExpenseCategoryKey(b.name) === targetKey
        );
        const nextBudgets =
          existingIdx >= 0
            ? state.budgets.map((b, idx) =>
                idx === existingIdx
                  ? {
                      ...b,
                      limit: limitVal,
                      color: state.draftBudgetColor || b.color,
                      iconKey: state.draftBudgetIcon || b.iconKey,
                    }
                  : b
              )
            : [
                ...state.budgets,
                {
                  id: categoryId || `b-${Date.now()}`,
                  backendId: categoryId,
                  isDefault: cachedCat?.isDefault ?? false,
                  name: displayName,
                  spent: 0,
                  limit: limitVal,
                  color: state.draftBudgetColor,
                  iconKey: state.draftBudgetIcon,
                  txCount: 0,
                },
              ];

        const hasCat = state.expenseCategories.some(
          (c) => normalizeExpenseCategoryKey(c.name) === targetKey
        );
        const nextExpenseCategories = hasCat
          ? state.expenseCategories.map((c) =>
              normalizeExpenseCategoryKey(c.name) === targetKey
                ? {
                    ...c,
                    backendId: c.backendId || categoryId,
                    color: state.draftBudgetColor || c.color,
                    iconKey: state.draftBudgetIcon || c.iconKey,
                  }
                : c
            )
          : [
              ...state.expenseCategories,
              {
                id: categoryId || `cat-${Date.now()}`,
                backendId: categoryId,
                name: displayName,
                color: state.draftBudgetColor,
                iconKey: state.draftBudgetIcon,
                isDefault: false,
              },
            ];

        return {
          budgets: nextBudgets,
          expenseCategories: nextExpenseCategories,
          activeScreen: '05_home',
        };
      });

      get().triggerSuccessPopup({
        badge: bdgRes.upserted ? 'Cập nhật hạn mức' : 'Thiết lập ngân sách',
        tagLeft: '#NgânSách',
        tagRight: `#${finalName.replace(/\s+/g, '')}`,
        title: `Đã lưu ngân sách "${finalName}"`,
        amountText: `${fmtVND(limitVal)} ₫ / tháng`,
        detail: `Áp dụng cho kỳ ${targetMonth} • Đã đồng bộ biểu đồ thật`,
        actionLabel: 'Xem phân bổ ngân sách',
        onAction: () => get().setActiveScreen('20_budget_limits'),
      });

      void get().syncBudgetsByMonth(token, targetMonth);
    } finally {
      set({ budgetSubmitting: false });
    }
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
            title: state.qrMerchant || 'Thanh toán QR',
            source: `Ví ngân hàng (${state.qrRail})`,
            walletKind: 'bank',
            category: state.qrCategory,
            time: 'Hôm nay • Vừa xong',
            rawDate: new Date().toISOString(),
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
      detail: 'Xác thực hoàn tất • Đã trừ vào Ví ngân hàng',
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
          source: 'Ví ngân hàng',
          walletKind: 'bank',
          category: 'Tích lũy',
          time: 'Hôm nay • Vừa xong',
          rawDate: new Date().toISOString(),
          amount: amountVnd,
          unit: '₫',
          iconKey: 'shield',
          group: 'Hôm nay',
        },
        ...state.transactions,
      ],
    }));
  },

  executeGoalTransaction: async (goalObj, mode, amountVal, skipConfirm = false, options) => {
    const s = get();
    const token = useAuthStore.getState().token;
    const inline = Boolean(options?.inlineValidation);
    const sourceWallet =
      s.bankWallets.find((w) => getWalletId(w) === s.selectedBankWalletId) ||
      s.bankWallets[0] ||
      s.wallets[0];

    if (mode === 'deposit') {
      if (amountVal <= 0) {
        const msg = 'Vui lòng nhập số tiền lớn hơn 0 ₫.';
        if (inline) return { ok: false, field: 'amount', message: msg };
        set({
          validationPopup: {
            title: 'Số tiền không hợp lệ',
            message: msg,
          },
        });
        return;
      }

      const available = token && sourceWallet ? sourceWallet.balance : s.virtualBalance;
      if (amountVal > available) {
        if (inline) {
          return {
            ok: false,
            field: 'amount',
            message: `Số dư Ví tiền ảo không đủ (${fmtVND(available)} ₫).`,
          };
        }
        set({
          validationPopup: {
            title: 'Số dư ví không đủ',
            message: `Cần ${fmtVND(amountVal)} ₫ nhưng ${sourceWallet?.name || 'Ví ngân hàng'} chỉ còn ${fmtVND(available)} ₫.`,
          },
        });
        return;
      }

      if (!isMockToken(token) && sourceWallet) {
        set({ goalsSubmitting: true });
        try {
          const targetGoalId = goalObj.backendId || goalObj.id;
          const res = await goalApi.contribute(token as string, targetGoalId, {
            amount: amountVal,
            walletId: getWalletId(sourceWallet),
            note: `Nạp quỹ ${goalObj.name}`,
            deferCompletion: true,
          });
          await get().hydrateFinanceData(token);
          await get().fetchGoalDetail(targetGoalId);
          const nextCurrent = res.data?.goal ? res.data.goal.currentAmount : goalObj.current + amountVal;
          if (
            res.data?.reachedTarget ||
            res.data?.completed ||
            res.data?.isCompleted ||
            nextCurrent >= goalObj.target
          ) {
            set({
              goalCompletionPopup: {
                goalId: targetGoalId,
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
              tagRight: `#${sourceWallet.name.replace(/\s+/g, '')}`,
              title: `Đã nạp vào "${goalObj.name}"`,
              amountText: `+${fmtVND(amountVal)} ₫`,
              detail: `Trừ trực tiếp từ ${sourceWallet.name}`,
              actionLabel: 'Xem chi tiết quỹ',
              onAction: () => get().setActiveScreen('30_goal_detail'),
            });
          }
        } catch (err: any) {
          if (inline) {
            return {
              ok: false,
              field: 'amount',
              message: err?.message || 'Giao dịch nạp mục tiêu thất bại.',
            };
          }
          set({
            validationPopup: {
              title: 'Không thể nạp mục tiêu',
              message: err?.message || 'Giao dịch nạp mục tiêu thất bại.',
            },
          });
        } finally {
          set({ goalsSubmitting: false });
        }
        return inline ? { ok: true } : undefined;
      }

      const nextCurrent = goalObj.current + amountVal;
      set((state) => ({
        virtualBalance: Math.max(state.virtualBalance - amountVal, 0),
        goals: state.goals.map((g) =>
          g.id === goalObj.id ? { ...g, current: nextCurrent } : g
        ),
        activeScreen: '29_goals',
      }));
      return inline ? { ok: true } : undefined;
    }

    if (amountVal <= 0) {
      const msg = 'Vui lòng nhập số tiền lớn hơn 0 ₫.';
      if (inline) return { ok: false, field: 'amount', message: msg };
      set({
        validationPopup: {
          title: 'Số tiền không hợp lệ',
          message: msg,
        },
      });
      return;
    }

    if (amountVal > goalObj.current) {
      if (inline) {
        return {
          ok: false,
          field: 'amount',
          message: `Số dư quỹ không đủ (Quỹ hiện chỉ có ${fmtVND(goalObj.current)} ₫).`,
        };
      }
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

    if (!isMockToken(token)) {
      set({ goalsSubmitting: true });
      try {
        const targetGoalId = goalObj.backendId || goalObj.id;
        await goalApi.withdrawGoal(token as string, targetGoalId, {
          amount: amountVal,
          walletId: sourceWallet ? getWalletId(sourceWallet) : undefined,
          note: `Rút từ quỹ ${goalObj.name}`,
        });
        set({ goalWithdrawConfirm: null, activeScreen: '29_goals' });
        await get().hydrateFinanceData(token);
        await get().fetchGoalDetail(targetGoalId);
        get().triggerSuccessPopup({
          badge: 'Rút quỹ thành công',
          tagLeft: '#RútQuỹ',
          tagRight: '#HoànVí',
          title: `Đã rút từ "${goalObj.name}"`,
          amountText: `+${fmtVND(amountVal)} ₫`,
          detail: 'Số tiền đã được hoàn thẳng về ví của bạn',
          actionLabel: 'Xem số dư ví',
          onAction: () => get().setActiveScreen('05_home'),
        });
      } catch (err: any) {
        if (inline) {
          set({ goalWithdrawConfirm: null });
          return {
            ok: false,
            field: 'amount',
            message: err?.message || 'Giao dịch rút mục tiêu thất bại.',
          };
        }
        set({
          goalWithdrawConfirm: null,
          validationPopup: {
            title: 'Không thể rút mục tiêu',
            message: err?.message || 'Giao dịch rút mục tiêu thất bại.',
          },
        });
      } finally {
        set({ goalsSubmitting: false });
      }
      return inline ? { ok: true } : undefined;
    }

    const nextCurrent = Math.max(goalObj.current - amountVal, 0);
    set((state) => ({
      goals: state.goals.map((g) =>
        g.id === goalObj.id ? { ...g, current: nextCurrent } : g
      ),
      goalWithdrawConfirm: null,
      activeScreen: '29_goals',
    }));
    get().creditSavingsToVirtual(amountVal, `Rút quỹ: ${goalObj.name}`);
    return inline ? { ok: true } : undefined;
  },

  commitGoalAction: (options) => {
    const s = get();
    const inline = Boolean(options?.inlineValidation);
    const cleanDigits = String(s.goalActionAmount).replace(/[^\d]/g, '');
    const val = parseInt(cleanDigits, 10) || 0;
    if (val <= 0) {
      const msg = 'Vui lòng nhập số tiền lớn hơn 0 ₫.';
      if (inline) return { ok: false, field: 'amount', message: msg };
      set({
        validationPopup: {
          title: 'Số tiền không hợp lệ',
          message: msg,
        },
      });
      return;
    }
    const goalObj = s.goals.find((g) => g.id === s.selectedGoalId) || s.goals[0];
    if (goalObj) {
      return s.executeGoalTransaction(goalObj, s.goalActionMode, val, false, options);
    }
    return inline ? { ok: true } : undefined;
  },

  disburseCompletedGoal: async () => {
    const s = get();
    if (!s.goalCompletionPopup) return;
    const { goalId, goalName, current } = s.goalCompletionPopup;
    const found = s.goals.find((g) => g.id === goalId);
    const targetGoalId = found?.backendId || goalId;
    const token = useAuthStore.getState().token;
    if (token && !isMockToken(token)) {
      try {
        const res = await goalApi.disburse(token, targetGoalId);
        if (!res?.success) {
          set({
            validationPopup: {
              title: 'Không thể giải ngân mục tiêu',
              message: res?.message || 'Vui lòng thử lại sau.',
            },
          });
          return;
        }
        set({ goalCompletionPopup: null, activeScreen: '29_goals' });
        await get().hydrateFinanceData(token);
        const disbursedAmount = res.data?.refundAmount ?? current;
        get().triggerSuccessPopup({
          badge: 'Giải ngân thành công',
          tagLeft: '#HoànThànhMụcTiêu',
          tagRight: '#VềVíChính',
          title: `Đã giải ngân "${goalName}"`,
          amountText: `+${fmtVND(disbursedAmount)} ₫`,
          detail: 'Số dư đã được hoàn về ví ngân hàng của bạn',
        });
      } catch (err: any) {
        set({
          validationPopup: {
            title: 'Không thể giải ngân mục tiêu',
            message: err?.message || 'Giao dịch giải ngân thất bại.',
          },
        });
      }
      return;
    }
    set((state) => ({
      goals: state.goals.map((g) => (g.id === goalId ? { ...g, current: 0 } : g)),
      goalCompletionPopup: null,
      activeScreen: '29_goals',
    }));
    get().creditSavingsToVirtual(current, `Giải ngân mục tiêu: ${goalName}`);
  },

  extendCompletedGoal: async () => {
    const s = get();
    if (!s.goalCompletionPopup) return;
    const { goalId, goalName, target } = s.goalCompletionPopup;
    const bump = Math.max(Math.round(target * 0.2), 5000000);
    const newTarget = target + bump;
    const found = s.goals.find((g) => g.id === goalId);
    const token = useAuthStore.getState().token;
    if (token && !isMockToken(token)) {
      try {
        const res = await goalApi.updateGoal(token as string, found?.backendId || goalId, {
          targetAmount: newTarget,
          status: 'active',
        });
        if (!res?.success) {
          set({
            validationPopup: {
              title: 'Không thể nâng hạn mức mục tiêu',
              message: res?.message || 'Vui lòng thử lại sau.',
            },
          });
          return;
        }
        await get().hydrateFinanceData(token);
      } catch (err: any) {
        set({
          validationPopup: {
            title: 'Không thể nâng hạn mức mục tiêu',
            message: err?.message || 'Không thể cập nhật mục tiêu trên máy chủ.',
          },
        });
        return;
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

  createGoal: async (name, target, deadline, options) => {
    const s = get();
    const inline = Boolean(options?.inlineValidation);
    const createdName = name.trim();
    const tVal = Number(target) || 0;

    if (!createdName) {
      const msg = 'Vui lòng nhập tên mục tiêu.';
      if (inline) return { ok: false, field: 'name', message: msg };
      set({
        validationPopup: {
          title: 'Thiếu tên mục tiêu',
          message: msg,
        },
      });
      return;
    }

    if (tVal <= 0) {
      const msg = 'Vui lòng nhập số tiền mục tiêu lớn hơn 0 ₫.';
      if (inline) return { ok: false, field: 'target', message: msg };
      set({
        validationPopup: {
          title: 'Số tiền mục tiêu không hợp lệ',
          message: msg,
        },
      });
      return;
    }

    const deadlineCheck = validateGoalDeadline(deadline);
    if (!deadlineCheck.valid) {
      if (inline) return { ok: false, field: 'deadline', message: deadlineCheck.message };
      set({
        validationPopup: {
          title: 'Ngày tới hạn không hợp lệ',
          message: deadlineCheck.message,
        },
      });
      return;
    }

    const token = useAuthStore.getState().token;

    if (!isMockToken(token)) {
      set({ goalsSubmitting: true });
      try {
        const targetWallet =
          s.bankWallets.find((w) => getWalletId(w) === s.selectedBankWalletId) ||
          s.bankWallets[0] ||
          s.wallets[0];
        const res = await goalApi.createGoal(token as string, {
          name: createdName,
          targetAmount: tVal,
          deadline: parseDeadlineToIso(deadline),
          icon: 'target',
          targetWalletId: targetWallet ? getWalletId(targetWallet) : s.primaryWalletId,
        });
        await get().hydrateFinanceData(token);
        const createdId = String(res.data?._id || 'all');
        set({ selectedGoalId: createdId, activeScreen: '29_goals' });
        s.triggerSuccessPopup({
          badge: 'Tạo mục tiêu mới',
          tagLeft: '#TíchLũy',
          tagRight: `#Hạn${deadline.replace('/', '')}`,
          title: `Đã tạo "${createdName}"`,
          amountText: `${fmtVND(tVal)} ₫`,
          detail: `Ngày tới hạn: ${deadline} • Đã lưu lên máy chủ`,
        });
        return inline ? { ok: true } : undefined;
      } catch (err: any) {
        const msg = err?.message || 'Vui lòng kiểm tra lại thông tin mục tiêu.';
        if (inline) return { ok: false, field: 'deadline', message: msg };
        set({
          validationPopup: {
            title: 'Không thể tạo mục tiêu',
            message: msg,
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
    return inline ? { ok: true } : undefined;
  },

  setAiStepStatus: (status) => set({ aiStepStatus: status }),

  beginImageChatMessage: (opts) => {
    if (get().aiLoading || !opts.imageUri) return null;
    const id = `u-${Date.now()}`;
    const text = (opts.text || '').trim() || 'Đọc hóa đơn';
    set((state) => ({
      messages: [
        ...state.messages,
        {
          id,
          role: 'user',
          text,
          imageUri: opts.imageUri,
          imageUploadStatus: 'optimizing',
        },
      ],
      aiLoading: true,
      aiStepStatus: 'Đang xử lý ảnh hóa đơn...',
      aiLastFailedInput: null,
    }));
    return id;
  },

  failImageChatMessage: (messageId, errorMessage) => {
    set((state) => ({
      messages: [
        ...state.messages.map((m) =>
          m.id === messageId ? { ...m, imageUploadStatus: 'error' as const } : m
        ),
        {
          id: `a-err-${Date.now() + 1}`,
          role: 'ai' as const,
          text: `⚠️ ${errorMessage}`,
        },
      ],
      aiLoading: false,
      aiStepStatus: null,
    }));
  },

  sendChatMessage: async (opts) => {
    const s = get();
    if (s.aiLoading && !opts.existingMessageId) return;
    const text = (opts.text ?? s.aiInput).trim();
    if (!text && !opts.imageBase64) return;

    const messageText = text || 'Đọc hóa đơn';
    const token = useAuthStore.getState().token || '';
    const hasImage = Boolean(opts.imageUri || opts.imageBase64);
    const targetMsgId = opts.existingMessageId || `u-${Date.now()}`;

    if (opts.existingMessageId) {
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === opts.existingMessageId
            ? {
                ...m,
                text: messageText,
                ...(opts.imageUri ? { imageUri: opts.imageUri } : {}),
                ...(hasImage ? { imageUploadStatus: 'uploading' as const } : {}),
              }
            : m
        ),
        aiLoading: true,
        aiStepStatus: opts.imageBase64 ? 'Đang tải ảnh lên Snowe...' : 'Snowe đang phân tích...',
      }));
    } else {
      const userBubble: ChatMessage = {
        id: targetMsgId,
        role: 'user',
        text: messageText,
        ...(opts.imageUri ? { imageUri: opts.imageUri } : {}),
        ...(hasImage ? { imageUploadStatus: 'uploading' as const } : {}),
      };
      set((state) => ({
        messages: [...state.messages, userBubble],
        aiInput: opts.text !== undefined ? state.aiInput : '',
        aiLoading: true,
        aiStepStatus: opts.imageBase64 ? 'Đang tải ảnh lên Snowe...' : 'Snowe đang phân tích...',
      }));
    }

    try {
      const reply = await chatApi.sendMessage(token, {
        message: messageText,
        conversationId: get().aiConversationId ?? undefined,
        ...(opts.imageBase64 ? { imageBase64: opts.imageBase64 } : {}),
        ...(opts.imageMimeType ? { imageMimeType: opts.imageMimeType } : {}),
      });

      const aiBubble: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        text: reply.reply,
        pendingAction: reply.pendingAction ?? null,
        ...(reply.pendingAction ? { actionStatus: reply.pendingAction.status || 'pending' } : {}),
      };

      set((state) => {
        const nextConvId = reply.conversationId || state.aiConversationId;
        const nextTitle = reply.title || state.aiCurrentTitle || 'Hội thoại tài chính';
        const existing = state.aiConversations || [];
        const updatedList = nextConvId
          ? [
              {
                conversationId: nextConvId,
                title: nextTitle,
                messageCount: state.messages.length + 1,
                lastMessagePreview: reply.reply.slice(0, 72),
                hasPendingAction: Boolean(reply.pendingAction),
                updatedAt: new Date().toISOString(),
              },
              ...existing.filter((c) => c.conversationId !== nextConvId),
            ]
          : existing;
        return {
          aiConversationId: nextConvId,
          aiCurrentTitle: nextTitle,
          aiConversations: updatedList,
          aiLastFailedInput: null,
          messages: [
            ...state.messages.map((m) =>
              m.id === targetMsgId && hasImage
                ? { ...m, imageUploadStatus: 'done' as const }
                : m
            ),
            aiBubble,
          ],
          aiLoading: false,
          aiStepStatus: null,
        };
      });
    } catch (err: any) {
      const errMsg = err?.message || 'Không thể kết nối Snowe AI. Vui lòng thử lại.';
      const errorBubble: ChatMessage = {
        id: `a-err-${Date.now() + 1}`,
        role: 'ai',
        text: `⚠️ ${errMsg}`,
      };
      set((state) => ({
        messages: [
          ...state.messages.map((m) =>
            m.id === targetMsgId && hasImage
              ? { ...m, imageUploadStatus: 'error' as const }
              : m
          ),
          errorBubble,
        ],
        aiLastFailedInput: {
          text: messageText,
          ...(opts.imageBase64 ? { imageBase64: opts.imageBase64 } : {}),
          ...(opts.imageMimeType ? { imageMimeType: opts.imageMimeType } : {}),
          ...(opts.imageUri ? { imageUri: opts.imageUri } : {}),
        },
        aiLoading: false,
        aiStepStatus: null,
      }));
    }
  },

  loadChatSessions: async () => {
    const token = useAuthStore.getState().token;
    if (!token || isMockToken(token)) return;
    set({ aiSessionsLoading: true });
    try {
      const list = await chatApi.listConversations(token, 30);
      set({ aiConversations: Array.isArray(list) ? list : [] });
    } catch {
      // keep existing session list if transient network error
    } finally {
      set({ aiSessionsLoading: false });
    }
  },

  selectChatSession: async (conversationId) => {
    const token = useAuthStore.getState().token;
    if (!token || isMockToken(token) || !conversationId) return;
    set({ aiLoading: true, aiStepStatus: 'Đang tải lại phiên hỏi đáp...' });
    try {
      const conv = await chatApi.getConversation(token, conversationId);
      const mapped: ChatMessage[] = (conv.messages || []).map((m, idx) => ({
        id: `hist-${idx}-${Date.now()}`,
        role: m.role === 'user' ? 'user' : 'ai',
        text: m.text,
      }));
      if (conv.pendingAction) {
        const lastAiIdx = [...mapped].reverse().findIndex((m) => m.role === 'ai');
        if (lastAiIdx !== -1) {
          const realIdx = mapped.length - 1 - lastAiIdx;
          mapped[realIdx] = {
            ...mapped[realIdx],
            pendingAction: conv.pendingAction,
            actionStatus: conv.pendingAction.status,
          };
        }
      }
      set({
        aiConversationId: conv.conversationId,
        aiCurrentTitle: conv.title || 'Hội thoại tài chính',
        aiLastFailedInput: null,
        messages: mapped.length > 0 ? mapped : [INITIAL_CHIIKAWA_MESSAGE],
        aiLoading: false,
        aiStepStatus: null,
      });
    } catch (err: any) {
      set({
        aiLoading: false,
        aiStepStatus: null,
        validationPopup: {
          title: 'Không thể mở phiên hỏi đáp',
          message: err?.message || 'Vui lòng thử lại.',
        },
      });
    }
  },

  startNewChatSession: async () => {
    set({
      aiConversationId: null,
      aiCurrentTitle: 'Phiên hỏi đáp mới',
      aiLastFailedInput: null,
      messages: [INITIAL_CHIIKAWA_MESSAGE],
      aiInput: '',
    });
  },

  renameChatSession: async (conversationId, title) => {
    const token = useAuthStore.getState().token;
    const clean = title.trim();
    if (!token || isMockToken(token) || !clean) return false;
    try {
      const updated = await chatApi.renameConversation(token, conversationId, clean);
      set((state) => ({
        aiCurrentTitle:
          state.aiConversationId === conversationId ? updated.title : state.aiCurrentTitle,
        aiConversations: state.aiConversations.map((c) =>
          c.conversationId === conversationId ? { ...c, title: updated.title } : c
        ),
      }));
      return true;
    } catch {
      return false;
    }
  },

  deleteChatSession: async (conversationId) => {
    const token = useAuthStore.getState().token;
    if (!token || isMockToken(token)) return false;
    try {
      await chatApi.deleteConversation(token, conversationId);
      set((state) => {
        const remaining = state.aiConversations.filter((c) => c.conversationId !== conversationId);
        const deletingActive = state.aiConversationId === conversationId;
        return {
          aiConversations: remaining,
          ...(deletingActive
            ? {
                aiConversationId: null,
                aiCurrentTitle: 'Phiên hỏi đáp mới',
                aiLastFailedInput: null,
                messages: [INITIAL_CHIIKAWA_MESSAGE],
              }
            : {}),
        };
      });
      return true;
    } catch {
      return false;
    }
  },

  retryLastChatMessage: async () => {
    const last = get().aiLastFailedInput;
    if (!last || get().aiLoading) return;
    set({ aiLastFailedInput: null });
    await get().sendChatMessage(last);
  },

  confirmChatAction: async (actionId) => {
    const token = useAuthStore.getState().token;
    if (!token || isMockToken(token) || !actionId) return;
    if (get().confirmingActionId) return;
    const targetMsg = get().messages.find((m) => m.pendingAction?.id === actionId);
    if (targetMsg?.actionStatus && targetMsg.actionStatus !== 'pending') return;

    set({ confirmingActionId: actionId });

    try {
      await chatApi.confirm(token, actionId);

      set((state) => ({
        messages: [
          ...state.messages.map((m) =>
            m.pendingAction?.id === actionId
              ? {
                  ...m,
                  actionStatus: 'confirmed' as const,
                  pendingAction: m.pendingAction
                    ? { ...m.pendingAction, status: 'confirmed' as const }
                    : m.pendingAction,
                }
              : m
          ),
          {
            id: `a-ok-${Date.now()}`,
            role: 'ai' as const,
            text: '✅ Đã xác nhận và cập nhật dữ liệu thành công!',
          },
        ],
      }));

      try {
        await get().hydrateFinanceData(token);
      } catch {
        // ignore refresh failure after server confirmation
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Không thể xác nhận thao tác.';
      set((state) => ({
        messages: [
          ...state.messages,
          { id: `a-err-${Date.now()}`, role: 'ai', text: `⚠️ ${errMsg}` },
        ],
      }));
    } finally {
      set({ confirmingActionId: null });
    }
  },

  cancelChatAction: async (actionId) => {
    try {
      const token = useAuthStore.getState().token;
      if (!token) throw new Error('Bạn cần đăng nhập để hủy thao tác.');
      await chatApi.cancel(token, actionId);

      set((state) => ({
        messages: state.messages.map((m) =>
          m.pendingAction?.id === actionId
            ? {
                ...m,
                actionStatus: 'cancelled',
                pendingAction: m.pendingAction
                  ? { ...m.pendingAction, status: 'cancelled' }
                  : m.pendingAction,
              }
            : m
        ),
      }));
    } catch (err: any) {
      const errMsg = err?.message || 'Không thể hủy thao tác.';
      set((state) => ({
        messages: [
          ...state.messages,
          { id: `a-err-${Date.now()}`, role: 'ai', text: `⚠️ ${errMsg}` },
        ],
      }));
    }
  },

  askAI: (preset) => {
    const s = get();
    const text = (preset ?? s.aiInput).trim();
    if (!text) return;

    const token = useAuthStore.getState().token;
    if (token && !isMockToken(token)) {
      if (!preset) {
        set({ aiInput: '' });
      }
      return s.sendChatMessage({ text });
    }

    const now = new Date();
    const curMonthLabel = `tháng ${now.getMonth() + 1}/${now.getFullYear()}`;
    const totalSpent = s.budgets.reduce((sum, b) => sum + (b.spent || 0), 0);
    const totalLimit = s.budgets.reduce((sum, b) => sum + (b.limit || 0), 0);
    const topBudget = [...s.budgets].sort((a, b) => (b.spent || 0) - (a.spent || 0))[0];

    const userBubble: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    let reply: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'ai',
      text: `Hiện bạn có ${fmtVND(s.virtualBalance)} ₫ trong ${
        s.bankWallets.length || 1
      } Ví ngân hàng và ${fmtVND(s.cashBalance)} ₫ trong Sổ tiền mặt. Tổng chi ${curMonthLabel} đang ở mức ${fmtVND(totalSpent)} ₫.`,
    };

    if (text.includes('Báo cáo')) {
      reply = {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        text: topBudget
          ? `Tổng chi ${curMonthLabel} là ${fmtVND(totalSpent)} ₫. Danh mục chi nhiều nhất là "${topBudget.name}" (${fmtVND(topBudget.spent)} ₫).`
          : `Trong ${curMonthLabel} bạn chưa phát sinh khoản chi tiêu nào.`,
        highlight: {
          label: `Tổng tài sản hiện có`,
          value: ((s.virtualBalance + s.cashBalance) / 1_000_000).toFixed(2),
          unit: 'M ₫',
          sub: `Ngân hàng ${fmtVND(s.virtualBalance)} ₫ • Tiền mặt ${fmtVND(s.cashBalance)} ₫`,
        },
      };
    } else if (text.includes('Tiết kiệm') || text.includes('Ngân sách')) {
      reply = {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        text:
          totalLimit > 0
            ? `Bạn đã sử dụng ${fmtVND(totalSpent)} / ${fmtVND(totalLimit)} ₫ (${Math.round(
                (totalSpent / totalLimit) * 100
              )}%) tổng hạn mức ngân sách ${curMonthLabel}.`
            : `Bạn chưa đặt hạn mức ngân sách cho ${curMonthLabel}. Hãy vào mục Ngân sách để thêm hạn mức chi tiêu nhé!`,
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
    const token = useAuthStore.getState().token;
    const query = s.newContactStk.trim();
    const normalized = query.replace(/\s+/g, '');

    if (!query) {
      set({
        verifiedNewContact: null,
        newContactStkError: 'Vui lòng nhập STK, SĐT, Email hoặc Username cần kiểm tra.',
      });
      return;
    }
    if (normalized && normalized === customStk.replace(/\s+/g, '')) {
      set({
        verifiedNewContact: null,
        newContactStkError: 'Không thể thêm chính tài khoản của bạn.',
      });
      return;
    }
    const dup = s.quickContacts.find(
      (c) => c.handle.replace(/\s+/g, '').toLowerCase() === normalized.toLowerCase()
    );
    if (dup) {
      set({
        verifiedNewContact: null,
        newContactStkError: `Tài khoản này đã được lưu với tên "${dup.name}".`,
      });
      return;
    }

    if (!token) {
      const resolvedOwner = KNOWN_STK_DIRECTORY[normalized] || 'Chủ TK FinanceFlow';
      set((state) => ({
        verifiedNewContact: { ownerName: resolvedOwner, stk: query },
        newContactName: !state.newContactName.trim() ? resolvedOwner : state.newContactName,
        newContactStkError: '',
  newContactNameError: '',
  editTxModalId: null,
      }));
      return;
    }

    return (async () => {
      const lookupKey = /^\d+$/.test(normalized) ? normalized : query;
      const res = await p2pApi.lookupRecipient(token, lookupKey);
      const rec = res.data || res.recipient;
      if (res.success && rec) {
        const bankWallets = Array.isArray(rec.bankWallets) ? rec.bankWallets : [];
        const resolvedAccountNumber =
          rec.accountNumber ||
          bankWallets.find((w) => w?.accountNumber)?.accountNumber ||
          '';
        const fallbackHandle = !Array.isArray(rec.bankWallets)
          ? rec.phone || rec.username || ''
          : '';
        const finalStk = resolvedAccountNumber || fallbackHandle;
        if (!finalStk) {
          set({
            verifiedNewContact: null,
            newContactStkError: 'Không tìm thấy người nhận phù hợp',
          });
          return;
        }
        const ownerName = rec.nickname || rec.username || 'Người dùng FinanceFlow';
        set((state) => ({
          verifiedNewContact: {
            recipientId: String(rec.id || rec._id || ''),
            ownerName,
            stk: finalStk,
          },
          newContactName: !state.newContactName.trim() ? ownerName : state.newContactName,
          newContactStkError: '',
  newContactNameError: '',
  editTxModalId: null,
        }));
      } else {
        set({
          verifiedNewContact: null,
          newContactStkError: 'Không tìm thấy người nhận phù hợp',
        });
      }
    })();
  },

  createQuickContact: () => {
    const s = get();
    const cleanName = s.newContactName.trim();
    const cleanStk = (s.verifiedNewContact?.stk || s.newContactStk).trim();
    const cleanTag = s.newContactTag.trim() || 'Bạn bè';
    if (!s.verifiedNewContact || !cleanName) {
      set({
        newContactStkError: !s.verifiedNewContact
          ? 'Vui lòng bấm "Kiểm tra" để xác nhận tài khoản tồn tại trước khi thêm.'
          : '',
        newContactNameError: !cleanName
          ? 'Vui lòng nhập tên gợi nhớ của người muốn chuyển nhanh.'
          : '',
      });
      return;
    }

    const nextContacts: QuickContact[] = [
      {
        id: `c-${Date.now()}`,
        name: cleanName,
        initials: getInitials(cleanName),
        handle: cleanStk,
        tag: cleanTag,
      },
      ...s.quickContacts,
    ];

    set({
      quickContacts: nextContacts,
      showAddContactModal: false,
      newContactName: '',
      newContactStk: '',
      newContactTag: 'Bạn bè',
      verifiedNewContact: null,
      newContactStkError: '',
      newContactNameError: '',
    });
    void saveContactsToStorage(nextContacts);

    get().triggerSuccessPopup({
      badge: 'Thêm chuyển nhanh',
      tagLeft: '#ChuyểnNhanh',
      tagRight: `#${cleanTag.replace(/\s+/g, '')}`,
      title: `Đã thêm "${cleanName}"`,
      detail: `${cleanStk} • Đã hiển thị ở mục Chuyển nhanh`,
    });
  },

  deleteContextTarget: (target) => {
    set({ contextMenuItem: null });
    const executeDelete = () => {
      const s = get();
      const token = useAuthStore.getState().token;

      if (target.kind === 'contact') {
        const next = s.quickContacts.filter((c) => c.id !== target.id);
        set({ quickContacts: next });
        void saveContactsToStorage(next);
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
        if (!isMockToken(token)) {
          const goalBackendId = removedGoal?.backendId || target.id;
          void (async () => {
            try {
              await goalApi.cancelGoal(token as string, goalBackendId);
              await goalApi.remove(token as string, goalBackendId).catch(() => {});
            } catch {
              // ignore backend delete error if already removed
            } finally {
              await get().hydrateFinanceData(token);
            }
          })();
        } else if (refundAmount > 0) {
          get().creditSavingsToVirtual(refundAmount, `Hoàn tiền hủy quỹ: ${target.title}`);
        }
        set((state) => ({
          goals: state.goals.filter((g) => g.id !== target.id),
          selectedGoalId: state.selectedGoalId === target.id ? 'all' : state.selectedGoalId,
        }));
        get().triggerSuccessPopup({
          badge: 'Đã hủy mục tiêu',
          tagLeft: '#TíchLũy',
          tagRight: refundAmount > 0 ? '#HoànTiền100%' : '#HoànTất',
          title: `Đã hủy "${target.title}"`,
          amountText: refundAmount > 0 ? `+${fmtVND(refundAmount)} ₫` : '',
          detail:
            refundAmount > 0
              ? `Đã hoàn trả 100% (${fmtVND(refundAmount)} ₫) về ví của bạn`
              : 'Mục tiêu đã được đóng',
        });
        return;
      }

      if (target.kind === 'budget') {
        const found = s.budgets.find((b) => b.id === target.id);
        set((state) => ({
          budgets: state.budgets.filter((b) => b.id !== target.id),
        }));
        if (token) {
          void (async () => {
            if (found?.budgetBackendId) {
              await budgetApi.deleteBudget(token, found.budgetBackendId);
            }
            if (found?.backendId && !found.isDefault) {
              await categoriesApi.remove(token, found.backendId, 'other');
            }
            await get().syncBudgetsByMonth(token, get().homeBudgetMonth);
          })();
        }
      } else {
        if (token && !isMockToken(token)) {
          const prevTransactions = get().transactions;
          void (async () => {
            try {
              const res = await transactionApi.deleteTransaction(token, target.id);
              if (!res || !res.success) {
                set({
                  transactions: prevTransactions,
                  validationPopup: {
                    title: 'Không thể xóa giao dịch',
                    message:
                      res?.message ||
                      'Không thể xóa giao dịch này (ví dụ số dư ví không đủ để hoàn tác).',
                  },
                });
                return;
              }
              set((state) => ({
                transactions: state.transactions.filter((tx) => tx.id !== target.id),
              }));
              await get().hydrateFinanceData(token);
              get().triggerSuccessPopup({
                badge: 'Đã xóa mục',
                tagLeft: '#QuảnLý',
                tagRight: '#ĐồngBộ',
                title: `Đã xóa "${target.title}"`,
                detail: 'Số dư ví và biểu đồ đã được đồng bộ lại',
              });
            } catch {
              set({
                transactions: prevTransactions,
                validationPopup: {
                  title: 'Không thể xóa giao dịch',
                  message: 'Mất kết nối máy chủ khi xóa giao dịch. Vui lòng thử lại.',
                },
              });
            }
          })();
          return;
        }
        set((state) => ({
          transactions: state.transactions.filter((tx) => tx.id !== target.id),
        }));
      }

      get().triggerSuccessPopup({
        badge: 'Đã xóa mục',
        tagLeft: '#QuảnLý',
        tagRight: '#ĐồngBộ',
        title: `Đã xóa "${target.title}"`,
        detail: 'Số dư ví và biểu đồ đã được đồng bộ lại',
      });
    };

    const refundInfo =
      target.kind === 'goal' && target.amount > 0
        ? ` Số tiền ${fmtVND(target.amount)} ₫ đã tích lũy sẽ được hoàn 100% về ví.`
        : '';

    set({
      textConfirmModal: {
        title:
          target.kind === 'notif'
            ? 'Xóa thông báo này?'
            : target.kind === 'contact'
            ? 'Xóa người chuyển nhanh?'
            : target.kind === 'goal'
            ? 'Xác nhận hủy mục tiêu?'
            : target.kind === 'budget'
            ? 'Xác nhận xóa ngân sách?'
            : 'Xác nhận xóa giao dịch?',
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
      totalRefund > 0 ? ` Tổng ${fmtVND(totalRefund)} ₫ đã tích lũy sẽ được hoàn 100% về ví.` : '';

    set({
      textConfirmModal: {
        title: `Xóa ${count} mục đã chọn?`,
        message: `Bạn có chắc chắn muốn xóa ${count} mục đang chọn không?${refundInfo}`,
        confirmLabel: 'Xóa tất cả',
        isDestructive: true,
        onConfirm: () => {
          const state = get();
          const token = useAuthStore.getState().token;
          const ids = [...state.selectedItemIds];
          set({ textConfirmModal: null });

          if (kind === 'contact') {
            const next = state.quickContacts.filter((c) => !ids.includes(c.id));
            set({ quickContacts: next, selectedItemIds: [], multiSelectMode: false });
            void saveContactsToStorage(next);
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
            return;
          }

          if (kind === 'goal') {
            set({
              goals: state.goals.filter((g) => !ids.includes(g.id)),
              selectedGoalId: ids.includes(state.selectedGoalId) ? 'all' : state.selectedGoalId,
              selectedItemIds: [],
              multiSelectMode: false,
            });
            if (!isMockToken(token)) {
              void Promise.all(
                ids.map(async (id) => {
                  const g = state.goals.find((item) => item.id === id);
                  const bId = g?.backendId || id;
                  await goalApi.cancelGoal(token as string, bId).catch(() => {});
                  await goalApi.remove(token as string, bId).catch(() => {});
                })
              ).then(() => get().hydrateFinanceData(token));
            } else if (totalRefund > 0) {
              get().creditSavingsToVirtual(totalRefund, `Hoàn tiền hủy ${count} quỹ`);
            }
            return;
          }

          if (kind === 'budget') {
            const toDelete = state.budgets.filter((b) => ids.includes(b.id));
            set({
              budgets: state.budgets.filter((b) => !ids.includes(b.id)),
              selectedItemIds: [],
              multiSelectMode: false,
            });
            if (token) {
              void Promise.all(
                toDelete.map(async (b) => {
                  if (b.budgetBackendId) await budgetApi.deleteBudget(token, b.budgetBackendId);
                  if (b.backendId && !b.isDefault) {
                    await categoriesApi.remove(token, b.backendId, 'other');
                  }
                })
              ).then(() => get().syncBudgetsByMonth(token, get().homeBudgetMonth));
            }
          } else {
            if (token && !isMockToken(token)) {
              const prevTransactions = state.transactions;
              void (async () => {
                const results = await Promise.all(
                  ids.map(async (id) => ({
                    id,
                    res: await transactionApi.deleteTransaction(token, id),
                  }))
                );
                const deletedIds = new Set(
                  results.filter((r) => r.res && r.res.success).map((r) => r.id)
                );
                const failed = results.filter((r) => !r.res || !r.res.success);

                if (deletedIds.size > 0) {
                  set({
                    transactions: prevTransactions.filter((tx) => !deletedIds.has(tx.id)),
                    selectedItemIds: [],
                    multiSelectMode: false,
                  });
                  await get().hydrateFinanceData(token);
                } else {
                  set({
                    transactions: prevTransactions,
                    selectedItemIds: [],
                    multiSelectMode: false,
                  });
                }

                if (failed.length > 0) {
                  set({
                    validationPopup: {
                      title: 'Một số giao dịch không thể xóa',
                      message:
                        failed[0].res?.message ||
                        `Có ${failed.length}/${ids.length} giao dịch không thể xóa (P2P, mục tiêu hoặc số dư không đủ hoàn tác).`,
                    },
                  });
                } else {
                  get().triggerSuccessPopup({
                    badge: 'Xóa hàng loạt',
                    tagLeft: `#ĐãChọn${deletedIds.size}Mục`,
                    tagRight: '#ĐồngBộ',
                    title: `Đã xóa ${deletedIds.size} mục đã chọn`,
                    detail: 'Dữ liệu đã được đồng bộ với máy chủ',
                  });
                }
              })();
              return;
            }
            set({
              transactions: state.transactions.filter((tx) => !ids.includes(tx.id)),
              selectedItemIds: [],
              multiSelectMode: false,
            });
          }

          get().triggerSuccessPopup({
            badge: 'Xóa hàng loạt',
            tagLeft: `#ĐãChọn${count}Mục`,
            tagRight: '#ĐồngBộ',
            title: `Đã xóa ${count} mục đã chọn`,
            detail: 'Dữ liệu đã được đồng bộ với máy chủ',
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
          const token = useAuthStore.getState().token;

          if (snapshot.kind === 'contact') {
            const cleanStk = (snapshot.stk || '').trim();
            const cleanTag = (snapshot.tag || '').trim() || 'Bạn bè';
            const initials = getInitials(cleanTitle);
            const next = state.quickContacts.map((c) =>
              c.id === snapshot.id
                ? { ...c, name: cleanTitle, initials, handle: cleanStk, tag: cleanTag }
                : c
            );
            set({ quickContacts: next });
            void saveContactsToStorage(next);
            return;
          }

          if (snapshot.kind === 'goal') {
            const cleanDeadline = (snapshot.deadline || '').trim() || '12/2027';
            const targetGoal = state.goals.find((g) => g.id === snapshot.id);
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
            if (!isMockToken(token)) {
              void goalApi
                .updateGoal(token as string, targetGoal?.backendId || snapshot.id, {
                  name: cleanTitle,
                  targetAmount: cleanAmount || targetGoal?.target,
                  deadline: parseDeadlineToIso(cleanDeadline),
                })
                .then(() => get().hydrateFinanceData(token))
                .catch(() => {});
            }
            return;
          }

          if (snapshot.kind === 'budget') {
            const targetBudget = state.budgets.find((b) => b.id === snapshot.id);
            set({
              budgets: state.budgets.map((b) =>
                b.id === snapshot.id
                  ? { ...b, name: cleanTitle, limit: cleanAmount || b.limit }
                  : b
              ),
            });
            if (token && targetBudget) {
              void (async () => {
                if (targetBudget.backendId && !targetBudget.isDefault) {
                  await categoriesApi.update(token, targetBudget.backendId, { name: cleanTitle });
                }
                if (targetBudget.budgetBackendId && cleanAmount > 0) {
                  await budgetApi.updateBudget(token, targetBudget.budgetBackendId, {
                    limitAmount: cleanAmount,
                  });
                } else if (cleanAmount > 0) {
                  await budgetApi.createBudget(token, {
                    categoryId: targetBudget.backendId,
                    categoryName: cleanTitle,
                    limitAmount: cleanAmount,
                    month: state.homeBudgetMonth,
                    upsert: true,
                  });
                }
                await get().syncBudgetsByMonth(token, state.homeBudgetMonth);
              })();
            }
          } else {
            set({
              transactions: state.transactions.map((tx) =>
                tx.id === snapshot.id
                  ? {
                      ...tx,
                      title: cleanTitle,
                      amount: tx.amount < 0 ? -cleanAmount : cleanAmount,
                    }
                  : tx
              ),
            });
            if (token && cleanAmount > 0) {
              void transactionApi
                .updateTransaction(token, snapshot.id, {
                  amount: cleanAmount,
                  note: cleanTitle,
                })
                .then(() => get().hydrateFinanceData(token));
            }
          }

          get().triggerSuccessPopup({
            badge: 'Cập nhật thành công',
            tagLeft: '#ChỉnhSửa',
            tagRight: '#ĐồngBộ',
            title: `Đã cập nhật "${cleanTitle}"`,
            amountText: `${fmtVND(cleanAmount)} ₫`,
            detail: 'Thay đổi đã được lưu lên máy chủ',
          });
        },
      },
    });
  },
}));

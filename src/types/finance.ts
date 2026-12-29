import type { LucideIcon } from 'lucide-react-native';
import type { ChatAction } from '../api/chat';

export type ScreenId =
  | '01_welcome'
  | '02_login'
  | '03_register'
  | '04_setup'
  | '05_home'
  | '05b_contacts'
  | '05c_tx_history'
  | '05d_global_search'
  | '06_budget_form'
  | '07_budget_confirm'
  | '08_qr_scan'
  | '09_qr_amount'
  | '10_qr_confirm'
  | '11_qr_otp'
  | '12_transfer'
  | '13_transfer_confirm'
  | '13b_transfer_otp'
  | '14_transfer_success'
  | '16_cash_out'
  | '17_analytics'
  | '18_rank_expense'
  | '19_rank_category'
  | '20_budget_limits'
  | '21_category_detail'
  | '22_profile'
  | '23_profile_edit'
  | '24_goal_add'
  | '25_ai'
  | '26_popup_goal'
  | '27_popup_budget'
  | '28_popup_balance'
  | '29_goals'
  | '30_goal_detail';

export type IconKey =
  | 'coffee'
  | 'bag'
  | 'car'
  | 'receipt'
  | 'utensils'
  | 'game'
  | 'health'
  | 'gift'
  | 'edu'
  | 'plane'
  | 'banknote'
  | 'send'
  | 'shield'
  | 'laptop'
  | 'target'
  | 'wallet'
  | 'user'
  | 'home'
  | 'zap'
  | 'shirt'
  | 'baby'
  | 'paw'
  | 'piggy'
  | 'briefcase'
  | 'trending'
  | 'store'
  | 'coins'
  | 'tag'
  | 'more';

export type AnalyticsPeriod = '24H' | '1W' | '1M' | '3M' | '1Y' | 'All';
export type ReportMode = 'spending' | 'wealth';

export interface QuickContact {
  id: string;
  name: string;
  initials: string;
  handle: string;
  tag: string;
}

export interface ExpenseCategoryOption {
  id: string;
  backendId?: string;
  name: string;
  color: string;
  iconKey: IconKey;
  isDefault: boolean;
}

export interface BudgetItem {
  id: string;
  backendId?: string;
  budgetBackendId?: string;
  isDefault?: boolean;
  name: string;
  spent: number;
  limit: number;
  color: string;
  iconKey: IconKey;
  txCount: number;
}

export interface TransactionItem {
  id: string;
  title: string;
  source: string;
  category: string;
  categoryId?: string | null;
  time: string;
  rawDate?: string;
  walletId?: string;
  walletKind?: 'cash' | 'bank' | 'savings';
  backendType?: string;
  backendSource?: string;
  amount: number;
  unit: string;
  iconKey: IconKey;
  group: string;
  receiptImageUrl?: string | null;
}

export interface GoalHistoryItem {
  id: string;
  type: string;
  source: string;
  time: string;
  amount: number;
}

export interface GoalItem {
  id: string;
  backendId?: string;
  status?: 'active' | 'completed' | 'cancelled' | 'expired';
  targetWalletId?: string | null;
  name: string;
  current: number;
  target: number;
  deadline: string;
  iconKey: IconKey;
  history: GoalHistoryItem[];
}

export interface PeriodExpenseItem {
  id: string;
  title: string;
  meta: string;
  amount: number;
  iconKey: IconKey;
}

export interface DailyAnalyticsSeries {
  labels: string[];
  dayNumbers: number[];
  inflow: number[];
  outflow: number[];
  wealth: number[];
  avgInflowVnd: number;
  avgOutflowVnd: number;
  avgNetVnd: number;
  avgWealthVnd: number;
  daysCount: number;
}

export interface PeriodAnalyticsMeta {
  label: string;
  multiplier: number;
  cryptoSpent: string;
  cashSpent: string;
  deltaText: string;
  planPct: string;
  inflow: number[];
  outflow: number[];
  wealth: number[];
  labels: string[];
  /** Chuỗi thu/chi/tài sản ròng theo từng ngày trong tháng (1..28/29/30/31) */
  dailyInflow?: number[];
  dailyOutflow?: number[];
  dailyWealth?: number[];
  /** Nhãn ngày trong tháng ('1', '2', ..., '31') */
  dailyLabels?: string[];
  /** Chỉ số ngày mặc định được căn giữa (0-based) */
  defaultDailyIdx?: number;
  expenses: PeriodExpenseItem[];
  periodBudgets?: BudgetItem[];
  daily?: DailyAnalyticsSeries;
}

export interface CategoryExpenseItem {
  id: string;
  title: string;
  source: string;
  time: string;
  amount: number;
  unit: string;
  iconKey: IconKey;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  imageUri?: string;
  imageUploadStatus?: 'optimizing' | 'uploading' | 'done' | 'error';
  pendingAction?: ChatAction | null;
  actionStatus?: ChatAction['status'];
  highlight?: {
    label: string;
    value: string;
    unit: string;
    sub: string;
  };
}

export interface RecipientBankOption {
  id: string;
  name: string;
  bankName?: string | null;
}

export interface VerifiedRecipient {
  id?: string;
  username?: string;
  phone?: string;
  name: string;
  stk: string;
  tag: string;
  bankWallets?: RecipientBankOption[];
}

export interface VerifiedNewContact {
  recipientId?: string;
  ownerName: string;
  stk: string;
}

export interface ValidationPopupData {
  title: string;
  message: string;
}

export interface SuccessPopupData {
  id: number;
  badge: string;
  tagLeft: string;
  tagRight: string;
  title: string;
  amountText?: string;
  detail?: string;
  actionLabel?: string;
  onAction?: (() => void) | null;
}

export interface GoalCompletionPopupData {
  goalId: string;
  goalName: string;
  current: number;
  target: number;
}

export interface GoalWithdrawConfirmData {
  goalId: string;
  goalName: string;
  amount: number;
  current: number;
  target: number;
}

export type ContextItemKind = 'budget' | 'expense' | 'goal' | 'contact' | 'notif';

export interface ContextMenuItemData {
  id: string;
  kind: ContextItemKind;
  title: string;
  subtitle: string;
  amount: number;
  limitAmount?: number;
  stk?: string;
  tag?: string;
  deadline?: string;
  isNegative?: boolean;
  isProtected?: boolean;
  iconKey: IconKey;
  iconBg: string;
  iconColor: string;
}

export interface EditingListItemData {
  id: string;
  kind: ContextItemKind;
  title: string;
  stk?: string;
  tag?: string;
  deadline?: string;
  amount: string;
}

export interface TextConfirmModalData {
  title: string;
  message: string;
  confirmLabel: string;
  isDestructive: boolean;
  onConfirm: () => void;
}

export interface NotificationFeedItem {
  id: string;
  kind: 'limit' | 'balance';
  severity?: 'danger' | 'warning';
  isPositive?: boolean;
  title?: string;
  amountText?: string;
  note: string;
  time: string;
  targetScreen: ScreenId;
}

export interface IconPoolEntry {
  id: IconKey;
  label: string;
  icon: LucideIcon;
}

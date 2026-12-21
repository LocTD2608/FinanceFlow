import type {
  AnalyticsPeriod,
  BudgetItem,
  CategoryExpenseItem,
  ExpenseCategoryOption,
  GoalItem,
  PeriodAnalyticsMeta,
  QuickContact,
  ScreenId,
  TransactionItem,
} from '../types/finance';

export const DEFAULT_EXPENSE_CATEGORIES: ExpenseCategoryOption[] = [
  { id: 'def-an-uong', name: 'Ăn uống', color: '#F97316', iconKey: 'utensils', isDefault: true },
  { id: 'def-di-lai', name: 'Đi lại', color: '#3B82F6', iconKey: 'car', isDefault: true },
  { id: 'def-mua-sam', name: 'Mua sắm', color: '#EC4899', iconKey: 'bag', isDefault: true },
  { id: 'def-giai-tri', name: 'Giải trí', color: '#8B5CF6', iconKey: 'game', isDefault: true },
  { id: 'def-hoa-don', name: 'Hóa đơn & Tiện ích', color: '#EAB308', iconKey: 'zap', isDefault: true },
  { id: 'def-suc-khoe', name: 'Sức khỏe & Y tế', color: '#EF4444', iconKey: 'health', isDefault: true },
  { id: 'def-giao-duc', name: 'Giáo dục', color: '#06B6D4', iconKey: 'edu', isDefault: true },
  { id: 'def-nha-o', name: 'Nhà ở', color: '#10B981', iconKey: 'home', isDefault: true },
  { id: 'def-du-lich', name: 'Du lịch', color: '#6366F1', iconKey: 'plane', isDefault: true },
  { id: 'def-thoi-trang', name: 'Thời trang', color: '#F43F5E', iconKey: 'shirt', isDefault: true },
  { id: 'def-gia-dinh', name: 'Gia đình & Con cái', color: '#FB923C', iconKey: 'baby', isDefault: true },
  { id: 'def-thu-cung', name: 'Thú cưng', color: '#A78BFA', iconKey: 'paw', isDefault: true },
  { id: 'def-tiet-kiem', name: 'Tiết kiệm', color: '#10B981', iconKey: 'piggy', isDefault: true },
  { id: 'def-khac', name: 'Khác (Chi)', color: '#6B7280', iconKey: 'more', isDefault: true },
];

export const QUICK_CONTACTS: QuickContact[] = [
  { id: 'c1', name: 'LocTD', initials: 'LT', handle: '8888 1122', tag: 'Bạn thân' },
  { id: 'c2', name: 'Minh Anh', initials: 'MA', handle: '6688 9900', tag: 'Gia đình' },
  { id: 'c3', name: 'Tuấn Kiệt', initials: 'TK', handle: '9911 2233', tag: 'Đồng nghiệp' },
  { id: 'c4', name: 'Khánh Vy', initials: 'KV', handle: '7744 5566', tag: 'Tiền nhà' },
  { id: 'c5', name: 'Hoàng Nam', initials: 'HN', handle: '3322 8899', tag: 'Chia hóa đơn' },
];

export const INITIAL_BUDGETS: BudgetItem[] = [
  {
    id: 'b1',
    name: 'Ăn uống',
    spent: 2300000,
    limit: 2500000,
    color: '#6E4B8E',
    iconKey: 'coffee',
    txCount: 18,
    isDefault: true,
  },
  {
    id: 'b2',
    name: 'Mua sắm',
    spent: 1150000,
    limit: 1800000,
    color: '#9573B8',
    iconKey: 'bag',
    txCount: 7,
    isDefault: true,
  },
  {
    id: 'b3',
    name: 'Di chuyển',
    spent: 680000,
    limit: 1000000,
    color: '#B8A2D4',
    iconKey: 'car',
    txCount: 12,
    isDefault: true,
  },
  {
    id: 'b4',
    name: 'Hóa đơn',
    spent: 470000,
    limit: 700000,
    color: '#D8CCE8',
    iconKey: 'receipt',
    txCount: 4,
    isDefault: true,
  },
];

export const HOME_BUDGET_MONTHS = [
  { id: 'T11', label: 'Tháng 11', shortLabel: 'T11', factors: [1, 1, 1, 1] },
  { id: 'T10', label: 'Tháng 10', shortLabel: 'T10', factors: [0.92, 1.15, 0.85, 1.0] },
  { id: 'T09', label: 'Tháng 09', shortLabel: 'T09', factors: [0.84, 0.78, 0.95, 0.92] },
  { id: 'T08', label: 'Tháng 08', shortLabel: 'T08', factors: [1.05, 0.9, 0.8, 1.0] },
];

export const INITIAL_TX: TransactionItem[] = [
  {
    id: 'tx-1',
    title: 'Highlands Coffee',
    source: 'Tiền mặt',
    category: 'Ăn uống',
    time: 'Hôm nay • 14:20',
    amount: -85000,
    unit: '₫',
    iconKey: 'coffee',
    group: 'Hôm nay',
  },
  {
    id: 'tx-2',
    title: 'ShopeePay Mall',
    source: 'Ví tiền ảo',
    category: 'Mua sắm',
    time: 'Hôm nay • 11:05',
    amount: -738000,
    unit: '₫',
    iconKey: 'bag',
    group: 'Hôm nay',
  },
  {
    id: 'tx-3',
    title: 'Lương dự án Freelance',
    source: 'Ví tiền ảo',
    category: 'Thu nhập',
    time: 'Hôm qua • 09:30',
    amount: 11466000,
    unit: '₫',
    iconKey: 'banknote',
    group: 'Hôm qua',
  },
  {
    id: 'tx-4',
    title: 'GrabCar đi làm',
    source: 'Tiền mặt',
    category: 'Di chuyển',
    time: 'Hôm qua • 08:15',
    amount: -64000,
    unit: '₫',
    iconKey: 'car',
    group: 'Hôm qua',
  },
  {
    id: 'tx-5',
    title: 'Hóa đơn Internet & Điện',
    source: 'Tiền mặt',
    category: 'Hóa đơn',
    time: '27/11 • 19:40',
    amount: -470000,
    unit: '₫',
    iconKey: 'receipt',
    group: 'Tuần này',
  },
];

export const INITIAL_GOALS: GoalItem[] = [
  {
    id: 'g1',
    name: 'Quỹ khẩn cấp 6 tháng',
    current: 42500000,
    target: 50000000,
    deadline: '06/2027',
    iconKey: 'shield',
    history: [
      { id: 'gh-1', type: 'Nạp tiền', source: 'Ví tiền ảo (-2.500.000 ₫)', time: '25/11', amount: 2500000 },
      { id: 'gh-2', type: 'Nạp tiền', source: 'Ví tiền ảo (-5.000.000 ₫)', time: '10/11', amount: 5000000 },
    ],
  },
  {
    id: 'g2',
    name: 'MacBook Pro M4',
    current: 18200000,
    target: 45000000,
    deadline: '09/2027',
    iconKey: 'laptop',
    history: [
      { id: 'gh-3', type: 'Nạp tiền', source: 'Ví tiền ảo (-3.000.000 ₫)', time: '18/11', amount: 3000000 },
    ],
  },
  {
    id: 'g3',
    name: 'Du lịch Nhật Bản',
    current: 7000000,
    target: 35000000,
    deadline: '12/2027',
    iconKey: 'plane',
    history: [
      { id: 'gh-4', type: 'Nạp tiền', source: 'Ví tiền ảo (-2.000.000 ₫)', time: '05/11', amount: 2000000 },
    ],
  },
];

export const PERIOD_ANALYTICS_META: Record<AnalyticsPeriod, PeriodAnalyticsMeta> = {
  '24H': {
    label: '24 giờ qua',
    multiplier: 0.08,
    cryptoSpent: '738.000 ₫',
    cashSpent: '85.000 ₫',
    deltaText: '-4% hôm qua',
    planPct: '12%',
    inflow: [0.4, 0.2, 0.8, 0.5, 1.1],
    outflow: [0.2, 0.35, 0.25, 0.45, 0.82],
    wealth: [34.9, 35.1, 35.4, 35.8, 36.15],
    labels: ['08:00', '11:00', '14:00', '17:00', '20:00'],
    expenses: [
      { id: 'e1', title: 'ShopeePay Mall', meta: 'Mua sắm • 11:05', amount: 738000, iconKey: 'bag' },
      { id: 'e2', title: 'Highlands Coffee', meta: 'Ăn uống • 14:20', amount: 85000, iconKey: 'coffee' },
      { id: 'e3', title: 'GrabBike', meta: 'Di chuyển • 08:30', amount: 32000, iconKey: 'car' },
    ],
  },
  '1W': {
    label: '7 ngày qua',
    multiplier: 0.28,
    cryptoSpent: '1.120.000 ₫',
    cashSpent: '640.000 ₫',
    deltaText: '-9% tuần trước',
    planPct: '34%',
    inflow: [2.1, 0.5, 3.4, 1.2, 4.5],
    outflow: [0.8, 1.1, 0.9, 1.3, 1.76],
    wealth: [33.8, 34.4, 35.1, 35.6, 36.15],
    labels: ['T2', 'T4', 'T6', 'T7', 'CN'],
    expenses: [
      { id: 'e1', title: 'ShopeePay Mall', meta: 'Mua sắm • Ví chính', amount: 738000, iconKey: 'bag' },
      { id: 'e2', title: 'Hóa đơn Internet', meta: 'Hóa đơn • Tiền mặt', amount: 470000, iconKey: 'receipt' },
      { id: 'e3', title: 'Bún chả & Cafe', meta: 'Ăn uống • Tiền mặt', amount: 310000, iconKey: 'utensils' },
    ],
  },
  '1M': {
    label: 'Tháng 11',
    multiplier: 1,
    cryptoSpent: '1.850.000 ₫',
    cashSpent: '2.750.000 ₫',
    deltaText: '-12% tháng 10',
    planPct: '77%',
    inflow: [3.2, 4.1, 2.8, 5.4, 6.2],
    outflow: [1.1, 1.4, 0.9, 1.8, 2.3],
    wealth: [31.2, 32.5, 33.9, 35.0, 36.15],
    labels: ['01/11', '08/11', '15/11', '22/11', '29/11'],
    expenses: [
      { id: 'e1', title: 'Ăn uống & Cafe', meta: '18 giao dịch • Tiền mặt', amount: 2300000, iconKey: 'coffee' },
      { id: 'e2', title: 'ShopeePay & Thời trang', meta: '7 giao dịch • Ví chính', amount: 1150000, iconKey: 'bag' },
      { id: 'e3', title: 'Grab & Xăng xe', meta: '12 giao dịch • Tiền mặt', amount: 680000, iconKey: 'car' },
      { id: 'e4', title: 'Điện nước & Internet', meta: '4 giao dịch • Tiền mặt', amount: 470000, iconKey: 'receipt' },
    ],
  },
  '3M': {
    label: '3 tháng gần nhất',
    multiplier: 2.85,
    cryptoSpent: '5.420.000 ₫',
    cashSpent: '7.690.000 ₫',
    deltaText: '-7% quý 3',
    planPct: '74%',
    inflow: [14.2, 16.5, 15.8, 18.1, 19.4],
    outflow: [4.8, 5.1, 4.4, 4.9, 4.6],
    wealth: [26.4, 28.9, 31.2, 33.8, 36.15],
    labels: ['T07', 'T08', 'T09', 'T10', 'T11'],
    expenses: [
      { id: 'e1', title: 'Ăn uống tổng hợp', meta: '52 giao dịch • 3 tháng', amount: 6550000, iconKey: 'coffee' },
      { id: 'e2', title: 'Mua sắm trực tuyến', meta: '21 giao dịch • Ví chính', amount: 3280000, iconKey: 'bag' },
      { id: 'e3', title: 'Di chuyển & Vé máy bay', meta: '34 giao dịch • Hỗn hợp', amount: 1940000, iconKey: 'plane' },
      { id: 'e4', title: 'Hóa đơn định kỳ', meta: '12 giao dịch • Tiền mặt', amount: 1340000, iconKey: 'receipt' },
    ],
  },
  '1Y': {
    label: 'Năm 2026',
    multiplier: 11.2,
    cryptoSpent: '21.400.000 ₫',
    cashSpent: '30.120.000 ₫',
    deltaText: '-15% năm 2025',
    planPct: '72%',
    inflow: [42, 48, 51, 56, 63],
    outflow: [14.5, 13.8, 12.9, 13.4, 13.1],
    wealth: [14.0, 19.5, 25.0, 30.8, 36.15],
    labels: ['Q1', 'Q2', 'Q3', 'T10', 'T11'],
    expenses: [
      { id: 'e1', title: 'Ăn uống cả năm', meta: '210 giao dịch', amount: 25760000, iconKey: 'coffee' },
      { id: 'e2', title: 'Mua sắm & Thiết bị', meta: '64 giao dịch', amount: 12880000, iconKey: 'bag' },
      { id: 'e3', title: 'Di chuyển & Du lịch', meta: '98 giao dịch', amount: 7616000, iconKey: 'plane' },
      { id: 'e4', title: 'Hóa đơn gia đình', meta: '48 giao dịch', amount: 5264000, iconKey: 'receipt' },
    ],
  },
  All: {
    label: 'Toàn thời gian',
    multiplier: 16.5,
    cryptoSpent: '31.900.000 ₫',
    cashSpent: '44.000.000 ₫',
    deltaText: '+18% tiết kiệm',
    planPct: '69%',
    inflow: [28, 39, 52, 68, 84],
    outflow: [12, 15, 18, 19, 18.5],
    wealth: [8.5, 15.2, 22.8, 29.4, 36.15],
    labels: ['2022', '2023', '2024', '2025', '2026'],
    expenses: [
      { id: 'e1', title: 'Ăn uống tích lũy', meta: '312 giao dịch', amount: 37950000, iconKey: 'coffee' },
      { id: 'e2', title: 'Mua sắm tích lũy', meta: '95 giao dịch', amount: 18975000, iconKey: 'bag' },
      { id: 'e3', title: 'Di chuyển tích lũy', meta: '140 giao dịch', amount: 11220000, iconKey: 'car' },
      { id: 'e4', title: 'Hóa đơn tích lũy', meta: '72 giao dịch', amount: 7755000, iconKey: 'receipt' },
    ],
  },
};

export const CATEGORY_EXPENSE_ITEMS: Record<string, CategoryExpenseItem[]> = {
  b1: [
    { id: 'ce-1', title: 'Highlands Coffee', source: 'Tiền mặt', time: 'Hôm nay • 14:20', amount: 85000, unit: '₫', iconKey: 'coffee' },
    { id: 'ce-2', title: 'Cơm trưa văn phòng', source: 'Tiền mặt', time: 'Hôm qua • 12:10', amount: 65000, unit: '₫', iconKey: 'utensils' },
    { id: 'ce-3', title: 'Pizza 4P’s cuối tuần', source: 'Ví tiền ảo', time: '24/11 • 20:05', amount: 680000, unit: '₫', iconKey: 'utensils' },
  ],
  b2: [
    { id: 'ce-4', title: 'ShopeePay Mall', source: 'Ví tiền ảo', time: 'Hôm nay • 11:05', amount: 738000, unit: '₫', iconKey: 'bag' },
    { id: 'ce-5', title: 'Uniqlo Áo khoác', source: 'Tiền mặt', time: '21/11 • 17:30', amount: 412000, unit: '₫', iconKey: 'bag' },
  ],
  b3: [
    { id: 'ce-6', title: 'GrabCar đi làm', source: 'Tiền mặt', time: 'Hôm qua • 08:15', amount: 64000, unit: '₫', iconKey: 'car' },
    { id: 'ce-7', title: 'Đổ xăng & Gửi xe tháng', source: 'Tiền mặt', time: '15/11 • 18:00', amount: 350000, unit: '₫', iconKey: 'car' },
  ],
  b4: [
    { id: 'ce-8', title: 'Hóa đơn Internet & Điện', source: 'Tiền mặt', time: '27/11 • 19:40', amount: 470000, unit: '₫', iconKey: 'receipt' },
  ],
};

export const KNOWN_STK_DIRECTORY: Record<string, string> = {
  '55667788': 'Phạm Thu Hà',
  '11223344': 'Lê Minh Quân',
  '22446688': 'Trần Bảo Ngọc',
  '99887766': 'Đỗ Gia Huy',
};

export const FLOW_DIRECTORY: Array<{
  flow: string;
  screens: Array<{ id: ScreenId; code: string; label: string }>;
}> = [
  {
    flow: '1. Onboarding & Thiết lập',
    screens: [
      { id: '01_welcome', code: '01', label: 'Chào mừng' },
      { id: '02_login', code: '02', label: 'Đăng nhập' },
      { id: '03_register', code: '03', label: 'Đăng ký' },
      { id: '04_setup', code: '04', label: 'STK & Ví' },
    ],
  },
  {
    flow: '2. Trang chủ & Lịch sử',
    screens: [
      { id: '05_home', code: '05', label: 'Trang chủ' },
      { id: '05b_contacts', code: '05b', label: 'Người nhận' },
      { id: '05c_tx_history', code: '05c', label: 'Lịch sử GD' },
    ],
  },
  {
    flow: '3. Thanh toán Quét QR',
    screens: [
      { id: '08_qr_scan', code: '08', label: 'Quét QR' },
      { id: '09_qr_amount', code: '09', label: 'Nhập tiền' },
      { id: '10_qr_confirm', code: '10', label: 'Xác nhận' },
      { id: '11_qr_otp', code: '11', label: 'OTP QR' },
    ],
  },
  {
    flow: '4. Chuyển Ví tiền ảo',
    screens: [
      { id: '12_transfer', code: '12', label: 'Nhập chuyển' },
      { id: '13_transfer_confirm', code: '13', label: 'Xác nhận' },
      { id: '13b_transfer_otp', code: '13b', label: 'OTP' },
      { id: '14_transfer_success', code: '14', label: 'Biên lai' },
    ],
  },
  {
    flow: '5. Sổ tiền mặt bóp',
    screens: [
      { id: '16_cash_out', code: '16', label: '- Chi bóp' },
    ],
  },
  {
    flow: '6. Phân tích chi tiêu',
    screens: [
      { id: '17_analytics', code: '17', label: 'Tổng quan' },
      { id: '18_rank_expense', code: '18', label: 'Khoản chi' },
      { id: '19_rank_category', code: '19', label: 'Danh mục' },
      { id: '20_budget_limits', code: '20', label: 'Hạn mức' },
      { id: '21_category_detail', code: '21', label: 'Chi tiết DM' },
    ],
  },
  {
    flow: '7 & 8. Ngân sách & Tích lũy',
    screens: [
      { id: '06_budget_form', code: '06', label: 'Thêm DM' },
      { id: '07_budget_confirm', code: '07', label: 'Xác nhận DM' },
      { id: '29_goals', code: '29', label: 'Tích lũy' },
      { id: '24_goal_add', code: '24', label: '+ Mục tiêu' },
      { id: '30_goal_detail', code: '30', label: 'Nạp/Rút quỹ' },
    ],
  },
  {
    flow: '9 & 10. Hồ sơ & Trợ lý AI',
    screens: [
      { id: '22_profile', code: '22', label: 'Hồ sơ' },
      { id: '23_profile_edit', code: '23', label: 'Sửa hồ sơ' },
      { id: '25_ai', code: '25', label: 'Chiikawa AI' },
    ],
  },
  {
    flow: '11. Tìm kiếm & Thông báo',
    screens: [
      { id: '05d_global_search', code: '05d', label: 'Tìm kiếm' },
      { id: '28_popup_balance', code: '28', label: 'Thông báo' },
    ],
  },
];

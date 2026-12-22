import { Platform, TurboModuleRegistry } from 'react-native';
import { budgetApi } from '../../src/api/budget';
import { categoriesApi } from '../../src/api/categories';
import { dashboardApi } from '../../src/api/dashboard';
import { isProtectedTransaction } from '../../src/components/TransactionDetailModal';
import { handleSelectSearchTransaction } from '../../src/screens/dashboard/GlobalSearchScreen';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import {
  computeMonthAnalytics,
  normalizeExpenseCategoryDisplayName,
  normalizeExpenseCategoryKey,
} from '../../src/utils/analyticsBuilder';
import { copyTextToClipboard } from '../../src/utils/clipboard';
import { extractQrPngBase64, shareQrCodeImage } from '../../src/utils/qrShare';
import { computeKeyboardHeight } from '../../src/utils/useKeyboardInset';

const REAL_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6InVfcmVhbCJ9.sig';

describe('Linh & Lộc Remaining TC Bug Fixes (OTA APK v1.0.0 Compatible)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({
      token: REAL_JWT,
      user: { id: 'u1', username: 'linh', email: 'linh@ff.vn', role: 'user' } as any,
      customStk: '0839236291',
    });
    useFinanceStore.setState({
      activeScreen: '05_home',
      homeBudgetMonth: '2026-12',
      budgetSubmitting: false,
      detailTxModalId: null,
      detailTxStartInEdit: false,
      editTxModalId: null,
      validationPopup: null,
      successPopup: null,
    });
  });

  describe('Home & Wallet TC-17: Global Transaction Detail Modal opening', () => {
    it('opens and closes TransactionDetailModal across screens and supports edit mode', () => {
      const store = useFinanceStore.getState();
      store.openTransactionDetail('tx_home_1');
      expect(useFinanceStore.getState().detailTxModalId).toBe('tx_home_1');
      expect(useFinanceStore.getState().detailTxStartInEdit).toBe(false);

      store.openTransactionDetail('tx_analytics_2', true);
      expect(useFinanceStore.getState().detailTxModalId).toBe('tx_analytics_2');
      expect(useFinanceStore.getState().detailTxStartInEdit).toBe(true);

      store.closeTransactionDetail();
      expect(useFinanceStore.getState().detailTxModalId).toBeNull();
      expect(useFinanceStore.getState().detailTxStartInEdit).toBe(false);
    });

    it('handleSelectSearchTransaction opens detail modal when txId is provided while preserving filter reset', () => {
      const store = useFinanceStore.getState();
      handleSelectSearchTransaction(store, 'Cà phê sáng', 'tx_search_99');

      const next = useFinanceStore.getState();
      expect(next.activeScreen).toBe('05c_tx_history');
      expect(next.txHistorySearch).toBe('Cà phê sáng');
      expect(next.detailTxModalId).toBe('tx_search_99');
    });

    it('correctly identifies protected P2P and Goal transactions', () => {
      expect(isProtectedTransaction({ backendSource: 'p2p', backendType: 'p2p_out' })).toBe(true);
      expect(isProtectedTransaction({ backendSource: 'goal', backendType: 'expense' })).toBe(true);
      expect(isProtectedTransaction({ backendSource: 'manual', backendType: 'expense' })).toBe(false);
    });
  });

  describe('Analytics & Budget TC-14: Category "Khác" vs "Chuyển khoản" isolation', () => {
    it('normalizes "Khác (Chi)" to "Khác" while keeping "Chuyển khoản" strictly isolated', () => {
      expect(normalizeExpenseCategoryKey('Khác (Chi)')).toBe('khác');
      expect(normalizeExpenseCategoryKey('Khác')).toBe('khác');
      expect(normalizeExpenseCategoryDisplayName('Khác (Chi)')).toBe('Khác');
      expect(normalizeExpenseCategoryKey('Chuyển khoản')).toBe('chuyển khoản');
    });

    it('does not leak uncategorized P2P "Chuyển khoản" spent amount onto "Khác" when Khác has 0 transactions', async () => {
      jest.spyOn(categoriesApi, 'list').mockResolvedValue({
        success: true,
        data: [
          { id: 'cat_other', name: 'Khác (Chi)', type: 'expense', color: '#64748B', icon: 'tag', isDefault: true },
          { id: 'cat_food', name: 'Ăn uống', type: 'expense', color: '#EA580C', icon: 'utensils', isDefault: true },
        ],
      });
      jest.spyOn(budgetApi, 'getBudgets').mockResolvedValue({
        success: true,
        data: [],
      });
      // Backend /dashboard/breakdown emits { categoryId: null, name: 'Khác', amount: 77202 } for p2p_out
      jest.spyOn(dashboardApi, 'getBreakdown').mockResolvedValue({
        success: true,
        data: {
          type: 'expense',
          period: 'month',
          from: '2026-12-01',
          to: '2026-12-31',
          total: 123202,
          items: [
            { rank: 1, categoryId: null, name: 'Khác', color: '#64748B', icon: 'tag', amount: 77202, transactionCount: 5, percent: 63 },
            { rank: 2, categoryId: 'cat_food', name: 'Ăn uống', color: '#EA580C', icon: 'utensils', amount: 46000, transactionCount: 2, percent: 37 },
          ],
        },
      });

      await useFinanceStore.getState().syncBudgetsByMonth(REAL_JWT, '2026-12');
      const syncedBudgets = useFinanceStore.getState().budgets;
      const otherBudget = syncedBudgets.find((b) => b.name === 'Khác');
      const transferBudget = syncedBudgets.find((b) => b.name === 'Chuyển khoản');

      expect(otherBudget?.spent ?? 0).toBe(0);
      expect(transferBudget?.spent).toBe(77202);

      // And computeMonthAnalytics with hydrated P2P transactions never double-counts 77,202
      const analytics = computeMonthAnalytics({
        transactions: [
          {
            id: 'tx_p2p_1',
            title: 'Chuyển tiền P2P',
            source: 'Ví ngân hàng',
            category: 'Chuyển khoản',
            time: '22/12/2026 • 10:00',
            rawDate: '2026-12-22T03:00:00.000Z',
            amount: -77202,
            unit: '₫',
            iconKey: 'send',
            group: 'Hôm nay',
            backendType: 'p2p_out',
          },
          {
            id: 'tx_food_1',
            title: 'Bún chả',
            source: 'Tiền mặt',
            walletKind: 'cash',
            category: 'Ăn uống',
            time: '22/12/2026 • 12:00',
            rawDate: '2026-12-22T05:00:00.000Z',
            amount: -46000,
            unit: '₫',
            iconKey: 'utensils',
            group: 'Hôm nay',
            backendType: 'expense',
          },
        ],
        budgets: [
          {
            id: 'cat_other',
            name: 'Khác',
            spent: 77202, // even if stale spent existed
            limit: 500000,
            color: '#64748B',
            iconKey: 'tag',
            txCount: 5,
          },
          ...syncedBudgets,
        ],
        currentWealth: 10000000,
        monthId: '2026-12',
        now: new Date('2026-12-22T08:00:00.000Z'),
      });

      const khacMeta = analytics.periodBudgets.find((b) => b.name === 'Khác');
      const ckMeta = analytics.periodBudgets.find((b) => b.name === 'Chuyển khoản');
      expect(khacMeta?.spent).toBe(0);
      expect(khacMeta?.txCount).toBe(0);
      expect(ckMeta?.spent).toBe(77202);
      expect(ckMeta?.txCount).toBe(1);
    });
  });

  describe('Analytics & Budget TC-18: Fast <1s commitBudget & budgetSubmitting loading state', () => {
    it('reuses cached category backendId, sets budgetSubmitting while in-flight, and navigates immediately', async () => {
      const listSpy = jest.spyOn(categoriesApi, 'list');
      let resolveCreate!: (val: any) => void;
      const createPromise = new Promise((r) => {
        resolveCreate = r;
      });
      jest.spyOn(budgetApi, 'createBudget').mockReturnValue(createPromise as any);
      jest.spyOn(budgetApi, 'getBudgets').mockResolvedValue({ success: true, data: [] });
      jest.spyOn(dashboardApi, 'getBreakdown').mockResolvedValue({
        success: true,
        data: {
          type: 'expense',
          period: 'month',
          from: '2026-12-01',
          to: '2026-12-31',
          total: 0,
          items: [],
        },
      });

      useFinanceStore.setState({
        activeScreen: '07_budget_confirm',
        draftBudgetName: 'Giải trí',
        draftBudgetLimit: '3000000',
        draftBudgetIcon: 'game',
        draftBudgetColor: '#6E4B8E',
        expenseCategories: [
          {
            id: 'cat_ent_id',
            backendId: 'cat_ent_id',
            name: 'Giải trí',
            color: '#6E4B8E',
            iconKey: 'game',
            isDefault: true,
          },
        ],
        budgets: [],
      });

      const commitTask = useFinanceStore.getState().commitBudget();
      // Immediately marks budgetSubmitting = true so "Lưu & Áp dụng ngay" becomes disabled + loading
      expect(useFinanceStore.getState().budgetSubmitting).toBe(true);
      // Skips blocking categoriesApi.list roundtrip because backendId is already cached!
      expect(listSpy).not.toHaveBeenCalled();

      resolveCreate({
        success: true,
        upserted: false,
        data: { _id: 'bdg_1', categoryId: 'cat_ent_id', limitAmount: 3000000, month: '2026-12' },
      });
      await commitTask;

      const after = useFinanceStore.getState();
      expect(after.budgetSubmitting).toBe(false);
      expect(after.activeScreen).toBe('05_home');
      expect(after.budgets.find((b) => b.name === 'Giải trí')?.limit).toBe(3000000);
      expect(after.successPopup?.title).toContain('Giải trí');
    });
  });

  describe('Profile & Security TC-02: Native Clipboard STK copy on Android APK', () => {
    it('copies STK to native TurboModule Clipboard on Android', async () => {
      const origOs = Platform.OS;
      Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
      const setStringMock = jest.fn();
      jest.spyOn(TurboModuleRegistry, 'get').mockImplementation((name: string) => {
        if (name === 'Clipboard') return { setString: setStringMock } as any;
        return null;
      });

      const ok = await copyTextToClipboard('0839236291');
      expect(ok).toBe(true);
      expect(setStringMock).toHaveBeenCalledWith('0839236291');

      Object.defineProperty(Platform, 'OS', { value: origOs, configurable: true });
    });
  });

  describe('QR Payment TC-09: Real QR PNG image export & share', () => {
    it('extracts clean PNG base64 from QRCode SVG ref without JSON text', async () => {
      const fakeSvgRef = {
        toDataURL: (cb: (b64: string) => void) => {
          cb('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA');
        },
      };
      const b64 = await extractQrPngBase64(fakeSvgRef);
      expect(b64).toBe('iVBORw0KGgoAAAANSUhEUgAAAAUA');

      const missingRes = await shareQrCodeImage({ svgRef: null });
      expect(missingRes.ok).toBe(false);
    });
  });

  describe('Home TC-29 & Chiikawa AI TC-03: Android Edge-to-Edge keyboard height calculation', () => {
    it('computes accurate keyboard inset from endCoordinates height and screenY', () => {
      expect(
        computeKeyboardHeight({
          endCoordinates: { height: 342, screenY: 562 },
        })
      ).toBeGreaterThanOrEqual(342);
      expect(computeKeyboardHeight(undefined)).toBe(0);
    });
  });
});

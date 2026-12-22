import { Coffee } from 'lucide-react-native';
import {
  CATEGORY_ICON_POOL,
  ICON_MAP,
  normalizeIconKey,
  resolveIcon,
} from '../../src/constants/theme';
import { categoriesApi } from '../../src/api/categories';
import { budgetApi } from '../../src/api/budget';
import { dashboardApi } from '../../src/api/dashboard';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const REAL_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6InUxIn0.sig';

describe('Category Color & Icon Persistence End-to-End', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({ token: REAL_JWT });
    useFinanceStore.setState({
      homeBudgetMonth: '2026-12',
      budgets: [],
      validationPopup: null,
      successPopup: null,
      activeScreen: '06_budget_form',
    } as any);
  });

  test('normalizeIconKey and resolveIcon map all seeded & pool icons without collapsing to Coffee', () => {
    for (const entry of CATEGORY_ICON_POOL) {
      expect(normalizeIconKey(entry.id)).toBe(entry.id);
      expect(resolveIcon(entry.id)).toBe(ICON_MAP[entry.id]);
    }

    const seeded = ['shopping-cart', 'zap', 'home', 'shirt', 'paw-print', 'piggy-bank', 'briefcase'];
    for (const raw of seeded) {
      const normalized = normalizeIconKey(raw);
      expect(normalized).not.toBe('coffee');
      expect(resolveIcon(raw)).not.toBe(Coffee);
    }
  });

  test('commitBudget persists selected color & icon for new category and preserves them on reload', async () => {
    const createdCat = {
      id: 'cat_new_99',
      name: 'Hóa đơn',
      type: 'expense' as const,
      icon: 'zap',
      color: '#C67D30',
      isDefault: false,
    };

    jest
      .spyOn(categoriesApi, 'list')
      .mockResolvedValueOnce({
        success: true,
        data: [
          {
            id: 'cat_def_bill',
            name: 'Hóa đơn & Tiện ích',
            type: 'expense',
            icon: 'receipt',
            color: '#3B82F6',
            isDefault: true,
          },
        ],
      })
      .mockResolvedValueOnce({
        success: true,
        data: [createdCat],
      });

    const createCatSpy = jest.spyOn(categoriesApi, 'create').mockResolvedValue({
      success: true,
      data: createdCat,
    });

    const createBudgetSpy = jest.spyOn(budgetApi, 'createBudget').mockResolvedValue({
      success: true,
      data: { _id: 'bdg_99', categoryId: createdCat.id, limitAmount: 2000000, month: '2026-12' },
    } as any);

    jest.spyOn(budgetApi, 'getBudgets').mockResolvedValue({
      success: true,
      data: [
        {
          _id: 'bdg_99',
          categoryId: {
            _id: 'cat_new_99',
            name: 'Hóa đơn',
            icon: 'zap',
            color: '#C67D30',
            type: 'expense',
          },
          limitAmount: 2000000,
          spentAmount: 0,
          month: '2026-12',
          period: 'monthly',
        },
      ],
    } as any);

    jest.spyOn(dashboardApi, 'getBreakdown').mockResolvedValue({
      success: true,
      data: { type: 'expense', period: 'month', from: '2026-12-01', to: '2026-12-31', total: 0, items: [] },
    });

    useFinanceStore.setState({
      draftBudgetName: 'Hóa đơn',
      draftBudgetLimit: '2000000',
      draftBudgetIcon: 'zap',
      draftBudgetColor: '#C67D30',
    });

    await useFinanceStore.getState().commitBudget();

    expect(createCatSpy).toHaveBeenCalledWith(REAL_JWT, {
      name: 'Hóa đơn',
      type: 'expense',
      icon: 'zap',
      color: '#C67D30',
    });
    expect(createBudgetSpy).toHaveBeenCalledWith(
      REAL_JWT,
      expect.objectContaining({ categoryId: 'cat_new_99', limitAmount: 2000000 })
    );

    const saved = useFinanceStore.getState().budgets.find((b) => b.name === 'Hóa đơn');
    expect(saved).toBeDefined();
    expect(saved?.color).toBe('#C67D30');
    expect(saved?.iconKey).toBe('zap');
  });

  test('commitBudget surfaces error popup instead of silently falling back to another category when creation fails', async () => {
    jest.spyOn(categoriesApi, 'list').mockResolvedValue({
      success: true,
      data: [{ id: 'cat_food', name: 'Ăn uống', type: 'expense', icon: 'utensils', color: '#EF4444' }],
    });
    jest.spyOn(categoriesApi, 'create').mockResolvedValue({
      success: false,
      message: 'Mã màu không hợp lệ.',
    });
    const createBudgetSpy = jest.spyOn(budgetApi, 'createBudget');

    useFinanceStore.setState({
      draftBudgetName: 'Thể thao',
      draftBudgetLimit: '1500000',
      draftBudgetIcon: 'game',
      draftBudgetColor: '#2E7D6B',
    });

    await useFinanceStore.getState().commitBudget();

    expect(createBudgetSpy).not.toHaveBeenCalled();
    expect(useFinanceStore.getState().validationPopup?.title).toBe('Không thể tạo danh mục');
  });
});

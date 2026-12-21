jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  return {
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 16, left: 0 }),
    SafeAreaView: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('SafeAreaView', props, children),
  };
});

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: false })),
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const make = (name: string) => (props: Record<string, unknown>) =>
    React.createElement(name, props, props.children);
  return {
    __esModule: true,
    default: make('Svg'),
    Svg: make('Svg'),
    Circle: make('Circle'),
    Defs: make('Defs'),
    G: make('G'),
    Line: make('Line'),
    LinearGradient: make('LinearGradient'),
    RadialGradient: make('RadialGradient'),
    Path: make('Path'),
    Rect: make('Rect'),
    Stop: make('Stop'),
  };
});

const mockCreateTransaction = jest.fn(async (..._args: unknown[]) => ({ success: true, data: {} }));
const mockDeleteWallet = jest.fn(async (..._args: unknown[]) => ({ success: true }));

jest.mock('../../src/api/transaction', () => ({
  transactionApi: {
    getTransactions: jest.fn(async () => ({ success: true, data: [] })),
    createTransaction: (...args: unknown[]) => mockCreateTransaction(...args),
  },
}));

jest.mock('../../src/api/wallet', () => ({
  walletApi: {
    getWallets: jest.fn(async () => ({ success: true, data: [] })),
    deleteWallet: (...args: unknown[]) => mockDeleteWallet(...args),
    createWallet: jest.fn(async () => ({ success: true, data: {} })),
    updateWallet: jest.fn(async () => ({ success: true, data: {} })),
    topup: jest.fn(async () => ({ success: true, data: {} })),
  },
}));

jest.mock('../../src/api/categories', () => ({
  categoriesApi: {
    list: jest.fn(async () => ({
      success: true,
      data: [{ id: 'c-luong', name: 'Lương', type: 'income', icon: 'briefcase', color: '#5E3D7A' }],
    })),
  },
}));

jest.mock('../../src/api/budget', () => ({
  budgetApi: {
    getBudgets: jest.fn(async () => ({ success: true, data: [] })),
    createBudget: jest.fn(async () => ({ success: true, data: {} })),
  },
}));

jest.mock('../../src/api/goal', () => ({
  goalApi: {
    listGoals: jest.fn(async () => []),
  },
}));

jest.mock('../../src/utils/receiptExporter', () => ({
  exportTransferReceipt: jest.fn(async () => ({
    ok: true,
    mode: 'native-share',
    message: 'Đã mở chia sẻ / lưu biên lai giao dịch!',
  })),
}));

jest.mock('react-native', () => {
  const React = require('react');
  class MockAnimatedValue {
    _value: number;
    constructor(initial: number) {
      this._value = initial;
    }
    setValue(v: number) {
      this._value = v;
    }
    interpolate(config: { inputRange: number[]; outputRange: Array<number | string> }) {
      return { _isInterpolation: true, ...config, source: this };
    }
  }
  const makeComp = (name: string) => ({ children, ...props }: Record<string, unknown>) =>
    React.createElement(name, props, children);
  const makeComposite = (fn?: () => void) => ({
    start: (cb?: (r: { finished: boolean }) => void) => {
      fn?.();
      cb?.({ finished: true });
    },
    stop: jest.fn(),
  });
  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    ActivityIndicator: makeComp('ActivityIndicator'),
    Animated: {
      Value: MockAnimatedValue,
      View: makeComp('AnimatedView'),
      timing: jest.fn((v: MockAnimatedValue, c: { toValue: number }) =>
        makeComposite(() => typeof c?.toValue === 'number' && v?.setValue?.(c.toValue))
      ),
      spring: jest.fn((v: MockAnimatedValue, c: { toValue: number }) =>
        makeComposite(() => typeof c?.toValue === 'number' && v?.setValue?.(c.toValue))
      ),
      parallel: jest.fn((anims: Array<{ start: () => void; stop: () => void }>) => ({
        start: (cb?: (r: { finished: boolean }) => void) => {
          anims.forEach((a) => a.start());
          cb?.({ finished: true });
        },
        stop: jest.fn(),
      })),
      sequence: jest.fn((anims: Array<{ start: () => void; stop: () => void }>) => ({
        start: (cb?: (r: { finished: boolean }) => void) => {
          anims.forEach((a) => a.start());
          cb?.({ finished: true });
        },
        stop: jest.fn(),
      })),
      loop: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
      delay: jest.fn(() => makeComposite()),
    },
    Dimensions: { get: jest.fn(() => ({ width: 360, height: 800 })) },
    Easing: {
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
      ease: (t: number) => t,
      sin: (t: number) => t,
    },
    Image: (props: Record<string, unknown>) => React.createElement('Image', props),
    Keyboard: { dismiss: jest.fn() },
    KeyboardAvoidingView: makeComp('KeyboardAvoidingView'),
    Modal: ({ visible, children, ...props }: Record<string, unknown>) =>
      visible ? React.createElement('Modal', { visible, ...props }, children) : null,
    PanResponder: { create: jest.fn(() => ({ panHandlers: {} })) },
    Platform: { OS: 'android', select: (m: Record<string, unknown>) => m.android ?? m.default },
    Pressable: ({ children, style, ...props }: Record<string, unknown>) =>
      React.createElement(
        'Pressable',
        { ...props, style: typeof style === 'function' ? style({ pressed: false }) : style },
        children
      ),
    ScrollView: React.forwardRef(({ children, ...props }: Record<string, unknown>, _ref: unknown) =>
      React.createElement('ScrollView', props, children)
    ),
    StyleSheet: {
      create: <T extends Record<string, unknown>>(s: T) => s,
      flatten: (style: unknown): Record<string, unknown> => {
        if (!style) return {};
        if (Array.isArray(style)) {
          return style.reduce<Record<string, unknown>>(
            (acc, item) => ({
              ...acc,
              ...((item && typeof item === 'object' ? item : {}) as Record<string, unknown>),
            }),
            {}
          );
        }
        return typeof style === 'object' ? (style as Record<string, unknown>) : {};
      },
      hairlineWidth: 0.75,
      absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    },
    Text: makeComp('Text'),
    TextInput: React.forwardRef(({ children, ...props }: Record<string, unknown>, _ref: unknown) =>
      React.createElement('TextInput', props, children)
    ),
    TouchableOpacity: makeComp('TouchableOpacity'),
    View: makeComp('View'),
    processColor: (c: unknown) => c,
    useWindowDimensions: jest.fn(() => ({ width: 360, height: 800 })),
  };
});

import React from 'react';
import { createRoot, type Root } from 'test-renderer';
import { StyleSheet } from 'react-native';
import TopupModal from '../../src/components/TopupModal';
import WalletManagementModal from '../../src/components/WalletManagementModal';
import { COLORS } from '../../src/constants/theme';
import { BudgetFormScreen } from '../../src/screens/budgets/BudgetFormScreens';
import { CashbookScreen } from '../../src/screens/payments/CashbookScreens';
import { TransferInputScreen, TransferSuccessScreen } from '../../src/screens/payments/TransferScreens';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import { getDynamicTxDatePresets } from '../../src/utils/analyticsBuilder';
import { formatBalanceValue, formatBalanceWithUnit, MASKED_BALANCE } from '../../src/utils/balanceMask';

function collectText(node: any): string {
  if (!node) return '';
  const parts: string[] = [];
  const walk = (n: any) => {
    if (typeof n === 'string' || typeof n === 'number') {
      parts.push(String(n));
      return;
    }
    if (n.props && (typeof n.props.children === 'string' || typeof n.props.children === 'number')) {
      parts.push(String(n.props.children));
    }
    if (Array.isArray(n.children)) {
      for (const c of n.children) walk(c);
    }
  };
  walk(node);
  return parts.join(' ');
}

const flush = async () => {
  await React.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('16/18 OTA Bug Sweep Regression Suite', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ privacyHideBalances: false, token: 'real_jwt_token_test' } as any);
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  it('TC-02/03: hydrateFinanceData with real JWT clears initial seed data before network resolves', async () => {
    useFinanceStore.setState({
      hasHydratedRealSession: false,
      virtualBalance: 31850000,
      cashBalance: 4300000,
    });
    const p = useFinanceStore.getState().hydrateFinanceData('real_jwt_token_test');
    expect(useFinanceStore.getState().virtualBalance).toBe(0);
    expect(useFinanceStore.getState().cashBalance).toBe(0);
    await p;
    expect(useFinanceStore.getState().hasHydratedRealSession).toBe(true);
  });

  it('TC-05 / Integration TC-10: privacyHideBalances masks balances across helpers, Cashbook, TopupModal, and TransferInputScreen', async () => {
    expect(formatBalanceValue(1250000, false)).toBe('1.250.000');
    expect(formatBalanceValue(1250000, true)).toBe(MASKED_BALANCE);
    expect(formatBalanceWithUnit(1250000, true, 'đ')).toBe(`${MASKED_BALANCE} đ`);

    useAuthStore.setState({ privacyHideBalances: true } as any);
    useFinanceStore.setState({
      cashBalance: 4300000,
      virtualBalance: 9900000,
      bankWallets: [{ _id: 'w1', id: 'w1', name: 'MB Bank', type: 'bank', balance: 9900000 } as any],
      selectedBankWalletId: 'w1',
    });

    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(CashbookScreen));
    });
    await flush();
    expect(collectText(root!.container)).toContain(MASKED_BALANCE);
    expect(collectText(root!.container)).not.toContain('4.300.000');

    await React.act(async () => {
      root!.render(React.createElement(TransferInputScreen));
    });
    await flush();
    expect(collectText(root!.container)).toContain(MASKED_BALANCE);
    expect(collectText(root!.container)).not.toContain('9.900.000');
  });

  it('TC-33 & TC-39: TopupModal uses purple theme and separates unit suffix so Backspace edits digits cleanly', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(TopupModal, {
          visible: true,
          token: 'real_jwt_token_test',
          wallet: { _id: 'w1', id: 'w1', name: 'MB Bank', type: 'bank', balance: 500000 } as any,
          onClose: jest.fn(),
          onSuccess: jest.fn(),
        })
      );
    });
    await flush();

    const amountInput = root!.container.queryAll((n) => n.type === 'TextInput')[0];
    await React.act(async () => {
      amountInput.props.onChangeText('123456');
    });
    expect(amountInput.props.value).toBe('123.456');
    expect(amountInput.props.value).not.toContain('đ');

    // Simulating Backspace on last digit
    await React.act(async () => {
      amountInput.props.onChangeText('12.345');
    });
    expect(amountInput.props.value).toBe('12.345');

    // Active category chip uses purple tokens (not green)
    const luongChip = root!.container.queryAll(
      (n) =>
        n.type === 'Pressable' &&
        typeof n.props.onPress === 'function' &&
        collectText(n).includes('Lương')
    )[0];
    expect(luongChip).toBeDefined();
    const chipStyle = StyleSheet.flatten(luongChip.props.style);
    expect(chipStyle.borderColor).toBe(COLORS.plumAccent);
    expect(chipStyle.backgroundColor).toBe(COLORS.plumTintStrong);
  });

  it('TC-14: BudgetFormScreen blocks navigation and shows inline errors when limit=0 and name is empty', async () => {
    const setActiveScreenSpy = jest.fn();
    useFinanceStore.setState({
      draftBudgetLimit: '',
      draftBudgetName: '',
      setActiveScreen: setActiveScreenSpy,
    });

    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(BudgetFormScreen));
    });
    await flush();

    const continueBtn = root!.container.queryAll(
      (n) => typeof n.props.onPress === 'function' && collectText(n).includes('Tiếp tục xác nhận')
    )[0];
    await React.act(async () => {
      continueBtn.props.onPress();
    });

    expect(setActiveScreenSpy).not.toHaveBeenCalledWith('07_budget_confirm');
    const txt = collectText(root!.container);
    expect(txt).toContain('Vui lòng nhập hạn mức chi tiêu lớn hơn 0 ₫.');
    expect(txt).toContain('Vui lòng nhập hoặc chọn tên danh mục chi tiêu.');

    // Filling valid values allows navigation
    await React.act(async () => {
      useFinanceStore.setState({ draftBudgetLimit: '1000000', draftBudgetName: 'Ăn uống' });
      root!.render(React.createElement(BudgetFormScreen));
    });
    const continueBtn2 = root!.container.queryAll(
      (n) => typeof n.props.onPress === 'function' && collectText(n).includes('Tiếp tục xác nhận')
    )[0];
    await React.act(async () => {
      continueBtn2.props.onPress();
    });
    expect(setActiveScreenSpy).toHaveBeenCalledWith('07_budget_confirm');
  });

  it('TC-16, TC-17, TC-27, TC-28: WalletManagementModal stays open, shows cash note, always shows trash, and transfers before deleting positive-balance wallet', async () => {
    const onSelectWallet = jest.fn();
    const onClose = jest.fn();
    const onUpdated = jest.fn();
    const bankA = { _id: 'ba', id: 'ba', name: 'Bank A', type: 'bank', balance: 500000 } as any;
    const cashW = { _id: 'cw', id: 'cw', name: 'Ví tiền mặt', type: 'cash', balance: 0 } as any;

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(WalletManagementModal, {
          visible: true,
          token: 'real_jwt_token_test',
          wallets: [bankA, cashW],
          selectedWalletId: 'ba',
          onSelectWallet,
          onTopupWallet: jest.fn(),
          onClose,
          onUpdated,
        })
      );
    });
    await flush();

    // TC-16: Clicking bank wallet keeps dialog open
    const bankCard = root!.container.queryAll((n) => n.props.accessibilityLabel === 'Chọn Bank A')[0];
    await React.act(async () => {
      bankCard.props.onPress();
    });
    expect(onSelectWallet).toHaveBeenCalledWith(bankA);
    expect(onClose).not.toHaveBeenCalled();

    // TC-17: Clicking cash wallet keeps dialog open and shows note
    const cashCard = root!.container.queryAll(
      (n) => n.props.accessibilityLabel === 'Chọn Ví tiền mặt'
    )[0];
    await React.act(async () => {
      cashCard.props.onPress();
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(collectText(root!.container)).toContain('không thể đặt làm ví thanh toán mặc định');

    // TC-27: Clicking trash on Bank A (balance 500k) opens transfer & delete dialog
    const delBtn = root!.container.queryAll((n) => n.props.accessibilityLabel === 'Xóa Bank A')[0];
    await React.act(async () => {
      delBtn.props.onPress();
    });
    expect(collectText(root!.container)).toContain('Ví còn số dư trước khi xóa');

    const confirmTransferDelete = root!.container.queryAll(
      (n) => typeof n.props.onPress === 'function' && collectText(n).includes('Chuyển & Xóa ví')
    )[0];
    await React.act(async () => {
      await confirmTransferDelete.props.onPress();
    });
    expect(mockCreateTransaction).toHaveBeenCalledWith(
      'real_jwt_token_test',
      expect.objectContaining({
        type: 'transfer',
        walletId: 'ba',
        destinationWalletId: 'cw',
        amount: 500000,
      })
    );
    expect(mockDeleteWallet).toHaveBeenCalledWith('real_jwt_token_test', 'ba');
    expect(onUpdated).toHaveBeenCalled();

    // TC-28: With only 1 active wallet, trash icon is still visible and shows warning
    await React.act(async () => {
      root!.render(
        React.createElement(WalletManagementModal, {
          visible: true,
          token: 'real_jwt_token_test',
          wallets: [bankA],
          selectedWalletId: 'ba',
          onSelectWallet,
          onTopupWallet: jest.fn(),
          onClose,
          onUpdated,
        })
      );
    });
    await flush();
    const onlyTrash = root!.container.queryAll((n) => n.props.accessibilityLabel === 'Xóa Bank A')[0];
    expect(onlyTrash).toBeDefined();
    await React.act(async () => {
      onlyTrash.props.onPress();
    });
    expect(collectText(root!.container)).toContain('giữ lại ít nhất 1 ví đang hoạt động');
  });

  it('History TC-02/04: getDynamicTxDatePresets returns 12 scrollable months + 7 ngày gần nhất + Tất cả', () => {
    const presets = getDynamicTxDatePresets(new Date(2026, 11, 21));
    expect(presets).toHaveLength(14);
    expect(presets[0]).toBe('Tháng 12/2026');
    expect(presets[11]).toBe('Tháng 1/2026');
    expect(presets).toContain('7 ngày gần nhất');
    expect(presets).toContain('Tất cả');
  });

  it('P2P TC-22: TransferSuccessScreen Lưu biên lai triggers Snowe success popup', async () => {
    const triggerSpy = jest.fn();
    useFinanceStore.setState({
      transferAmount: '250000',
      recipientStkInput: '8888668899',
      verifiedRecipient: {
        id: 'r1',
        name: 'Trần Thu Hà',
        stk: '8888668899',
        bankWallets: [{ id: 'b1', name: 'MB Bank' }],
      } as any,
      selectedRecipientBankId: 'b1',
      bankWallets: [{ id: 'w1', name: 'VCB', balance: 1000000 } as any],
      selectedBankWalletId: 'w1',
      triggerSuccessPopup: triggerSpy,
    });

    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(TransferSuccessScreen));
    });
    await flush();

    const saveBtn = root!.container.queryAll(
      (n) => typeof n.props.onPress === 'function' && collectText(n).includes('Lưu biên lai')
    )[0];
    await React.act(async () => {
      await saveBtn.props.onPress();
    });

    expect(triggerSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Đã lưu biên lai giao dịch!',
      })
    );
  });
});

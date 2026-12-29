jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { hostUri: 'localhost:8081' }, manifest2: null },
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const makeSvgComp = (name: string) => {
    const Comp = ({ children, ...props }: Record<string, unknown>) =>
      React.createElement(name, props, children);
    return Comp;
  };
  const Svg = makeSvgComp('Svg');
  return {
    __esModule: true,
    default: Svg,
    Svg,
    Circle: makeSvgComp('Circle'),
    Defs: makeSvgComp('Defs'),
    G: makeSvgComp('G'),
    Line: makeSvgComp('Line'),
    LinearGradient: makeSvgComp('LinearGradient'),
    RadialGradient: makeSvgComp('RadialGradient'),
    Path: makeSvgComp('Path'),
    Rect: makeSvgComp('Rect'),
    Stop: makeSvgComp('Stop'),
    Text: makeSvgComp('SvgText'),
  };
});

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
      const { inputRange, outputRange } = config;
      return {
        _isInterpolation: true,
        inputRange,
        outputRange,
        source: this,
      };
    }
  }

  const makeComposite = (onStart?: () => void) => ({
    start: (cb?: (result: { finished: boolean }) => void) => {
      onStart?.();
      cb?.({ finished: true });
    },
    stop: jest.fn(),
  });

  const Animated = {
    Value: MockAnimatedValue,
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('AnimatedView', props, children),
    timing: jest.fn((value: MockAnimatedValue, config: { toValue: number }) =>
      makeComposite(() => {
        if (typeof value?.setValue === 'function' && typeof config?.toValue === 'number') {
          value.setValue(config.toValue);
        }
      })
    ),
    spring: jest.fn((value: MockAnimatedValue, config: { toValue: number }) =>
      makeComposite(() => {
        if (typeof value?.setValue === 'function' && typeof config?.toValue === 'number') {
          value.setValue(config.toValue);
        }
      })
    ),
    parallel: jest.fn(
      (
        anims: Array<{
          start: (cb?: (res: { finished: boolean }) => void) => void;
          stop: () => void;
        }>
      ) => ({
        start: (cb?: (res: { finished: boolean }) => void) => {
          anims.forEach((a) => a.start());
          cb?.({ finished: true });
        },
        stop: jest.fn(() => {
          anims.forEach((a) => a.stop?.());
        }),
      })
    ),
    sequence: jest.fn(
      (
        anims: Array<{
          start: (cb?: (res: { finished: boolean }) => void) => void;
          stop: () => void;
        }>
      ) => ({
        start: (cb?: (res: { finished: boolean }) => void) => {
          anims.forEach((a) => a.start());
          cb?.({ finished: true });
        },
        stop: jest.fn(() => {
          anims.forEach((a) => a.stop?.());
        }),
      })
    ),
    loop: jest.fn((anim: { start: () => void; stop: () => void }) => ({
      start: () => anim.start?.(),
      stop: jest.fn(() => anim.stop?.()),
    })),
  };

  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    ActivityIndicator: (props: Record<string, unknown>) =>
      React.createElement('ActivityIndicator', props),
    Alert: {
      alert: jest.fn(),
    },
    Animated,
    Easing: {
      linear: (t: number) => t,
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
      ease: (t: number) => t,
    },
    Image: (props: Record<string, unknown>) => React.createElement('Image', props),
    Keyboard: {
      dismiss: jest.fn(),
    },
    KeyboardAvoidingView: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('KeyboardAvoidingView', props, children),
    Modal: ({ children, visible, ...props }: Record<string, unknown>) =>
      visible ? React.createElement('Modal', { visible, ...props }, children) : null,
    Platform: {
      OS: 'web',
      select: (map: Record<string, unknown>) => map.web ?? map.default ?? map.ios,
    },
    PanResponder: {
      create: () => ({ panHandlers: {} }),
    },
    processColor: (color: unknown) => color,
    Pressable: ({ children, style, ...props }: Record<string, unknown>) => {
      const resolvedStyle =
        typeof style === 'function' ? style({ pressed: false }) : style;
      return React.createElement('Pressable', { ...props, style: resolvedStyle }, children);
    },
    ScrollView: React.forwardRef(
      ({ children, ...props }: Record<string, unknown>, _ref: unknown) =>
        React.createElement('ScrollView', props, children)
    ),
    StyleSheet: {
      create: <T extends Record<string, unknown>>(styles: T) => styles,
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
    Text: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('Text', props, children),
    TextInput: (props: Record<string, unknown>) => React.createElement('TextInput', props),
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
  };
});

import React from 'react';
import { Alert } from 'react-native';
import { createRoot, type Root } from 'test-renderer';
import * as Primitives from '../../src/components/ui/Primitives';
import TopupModal from '../../src/components/TopupModal';
import BillRemindersCard from '../../src/components/BillRemindersCard';
import WalletManagementModal from '../../src/components/WalletManagementModal';
import { CashbookScreen } from '../../src/screens/payments/CashbookScreens';
import { GlobalSearchScreen } from '../../src/screens/dashboard/GlobalSearchScreen';
import { FLOW_DIRECTORY } from '../../src/constants/seedData';
import { billReminderApi } from '../../src/api/billReminder';
import { categoriesApi } from '../../src/api/categories';
import { walletApi } from '../../src/api/wallet';
import * as socketService from '../../src/services/socketService';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const flushMicrotasks = async () => {
  await React.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('Task 4: Remove 15_cash_in & Add Cross-Platform ConfirmDialogModal', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  it('ConfirmDialogModal renders title, message, buttons and triggers onConfirm/onCancel without Alert.alert', async () => {
    const ConfirmDialogModal = (Primitives as Record<string, unknown>)
      .ConfirmDialogModal as React.FC<{
      visible: boolean;
      title: string;
      message: string;
      confirmLabel?: string;
      cancelLabel?: string;
      destructive?: boolean;
      loading?: boolean;
      onConfirm: () => void;
      onCancel: () => void;
    }>;

    expect(ConfirmDialogModal).toBeDefined();

    const onConfirm = jest.fn();
    const onCancel = jest.fn();

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(ConfirmDialogModal, {
          visible: true,
          title: 'Xác nhận xóa',
          message: 'Bạn có chắc muốn xóa mục này?',
          confirmLabel: 'Xóa ngay',
          cancelLabel: 'Giữ lại',
          destructive: true,
          onConfirm,
          onCancel,
        })
      );
    });
    await flushMicrotasks();

    const textNodes = root!.container.queryAll((n) => n.type === 'Text');
    const allText = textNodes.map((n) => n.children.join('')).join(' | ');
    expect(allText).toContain('Xác nhận xóa');
    expect(allText).toContain('Bạn có chắc muốn xóa mục này?');
    expect(allText).toContain('Xóa ngay');
    expect(allText).toContain('Giữ lại');

    const confirmBtn = root!.container.queryAll(
      (n) => n.type === 'Pressable' && n.props.accessibilityLabel === 'Xóa ngay'
    )[0];
    const cancelBtn = root!.container.queryAll(
      (n) => n.type === 'Pressable' && n.props.accessibilityLabel === 'Giữ lại'
    )[0];

    await React.act(async () => {
      confirmBtn.props.onPress();
      cancelBtn.props.onPress();
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('15_cash_in is completely removed from FLOW_DIRECTORY, CashbookScreen, and GlobalSearchScreen', async () => {
    const allScreenIds = FLOW_DIRECTORY.flatMap((group) =>
      group.screens.map((sc) => sc.id)
    );
    expect(allScreenIds).not.toContain('15_cash_in');
    expect(allScreenIds).toContain('16_cash_out');

    useFinanceStore.setState({ activeScreen: '16_cash_out' as any });
    let cashRoot!: Root;
    await React.act(async () => {
      cashRoot = createRoot();
      cashRoot.render(React.createElement(CashbookScreen));
    });
    const cashTexts = cashRoot.container.queryAll((n) => n.type === 'Text').map((n) => n.children.join(''));
    expect(cashTexts.join(' ')).toContain('- Chi tiền mặt bóp');
    expect(cashTexts.join(' ')).not.toContain('+ Thu tiền mặt bóp');
    React.act(() => cashRoot.unmount());

    useFinanceStore.setState({ globalSearchQuery: '' });
    let searchRoot!: Root;
    await React.act(async () => {
      searchRoot = createRoot();
      searchRoot.render(React.createElement(GlobalSearchScreen));
    });
    const searchTexts = searchRoot.container.queryAll((n) => n.type === 'Text').map((n) => n.children.join(''));
    expect(searchTexts.join(' ')).not.toContain('Thu tiền mặt bóp');
    expect(searchTexts.join(' ')).toContain('Chi tiền mặt bóp');
    React.act(() => searchRoot.unmount());
  });

  it('TopupModal pre-fills amount when initialAmount > 0 and visible becomes true', async () => {
    jest.spyOn(categoriesApi, 'list').mockResolvedValue({ success: true, data: [] });

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(TopupModal, {
          visible: true,
          wallet: { _id: 'w_cash', name: 'Ví tiền mặt', balance: 100000 },
          initialAmount: 250000,
          onClose: jest.fn(),
          onSuccess: jest.fn(),
        } as any)
      );
    });
    await flushMicrotasks();

    const inputs = root!.container.queryAll((n) => n.type === 'TextInput');
    const amountInput = inputs[0];
    expect(String(amountInput.props.value)).toContain('250.000');
  });

  it('BillRemindersCard shows ConfirmDialogModal on INSUFFICIENT_BALANCE and calls onInsufficient(wallet, deficit)', async () => {
    const wallet = {
      _id: 'w_bank_1',
      name: 'Ví ngân hàng',
      type: 'bank' as const,
      balance: 100000,
    };
    jest.spyOn(billReminderApi, 'list').mockResolvedValue({
      success: true,
      data: [
        {
          _id: 'bill_1',
          title: 'Tiền điện',
          amount: 350000,
          dueDate: '2026-12-20T05:00:00.000Z',
          repeatCycle: 'monthly',
          status: 'pending',
        } as any,
      ],
    });
    jest.spyOn(billReminderApi, 'pay').mockResolvedValue({
      success: false,
      code: 'INSUFFICIENT_BALANCE',
      shortfall: 250000,
      message: 'Số dư không đủ',
    } as any);

    const onInsufficient = jest.fn();
    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(BillRemindersCard, {
          token: 'header.eyJpZCI6InUxIn0.sig',
          wallet: wallet as any,
          onInsufficient,
        })
      );
    });
    await flushMicrotasks();

    const billRow = root!.container.queryAll(
      (n) =>
        n.type === 'Pressable' &&
        typeof n.props.accessibilityLabel === 'string' &&
        n.props.accessibilityLabel.includes('Hóa đơn')
    )[0];
    if (billRow?.props?.onLongPress) {
      await React.act(async () => {
        billRow.props.onLongPress();
      });
      await flushMicrotasks();
    }

    const payBtn = root!.container.queryAll(
      (n) =>
        n.type === 'Pressable' &&
        typeof n.props.accessibilityLabel === 'string' &&
        n.props.accessibilityLabel.includes('Thanh toán')
    )[0];
    await React.act(async () => {
      payBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(Alert.alert).not.toHaveBeenCalled();

    const allTexts = root!.container.queryAll((n) => n.type === 'Text').map((n) => n.children.join(''));
    expect(allTexts.join(' ')).toContain('250.000');

    const topupBtn = root!.container.queryAll(
      (n) => n.type === 'Pressable' && n.props.accessibilityLabel === 'Nạp thêm'
    )[0];
    await React.act(async () => {
      topupBtn.props.onPress();
    });

    expect(onInsufficient).toHaveBeenCalledWith(wallet, 250000);
  });

  it('WalletManagementModal blocks delete when wallet balance > 0 and uses ConfirmDialogModal for zero-balance delete', async () => {
    const deleteSpy = jest.spyOn(walletApi, 'deleteWallet').mockResolvedValue({ success: true } as any);
    const wallets = [
      { _id: 'w1', name: 'Ví chính', type: 'bank' as const, balance: 500000 },
      { _id: 'w2', name: 'Ví phụ', type: 'cash' as const, balance: 0 },
    ];

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(WalletManagementModal, {
          visible: true,
          token: 'header.eyJpZCI6InUxIn0.sig',
          wallets: wallets as any,
          onSelectWallet: jest.fn(),
          onTopupWallet: jest.fn(),
          onClose: jest.fn(),
          onUpdated: jest.fn(),
        })
      );
    });
    await flushMicrotasks();

    const deleteBtns = root!.container.queryAll(
      (n) =>
        n.type === 'Pressable' &&
        typeof n.props.accessibilityLabel === 'string' &&
        n.props.accessibilityLabel.startsWith('Xóa Ví')
    );
    expect(deleteBtns.length).toBeGreaterThanOrEqual(2);

    // Try deleting wallet with balance > 0 -> blocked with clear message, no API call, no Alert.alert
    await React.act(async () => {
      deleteBtns[0].props.onPress();
    });
    await flushMicrotasks();

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(deleteSpy).not.toHaveBeenCalled();
    const textsAfterBlocked = root!.container
      .queryAll((n) => n.type === 'Text')
      .map((n) => n.children.join(''))
      .join(' ');
    expect(textsAfterBlocked).toContain('Ví còn số dư trước khi xóa');

    // Dismiss transfer-and-delete dialog
    const okBtn = root!.container.queryAll(
      (n) => n.type === 'Pressable' && n.props.accessibilityLabel === 'Hủy'
    )[0];
    await React.act(async () => {
      okBtn.props.onPress();
    });
    await flushMicrotasks();

    // Try deleting wallet with balance === 0 -> opens ConfirmDialogModal, then calls deleteWallet
    await React.act(async () => {
      deleteBtns[1].props.onPress();
    });
    await flushMicrotasks();

    const confirmDeleteBtn = root!.container.queryAll(
      (n) => n.type === 'Pressable' && n.props.accessibilityLabel === 'Xóa ví'
    )[0];
    await React.act(async () => {
      await confirmDeleteBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(deleteSpy).toHaveBeenCalledWith('header.eyJpZCI6InUxIn0.sig', 'w2');
  });

  it('BillRemindersCard avoids duplicate client-side balance notification on online pay (server emits Socket.IO event) and only dispatches locally on offline fallback', async () => {
    const dispatchSpy = jest
      .spyOn(socketService, 'dispatchBalanceNotification')
      .mockImplementation(() => {});
    const wallet = {
      _id: 'w_bank_1',
      name: 'Ví ngân hàng',
      type: 'bank' as const,
      balance: 500000,
    };
    jest.spyOn(billReminderApi, 'list').mockResolvedValue({
      success: true,
      data: [
        {
          _id: 'bill_1',
          title: 'Tiền nước',
          amount: 120000,
          dueDate: '2026-12-20T05:00:00.000Z',
          repeatCycle: 'monthly',
          status: 'pending',
        } as any,
      ],
    });

    // 1. Online success -> must NOT dispatch client-side banner (prevents double banner with Socket.IO)
    const paySpy = jest.spyOn(billReminderApi, 'pay').mockResolvedValueOnce({
      success: true,
      data: { newBalance: 380000, transaction: { _id: 'tx_bill_1' } },
    } as any);

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(BillRemindersCard, {
          token: 'header.eyJpZCI6InUxIn0.sig',
          wallet: wallet as any,
        })
      );
    });
    await flushMicrotasks();

    const openBillActions = async () => {
      const billRow = root!.container.queryAll(
        (n) =>
          n.type === 'Pressable' &&
          typeof n.props.accessibilityLabel === 'string' &&
          n.props.accessibilityLabel.includes('Hóa đơn')
      )[0];
      if (billRow?.props?.onLongPress) {
        await React.act(async () => {
          billRow.props.onLongPress();
        });
        await flushMicrotasks();
      }
    };

    await openBillActions();
    const payBtn = root!.container.queryAll(
      (n) =>
        n.type === 'Pressable' &&
        typeof n.props.accessibilityLabel === 'string' &&
        n.props.accessibilityLabel.includes('Thanh toán')
    )[0];
    await React.act(async () => {
      payBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(paySpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy).not.toHaveBeenCalled();

    // 2. Offline fallback (NETWORK_ERROR) -> dispatches client-side banner once
    paySpy.mockResolvedValueOnce({
      success: false,
      code: 'NETWORK_ERROR',
      message: 'Mất kết nối mạng',
    } as any);

    await openBillActions();
    const payBtnRetry = root!.container.queryAll(
      (n) =>
        n.type === 'Pressable' &&
        typeof n.props.accessibilityLabel === 'string' &&
        n.props.accessibilityLabel.includes('Thanh toán')
    )[0];
    await React.act(async () => {
      payBtnRetry.props.onPress();
    });
    await flushMicrotasks();

    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    dispatchSpy.mockRestore();
  });
});

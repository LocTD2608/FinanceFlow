jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

jest.mock('expo-camera', () => ({
  CameraView: 'CameraView',
  scanFromURLAsync: jest.fn(),
  useCameraPermissions: () => [{ granted: true }, jest.fn()],
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: false })),
}));

jest.mock('react-native-qrcode-svg', () => 'QRCode');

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
      return {
        _isInterpolation: true,
        ...config,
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
        stop: jest.fn(),
      })
    ),
  };

  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    ActivityIndicator: (props: Record<string, unknown>) =>
      React.createElement('ActivityIndicator', props),
    Alert: { alert: jest.fn() },
    Animated,
    Dimensions: { get: () => ({ width: 390, height: 844 }) },
    Easing: {
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
    },
    Image: (props: Record<string, unknown>) => React.createElement('Image', props),
    Modal: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('Modal', props, children),
    Platform: { OS: 'ios', select: (opts: Record<string, unknown>) => opts.ios ?? opts.default },
    Pressable: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('Pressable', props, children),
    ScrollView: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('ScrollView', props, children),
    Share: { share: jest.fn() },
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
    Text: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('Text', props, children),
    TextInput: (props: Record<string, unknown>) => React.createElement('TextInput', props),
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
  };
});

import React from 'react';
import { createRoot, type Root } from 'test-renderer';
import { QrAmountScreen } from '../../src/screens/payments/QrPaymentScreens';
import { CashbookScreen } from '../../src/screens/payments/CashbookScreens';
import { GoalAddScreen, GoalDetailScreen } from '../../src/screens/goals/GoalsScreens';
import { goalApi } from '../../src/api/goal';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const getAllText = (r: Root): string =>
  r.container
    .queryAll((n) => n.type === 'Text')
    .map((n) => n.children.map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join(''))
    .join(' ');

const getNodeText = (n: { children: unknown[] }): string =>
  n.children
    .map((c) => {
      if (typeof c === 'string' || typeof c === 'number') return String(c);
      if (c && typeof c === 'object' && 'children' in c) {
        return getNodeText(c as { children: unknown[] });
      }
      return '';
    })
    .join('');

describe('Task 6: Inline Field Validation Replacing Popups', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ token: null });
    useFinanceStore.setState({
      activeScreen: '05_home',
      validationPopup: null,
      successPopup: null,
      virtualBalance: 2000000,
      cashBalance: 500000,
      bankWallets: [
        {
          id: 'bw_1',
          _id: 'bw_1',
          userId: 'u_test',
          name: 'Ví MB Bank',
          balance: 1500000,
          type: 'bank',
          currency: 'VND',
        },
      ],
      selectedBankWalletId: 'bw_1',
      qrAmount: '',
      qrMerchant: 'Cửa hàng Test',
      qrRail: 'VietQR',
      qrP2pRecipient: null,
      cashAmount: '',
      cashCategory: '',
      cashNote: '',
      cashReceiptUrl: null,
      newGoalName: '',
      newGoalTarget: '',
      newGoalDeadline: '12/2027',
      goalsSubmitting: false,
      goals: [
        {
          id: 'g_test_1',
          name: 'Quỹ Test',
          current: 300000,
          target: 1000000,
          deadline: '12/2027',
          iconKey: 'target',
          history: [],
        },
      ],
      selectedGoalId: 'g_test_1',
      goalActionMode: 'deposit',
      goalActionAmount: '',
    });
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  describe('QR TC-10: QrAmountScreen inline validation', () => {
    it('shows inline error under amount input for <= 0 and > bank balance without validationPopup, and clears on edit', async () => {
      useFinanceStore.setState({
        activeScreen: '09_qr_amount',
        qrAmount: '0',
        virtualBalance: 1500000,
      });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(QrAmountScreen));
      });

      const getSubmitBtn = () =>
        root!.container.queryAll(
          (n) =>
            n.type === 'Pressable' &&
            getNodeText(n).includes('Tiếp tục xác nhận')
        )[0];

      await React.act(async () => {
        (getSubmitBtn().props?.onPress as () => void)();
      });

      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(useFinanceStore.getState().activeScreen).toBe('09_qr_amount');
      expect(getAllText(root!)).toContain(
        'Vui lòng nhập số tiền thanh toán QR lớn hơn 0 ₫.'
      );

      // Edit amount -> clears inline error
      const amountInput = root!.container.queryAll(
        (n) => n.type === 'TextInput' && n.props?.keyboardType === 'numeric'
      )[0];
      await React.act(async () => {
        (amountInput.props?.onChangeText as (t: string) => void)('2000000');
      });

      expect(getAllText(root!)).not.toContain(
        'Vui lòng nhập số tiền thanh toán QR lớn hơn 0 ₫.'
      );

      // Submit exceeding balance -> inline error
      await React.act(async () => {
        (getSubmitBtn().props?.onPress as () => void)();
      });

      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(useFinanceStore.getState().activeScreen).toBe('09_qr_amount');
      expect(getAllText(root!)).toContain(
        'Số dư không đủ: Ví ngân hàng hiện chỉ còn 1.500.000 ₫.'
      );
    });
  });

  describe('Cashbook TC-05, TC-06: CashOutScreen inline validation', () => {
    it('shows inline errors for <= 0, > cashBalance, missing category, and missing note for Khác without validationPopup', async () => {
      useFinanceStore.setState({
        activeScreen: '16_cash_out',
        cashAmount: '0',
        cashBalance: 500000,
        cashCategory: '',
        cashNote: '',
      });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(CashbookScreen));
      });

      const getSubmitBtn = () =>
        root!.container.queryAll(
          (n) =>
            n.type === 'Pressable' &&
            getNodeText(n).includes('Xác nhận trừ tiền mặt')
        )[0];

      // 1. Amount <= 0
      await React.act(async () => {
        await (getSubmitBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Vui lòng nhập số tiền mặt lớn hơn 0 ₫.'
      );

      // 2. Amount > cashBalance
      const amountInput = root!.container.queryAll(
        (n) => n.type === 'TextInput' && n.props?.keyboardType === 'numeric'
      )[0];
      await React.act(async () => {
        (amountInput.props?.onChangeText as (t: string) => void)('600000');
      });
      expect(getAllText(root!)).not.toContain(
        'Vui lòng nhập số tiền mặt lớn hơn 0 ₫.'
      );

      await React.act(async () => {
        await (getSubmitBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Số dư bóp không đủ (Sổ tiền mặt bóp hiện chỉ còn 500.000 ₫).'
      );

      // 3. Valid amount, missing category
      await React.act(async () => {
        (amountInput.props?.onChangeText as (t: string) => void)('100000');
      });
      await React.act(async () => {
        await (getSubmitBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Vui lòng chọn danh mục chi tiêu.'
      );

      // 4. Select "Khác", missing note
      const khacChip = root!.container.queryAll(
        (n) => n.type === 'Pressable' && n.props?.accessibilityLabel === 'Khác'
      )[0];
      await React.act(async () => {
        (khacChip.props?.onPress as () => void)();
      });
      expect(getAllText(root!)).not.toContain(
        'Vui lòng chọn danh mục chi tiêu.'
      );

      await React.act(async () => {
        await (getSubmitBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Vui lòng nhập ghi chú khi chọn danh mục Khác.'
      );
    });
  });

  describe('Goals TC-05, TC-08: GoalAddScreen inline validation', () => {
    it('removes silent fallbacks and shows inline errors for name, target, and client/server deadline errors', async () => {
      useFinanceStore.setState({
        activeScreen: '24_goal_add',
        newGoalName: '',
        newGoalTarget: '0',
        newGoalDeadline: '12/2027',
      });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(GoalAddScreen));
      });

      const getCreateBtn = () =>
        root!.container.queryAll(
          (n) =>
            n.type === 'Pressable' &&
            n.props?.accessibilityLabel === 'Tạo mục tiêu tích lũy'
        )[0];

      // 1. Empty name -> inline error, no silent "Mục tiêu mới"
      await React.act(async () => {
        await (getCreateBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(useFinanceStore.getState().goals.some((g) => g.name === 'Mục tiêu mới')).toBe(false);
      expect(getAllText(root!)).toContain('Vui lòng nhập tên mục tiêu.');

      // 2. Valid name, target <= 0 -> inline error, no silent 10000000
      const nameInput = root!.container.queryAll(
        (n) =>
          n.type === 'TextInput' &&
          String(n.props?.placeholder || '').includes('Mua xe máy điện')
      )[0];
      await React.act(async () => {
        (nameInput.props?.onChangeText as (t: string) => void)('Mua laptop');
      });
      expect(getAllText(root!)).not.toContain('Vui lòng nhập tên mục tiêu.');

      await React.act(async () => {
        await (getCreateBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Vui lòng nhập số tiền mục tiêu lớn hơn 0 ₫.'
      );

      // 3. Valid target, invalid/past deadline -> inline deadlineError
      const targetInput = root!.container.queryAll(
        (n) => n.type === 'TextInput' && n.props?.keyboardType === 'numeric'
      )[0];
      await React.act(async () => {
        (targetInput.props?.onChangeText as (t: string) => void)('15000000');
      });
      const deadlineInput = root!.container.queryAll(
        (n) => n.type === 'TextInput' && n.props?.placeholder === '10/2027'
      )[0];
      await React.act(async () => {
        (deadlineInput.props?.onChangeText as (t: string) => void)('01/2020');
      });

      await React.act(async () => {
        await (getCreateBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain('tới hạn');

      // 4. Server validation error -> inline deadlineError, no validationPopup
      useAuthStore.setState({ token: 'real-jwt-token' });
      jest
        .spyOn(goalApi, 'createGoal')
        .mockRejectedValueOnce(new Error('Ngày tới hạn không hợp lệ từ máy chủ'));

      await React.act(async () => {
        (deadlineInput.props?.onChangeText as (t: string) => void)('12/2027');
      });
      await React.act(async () => {
        await (getCreateBtn().props?.onPress as () => Promise<void>)();
      });

      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Ngày tới hạn không hợp lệ từ máy chủ'
      );
    });
  });

  describe('Goals TC-11: GoalDetailScreen inline validation', () => {
    it('shows inline error for <= 0, deposit > virtualBalance, and withdraw > goal.current without validationPopup', async () => {
      useFinanceStore.setState({
        activeScreen: '30_goal_detail',
        selectedGoalId: 'g_test_1',
        virtualBalance: 200000,
        bankWallets: [],
        goalActionMode: 'deposit',
        goalActionAmount: '0',
      });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(GoalDetailScreen));
      });

      const getConfirmBtn = () =>
        root!.container.queryAll(
          (n) =>
            n.type === 'Pressable' &&
            (getNodeText(n).includes('Xác nhận nạp từ Ví tiền ảo') ||
              getNodeText(n).includes('Xác nhận rút về Ví tiền ảo'))
        )[0];

      // 1. Deposit <= 0
      await React.act(async () => {
        await (getConfirmBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Vui lòng nhập số tiền lớn hơn 0 ₫.'
      );

      // 2. Deposit > virtualBalance
      const amountInput = root!.container.queryAll(
        (n) => n.type === 'TextInput' && n.props?.keyboardType === 'numeric'
      )[0];
      await React.act(async () => {
        (amountInput.props?.onChangeText as (t: string) => void)('500000');
      });
      expect(getAllText(root!)).not.toContain(
        'Vui lòng nhập số tiền lớn hơn 0 ₫.'
      );

      await React.act(async () => {
        await (getConfirmBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Số dư Ví tiền ảo không đủ (200.000 ₫).'
      );

      // 3. Switch to withdraw -> clears error; submit > goal.current (300000) -> inline error
      const withdrawTab = root!.container.queryAll(
        (n) =>
          n.type === 'Pressable' &&
          getNodeText(n).includes('- Rút về Ví ảo')
      )[0];
      await React.act(async () => {
        (withdrawTab.props?.onPress as () => void)();
      });
      expect(getAllText(root!)).not.toContain(
        'Số dư Ví tiền ảo không đủ'
      );

      await React.act(async () => {
        await (getConfirmBtn().props?.onPress as () => Promise<void>)();
      });
      expect(useFinanceStore.getState().validationPopup).toBeNull();
      expect(getAllText(root!)).toContain(
        'Số dư quỹ không đủ (Quỹ hiện chỉ có 300.000 ₫).'
      );
    });
  });
});

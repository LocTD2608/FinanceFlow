jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('expo-constants', () => ({
  expoConfig: { hostUri: 'localhost:8081' },
  default: { expoConfig: { hostUri: 'localhost:8081' } },
}));

jest.mock('expo-camera', () => {
  const React = require('react');
  return {
    CameraView: (props: Record<string, unknown>) => React.createElement('CameraView', props),
    useCameraPermissions: () => [{ granted: true }, jest.fn()],
  };
});

jest.mock('expo-local-authentication', () => ({
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  supportedAuthenticationTypesAsync: jest.fn(async () => [2]),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const Svg = ({ children, ...props }: Record<string, unknown>) =>
    React.createElement('Svg', props, children);
  return new Proxy(
    { __esModule: true, default: Svg },
    {
      get: (target, prop) => {
        if (prop in target) return (target as Record<string, unknown>)[prop as string];
        return ({ children, ...props }: Record<string, unknown>) =>
          React.createElement(String(prop), props, children);
      },
    }
  );
});

type KeyboardCallback = (payload?: { endCoordinates?: { height?: number; screenY?: number } }) => void;
const mockKeyboardListeners: Record<string, Set<KeyboardCallback>> = {};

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
    stopAnimation(cb?: (v: number) => void) {
      cb?.(this._value);
    }
    interpolate(config: { inputRange: number[]; outputRange: Array<number | string> }) {
      return {
        _isInterpolation: true,
        inputRange: config.inputRange,
        outputRange: config.outputRange,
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
          stop?: () => void;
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
          stop?: () => void;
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
    loop: jest.fn((anim: { start: () => void; stop?: () => void }) => ({
      start: () => anim.start?.(),
      stop: jest.fn(() => anim.stop?.()),
    })),
  };

  const flattenStyle = (style: unknown): Record<string, unknown> => {
    if (!style) return {};
    if (Array.isArray(style)) {
      return style.reduce<Record<string, unknown>>(
        (acc, item) => ({
          ...acc,
          ...flattenStyle(item),
        }),
        {}
      );
    }
    return typeof style === 'object' ? (style as Record<string, unknown>) : {};
  };

  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    ActivityIndicator: (props: Record<string, unknown>) =>
      React.createElement('ActivityIndicator', props),
    Animated,
    Dimensions: {
      get: () => ({ width: 390, height: 844 }),
    },
    Easing: {
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
      ease: (t: number) => t,
    },
    Image: (props: Record<string, unknown>) => React.createElement('Image', props),
    Keyboard: {
      addListener: jest.fn((event: string, cb: KeyboardCallback) => {
        if (!mockKeyboardListeners[event]) {
          mockKeyboardListeners[event] = new Set();
        }
        mockKeyboardListeners[event].add(cb);
        return {
          remove: () => {
            mockKeyboardListeners[event]?.delete(cb);
          },
        };
      }),
      dismiss: jest.fn(),
    },
    KeyboardAvoidingView: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('KeyboardAvoidingView', props, children),
    Modal: ({ children, visible, ...props }: Record<string, unknown>) =>
      visible ? React.createElement('Modal', { visible, ...props }, children) : null,
    PanResponder: { create: () => ({ panHandlers: {} }) },
    Platform: {
      OS: 'android',
      select: (map: Record<string, unknown>) => map.android ?? map.default,
    },
    Pressable: ({ children, style, ...props }: Record<string, unknown>) => {
      const resolvedStyle =
        typeof style === 'function' ? style({ pressed: false }) : style;
      return React.createElement('Pressable', { ...props, style: resolvedStyle }, children);
    },
    RefreshControl: (props: Record<string, unknown>) =>
      React.createElement('RefreshControl', props),
    ScrollView: React.forwardRef(
      ({ children, ...props }: Record<string, unknown>, ref: unknown) => {
        React.useImperativeHandle(ref, () => ({
          scrollTo: jest.fn(),
          scrollToEnd: jest.fn(),
        }));
        return React.createElement('ScrollView', props, children);
      }
    ),
    StyleSheet: {
      create: <T extends Record<string, unknown>>(styles: T) => styles,
      flatten: flattenStyle,
      hairlineWidth: 0.75,
      absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    },
    Text: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('Text', props, children),
    TextInput: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref, () => ({ focus: jest.fn(), blur: jest.fn() }));
      return React.createElement('TextInput', props);
    }),
    TouchableOpacity: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('TouchableOpacity', props, children),
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
    useWindowDimensions: () => ({ width: 390, height: 844 }),
  };
});

import React from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, type Root } from 'test-renderer';
import { FloatingBottomNav } from '../../src/components/FloatingBottomNav';
import {
  AuthFlowContainer,
  WalletSetupScreen,
} from '../../src/screens/auth/OnboardingScreens';
import { BudgetFormScreen } from '../../src/screens/budgets/BudgetFormScreens';
import { GoalAddScreen, GoalDetailScreen } from '../../src/screens/goals/GoalsScreens';
import { CashbookScreen } from '../../src/screens/payments/CashbookScreens';
import { QrAmountScreen, QrScanScreen } from '../../src/screens/payments/QrPaymentScreens';
import { TransferInputScreen } from '../../src/screens/payments/TransferScreens';
import { ProfileEditScreen } from '../../src/screens/profile/ProfileScreens';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const emitAndroidKeyboardShow = async (height = 320) => {
  await React.act(async () => {
    mockKeyboardListeners['keyboardDidShow']?.forEach((cb) =>
      cb({ endCoordinates: { height, screenY: 844 - height } })
    );
  });
};

const emitAndroidKeyboardHide = async () => {
  await React.act(async () => {
    mockKeyboardListeners['keyboardDidHide']?.forEach((cb) => cb({}));
  });
};

const hasNodeWithPaddingOrBottom = (root: Root, expectedPx: number): boolean => {
  return root.container
    .queryAll((n) => Boolean(n.props?.style))
    .some((n) => {
      const flat = StyleSheet.flatten(n.props.style) as Record<string, unknown>;
      return flat.paddingBottom === expectedPx || flat.bottom === expectedPx;
    });
};

describe('Android Edge-to-Edge Keyboard Avoidance across FloatingBottomNav & all 10 screens', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.keys(mockKeyboardListeners).forEach((k) => mockKeyboardListeners[k]?.clear());
    useAuthStore.setState({
      token: 'jwt_kb_test',
      user: { id: 'u1', username: 'sakine', email: 'shinnosakine@gmail.com', phone: '0839236291' },
    });
    useFinanceStore.setState({
      activeScreen: '23_profile_edit',
      goals: [
        {
          id: 'g1',
          name: 'Mua Macbook',
          current: 5000000,
          target: 25000000,
          deadline: '12/2027',
          iconKey: 'target',
          history: [],
        },
      ],
      selectedGoalId: 'g1',
    });
  });

  afterEach(async () => {
    if (root) {
      await React.act(async () => {
        root?.unmount();
      });
      root = null;
    }
  });

  it('hides FloatingBottomNav automatically when Android soft keyboard is visible and restores it on hide', async () => {
    useFinanceStore.setState({ activeScreen: '23_profile_edit' });
    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(FloatingBottomNav));
    });

    expect(root!.container.children.length).toBeGreaterThan(0);

    await emitAndroidKeyboardShow(320);
    expect(root!.container.children.length).toBe(0);

    await emitAndroidKeyboardHide();
    expect(root!.container.children.length).toBeGreaterThan(0);
  });

  const screenCases: Array<{
    label: string;
    element: () => React.ReactElement;
  }> = [
    { label: '1. ProfileEditScreen (23_profile_edit)', element: () => React.createElement(ProfileEditScreen) },
    { label: '2. TransferInputScreen (12_transfer)', element: () => React.createElement(TransferInputScreen) },
    { label: '3. CashbookScreen (16_cash_out)', element: () => React.createElement(CashbookScreen) },
    { label: '4. QrScanScreen (08_qr_scan)', element: () => React.createElement(QrScanScreen) },
    { label: '5. QrAmountScreen (09_qr_amount)', element: () => React.createElement(QrAmountScreen) },
    { label: '6. GoalAddScreen (24_goal_add)', element: () => React.createElement(GoalAddScreen) },
    { label: '7. GoalDetailScreen (30_goal_detail)', element: () => React.createElement(GoalDetailScreen) },
    {
      label: '8. AuthFlowContainer Login/Register (03_register)',
      element: () => React.createElement(AuthFlowContainer, { activeScreen: '03_register' }),
    },
    { label: '9. WalletSetupScreen (04_setup)', element: () => React.createElement(WalletSetupScreen) },
    { label: '10. BudgetFormScreen (06_budget_form)', element: () => React.createElement(BudgetFormScreen) },
  ];

  it.each(screenCases)(
    'lifts viewport above keyboard (320px) on Android for $label',
    async ({ element }) => {
      await React.act(async () => {
        root = createRoot();
        root.render(element());
      });

      expect(hasNodeWithPaddingOrBottom(root!, 320)).toBe(false);

      await emitAndroidKeyboardShow(320);
      expect(hasNodeWithPaddingOrBottom(root!, 320)).toBe(true);

      await emitAndroidKeyboardHide();
      expect(hasNodeWithPaddingOrBottom(root!, 320)).toBe(false);
    }
  );
});

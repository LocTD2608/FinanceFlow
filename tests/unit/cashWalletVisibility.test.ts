jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('expo-constants', () => ({
  expoConfig: { hostUri: 'localhost:8081' },
  default: { expoConfig: { hostUri: 'localhost:8081' } },
}));

jest.mock('expo-local-authentication', () => ({
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  supportedAuthenticationTypesAsync: jest.fn(async () => [2]),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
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
    interpolate(config: { inputRange: number[]; outputRange: number[] }) {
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
      addListener: jest.fn(() => ({ remove: jest.fn() })),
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
    TouchableOpacity: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('TouchableOpacity', props, children),
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
    useWindowDimensions: () => ({ width: 390, height: 844 }),
  };
});

import React from 'react';
import { createRoot, type Root } from 'test-renderer';
import { securityApi } from '../../src/api/security';
import { HomeScreen } from '../../src/screens/dashboard/HomeScreen';
import { GlobalSearchScreen } from '../../src/screens/dashboard/GlobalSearchScreen';
import { TxHistoryScreen } from '../../src/screens/dashboard/TxHistoryScreen';
import { ProfileScreen } from '../../src/screens/profile/ProfileScreens';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const collectTexts = (root: Root): string =>
  root.container
    .queryAll((n) => n.type === 'Text')
    .map((n) => n.children.map((c) => (typeof c === 'string' ? c : '')).join(''))
    .join(' | ');

describe('Cash Wallet Visibility when user has NOT created an active cash wallet', () => {
  let root: Root | null = null;

  const bankOnlyWallet = {
    _id: 'w_bank_sakine',
    id: 'w_bank_sakine',
    userId: 'u_sakine',
    name: 'Ví ngân hàng',
    type: 'bank' as const,
    balance: 8392362,
    accountNumber: '2058718040',
    currency: 'VND',
    isArchived: false,
  };

  const activeCashWallet = {
    _id: 'w_cash_sakine',
    id: 'w_cash_sakine',
    userId: 'u_sakine',
    name: 'Ví tiền mặt',
    type: 'cash' as const,
    balance: 0,
    currency: 'VND',
    isArchived: false,
  };

  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ success: true, data: [] }),
    })) as unknown as typeof fetch;
    jest.spyOn(securityApi, 'getPinStatus').mockResolvedValue({
      success: true,
      data: {
        hasPin: true,
        isLocked: false,
        lockRemainingSeconds: 0,
        biometricEnabled: false,
        twoFactorEnabled: false,
      },
    });
    useAuthStore.setState({
      token: 'jwt_real_sakine',
      user: { id: 'u_sakine', username: 'sakine', email: 'sakine@gmail.com' },
      privacyHideBalances: false,
    });
    useFinanceStore.setState({
      wallets: [bankOnlyWallet],
      bankWallets: [bankOnlyWallet],
      selectedBankWalletId: 'w_bank_sakine',
      primaryWalletId: 'w_bank_sakine',
      virtualBalance: 8392362,
      cashWalletId: null,
      cashBalance: 0,
      transactions: [],
      budgets: [],
      goals: [],
      globalSearchQuery: '',
    });
  });

  afterEach(async () => {
    global.fetch = originalFetch;
    if (root) {
      await React.act(async () => {
        root?.unmount();
      });
      root = null;
    }
  });

  it('hides the phantom "Sổ tiền mặt bóp" 0 ₫ card on HomeScreen when user has no active cash wallet', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(HomeScreen));
    });

    const allText = collectTexts(root!);
    expect(allText).toContain('Ví ngân hàng');
    expect(allText).not.toContain('Sổ tiền mặt bóp');
    expect(allText).not.toContain('Tiền mặt thực tế trong bóp');
  });

  it('renders "Sổ tiền mặt bóp" card on HomeScreen once user actually owns an active cash wallet (even with 0 ₫)', async () => {
    useFinanceStore.setState({
      wallets: [bankOnlyWallet, activeCashWallet],
      cashWalletId: 'w_cash_sakine',
      cashBalance: 0,
    });

    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(HomeScreen));
    });

    const allText = collectTexts(root!);
    expect(allText).toContain('Sổ tiền mặt bóp');
    expect(allText).toContain('Tiền mặt thực tế trong bóp');
  });

  it('hides phantom "Tiền mặt" 0 ₫ strip on ProfileScreen, TxHistory filter chip, and GlobalSearch quick action when no active cash wallet exists', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(ProfileScreen));
    });
    expect(collectTexts(root!)).not.toContain('Tiền mặt');

    await React.act(async () => {
      root!.render(React.createElement(TxHistoryScreen));
    });
    expect(collectTexts(root!)).not.toContain('Tiền mặt');

    await React.act(async () => {
      root!.render(React.createElement(GlobalSearchScreen));
    });
    expect(collectTexts(root!)).not.toContain('Ghi nhận - Chi tiền mặt bóp');
  });
});

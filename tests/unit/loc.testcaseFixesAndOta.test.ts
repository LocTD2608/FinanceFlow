import fs from 'node:fs';
import path from 'node:path';

let capturedPanConfig: Record<string, (...args: unknown[]) => unknown> | null = null;
const mockPanHandlers = {
  onStartShouldSetResponder: jest.fn(),
  onMoveShouldSetResponder: jest.fn(),
  onMoveShouldSetResponderCapture: jest.fn(),
  onResponderMove: jest.fn(),
  onResponderRelease: jest.fn(),
};

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  return {
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 16, left: 0 }),
    SafeAreaView: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('SafeAreaView', props, children),
  };
});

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

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: false })),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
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
    Animated,
    AppState: {
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    Dimensions: {
      get: jest.fn(() => ({ width: 390, height: 844 })),
    },
    Image: (props: Record<string, unknown>) => React.createElement('Image', props),
    Easing: {
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
      ease: (t: number) => t,
      sin: (t: number) => t,
    },
    KeyboardAvoidingView: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('KeyboardAvoidingView', props, children),
    Modal: ({ children, visible, ...props }: Record<string, unknown>) =>
      visible ? React.createElement('Modal', { visible, ...props }, children) : null,
    PanResponder: {
      create: jest.fn((config: Record<string, (...args: unknown[]) => unknown>) => {
        capturedPanConfig = config;
        return { panHandlers: mockPanHandlers };
      }),
    },
    Platform: {
      OS: 'android',
      select: (map: Record<string, unknown>) => map.android ?? map.default,
    },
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
    TextInput: React.forwardRef(
      ({ children, ...props }: Record<string, unknown>, _ref: unknown) =>
        React.createElement('TextInput', props, children)
    ),
    TouchableOpacity: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('TouchableOpacity', props, children),
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
    useWindowDimensions: jest.fn(() => ({ width: 390, height: 844 })),
    processColor: (c: unknown) => c,
    UIManager: {},
    requireNativeComponent: () => () => null,
  };
});

import React from 'react';
import { createRoot, type Root } from 'test-renderer';
import { Animated, Text } from 'react-native';
import { DEFAULT_EXPENSE_CATEGORIES } from '../../src/constants/seedData';
import {
  buildBudgetCategoryChips,
  BudgetFormScreen,
} from '../../src/screens/budgets/BudgetFormScreens';
import { WelcomeScreen } from '../../src/screens/auth/OnboardingScreens';
import { ModalSheetFrame } from '../../src/components/ui/Primitives';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import {
  generateRandomStk,
  generateStkWithPrefix,
  STK_PREFIX_PRESETS,
  stripStkDigits,
} from '../../src/utils/stkGenerator';
import {
  APP_BUILD_TAG,
  checkAndApplyOtaUpdate,
  getAppBuildInfo,
} from '../../src/utils/appUpdates';

function collectText(node: any): string {
  if (!node) return '';
  const parts: string[] = [];
  const walk = (n: any) => {
    if (typeof n === 'string' || typeof n === 'number') {
      parts.push(String(n));
      return;
    }
    if (
      n.props &&
      (typeof n.props.children === 'string' || typeof n.props.children === 'number')
    ) {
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
  });
};

describe('Loc testcase fixes (TC-12, TC-47, TC-15/34), legacy Welcome & active OTA', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    capturedPanConfig = null;
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  describe('TC-12: Default expense category chips remain visible alongside active budgets', () => {
    it('buildBudgetCategoryChips merges default categories and custom budgets without dropping defaults', () => {
      const chips = buildBudgetCategoryChips(DEFAULT_EXPENSE_CATEGORIES, [
        {
          id: 'b-custom',
          name: 'yêu',
          spent: 0,
          limit: 500000,
          color: '#5E3D7A',
          iconKey: 'health',
          txCount: 0,
          isDefault: false,
        },
        {
          id: 'b-food',
          name: 'Ăn uống',
          spent: 100000,
          limit: 1000000,
          color: '#F97316',
          iconKey: 'utensils',
          txCount: 2,
          isDefault: true,
        },
      ]);

      const names = chips.map((c) => c.name);
      expect(names).toContain('Ăn uống');
      expect(names).toContain('Mua sắm');
      expect(names).toContain('Đi lại');
      expect(names).toContain('Hóa đơn & Tiện ích');
      expect(names).toContain('yêu');
      expect(chips.find((c) => c.name === 'Ăn uống')?.limit).toBe(1000000);
      expect(chips.find((c) => c.name === 'yêu')?.limit).toBe(500000);
    });

    it('BudgetFormScreen shows all default categories even when only 1 active budget exists, and tapping fills draft fields', async () => {
      const setFieldSpy = jest.fn();
      useFinanceStore.setState({
        expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
        budgets: [
          {
            id: 'only-one',
            name: 'yêu',
            spent: 0,
            limit: 1000000,
            color: '#5E3D7A',
            iconKey: 'utensils',
            txCount: 0,
            isDefault: false,
          },
        ],
        draftBudgetName: '',
        draftBudgetLimit: '',
        draftBudgetIcon: 'utensils',
        draftBudgetColor: '#5E3D7A',
        setField: setFieldSpy,
      });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(BudgetFormScreen));
      });
      await flush();

      const allText = collectText(root!.container);
      expect(allText).toContain('Ăn uống');
      expect(allText).toContain('Mua sắm');
      expect(allText).toContain('Đi lại');
      expect(allText).toContain('yêu');

      const shoppingChip = root!.container.queryAll(
        (n) => n.props.accessibilityLabel === 'Chọn danh mục Mua sắm'
      )[0];
      expect(shoppingChip).toBeDefined();

      await React.act(async () => {
        shoppingChip.props.onPress();
      });

      expect(setFieldSpy).toHaveBeenCalledWith('draftBudgetName', 'Mua sắm');
      expect(setFieldSpy).toHaveBeenCalledWith('draftBudgetIcon', 'bag');
      expect(setFieldSpy).toHaveBeenCalledWith('draftBudgetColor', '#EC4899');
    });
  });

  describe('TC-47: Randomized vanity STK generator', () => {
    it('generates 10-digit formatted STKs with matching prefix and high uniqueness over 100 runs', () => {
      for (const preset of STK_PREFIX_PRESETS) {
        const seen = new Set<string>();
        let prev = '';
        for (let i = 0; i < 100; i++) {
          const next = generateStkWithPrefix(preset.prefix, prev);
          expect(next).toMatch(/^\d{4} \d{4} \d{2}$/);
          const digits = stripStkDigits(next);
          expect(digits).toHaveLength(10);
          expect(digits.startsWith(preset.prefix)).toBe(true);
          expect(next).not.toBe(prev);
          seen.add(digits);
          prev = next;
        }
        expect(seen.size).toBeGreaterThan(80);
      }
    });

    it('generateRandomStk produces valid non-zero-leading 10-digit formatted STKs', () => {
      const stk = generateRandomStk('1234 5678 90');
      expect(stk).toMatch(/^[1-9]\d{3} \d{4} \d{2}$/);
      expect(stk).not.toBe('1234 5678 90');
    });
  });

  describe('TC-15 & TC-34: Android ModalSheetFrame swipe-to-dismiss', () => {
    it('sets collapsable={false} on drag header, claims start/move gestures safely, closes on swipe and keeps X button working', async () => {
      const onClose = jest.fn();

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(ModalSheetFrame, {
            visible: true,
            title: 'Quản lý Đa Ví',
            onClose,
            children: React.createElement(Text, null, 'Content'),
          })
        );
      });
      await flush();

      const dragViews = root!.container
        .queryAll((n) => n.type === 'View')
        .filter((v) => typeof v.props.onMoveShouldSetResponder === 'function');
      expect(dragViews).toHaveLength(1);
      expect(dragViews[0].props.collapsable).toBe(false);
      expect(capturedPanConfig).not.toBeNull();

      // Android claims start in bubble phase (never capture so X tap still works)
      expect(capturedPanConfig!.onStartShouldSetPanResponder()).toBe(true);
      expect(capturedPanConfig!.onStartShouldSetPanResponderCapture()).toBe(false);
      expect(capturedPanConfig!.onMoveShouldSetPanResponderCapture({}, { dy: 12, dx: 0 })).toBe(
        true
      );
      expect(capturedPanConfig!.onMoveShouldSetPanResponderCapture({}, { dy: 0, dx: 0 })).toBe(
        false
      );

      // Small drag springs back
      (Animated.spring as jest.Mock).mockClear();
      capturedPanConfig!.onPanResponderRelease({}, { dy: 30, vy: 0.1 });
      expect(onClose).not.toHaveBeenCalled();
      expect(Animated.spring).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ toValue: 0, useNativeDriver: true })
      );

      // Large drag dismisses
      capturedPanConfig!.onPanResponderRelease({}, { dy: 80, vy: 0.1 });
      expect(onClose).toHaveBeenCalledTimes(1);

      // X button still works
      const closeBtn = root!.container.queryAll(
        (n) => n.props.accessibilityLabel === 'Đóng' && typeof n.props.onPress === 'function'
      )[0];
      expect(closeBtn).toBeDefined();
      await React.act(async () => {
        closeBtn.props.onPress();
      });
      expect(onClose).toHaveBeenCalledTimes(2);
    });
  });

  describe('Legacy WelcomeScreen & BrandSplashOverlay removal', () => {
    it('renders mascot_money.webp WelcomeScreen styled for current theme and navigates to 02_login when tapping Bắt đầu', async () => {
      const setActiveScreenSpy = jest.fn();
      useFinanceStore.setState({ setActiveScreen: setActiveScreenSpy });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(WelcomeScreen));
      });
      await flush();

      const mascotImg = root!.container.queryAll(
        (n) => n.type === 'Image' && n.props.accessibilityLabel === 'Mascot FinanceFlow'
      )[0];
      expect(mascotImg).toBeDefined();
      expect(mascotImg.props.source).toBeTruthy();

      const text = collectText(root!.container);
      expect(text).toContain('Quản lí tài chính');
      expect(text).toContain('Tiền của bạn là tiền của chúng tôi');
      expect(text).toContain('Bắt đầu');

      const startBtn = root!.container.queryAll(
        (n) => typeof n.props.onPress === 'function' && collectText(n).includes('Bắt đầu')
      )[0];
      await React.act(async () => {
        startBtn.props.onPress();
      });
      expect(setActiveScreenSpy).toHaveBeenCalledWith('02_login');
    });

    it('App.tsx does not mount BrandSplashOverlay at startup', () => {
      const appSrc = fs.readFileSync(path.join(process.cwd(), 'App.tsx'), 'utf8');
      expect(appSrc).not.toContain('<BrandSplashOverlay');
      expect(appSrc).toContain('checkAndApplyOtaUpdate');
    });
  });

  describe('Active OTA updater helper', () => {
    it('returns unsupported on web, dev mode, or when updates are disabled', async () => {
      const rWeb = await checkAndApplyOtaUpdate({
        platformOS: 'web',
        isDev: false,
        updatesModule: { isEnabled: true },
      });
      expect(rWeb.status).toBe('unsupported');

      const rDev = await checkAndApplyOtaUpdate({
        platformOS: 'android',
        isDev: true,
        updatesModule: { isEnabled: true },
      });
      expect(rDev.status).toBe('unsupported');

      const rDisabled = await checkAndApplyOtaUpdate({
        platformOS: 'android',
        isDev: false,
        updatesModule: { isEnabled: false },
      });
      expect(rDisabled.status).toBe('unsupported');
    });

    it('returns up-to-date when no update is available', async () => {
      const res = await checkAndApplyOtaUpdate({
        platformOS: 'android',
        isDev: false,
        updatesModule: {
          isEnabled: true,
          checkForUpdateAsync: jest.fn(async () => ({ isAvailable: false })),
          fetchUpdateAsync: jest.fn(),
        },
      });
      expect(res.status).toBe('up-to-date');
    });

    it('fetches and reloads when an update is available', async () => {
      const reloadAsync = jest.fn(async () => undefined);
      const res = await checkAndApplyOtaUpdate({
        platformOS: 'android',
        isDev: false,
        reloadImmediately: true,
        updatesModule: {
          isEnabled: true,
          checkForUpdateAsync: jest.fn(async () => ({ isAvailable: true })),
          fetchUpdateAsync: jest.fn(async () => ({ isNew: true })),
          reloadAsync,
        },
      });
      expect(res.status).toBe('reloaded');
      expect(reloadAsync).toHaveBeenCalledTimes(1);
    });

    it('handles check errors cleanly without throwing', async () => {
      const res = await checkAndApplyOtaUpdate({
        platformOS: 'android',
        isDev: false,
        updatesModule: {
          isEnabled: true,
          checkForUpdateAsync: jest.fn(async () => {
            throw new Error('Mất kết nối mạng');
          }),
          fetchUpdateAsync: jest.fn(),
        },
      });
      expect(res.status).toBe('error');
      expect(res.message).toContain('Mất kết nối mạng');
    });

    it('getAppBuildInfo formats shortUpdateId, channel and buildTag', () => {
      const info = getAppBuildInfo({
        isEnabled: true,
        channel: 'apk',
        runtimeVersion: '44680449e4673df5f80554de881a8dd8c23fab5a',
        updateId: '01a2832e-10db-7f86-b4c3-1dc5bcdf6628',
        isEmbeddedLaunch: false,
      });
      expect(info.buildTag).toBe(APP_BUILD_TAG);
      expect(info.channel).toBe('apk');
      expect(info.shortUpdateId).toBe('01a2832e');
      expect(info.isEmbeddedLaunch).toBe(false);
    });
  });
});

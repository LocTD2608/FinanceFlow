jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 16, left: 0 }),
}));

const mockNotificationState = {
  currentNotification: null as Record<string, unknown> | null,
  dismiss: jest.fn(),
};

jest.mock('../../src/store/useNotificationStore', () => ({
  useNotificationStore: () => mockNotificationState,
}));

jest.mock('../../src/store/useSettingsStore', () => ({
  useSettingsStore: () => ({ toastEnabled: true }),
}));

let capturedPanConfig: Record<string, (...args: unknown[]) => unknown> | null = null;
const mockPanHandlers = {
  onStartShouldSetResponder: jest.fn(),
  onMoveShouldSetResponder: jest.fn(),
  onResponderMove: jest.fn(),
  onResponderRelease: jest.fn(),
};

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
      (anims: Array<{ start: (cb?: (res: { finished: boolean }) => void) => void; stop: () => void }>) => ({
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
      (anims: Array<{ start: (cb?: (res: { finished: boolean }) => void) => void; stop: () => void }>) => ({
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

  const Text = ({ children, ...props }: Record<string, unknown>) =>
    React.createElement('Text', props, children);
  const TextInput = ({ children, ...props }: Record<string, unknown>) =>
    React.createElement('TextInput', props, children);

  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    ActivityIndicator: (props: Record<string, unknown>) =>
      React.createElement('ActivityIndicator', props),
    Animated,
    Dimensions: {
      get: jest.fn(() => ({ width: 375, height: 812 })),
    },
    Easing: {
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
      ease: (t: number) => t,
    },
    Modal: ({ children, visible, ...props }: Record<string, unknown>) =>
      visible ? React.createElement('Modal', { visible, ...props }, children) : null,
    PanResponder: {
      create: jest.fn((config: Record<string, (...args: unknown[]) => unknown>) => {
        capturedPanConfig = config;
        return { panHandlers: mockPanHandlers };
      }),
    },
    Platform: {
      OS: 'ios',
      select: (map: Record<string, unknown>) => map.ios ?? map.default,
    },
    Pressable: ({ children, style, ...props }: Record<string, unknown>) => {
      const resolvedStyle =
        typeof style === 'function' ? style({ pressed: false }) : style;
      return React.createElement('Pressable', { ...props, style: resolvedStyle }, children);
    },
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
    Text,
    TextInput,
    TouchableOpacity: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('TouchableOpacity', props, children),
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
    useWindowDimensions: jest.fn(() => ({ width: 360, height: 780 })),
  };
});

import React from 'react';
import { createRoot, type Root } from 'test-renderer';
import { Animated, StyleSheet, Text, TextInput } from 'react-native';
import { applyGlobalTextScaleGuard } from '../../src/utils/textScaleGuard';
import BalanceToastBanner from '../../src/components/notification/BalanceToastBanner';
import { AnimatedSegmentedTabs } from '../../src/components/ui/AnimatedSegmentedTabs';
import { ModalSheetFrame } from '../../src/components/ui/Primitives';

const flushMicrotasks = async () => {
  await React.act(async () => {
    await Promise.resolve();
  });
};

describe('Task 5: text scale guard, anti-overflow, swipe-to-dismiss', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    capturedPanConfig = null;
    mockNotificationState.currentNotification = null;
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  it('applyGlobalTextScaleGuard sets maxFontSizeMultiplier on Text and TextInput safely', () => {
    const textAny = Text as unknown as { defaultProps?: Record<string, unknown> };
    const inputAny = TextInput as unknown as { defaultProps?: Record<string, unknown> };
    delete textAny.defaultProps;
    delete inputAny.defaultProps;

    applyGlobalTextScaleGuard(1.2);

    const textDefaultsAfter = (Text as unknown as { defaultProps?: Record<string, unknown> }).defaultProps;
    const inputDefaultsAfter = (TextInput as unknown as { defaultProps?: Record<string, unknown> }).defaultProps;
    expect(textDefaultsAfter?.maxFontSizeMultiplier).toBe(1.2);
    expect(inputDefaultsAfter?.maxFontSizeMultiplier).toBe(1.2);

    // Should not throw when defaultProps is frozen
    Object.freeze(textDefaultsAfter);
    expect(() => applyGlobalTextScaleGuard(1.15)).not.toThrow();
  });

  it('BalanceToastBanner adapts width dynamically and prevents horizontal overflow on long wallet/balance', async () => {
    mockNotificationState.currentNotification = {
      id: 'n1',
      kind: 'balance',
      direction: 'in',
      amount: 1250000000,
      walletName: 'Ví Tiết Kiệm Ngân Hàng Thương Mại Cổ Phần Quân Đội Siêu Dài',
      newBalance: 98765432100,
      note: 'Nhận lương tháng 12',
    };

    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(BalanceToastBanner));
    });
    await flushMicrotasks();

    const touchables = root!.container.queryAll((inst) => inst.type === 'TouchableOpacity');
    const toastCard = touchables[0];
    const cardStyle = StyleSheet.flatten(toastCard.props.style);
    expect(cardStyle.width).toBe(Math.min(360 - 32, 420));

    const texts = root!.container.queryAll((inst) => inst.type === 'Text');
    const walletText = texts.find((t) =>
      String(t.props.children).includes('Ví Tiết Kiệm')
    );
    const balanceText = texts.find((t) =>
      Array.isArray(t.props.children)
        ? t.props.children.join('').includes('Số dư:')
        : String(t.props.children).includes('Số dư:')
    );

    expect(walletText).toBeDefined();
    expect(walletText!.props.numberOfLines).toBe(1);
    expect(walletText!.props.ellipsizeMode).toBe('tail');
    expect(StyleSheet.flatten(walletText!.props.style).flexShrink).toBe(1);

    expect(balanceText).toBeDefined();
    expect(balanceText!.props.numberOfLines).toBe(1);
    expect(balanceText!.props.adjustsFontSizeToFit).toBe(true);
    expect(balanceText!.props.minimumFontScale).toBe(0.85);
    expect(StyleSheet.flatten(balanceText!.props.style).flexShrink).toBe(1);

    const views = root!.container.queryAll((inst) => inst.type === 'View');
    const hasConstrainedContentCol = views.some((v) => {
      const s = StyleSheet.flatten(v.props.style);
      return s.flex === 1 && s.minWidth === 0 && s.overflow === 'hidden';
    });
    expect(hasConstrainedContentCol).toBe(true);

    const hasWrappingDetailsRow = views.some((v) => {
      const s = StyleSheet.flatten(v.props.style);
      return s.flexDirection === 'row' && s.flexWrap === 'wrap';
    });
    expect(hasWrappingDetailsRow).toBe(true);
  });

  it('AnimatedSegmentedTabs configures single-line auto-shrinking centered tab labels', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(AnimatedSegmentedTabs, {
          options: [
            { key: 'list', label: 'Danh sách', badge: 2 },
            { key: 'form', label: '+ Tạo ví' },
            { key: 'transfer', label: 'Chuyển nội bộ' },
          ],
          value: 'transfer',
          onChange: jest.fn(),
          compact: true,
        })
      );
    });
    await flushMicrotasks();

    const texts = root!.container.queryAll((inst) => inst.type === 'Text');
    const transferLabel = texts.find((t) => t.props.children === 'Chuyển nội bộ');

    expect(transferLabel).toBeDefined();
    expect(transferLabel!.props.numberOfLines).toBe(1);
    expect(transferLabel!.props.adjustsFontSizeToFit).toBe(true);
    expect(transferLabel!.props.minimumFontScale).toBe(0.8);
    const labelStyle = StyleSheet.flatten(transferLabel!.props.style);
    expect(labelStyle.flexShrink).toBe(1);
    expect(labelStyle.textAlign).toBe('center');
  });

  it('ModalSheetFrame attaches swipe-to-dismiss panHandlers unless disableSwipeToClose is true', async () => {
    const onClose = jest.fn();

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(ModalSheetFrame, {
          visible: true,
          title: 'Test Sheet',
          onClose,
          children: React.createElement(Text, null, 'Body'),
        })
      );
    });
    await flushMicrotasks();

    const viewsWithPan = root!.container
      .queryAll((inst) => inst.type === 'View')
      .filter((v) => typeof v.props.onMoveShouldSetResponder === 'function');
    expect(viewsWithPan.length).toBe(1);
    expect(capturedPanConfig).not.toBeNull();

    // Tap should not capture; downward drag should capture
    expect(capturedPanConfig!.onMoveShouldSetPanResponder({}, { dy: 0, dx: 0 })).toBe(false);
    expect(capturedPanConfig!.onMoveShouldSetPanResponder({}, { dy: 12, dx: 0 })).toBe(true);

    // Small drag springs back with useNativeDriver: true
    (Animated.spring as jest.Mock).mockClear();
    capturedPanConfig!.onPanResponderRelease({}, { dy: 30, vy: 0.1 });
    expect(onClose).not.toHaveBeenCalled();
    expect(Animated.spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ toValue: 0, useNativeDriver: true })
    );

    // Large drag dismisses
    capturedPanConfig!.onPanResponderRelease({}, { dy: 90, vy: 0.2 });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Now render with disableSwipeToClose: true
    await React.act(async () => {
      root!.render(
        React.createElement(ModalSheetFrame, {
          visible: true,
          title: 'Locked Sheet',
          onClose,
          disableSwipeToClose: true,
          children: React.createElement(Text, null, 'Body'),
        })
      );
    });
    await flushMicrotasks();

    const viewsWithPanDisabled = root!.container
      .queryAll((inst) => inst.type === 'View')
      .filter((v) => typeof v.props.onMoveShouldSetResponder === 'function');
    expect(viewsWithPanDisabled.length).toBe(0);
  });
});

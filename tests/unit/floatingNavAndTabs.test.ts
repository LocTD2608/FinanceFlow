jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { hostUri: 'localhost:8081', extra: {} } },
  expoConfig: { hostUri: 'localhost:8081', extra: {} },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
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
    Ellipse: makeSvgComp('Ellipse'),
    G: makeSvgComp('G'),
    LinearGradient: makeSvgComp('LinearGradient'),
    Path: makeSvgComp('Path'),
    RadialGradient: makeSvgComp('RadialGradient'),
    Rect: makeSvgComp('Rect'),
    Stop: makeSvgComp('Stop'),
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
    stopAnimation(cb?: (v: number) => void) {
      cb?.(this._value);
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
    loop: jest.fn((anim: { start: () => void; stop: () => void }) => {
      const handle = {
        start: () => anim.start?.(),
        stop: jest.fn(() => anim.stop?.()),
      };
      return handle;
    }),
  };

  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    Animated,
    Easing: {
      linear: (t: number) => t,
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
      sin: (t: number) => t,
      ease: (t: number) => t,
    },
    Modal: ({ children, visible, ...props }: Record<string, unknown>) =>
      visible ? React.createElement('Modal', { visible, ...props }, children) : null,
    Platform: {
      OS: 'ios',
      select: (map: Record<string, unknown>) => map.ios ?? map.default,
    },
    PanResponder: {
      create: () => ({ panHandlers: {} }),
    },
    UIManager: {},
    NativeModules: {},
    requireNativeComponent: () => () => null,
    processColor: (color: unknown) => color,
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
    Text: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('Text', props, children),
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
  };
});

import React from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { createRoot, type Root } from 'test-renderer';
import { FloatingBottomNav } from '../../src/components/FloatingBottomNav';
import { AnimatedSegmentedTabs } from '../../src/components/ui/AnimatedSegmentedTabs';
import { CrystalAuraOrb } from '../../src/components/ui/CrystalAuraOrb';
import { MOTION } from '../../src/constants/theme';
import { useFinanceStore } from '../../src/store/useFinanceStore';

const flushMicrotasks = async () => {
  await React.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const flattenStyle = (style: unknown): Record<string, unknown> => {
  if (!style) return {};
  if (Array.isArray(style)) {
    return style.reduce<Record<string, unknown>>(
      (acc, item) => ({ ...acc, ...flattenStyle(item) }),
      {}
    );
  }
  return typeof style === 'object' ? (style as Record<string, unknown>) : {};
};

const getAnimNumber = (val: unknown): number | undefined => {
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && '_value' in val) {
    return (val as { _value: number })._value;
  }
  return undefined;
};

const getLoopHandles = () =>
  (Animated.loop as jest.Mock).mock.results
    .filter((r): r is jest.MockResultReturn<{ stop: jest.Mock }> => r.type === 'return')
    .map((r) => r.value);

describe('Task 3: FloatingBottomNav, AnimatedSegmentedTabs & CrystalAuraOrb', () => {
  let root: Root | null = null;
  let reduceMotionEnabled = false;

  beforeEach(() => {
    reduceMotionEnabled = false;
    jest.clearAllMocks();
    (AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockImplementation(() =>
      Promise.resolve(reduceMotionEnabled)
    );
    (AccessibilityInfo.addEventListener as jest.Mock).mockImplementation(() => ({
      remove: jest.fn(),
    }));
    useFinanceStore.setState({ activeScreen: '05_home', elevated: true });
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  describe('FloatingBottomNav', () => {
    const NAV_LABELS = [
      'Trang chủ',
      'Chiikawa AI',
      'Quét QR Thanh toán',
      'Phân tích chi tiêu',
      'Mục tiêu tích lũy',
    ];

    it('renders all 5 accessible buttons with >= 44x44 touch targets and handles rapid screen switching', async () => {
      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(FloatingBottomNav));
      });
      await flushMicrotasks();

      const buttons = NAV_LABELS.map((label) => {
        const matches = root!.container.queryAll(
          (inst) => inst.type === 'Pressable' && inst.props.accessibilityLabel === label
        );
        expect(matches).toHaveLength(1);
        return matches[0];
      });
      expect(buttons).toHaveLength(5);

      buttons.forEach((btn) => {
        const flat = flattenStyle(btn.props.style);
        expect(Number(flat.minWidth ?? flat.width ?? 0)).toBeGreaterThanOrEqual(44);
        expect(Number(flat.minHeight ?? flat.height ?? 0)).toBeGreaterThanOrEqual(44);
      });

      // Rapid switching across all 5 tabs via press handlers
      const sequence: Array<{ label: string; expectedScreen: string }> = [
        { label: 'Chiikawa AI', expectedScreen: '25_ai' },
        { label: 'Quét QR Thanh toán', expectedScreen: '08_qr_scan' },
        { label: 'Phân tích chi tiêu', expectedScreen: '17_analytics' },
        { label: 'Mục tiêu tích lũy', expectedScreen: '29_goals' },
        { label: 'Trang chủ', expectedScreen: '05_home' },
      ];

      for (const step of sequence) {
        const btn = root!.container.queryAll(
          (inst) => inst.type === 'Pressable' && inst.props.accessibilityLabel === step.label
        )[0];
        await React.act(async () => {
          btn.props.onPress?.({});
        });
        expect(useFinanceStore.getState().activeScreen).toBe(step.expectedScreen);
      }
    });

    it('guards against width <= 0, slides active pill with springTab + useNativeDriver on layout, and fades pill out for QR', async () => {
      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(FloatingBottomNav));
      });
      await flushMicrotasks();

      const layoutViews = root!.container.queryAll(
        (inst) => inst.type === 'View' && typeof inst.props.onLayout === 'function'
      );
      expect(layoutViews.length).toBe(4);

      // Ignore width <= 0 without NaN or spring calls
      (Animated.spring as jest.Mock).mockClear();
      await React.act(async () => {
        layoutViews[0].props.onLayout({ nativeEvent: { layout: { x: 20, width: 0, height: 44 } } });
        layoutViews[1].props.onLayout({ nativeEvent: { layout: { x: 84, width: -10, height: 44 } } });
      });

      const animatedViewsBefore = root!.container.queryAll((inst) => inst.type === 'AnimatedView');
      animatedViewsBefore.forEach((v) => {
        const flat = flattenStyle(v.props.style);
        const transforms = (flat.transform as Array<Record<string, unknown>> | undefined) ?? [];
        transforms.forEach((t) => {
          if ('translateX' in t) {
            expect(Number.isNaN(getAnimNumber(t.translateX))).toBe(false);
          }
        });
      });

      // Measure valid layouts for all 4 non-QR slots
      const slotX = [20, 84, 212, 276];
      await React.act(async () => {
        layoutViews.forEach((view, idx) => {
          view.props.onLayout({
            nativeEvent: { layout: { x: slotX[idx], y: 8, width: 44, height: 44 } },
          });
        });
      });

      (Animated.spring as jest.Mock).mockClear();
      (Animated.timing as jest.Mock).mockClear();

      // Switch to AI tab -> pill slides to slotX[1] (84) via springTab + useNativeDriver: true
      await React.act(async () => {
        useFinanceStore.setState({ activeScreen: '25_ai' });
      });

      expect(Animated.spring).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          toValue: 84,
          tension: MOTION.springTab.tension,
          friction: MOTION.springTab.friction,
          useNativeDriver: true,
        })
      );

      // Switch to QR scan -> pill fades out to opacity 0 and center halo appears
      await React.act(async () => {
        useFinanceStore.setState({ activeScreen: '08_qr_scan' });
      });

      const pillViewOnQr = root!.container.queryAll(
        (inst) => inst.type === 'AnimatedView' && inst.props.pointerEvents === 'none'
      )[0];
      expect(pillViewOnQr).toBeDefined();
      const pillStyleOnQr = flattenStyle(pillViewOnQr.props.style);
      expect(getAnimNumber(pillStyleOnQr.opacity)).toBe(0);

      // Halo ring rendered around center QR orb when QR is active
      const haloViews = root!.container.queryAll(
        (inst) => inst.type === 'View' && inst.props.testID === 'center-orb-halo'
      );
      expect(haloViews.length).toBe(1);
    });

    it('snaps immediately without spring when reducedMotion is true and hides on 01_welcome and 11_qr_otp', async () => {
      reduceMotionEnabled = true;

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(FloatingBottomNav));
      });
      await flushMicrotasks();

      const layoutViews = root!.container.queryAll(
        (inst) => inst.type === 'View' && typeof inst.props.onLayout === 'function'
      );
      await React.act(async () => {
        layoutViews.forEach((view, idx) => {
          view.props.onLayout({
            nativeEvent: { layout: { x: 20 + idx * 64, y: 8, width: 44, height: 44 } },
          });
        });
      });

      (Animated.spring as jest.Mock).mockClear();
      await React.act(async () => {
        useFinanceStore.setState({ activeScreen: '17_analytics' });
      });
      expect(Animated.spring).not.toHaveBeenCalled();

      // Hide on 01_welcome
      await React.act(async () => {
        useFinanceStore.setState({ activeScreen: '01_welcome' });
      });
      expect(root!.container.queryAll((inst) => inst.type === 'Pressable').length).toBe(0);

      // Re-show on 05_home without hook-order mismatch
      await React.act(async () => {
        useFinanceStore.setState({ activeScreen: '05_home' });
      });
      expect(root!.container.queryAll((inst) => inst.type === 'Pressable').length).toBe(5);

      // Hide on 11_qr_otp
      await React.act(async () => {
        useFinanceStore.setState({ activeScreen: '11_qr_otp' });
      });
      expect(root!.container.queryAll((inst) => inst.type === 'Pressable').length).toBe(0);
    });
  });

  describe('AnimatedSegmentedTabs', () => {
    const OPTIONS = [
      { key: 'spending' as const, label: 'Chi tiêu', badge: 2 },
      { key: 'wealth' as const, label: 'Tài sản' },
      { key: 'budget' as const, label: 'Ngân sách' },
    ];

    it.each(['pill', 'underline', 'dark'] as const)(
      'renders %s variant safely before onLayout (width === 0), handles onLayout, and calls onChange on press',
      async (variant) => {
        const onChange = jest.fn();
        await React.act(async () => {
          root = createRoot();
          root.render(
            React.createElement(AnimatedSegmentedTabs, {
              options: OPTIONS,
              value: 'spending',
              onChange,
              variant,
            })
          );
        });
        await flushMicrotasks();

        const pressables = root!.container.queryAll((inst) => inst.type === 'Pressable');
        expect(pressables.length).toBe(3);

        // Non-compact mode enforces minHeight >= 44
        pressables.forEach((btn) => {
          const flat = flattenStyle(btn.props.style);
          expect(Number(flat.minHeight ?? 0)).toBeGreaterThanOrEqual(44);
        });

        // Badge rendered for option with badge: 2
        const texts = root!.container
          .queryAll((inst) => inst.type === 'Text')
          .map((t) => String(t.props.children));
        expect(texts).toContain('2');

        // Layout width === 0 ignored safely
        const slotViews = root!.container.queryAll(
          (inst) => inst.type === 'View' && typeof inst.props.onLayout === 'function'
        );
        expect(slotViews.length).toBe(3);

        await React.act(async () => {
          slotViews[0].props.onLayout({ nativeEvent: { layout: { x: 4, width: 0 } } });
        });

        // Valid layout measurements
        await React.act(async () => {
          slotViews.forEach((slot, idx) => {
            slot.props.onLayout({ nativeEvent: { layout: { x: 4 + idx * 100, width: 100 } } });
          });
        });

        // Press second tab -> calls onChange
        await React.act(async () => {
          pressables[1].props.onPress?.({});
        });
        expect(onChange).toHaveBeenCalledWith('wealth');

        (Animated.spring as jest.Mock).mockClear();

        // Update value prop -> indicator slides via springTab + useNativeDriver: true
        await React.act(async () => {
          root!.render(
            React.createElement(AnimatedSegmentedTabs, {
              options: OPTIONS,
              value: 'wealth',
              onChange,
              variant,
            })
          );
        });

        expect(Animated.spring).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({
            toValue: 104,
            tension: MOTION.springTab.tension,
            friction: MOTION.springTab.friction,
            useNativeDriver: true,
          })
        );
      }
    );

    it('supports compact mode with hitSlop and snaps immediately under reducedMotion', async () => {
      reduceMotionEnabled = true;
      const onChange = jest.fn();

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(AnimatedSegmentedTabs, {
            options: OPTIONS,
            value: 'spending',
            onChange,
            compact: true,
          })
        );
      });
      await flushMicrotasks();

      const pressables = root!.container.queryAll((inst) => inst.type === 'Pressable');
      expect(pressables[0].props.hitSlop).toBeDefined();

      const slotViews = root!.container.queryAll(
        (inst) => inst.type === 'View' && typeof inst.props.onLayout === 'function'
      );
      await React.act(async () => {
        slotViews.forEach((slot, idx) => {
          slot.props.onLayout({ nativeEvent: { layout: { x: 4 + idx * 90, width: 90 } } });
        });
      });

      (Animated.spring as jest.Mock).mockClear();

      await React.act(async () => {
        root!.render(
          React.createElement(AnimatedSegmentedTabs, {
            options: OPTIONS,
            value: 'budget',
            onChange,
            compact: true,
          })
        );
      });

      expect(Animated.spring).not.toHaveBeenCalled();
    });
  });

  describe('CrystalAuraOrb', () => {
    it('renders cleanly in default and active modes using useNativeDriver: true loops and stops loops on unmount', async () => {
      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(CrystalAuraOrb));
      });
      await flushMicrotasks();

      expect(Animated.loop).toHaveBeenCalled();
      const loopHandles = getLoopHandles();
      expect(loopHandles.length).toBeGreaterThanOrEqual(2);

      // Every Animated.timing call uses useNativeDriver: true
      (Animated.timing as jest.Mock).mock.calls.forEach((call: unknown[]) => {
        expect(call[1]).toEqual(expect.objectContaining({ useNativeDriver: true }));
      });

      // Re-render in active mode
      await React.act(async () => {
        root!.render(React.createElement(CrystalAuraOrb, { size: 56, active: true }));
      });
      expect(loopHandles[0].stop).toHaveBeenCalled();

      // Unmount cleans up all current loops
      const latestLoops = getLoopHandles();
      await React.act(async () => {
        root!.unmount();
        root = null;
      });
      latestLoops.forEach((handle) => {
        expect(handle.stop).toHaveBeenCalled();
      });
    });

    it('stops rotation cleanly when paused is true or reducedMotion is true', async () => {
      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(CrystalAuraOrb, { paused: true }));
      });
      await flushMicrotasks();

      expect(Animated.loop).not.toHaveBeenCalled();

      // Also verify reducedMotion = true stops any initial loops and does not start new ones
      await React.act(async () => {
        root!.unmount();
        root = null;
      });

      jest.clearAllMocks();
      reduceMotionEnabled = true;

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(CrystalAuraOrb, { active: false, paused: false }));
      });
      await flushMicrotasks();

      const initialLoops = getLoopHandles();
      initialLoops.forEach((handle) => {
        expect(handle.stop).toHaveBeenCalled();
      });

      (Animated.loop as jest.Mock).mockClear();
      await React.act(async () => {
        root!.render(React.createElement(CrystalAuraOrb, { active: true, paused: false }));
      });
      expect(Animated.loop).not.toHaveBeenCalled();
    });
  });
});

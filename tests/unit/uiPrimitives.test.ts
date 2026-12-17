jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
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
    Animated,
    Easing: {
      linear: (t: number) => t,
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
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
    requireNativeComponent: () => () => null,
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
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
  };
});

import React from 'react';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { createRoot, type Root } from 'test-renderer';
import {
  ModalSheetFrame,
  SectionHeader,
  SurfaceCard,
  TactileButton,
} from '../../src/components/ui/Primitives';
import { useAnimatedNumber } from '../../src/components/MoneyFigure';
import { CompactSegmentedDonut, LiquidSavingsOrb } from '../../src/components/Charts';
import { ScrollableBottomSheet } from '../../src/components/ScrollableBottomSheet';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../src/constants/theme';
import type { BudgetItem } from '../../src/types/finance';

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

describe('Task 4: Shared UI Primitives & Reduced-Motion Data Components', () => {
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
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  describe('SurfaceCard', () => {
    it.each([
      { variant: 'glass' as const, bg: COLORS.surfaceGlass },
      { variant: 'solid' as const, bg: COLORS.surface },
      { variant: 'tinted' as const, bg: COLORS.surfaceSubtle },
      { variant: 'dark' as const, bg: COLORS.surfaceDarkCard },
    ])('renders $variant variant with RADIUS.lg and optional elevation', async ({ variant, bg }) => {
      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(SurfaceCard, {
            variant,
            elevated: true,
            padding: 'xl',
            children: React.createElement(Text, null, 'Card Body'),
          })
        );
      });
      await flushMicrotasks();

      const views = root!.container.queryAll((inst) => inst.type === 'View');
      expect(views.length).toBeGreaterThan(0);

      const cardStyle = flattenStyle(views[0].props.style);
      expect(cardStyle.backgroundColor).toBe(bg);
      expect(cardStyle.borderRadius).toBe(RADIUS.lg);
      expect(cardStyle.padding).toBe(SPACING.xl);
      expect(cardStyle).toMatchObject(SHADOWS.glassCard as Record<string, unknown>);
    });
  });

  describe('TactileButton', () => {
    it('fires onPress when enabled and enforces >= 44px minHeight for md/lg and 36px + hitSlop for sm', async () => {
      const onPress = jest.fn();

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(
            React.Fragment,
            null,
            React.createElement(TactileButton, {
              label: 'Tiếp tục',
              onPress,
              size: 'md',
              variant: 'primary',
            }),
            React.createElement(TactileButton, {
              label: 'Nhỏ',
              onPress,
              size: 'sm',
              variant: 'outline',
            })
          )
        );
      });
      await flushMicrotasks();

      const pressables = root!.container.queryAll((inst) => inst.type === 'Pressable');
      expect(pressables).toHaveLength(2);

      const mdStyle = flattenStyle(pressables[0].props.style);
      expect(Number(mdStyle.minHeight ?? 0)).toBeGreaterThanOrEqual(44);

      const smStyle = flattenStyle(pressables[1].props.style);
      expect(Number(smStyle.minHeight ?? 0)).toBeGreaterThanOrEqual(36);
      expect(pressables[1].props.hitSlop).toBeDefined();

      await React.act(async () => {
        pressables[0].props.onPress?.({});
      });
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('blocks onPress when disabled is true and shows ActivityIndicator + blocks onPress when loading is true', async () => {
      const onPressDisabled = jest.fn();
      const onPressLoading = jest.fn();

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(
            React.Fragment,
            null,
            React.createElement(TactileButton, {
              label: 'Đã khóa',
              onPress: onPressDisabled,
              disabled: true,
            }),
            React.createElement(TactileButton, {
              label: 'Đang xử lý',
              onPress: onPressLoading,
              loading: true,
            })
          )
        );
      });
      await flushMicrotasks();

      const indicators = root!.container.queryAll((inst) => inst.type === 'ActivityIndicator');
      expect(indicators).toHaveLength(1);

      const pressables = root!.container.queryAll((inst) => inst.type === 'Pressable');
      expect(pressables).toHaveLength(2);
      expect(pressables[0].props.disabled).toBe(true);
      expect(pressables[1].props.disabled).toBe(true);

      await React.act(async () => {
        pressables[0].props.onPress?.({});
        pressables[1].props.onPress?.({});
      });

      expect(onPressDisabled).not.toHaveBeenCalled();
      expect(onPressLoading).not.toHaveBeenCalled();
    });
  });

  describe('SectionHeader', () => {
    it('renders title, subtitle, and triggers onAction when actionLabel is pressed', async () => {
      const onAction = jest.fn();

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(SectionHeader, {
            title: 'Giao dịch gần đây',
            subtitle: 'Tháng 11',
            actionLabel: 'Xem tất cả',
            onAction,
          })
        );
      });
      await flushMicrotasks();

      const texts = root!.container
        .queryAll((inst) => inst.type === 'Text')
        .map((t) => String(t.props.children));
      expect(texts).toContain('Giao dịch gần đây');
      expect(texts).toContain('Tháng 11');
      expect(texts).toContain('Xem tất cả');

      const actionBtn = root!.container.queryAll(
        (inst) => inst.type === 'Pressable' && inst.props.accessibilityLabel === 'Xem tất cả'
      )[0];
      expect(actionBtn).toBeDefined();

      await React.act(async () => {
        actionBtn.props.onPress?.({});
      });
      expect(onAction).toHaveBeenCalledTimes(1);
    });
  });

  describe('ModalSheetFrame', () => {
    it('renders header, close button (44x44, accessibilityLabel="Đóng"), safe bottom padding, and calls onClose', async () => {
      const onClose = jest.fn();

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(ModalSheetFrame, {
            visible: true,
            title: 'Chi tiết ngân sách',
            subtitle: 'Cập nhật hạn mức',
            onClose,
            variant: 'dark',
            footer: React.createElement(Text, null, 'Footer Action'),
            children: React.createElement(Text, null, 'Sheet Body'),
          })
        );
      });
      await flushMicrotasks();

      const modals = root!.container.queryAll((inst) => inst.type === 'Modal');
      expect(modals).toHaveLength(1);
      expect(modals[0].props.transparent).toBe(true);
      expect(modals[0].props.animationType).toBe('none');

      const closeBtn = root!.container.queryAll(
        (inst) => inst.type === 'Pressable' && inst.props.accessibilityLabel === 'Đóng'
      )[0];
      expect(closeBtn).toBeDefined();

      const closeStyle = flattenStyle(closeBtn.props.style);
      expect(Number(closeStyle.minWidth ?? closeStyle.width ?? 0)).toBeGreaterThanOrEqual(44);
      expect(Number(closeStyle.minHeight ?? closeStyle.height ?? 0)).toBeGreaterThanOrEqual(44);

      const animatedViews = root!.container.queryAll((inst) => inst.type === 'AnimatedView');
      const sheetContainer = animatedViews.find((v) => {
        const s = flattenStyle(v.props.style);
        return s.borderTopLeftRadius === RADIUS.xl;
      });
      expect(sheetContainer).toBeDefined();
      const sheetFlat = flattenStyle(sheetContainer!.props.style);
      expect(Number(sheetFlat.paddingBottom ?? 0)).toBeGreaterThanOrEqual(24);

      await React.act(async () => {
        closeBtn.props.onPress?.({});
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Reduced-motion data components & ScrollableBottomSheet', () => {
    it('useAnimatedNumber snaps immediately to target without requestAnimationFrame when reduce motion is enabled', async () => {
      reduceMotionEnabled = true;
      const rafSpy = jest.spyOn(global, 'requestAnimationFrame');

      let latest = 0;
      const Probe = ({ target }: { target: number }) => {
        latest = useAnimatedNumber(target, 420);
        return null;
      };

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(Probe, { target: 1000 }));
      });
      await flushMicrotasks();

      rafSpy.mockClear();

      await React.act(async () => {
        root!.render(React.createElement(Probe, { target: 500000 }));
      });

      expect(latest).toBe(500000);
      expect(rafSpy).not.toHaveBeenCalled();

      rafSpy.mockRestore();
    });

    it('CompactSegmentedDonut and LiquidSavingsOrb respect useReducedMotion', async () => {
      reduceMotionEnabled = true;
      const rafSpy = jest.spyOn(global, 'requestAnimationFrame');

      const segA: BudgetItem[] = [
        {
          id: '1',
          name: 'Ăn uống',
          spent: 500000,
          limit: 2000000,
          iconKey: 'coffee',
          txCount: 3,
          color: COLORS.plumSoft,
        },
      ];
      const segB: BudgetItem[] = [
        {
          id: '1',
          name: 'Ăn uống',
          spent: 1500000,
          limit: 2000000,
          iconKey: 'coffee',
          txCount: 8,
          color: COLORS.plumSoft,
        },
      ];

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(
            React.Fragment,
            null,
            React.createElement(CompactSegmentedDonut, { segments: segA }),
            React.createElement(LiquidSavingsOrb, {
              current: 15000000,
              target: 50000000,
              onAction: jest.fn(),
            })
          )
        );
      });
      await flushMicrotasks();

      rafSpy.mockClear();
      (Animated.loop as jest.Mock).mockClear();

      await React.act(async () => {
        root!.render(
          React.createElement(
            React.Fragment,
            null,
            React.createElement(CompactSegmentedDonut, { segments: segB }),
            React.createElement(LiquidSavingsOrb, {
              current: 25000000,
              target: 50000000,
              onAction: jest.fn(),
            })
          )
        );
      });

      expect(rafSpy).not.toHaveBeenCalled();
      expect(Animated.loop).not.toHaveBeenCalled();

      const texts = root!.container
        .queryAll((inst) => inst.type === 'Text')
        .map((t) => String(t.props.children));
      expect(texts).toContain('1.50M');

      rafSpy.mockRestore();
    });

    it('ScrollableBottomSheet uses theme tokens and renders children', async () => {
      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(
            ScrollableBottomSheet,
            null,
            React.createElement(Text, null, 'Bottom Sheet Content')
          )
        );
      });
      await flushMicrotasks();

      const views = root!.container.queryAll((inst) => inst.type === 'View');
      const sheetStyle = flattenStyle(views[0].props.style);
      expect(sheetStyle.backgroundColor).toBe(COLORS.surfaceGlassStrong);
      expect(sheetStyle.borderTopLeftRadius).toBe(RADIUS.xl);
      expect(sheetStyle.borderTopRightRadius).toBe(RADIUS.xl);
      expect(sheetStyle.borderTopColor).toBe(COLORS.surfaceGlassBorder);
    });
  });
});

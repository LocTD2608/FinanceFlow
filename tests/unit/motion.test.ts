jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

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
    parallel: jest.fn((anims: Array<{ start: (cb?: (res: { finished: boolean }) => void) => void; stop: () => void }>) => ({
      start: (cb?: (res: { finished: boolean }) => void) => {
        anims.forEach((a) => a.start());
        cb?.({ finished: true });
      },
      stop: jest.fn(() => {
        anims.forEach((a) => a.stop?.());
      }),
    })),
    sequence: jest.fn((anims: Array<{ start: (cb?: (res: { finished: boolean }) => void) => void; stop: () => void }>) => ({
      start: (cb?: (res: { finished: boolean }) => void) => {
        anims.forEach((a) => a.start());
        cb?.({ finished: true });
      },
      stop: jest.fn(() => {
        anims.forEach((a) => a.stop?.());
      }),
    })),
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
    Animated,
    Easing: {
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
    StyleSheet: {
      create: <T extends Record<string, unknown>>(styles: T) => styles,
      flatten: (style: unknown): Record<string, unknown> => {
        if (!style) return {};
        if (Array.isArray(style)) {
          return style.reduce<Record<string, unknown>>(
            (acc, item) => ({ ...acc, ...((item && typeof item === 'object' ? item : {}) as Record<string, unknown>) }),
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
  AnimatedProgressBar,
  PopInView,
  ScreenEnterView,
  ShimmerSkeleton,
  SpringSheetModal,
  StaggerItem,
  TactilePressable,
  useReducedMotion,
} from '../../src/components/Motion';
import { MOTION } from '../../src/constants/theme';

const flushMicrotasks = async () => {
  await React.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('Motion engine & reduced-motion primitives', () => {
  let root: Root | null = null;
  let reduceMotionEnabled = false;
  let changeListeners: Array<(enabled: boolean) => void> = [];

  beforeEach(() => {
    reduceMotionEnabled = false;
    changeListeners = [];
    jest.clearAllMocks();
    (AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockImplementation(() =>
      Promise.resolve(reduceMotionEnabled)
    );
    (AccessibilityInfo.addEventListener as jest.Mock).mockImplementation(
      (_event: string, handler: (enabled: boolean) => void) => {
        changeListeners.push(handler);
        return {
          remove: jest.fn(() => {
            changeListeners = changeListeners.filter((h) => h !== handler);
          }),
        };
      }
    );
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  it('useReducedMotion reads AccessibilityInfo and subscribes to reduceMotionChanged', async () => {
    reduceMotionEnabled = true;
    let latestValue = false;

    const Probe = () => {
      latestValue = useReducedMotion();
      return null;
    };

    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(Probe));
    });
    await flushMicrotasks();

    expect(latestValue).toBe(true);

    await React.act(async () => {
      changeListeners.forEach((cb) => cb(false));
    });
    expect(latestValue).toBe(false);
  });

  it('snaps ScreenEnterView, PopInView, and StaggerItem to visible resting state when reduced motion is enabled', async () => {
    reduceMotionEnabled = true;

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(ScreenEnterView, {
          screenKey: '05_home',
          transitionKind: 'tab',
          children: React.createElement(PopInView, {
            children: React.createElement(StaggerItem, {
              delay: 120,
              children: React.createElement(Text, null, 'Visible'),
            }),
          }),
        })
      );
    });
    await flushMicrotasks();

    const animatedViews = root!.container.queryAll((inst) => inst.type === 'AnimatedView');
    expect(animatedViews.length).toBe(3);

    animatedViews.forEach((view) => {
      const flat = Array.isArray(view.props.style)
        ? Object.assign({}, ...view.props.style.filter(Boolean))
        : view.props.style;
      const opacityVal =
        typeof flat.opacity === 'number' ? flat.opacity : flat.opacity?._value;
      expect(opacityVal).toBe(1);
    });

    (Animated.timing as jest.Mock).mockClear();
    (Animated.spring as jest.Mock).mockClear();

    await React.act(async () => {
      root!.render(
        React.createElement(ScreenEnterView, {
          screenKey: '29_goals',
          transitionKind: 'tab',
          children: React.createElement(Text, null, 'Goals'),
        })
      );
    });

    expect(Animated.timing).not.toHaveBeenCalled();
    expect(Animated.spring).not.toHaveBeenCalled();
  });

  it('resolves ScreenEnterView transition from prevScreenRef when screenKey changes without updating transitionKind', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(ScreenEnterView, {
          screenKey: '05_home',
          transitionKind: 'none',
          direction: 'forward',
          children: React.createElement(Text, null, 'Home'),
        })
      );
    });
    await flushMicrotasks();

    (Animated.spring as jest.Mock).mockClear();

    // Direct store mutation bypass: screenKey changes from 05_home -> 29_goals while transitionKind remains 'none'
    await React.act(async () => {
      root!.render(
        React.createElement(ScreenEnterView, {
          screenKey: '29_goals',
          transitionKind: 'none',
          direction: 'forward',
          children: React.createElement(Text, null, 'Goals'),
        })
      );
    });

    expect(Animated.spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: 0,
        tension: MOTION.springTab.tension,
        friction: MOTION.springTab.friction,
        useNativeDriver: true,
      })
    );
  });

  it('AnimatedProgressBar clamps <0 and >1 safely and animates with useNativeDriver: true', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(React.createElement(AnimatedProgressBar, { progress: -0.4 }));
    });
    await flushMicrotasks();

    expect(Animated.timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: 0,
        useNativeDriver: true,
      })
    );

    (Animated.timing as jest.Mock).mockClear();

    await React.act(async () => {
      root!.render(React.createElement(AnimatedProgressBar, { progress: 1.75 }));
    });

    expect(Animated.timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: 1,
        useNativeDriver: true,
      })
    );
  });

  it('TactilePressable fires onPress, uses useNativeDriver: true, and supports minTouchTarget', async () => {
    const onPress = jest.fn();

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(
          TactilePressable,
          { onPress, minTouchTarget: true },
          React.createElement(Text, null, 'Tap me')
        )
      );
    });
    await flushMicrotasks();

    const pressables = root!.container.queryAll((inst) => inst.type === 'Pressable');
    expect(pressables.length).toBeGreaterThan(0);

    const target = pressables[0];
    const flatStyle = Array.isArray(target.props.style)
      ? Object.assign({}, ...target.props.style.filter(Boolean))
      : target.props.style;
    expect(flatStyle).toMatchObject({ minHeight: 44, minWidth: 44 });

    await React.act(async () => {
      target.props.onPressIn?.({});
      target.props.onPressOut?.({});
      target.props.onPress?.({});
    });

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Animated.spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: MOTION.pressScale,
        useNativeDriver: true,
      })
    );
  });

  it('TactilePressable hoists positioning styles onto outer AnimatedView and keeps box/visual styles on Pressable', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(
          TactilePressable,
          {
            onPress: jest.fn(),
            style: {
              position: 'absolute',
              top: 44,
              right: 20,
              zIndex: 20,
              width: 36,
              height: 36,
            },
          },
          React.createElement(Text, null, 'Close')
        )
      );
    });
    await flushMicrotasks();

    const animatedViews = root!.container.queryAll((inst) => inst.type === 'AnimatedView');
    const pressables = root!.container.queryAll((inst) => inst.type === 'Pressable');
    expect(animatedViews.length).toBe(1);
    expect(pressables.length).toBe(1);

    const outerFlat = Array.isArray(animatedViews[0].props.style)
      ? Object.assign({}, ...animatedViews[0].props.style.filter(Boolean))
      : animatedViews[0].props.style;
    const innerFlat = Array.isArray(pressables[0].props.style)
      ? Object.assign({}, ...pressables[0].props.style.filter(Boolean))
      : pressables[0].props.style;

    expect(outerFlat).toMatchObject({
      position: 'absolute',
      top: 44,
      right: 20,
      zIndex: 20,
    });
    expect(innerFlat).toMatchObject({
      width: 36,
      height: 36,
    });
    expect(innerFlat.position).toBeUndefined();
    expect(innerFlat.top).toBeUndefined();
    expect(innerFlat.right).toBeUndefined();
    expect(innerFlat.zIndex).toBeUndefined();
  });

  it('ShimmerSkeleton and SpringSheetModal use native driver', async () => {
    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(ShimmerSkeleton, { height: 20, width: '100%' }),
          React.createElement(SpringSheetModal, {
            visible: true,
            onClose: jest.fn(),
            children: React.createElement(Text, null, 'Sheet'),
          })
        )
      );
    });
    await flushMicrotasks();

    expect(Animated.loop).toHaveBeenCalled();
    expect(Animated.spring).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: 0,
        useNativeDriver: true,
      })
    );
  });
});

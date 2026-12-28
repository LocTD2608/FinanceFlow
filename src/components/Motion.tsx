import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  GestureResponderHandlers,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS, MOTION, RADIUS } from '../constants/theme';
import type { ScreenId } from '../types/finance';
import {
  resolveScreenTransition,
  type TransitionDirection,
  type TransitionKind,
} from '../utils/navigationTransition';
import { useKeyboardInset } from '../utils/useKeyboardInset';

export function useReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (typeof AccessibilityInfo?.isReduceMotionEnabled === 'function') {
      Promise.resolve(AccessibilityInfo.isReduceMotionEnabled())
        .then((enabled) => {
          if (mounted) {
            setReducedMotion(Boolean(enabled));
          }
        })
        .catch(() => {});
    }

    const subscription =
      typeof AccessibilityInfo?.addEventListener === 'function'
        ? AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled: boolean) => {
            if (mounted) {
              setReducedMotion(Boolean(enabled));
            }
          })
        : null;

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  return reducedMotion;
}

const resolveDirectionFromProp = (
  kind: TransitionKind,
  direction?: 'forward' | 'back'
): TransitionDirection => {
  if (kind === 'none') return 'none';
  if (kind === 'modal') return 'up';
  return direction === 'back' ? 'left' : 'right';
};

export const ScreenEnterView: React.FC<{
  screenKey: string;
  direction?: 'forward' | 'back';
  transitionKind?: TransitionKind;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ screenKey, direction = 'forward', transitionKind, children, style }) => {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const prevScreenRef = useRef<ScreenId | null>(null);
  const prevPropsRef = useRef<{
    transitionKind?: TransitionKind;
    direction?: 'forward' | 'back';
  }>({ transitionKind, direction });
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    activeAnimRef.current?.stop();

    const snapToResting = () => {
      opacity.setValue(1);
      translateX.setValue(0);
      translateY.setValue(0);
      scale.setValue(1);
    };

    const nextScreen = screenKey as ScreenId;

    if (reducedMotion) {
      snapToResting();
      prevScreenRef.current = nextScreen;
      prevPropsRef.current = { transitionKind, direction };
      return;
    }

    const prevScreen = prevScreenRef.current;
    if (prevScreen === nextScreen) {
      return;
    }

    let kind: TransitionKind = 'none';
    let dir: TransitionDirection = 'none';

    if (prevScreen === null) {
      if (transitionKind && transitionKind !== 'none') {
        kind = transitionKind;
        dir = resolveDirectionFromProp(transitionKind, direction);
      }
    } else {
      const resolved = resolveScreenTransition(prevScreen, nextScreen);
      const propsChanged =
        transitionKind !== prevPropsRef.current.transitionKind ||
        direction !== prevPropsRef.current.direction;
      if (transitionKind && transitionKind !== 'none' && propsChanged) {
        kind = transitionKind;
        dir = resolveDirectionFromProp(transitionKind, direction);
      } else {
        kind = resolved.kind;
        dir = resolved.direction;
      }
    }

    prevScreenRef.current = nextScreen;
    prevPropsRef.current = { transitionKind, direction };

    if (kind === 'none') {
      snapToResting();
      return;
    }

    let anim: Animated.CompositeAnimation;

    if (kind === 'tab') {
      const startX = dir === 'right' ? 36 : -36;
      translateX.setValue(startX);
      translateY.setValue(0);
      scale.setValue(1);
      opacity.setValue(0.75);
      anim = Animated.parallel([
        Animated.spring(translateX, {
          toValue: 0,
          ...MOTION.springTab,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
    } else if (kind === 'subtab') {
      const startX = dir === 'right' ? 18 : -18;
      translateX.setValue(startX);
      translateY.setValue(0);
      scale.setValue(1);
      opacity.setValue(0.65);
      anim = Animated.parallel([
        Animated.timing(translateX, {
          toValue: 0,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
    } else if (kind === 'modal') {
      translateX.setValue(0);
      translateY.setValue(28);
      scale.setValue(1);
      opacity.setValue(0.45);
      anim = Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          ...MOTION.springSnappy,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
    } else {
      const startX = dir === 'right' ? 40 : -40;
      translateX.setValue(startX);
      translateY.setValue(0);
      scale.setValue(0.985);
      opacity.setValue(0.35);
      anim = Animated.parallel([
        Animated.timing(translateX, {
          toValue: 0,
          duration: MOTION.durationNormal,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: MOTION.durationNormal,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: MOTION.durationNormal,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
    }

    activeAnimRef.current = anim;
    anim.start();

    return () => {
      anim.stop();
    };
  }, [screenKey, reducedMotion, direction, transitionKind, opacity, translateX, translateY, scale]);

  return (
    <Animated.View
      style={[
        {
          flex: 1,
          opacity,
          transform: [{ translateX }, { translateY }, { scale }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
};

export const StaggerItem: React.FC<{
  delay?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ delay = 60, children, style }) => {
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    activeAnimRef.current?.stop();

    if (reducedMotion) {
      progress.setValue(1);
      return;
    }

    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 320,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    activeAnimRef.current = anim;
    anim.start();

    return () => {
      anim.stop();
    };
  }, [delay, progress, reducedMotion]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });

  return (
    <Animated.View style={[{ opacity: progress, transform: [{ translateX }] }, style]}>
      {children}
    </Animated.View>
  );
};

export const PopInView: React.FC<{
  children: React.ReactNode;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ children, duration = 260, style }) => {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const scale = useRef(new Animated.Value(reducedMotion ? 1 : 0.88)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : 16)).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    activeAnimRef.current?.stop();

    if (reducedMotion) {
      opacity.setValue(1);
      scale.setValue(1);
      translateY.setValue(0);
      return;
    }

    opacity.setValue(0);
    scale.setValue(0.88);
    translateY.setValue(16);

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: Math.min(duration, 220),
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        bounciness: 9,
        speed: 16,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    activeAnimRef.current = anim;
    anim.start();

    return () => {
      anim.stop();
    };
  }, [duration, opacity, scale, translateY, reducedMotion]);

  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }, { scale }] }, style]}>
      {children}
    </Animated.View>
  );
};

interface SwipeDeckViewProps {
  /** Key/index hiện tại để phát hoạt họa trượt 2D khi đổi tháng */
  itemKey: string;
  itemIndex: number;
  swipeEnabled?: boolean;
  canSwipeLeft?: boolean;
  canSwipeRight?: boolean;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Container hỗ trợ kéo/vuốt ngang theo sát ngón tay/chuột kèm hoạt họa 2D
 * (translateX + opacity + scale + bật nảy đàn hồi khi tới mép).
 */
export const SwipeDeckView: React.FC<SwipeDeckViewProps> = ({
  itemKey,
  itemIndex,
  swipeEnabled = true,
  canSwipeLeft = true,
  canSwipeRight = true,
  onSwipeLeft,
  onSwipeRight,
  children,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const prevIndexRef = useRef(itemIndex);
  const swipeTriggeredRef = useRef<'left' | 'right' | null>(null);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const isExitingRef = useRef(false);

  const stopActiveAnim = () => {
    activeAnimRef.current?.stop();
    activeAnimRef.current = null;
  };

  const stateRef = useRef({
    swipeEnabled,
    canSwipeLeft,
    canSwipeRight,
    onSwipeLeft,
    onSwipeRight,
  });
  stateRef.current = { swipeEnabled, canSwipeLeft, canSwipeRight, onSwipeLeft, onSwipeRight };

  useEffect(() => {
    stopActiveAnim();
    isExitingRef.current = false;

    const prevIdx = prevIndexRef.current;
    prevIndexRef.current = itemIndex;
    if (prevIdx === itemIndex && !swipeTriggeredRef.current) return;

    const dir = swipeTriggeredRef.current;
    swipeTriggeredRef.current = null;

    if (reducedMotion) {
      translateX.setValue(0);
      opacity.setValue(1);
      scale.setValue(1);
      return;
    }

    // Nếu đổi bằng cách bấm nút (không qua vuốt), tự suy ra hướng trượt
    const enterFrom =
      dir === 'left'
        ? 56
        : dir === 'right'
        ? -56
        : itemIndex > prevIdx
        ? 44
        : -44;

    translateX.setValue(enterFrom);
    opacity.setValue(0.35);
    scale.setValue(0.975);

    const anim = Animated.parallel([
      Animated.spring(translateX, {
        toValue: 0,
        tension: 120,
        friction: 15,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        tension: 140,
        friction: 14,
        useNativeDriver: true,
      }),
    ]);
    activeAnimRef.current = anim;
    anim.start();

    return () => {
      anim.stop();
    };
  }, [itemKey, itemIndex, reducedMotion, translateX, opacity, scale]);

  const snapBack = () => {
    stopActiveAnim();
    isExitingRef.current = false;
    const anim = Animated.parallel([
      Animated.spring(translateX, {
        toValue: 0,
        tension: 150,
        friction: 13,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        tension: 150,
        friction: 13,
        useNativeDriver: true,
      }),
    ]);
    activeAnimRef.current = anim;
    anim.start();
  };

  const panResponder = useMemo(
    () =>
      typeof PanResponder?.create === 'function'
        ? PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) =>
          stateRef.current.swipeEnabled &&
          Math.abs(g.dx) > 10 &&
          Math.abs(g.dx) > Math.abs(g.dy),
        onMoveShouldSetPanResponderCapture: (_, g) =>
          stateRef.current.swipeEnabled &&
          Math.abs(g.dx) > 12 &&
          Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => {
          stopActiveAnim();
          isExitingRef.current = false;
          const { canSwipeLeft: leftOk, canSwipeRight: rightOk } = stateRef.current;
          const canMove = (g.dx < 0 && leftOk) || (g.dx > 0 && rightOk);
          const dampedDx = canMove
            ? Math.max(-120, Math.min(120, g.dx * 0.72))
            : Math.max(-34, Math.min(34, g.dx * 0.24));
          translateX.setValue(dampedDx);
          opacity.setValue(Math.max(0.72, 1 - Math.abs(dampedDx) / 360));
          scale.setValue(Math.max(0.975, 1 - Math.abs(dampedDx) / 3200));
        },
        onPanResponderRelease: (_, g) => {
          if (isExitingRef.current) return;
          const {
            canSwipeLeft: leftOk,
            canSwipeRight: rightOk,
            onSwipeLeft: handleLeft,
            onSwipeRight: handleRight,
          } = stateRef.current;

          if ((g.dx < -26 || g.vx < -0.28) && leftOk && handleLeft) {
            stopActiveAnim();
            isExitingRef.current = true;
            swipeTriggeredRef.current = 'left';
            const anim = Animated.parallel([
              Animated.timing(translateX, {
                toValue: -72,
                duration: 110,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.timing(opacity, {
                toValue: 0.25,
                duration: 110,
                useNativeDriver: true,
              }),
            ]);
            activeAnimRef.current = anim;
            anim.start(({ finished }) => {
              isExitingRef.current = false;
              if (finished) handleLeft();
            });
          } else if ((g.dx > 26 || g.vx > 0.28) && rightOk && handleRight) {
            stopActiveAnim();
            isExitingRef.current = true;
            swipeTriggeredRef.current = 'right';
            const anim = Animated.parallel([
              Animated.timing(translateX, {
                toValue: 72,
                duration: 110,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.timing(opacity, {
                toValue: 0.25,
                duration: 110,
                useNativeDriver: true,
              }),
            ]);
            activeAnimRef.current = anim;
            anim.start(({ finished }) => {
              isExitingRef.current = false;
              if (finished) handleRight();
            });
          } else {
            snapBack();
          }
        },
        onPanResponderTerminate: snapBack,
      })
        : { panHandlers: {} },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        {
          opacity,
          transform: [{ translateX }, { scale }],
          ...(Platform.OS === 'web' ? ({ userSelect: 'none', cursor: 'grab' } as object) : {}),
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
};

const HOISTED_TACTILE_STYLE_KEYS = new Set<string>([
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
  'alignSelf',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'elevation',
]);

function splitTactileStyles(flatStyle: ViewStyle | null | undefined): {
  outerStyle: ViewStyle | undefined;
  innerStyle: ViewStyle | undefined;
} {
  if (!flatStyle) {
    return { outerStyle: undefined, innerStyle: undefined };
  }
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flatStyle)) {
    if (value === undefined) continue;
    if (HOISTED_TACTILE_STYLE_KEYS.has(key)) {
      outer[key] = value;
    } else {
      inner[key] = value;
    }
  }
  return {
    outerStyle: Object.keys(outer).length > 0 ? (outer as ViewStyle) : undefined,
    innerStyle: Object.keys(inner).length > 0 ? (inner as ViewStyle) : undefined,
  };
}

export type TactilePressableProps = PressableProps & {
  scaleTo?: number;
  minTouchTarget?: boolean;
};

export const TactilePressable: React.FC<TactilePressableProps> = ({
  scaleTo,
  minTouchTarget = false,
  disabled,
  onPressIn,
  onPressOut,
  style,
  children,
  ...rest
}) => {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (disabled || reducedMotion) {
      scale.setValue(1);
    }
  }, [disabled, reducedMotion, scale]);

  const handlePressIn: PressableProps['onPressIn'] = (event) => {
    if (!disabled && !reducedMotion) {
      Animated.spring(scale, {
        toValue: scaleTo ?? MOTION.pressScale,
        ...MOTION.springSnappy,
        useNativeDriver: true,
      }).start();
    }
    onPressIn?.(event);
  };

  const handlePressOut: PressableProps['onPressOut'] = (event) => {
    if (!disabled && !reducedMotion) {
      Animated.spring(scale, {
        toValue: 1,
        ...MOTION.springSnappy,
        useNativeDriver: true,
      }).start();
    }
    onPressOut?.(event);
  };

  const isStyleFn = typeof style === 'function';
  const flatStyle = isStyleFn
    ? undefined
    : StyleSheet.flatten(style as StyleProp<ViewStyle>);
  const { outerStyle, innerStyle } = splitTactileStyles(flatStyle);

  return (
    <Animated.View
      style={[
        { transform: [{ scale }] },
        outerStyle,
        minTouchTarget ? styles.minTouchTarget : undefined,
      ]}
    >
      <Pressable
        {...rest}
        disabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={
          isStyleFn
            ? (state) => [minTouchTarget ? styles.minTouchTarget : undefined, style(state)]
            : [minTouchTarget ? styles.minTouchTarget : undefined, innerStyle]
        }
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};

export const AnimatedProgressBar: React.FC<{
  progress: number;
  color?: string;
  trackColor?: string;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}> = ({
  progress,
  color = COLORS.plumAccent,
  trackColor = COLORS.bgChip,
  height = 8,
  radius = RADIUS.pill,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const [trackWidth, setTrackWidth] = useState(0);
  const animProgress = useRef(new Animated.Value(reducedMotion ? clamped : 0)).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    activeAnimRef.current?.stop();

    if (reducedMotion) {
      animProgress.setValue(clamped);
      return;
    }

    const anim = Animated.timing(animProgress, {
      toValue: clamped,
      duration: MOTION.durationNormal,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    activeAnimRef.current = anim;
    anim.start();

    return () => {
      anim.stop();
    };
  }, [clamped, reducedMotion, animProgress]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && nextWidth !== trackWidth) {
      setTrackWidth(nextWidth);
    }
  };

  const translateX = animProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-trackWidth / 2, 0],
  });

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.progressTrack,
        { height, borderRadius: radius, backgroundColor: trackColor },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.progressFill,
          {
            backgroundColor: color,
            borderRadius: radius,
            transform: [{ translateX }, { scaleX: animProgress }],
          },
        ]}
      />
    </View>
  );
};

export const ShimmerSkeleton: React.FC<{
  width?: number | string;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ width = '100%', height, radius = RADIUS.sm, style }) => {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 0.65 : 0.45)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(0.65);
      return;
    }

    opacity.setValue(0.45);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.85,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [reducedMotion, opacity]);

  return (
    <Animated.View
      style={[
        {
          width: width as ViewStyle['width'],
          height,
          borderRadius: radius,
          backgroundColor: COLORS.bgChip,
          opacity,
        },
        style,
      ]}
    />
  );
};

const SHEET_DISMISS_OFFSET = 320;

export const SpringSheetModal: React.FC<{
  visible: boolean;
  onClose?: () => void;
  disableSwipeToClose?: boolean;
  children:
    | React.ReactNode
    | ((dragHandlers: GestureResponderHandlers) => React.ReactNode);
  backdropStyle?: StyleProp<ViewStyle>;
  sheetStyle?: StyleProp<ViewStyle>;
}> = ({
  visible,
  onClose,
  disableSwipeToClose = false,
  children,
  backdropStyle,
  sheetStyle,
}) => {
  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(visible);
  const { keyboardHeight } = useKeyboardInset(rendered);
  const wasVisibleRef = useRef(false);
  const backdropOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const translateY = useRef(
    new Animated.Value(visible ? 0 : SHEET_DISMISS_OFFSET)
  ).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const onCloseRef = useRef(onClose);
  const disableSwipeRef = useRef(disableSwipeToClose);
  const reducedMotionRef = useRef(reducedMotion);
  onCloseRef.current = onClose;
  disableSwipeRef.current = disableSwipeToClose;
  reducedMotionRef.current = reducedMotion;

  const panResponder = useMemo(
    () =>
      typeof PanResponder?.create === 'function'
        ? PanResponder.create({
            onStartShouldSetPanResponder: () =>
              !disableSwipeRef.current && !!onCloseRef.current,
            onStartShouldSetPanResponderCapture: () => false,
            onMoveShouldSetPanResponder: (_, gestureState) =>
              !disableSwipeRef.current &&
              !!onCloseRef.current &&
              gestureState.dy > 6 &&
              Math.abs(gestureState.dy) > Math.abs(gestureState.dx),
            onMoveShouldSetPanResponderCapture: (_, gestureState) =>
              !disableSwipeRef.current &&
              !!onCloseRef.current &&
              gestureState.dy > 8 &&
              Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.2,
            onPanResponderTerminationRequest: () => false,
            onPanResponderMove: (_, gestureState) => {
              if (gestureState.dy > 0) {
                translateY.setValue(gestureState.dy);
              }
            },
            onPanResponderRelease: (_, gestureState) => {
              if (gestureState.dy > 75 || gestureState.vy > 0.5) {
                onCloseRef.current?.();
                return;
              }
              if (reducedMotionRef.current) {
                translateY.setValue(0);
                return;
              }
              Animated.spring(translateY, {
                toValue: 0,
                ...MOTION.springSnappy,
                useNativeDriver: true,
              }).start();
            },
            onPanResponderTerminate: () => {
              if (reducedMotionRef.current) {
                translateY.setValue(0);
                return;
              }
              Animated.spring(translateY, {
                toValue: 0,
                ...MOTION.springSnappy,
                useNativeDriver: true,
              }).start();
            },
          })
        : { panHandlers: {} },
    [translateY]
  );

  useEffect(() => {
    activeAnimRef.current?.stop();

    if (visible) {
      wasVisibleRef.current = true;
      setRendered(true);
      if (reducedMotion) {
        backdropOpacity.setValue(1);
        translateY.setValue(0);
        return;
      }

      backdropOpacity.setValue(0);
      translateY.setValue(SHEET_DISMISS_OFFSET);
      const anim = Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          ...MOTION.springSnappy,
          useNativeDriver: true,
        }),
      ]);
      activeAnimRef.current = anim;
      anim.start();
    } else if (wasVisibleRef.current) {
      wasVisibleRef.current = false;
      if (reducedMotion) {
        backdropOpacity.setValue(0);
        translateY.setValue(SHEET_DISMISS_OFFSET);
        setRendered(false);
        return;
      }

      const anim = Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: SHEET_DISMISS_OFFSET,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      activeAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (finished) {
          setRendered(false);
        }
      });
    }

    return () => {
      activeAnimRef.current?.stop();
    };
  }, [visible, reducedMotion, backdropOpacity, translateY]);

  if (!rendered) {
    return null;
  }

  const dragHandlers: GestureResponderHandlers =
    !disableSwipeToClose && onClose ? panResponder.panHandlers : {};

  return (
    <Modal
      transparent
      animationType="none"
      visible={rendered}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.sheetRoot,
          Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight },
        ]}
      >
        <Animated.View
          style={[styles.sheetBackdrop, { opacity: backdropOpacity }, backdropStyle]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={[styles.sheetContainer, { transform: [{ translateY }] }, sheetStyle]}
        >
          {typeof children === 'function' ? children(dragHandlers) : children}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  minTouchTarget: {
    minHeight: 44,
    minWidth: 44,
  },
  progressTrack: {
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    height: '100%',
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: COLORS.overlay,
  },
  sheetContainer: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
  },
});

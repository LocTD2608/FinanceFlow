import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';

export const ScreenEnterView: React.FC<{
  screenKey: string;
  direction?: 'forward' | 'back';
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ screenKey, direction = 'forward', children, style }) => {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [screenKey, progress]);

  const startX = direction === 'forward' ? 44 : -44;
  const opacity = progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.25, 0.9, 1] });
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [startX, 0] });

  return (
    <Animated.View
      style={[
        { flex: 1, opacity, transform: [{ translateX }] },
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
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 320,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [delay, progress]);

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
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.88)).current;
  const translateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    opacity.setValue(0);
    scale.setValue(0.88);
    translateY.setValue(16);

    Animated.parallel([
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
    ]).start();
  }, [duration, opacity, scale, translateY]);

  return (
    <Animated.View
      style={[{ opacity, transform: [{ translateY }, { scale }] }, style]}
    >
      {children}
    </Animated.View>
  );
};

interface SwipeDeckViewProps {
  /** Key/index hiện tại để phát hoạt họa trượt 2D khi đổi tháng */
  itemKey: string;
  itemIndex: number;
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
  canSwipeLeft = true,
  canSwipeRight = true,
  onSwipeLeft,
  onSwipeRight,
  children,
  style,
}) => {
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const prevIndexRef = useRef(itemIndex);
  const swipeTriggeredRef = useRef<'left' | 'right' | null>(null);

  const stateRef = useRef({
    canSwipeLeft,
    canSwipeRight,
    onSwipeLeft,
    onSwipeRight,
  });
  stateRef.current = { canSwipeLeft, canSwipeRight, onSwipeLeft, onSwipeRight };

  useEffect(() => {
    const prevIdx = prevIndexRef.current;
    prevIndexRef.current = itemIndex;
    if (prevIdx === itemIndex && !swipeTriggeredRef.current) return;

    const dir = swipeTriggeredRef.current;
    swipeTriggeredRef.current = null;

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

    Animated.parallel([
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
    ]).start();
  }, [itemKey, itemIndex, translateX, opacity, scale]);

  const snapBack = () => {
    Animated.parallel([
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
    ]).start();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
        onMoveShouldSetPanResponderCapture: (_, g) =>
          Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => {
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
          const {
            canSwipeLeft: leftOk,
            canSwipeRight: rightOk,
            onSwipeLeft: handleLeft,
            onSwipeRight: handleRight,
          } = stateRef.current;

          if ((g.dx < -26 || g.vx < -0.28) && leftOk && handleLeft) {
            swipeTriggeredRef.current = 'left';
            Animated.parallel([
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
            ]).start(() => {
              handleLeft();
            });
          } else if ((g.dx > 26 || g.vx > 0.28) && rightOk && handleRight) {
            swipeTriggeredRef.current = 'right';
            Animated.parallel([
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
            ]).start(() => {
              handleRight();
            });
          } else {
            snapBack();
          }
        },
        onPanResponderTerminate: snapBack,
      }),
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

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';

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

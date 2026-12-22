import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';

export interface KeyboardScreenRootProps {
  keyboardHeight: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Wrapper cho các màn hình full-screen có TextInput:
 * - iOS: sử dụng KeyboardAvoidingView behavior="padding"
 * - Android (Edge-to-Edge): co chiều cao vùng hiển thị bằng paddingBottom = keyboardHeight
 */
export const KeyboardScreenRoot: React.FC<KeyboardScreenRootProps> = ({
  keyboardHeight,
  style,
  children,
}) => {
  const mergedStyle: StyleProp<ViewStyle> = [
    style,
    Platform.OS === 'android' && keyboardHeight > 0
      ? { paddingBottom: keyboardHeight }
      : undefined,
  ];

  if (Platform.OS === 'ios' && KeyboardAvoidingView) {
    return (
      <KeyboardAvoidingView behavior="padding" style={mergedStyle}>
        {children}
      </KeyboardAvoidingView>
    );
  }

  return <View style={mergedStyle}>{children}</View>;
};

/**
 * Tự động cuộn ScrollView tới vị trí ô input đang focus ngay cả khi bàn phím Android mở trễ ~120ms.
 */
export function scheduleScrollTo(
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>,
  target: 'end' | number
): void {
  const run = () => {
    const node = scrollRef.current;
    if (!node) return;
    if (target === 'end') {
      node.scrollToEnd?.({ animated: true });
    } else {
      node.scrollTo?.({ y: target, animated: true });
    }
  };
  run();
  const timer = setTimeout(run, 140);
  (timer as unknown as { unref?: () => void })?.unref?.();
}

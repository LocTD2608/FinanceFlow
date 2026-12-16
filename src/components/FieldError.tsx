import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { COLORS } from '../constants/theme';

interface FieldErrorProps {
  message?: string | null;
  style?: StyleProp<TextStyle>;
}

/**
 * Hiển thị thông báo lỗi inline nhỏ gọn ngay bên dưới input.
 */
export const FieldError: React.FC<FieldErrorProps> = ({ message, style }) => {
  if (!message) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.errorText, style]}>
      {message}
    </Text>
  );
};

const styles = StyleSheet.create({
  errorText: {
    marginTop: 5,
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.red,
  },
});

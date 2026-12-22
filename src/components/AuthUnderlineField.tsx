import React, { useState } from 'react';
import { KeyboardTypeOptions, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { COLORS, RADIUS, SPACING } from '../constants/theme';
import { FieldError } from './FieldError';

interface AuthUnderlineFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  isValid?: boolean;
  rightSlot?: React.ReactNode;
  error?: string | null;
  maxLength?: number;
  inputRef?: React.RefObject<React.ComponentRef<typeof TextInput> | null>;
  onFocus?: () => void;
}

export const AuthUnderlineField: React.FC<AuthUnderlineFieldProps> = ({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType = 'default',
  isValid = false,
  rightSlot = null,
  error = null,
  maxLength,
  inputRef,
  onFocus,
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text
        style={[
          styles.label,
          focused && styles.labelFocused,
          !!error && styles.labelError,
        ]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.inputRow,
          focused && styles.inputRowFocused,
          !!error && styles.inputRowError,
        ]}
      >
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.placeholder}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          maxLength={maxLength}
          autoCapitalize="none"
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
        {rightSlot}
        <View style={[styles.checkWrap, isValid ? styles.checkValid : styles.checkInvalid]}>
          <Check size={15} strokeWidth={2.6} color={isValid ? COLORS.green : COLORS.placeholder} />
        </View>
      </View>
      <FieldError message={error} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 2,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  labelFocused: {
    color: COLORS.plumAccent,
  },
  labelError: {
    color: COLORS.red,
  },
  inputRow: {
    marginTop: SPACING.xs,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.bgBorderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  inputRowFocused: {
    borderBottomColor: COLORS.plumSoft,
  },
  inputRowError: {
    borderBottomColor: COLORS.red,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingVertical: 2,
  },
  checkWrap: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkValid: {
    opacity: 1,
  },
  checkInvalid: {
    opacity: 0.3,
  },
});

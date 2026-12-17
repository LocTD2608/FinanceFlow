import React, { useState } from 'react';
import { KeyboardTypeOptions, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { COLORS, RADIUS, SPACING } from '../constants/theme';

interface AuthUnderlineFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  isValid?: boolean;
  rightSlot?: React.ReactNode;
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
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, focused && styles.labelFocused]}>{label}</Text>
      <View style={[styles.inputRow, focused && styles.inputRowFocused]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.placeholder}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize="none"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
        {rightSlot}
        <View style={[styles.checkWrap, isValid ? styles.checkValid : styles.checkInvalid]}>
          <Check size={15} strokeWidth={2.6} color={isValid ? COLORS.green : COLORS.placeholder} />
        </View>
      </View>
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

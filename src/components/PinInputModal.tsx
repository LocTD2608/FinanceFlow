import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  Fingerprint,
  ScanFace,
  Delete,
  Lock,
  CircleAlert,
} from 'lucide-react-native';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../constants/theme';
import { TactilePressable, useReducedMotion } from './Motion';
import { ModalSheetFrame } from './ui/Primitives';

export interface PinInputModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onConfirm: (pin: string) => void;
  onCancel: () => void;
  onForgotPin?: () => void;
  onBiometricSuccess?: () => void;
  errorMessage?: string;
  isLoading?: boolean;
  lockRemainingSeconds?: number;
}

export interface PinDotsProps {
  length?: number;
  value: string;
  hasError?: boolean;
}

export const PinDots: React.FC<PinDotsProps> = ({
  length = 6,
  value,
  hasError = false,
}) => {
  const dots = Array.from({ length }, (_, i) => i);
  return (
    <View style={dotStyles.container}>
      {dots.map((index) => {
        const isFilled = index < value.length;
        return (
          <View
            key={index}
            style={[
              dotStyles.dot,
              isFilled && dotStyles.dotFilled,
              hasError && dotStyles.dotError,
              isFilled && hasError && dotStyles.dotFilledError,
            ]}
          />
        );
      })}
    </View>
  );
};

export interface NumericKeypadProps {
  onPressDigit: (digit: string) => void;
  onPressDelete: () => void;
  onPressBiometric?: () => void;
  biometricType?: 'fingerprint' | 'face' | null;
  showBiometric?: boolean;
  disabled?: boolean;
  compact?: boolean;
}

export const NumericKeypad: React.FC<NumericKeypadProps> = ({
  onPressDigit,
  onPressDelete,
  onPressBiometric,
  biometricType = 'fingerprint',
  showBiometric = false,
  disabled = false,
  compact = false,
}) => {
  const digits = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
  ];
  const keySizeStyle = compact ? keypadStyles.keyCompact : null;

  return (
    <View
      style={[
        keypadStyles.container,
        compact && keypadStyles.containerCompact,
        disabled && keypadStyles.containerDisabled,
      ]}
    >
      {digits.map((row, rowIndex) => (
        <View key={rowIndex} style={[keypadStyles.row, compact && keypadStyles.rowCompact]}>
          {row.map((digit) => (
            <TactilePressable
              key={digit}
              scaleTo={0.94}
              style={[keypadStyles.key, keySizeStyle]}
              onPress={() => onPressDigit(digit)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`Số ${digit}`}
            >
              <Text style={[keypadStyles.keyText, compact && keypadStyles.keyTextCompact]}>
                {digit}
              </Text>
            </TactilePressable>
          ))}
        </View>
      ))}

      {/* Row 4: Biometric, 0, Backspace */}
      <View style={[keypadStyles.row, compact && keypadStyles.rowCompact]}>
        {showBiometric && onPressBiometric ? (
          <TactilePressable
            scaleTo={0.94}
            style={[keypadStyles.keyAction, keySizeStyle]}
            onPress={onPressBiometric}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={
              biometricType === 'face' ? 'Xác thực khuôn mặt' : 'Xác thực vân tay'
            }
          >
            {biometricType === 'face' ? (
              <ScanFace
                size={compact ? 24 : 28}
                color={disabled ? COLORS.textMuted : COLORS.plumAccent}
              />
            ) : (
              <Fingerprint
                size={compact ? 24 : 28}
                color={disabled ? COLORS.textMuted : COLORS.plumAccent}
              />
            )}
          </TactilePressable>
        ) : (
          <View style={[keypadStyles.keyPlaceholder, compact && keypadStyles.keyCompactPlaceholder]} />
        )}

        <TactilePressable
          scaleTo={0.94}
          style={[keypadStyles.key, keySizeStyle]}
          onPress={() => onPressDigit('0')}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Số 0"
        >
          <Text style={[keypadStyles.keyText, compact && keypadStyles.keyTextCompact]}>0</Text>
        </TactilePressable>

        <TactilePressable
          scaleTo={0.94}
          style={[keypadStyles.keyAction, keySizeStyle]}
          onPress={onPressDelete}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Xóa một số"
        >
          <Delete
            size={compact ? 23 : 26}
            color={disabled ? COLORS.textMuted : COLORS.textSecondary}
          />
        </TactilePressable>
      </View>
    </View>
  );
};

export default function PinInputModal({
  visible,
  title = 'Nhập mã PIN',
  subtitle = 'Nhập mã PIN gồm 6 chữ số để xác thực giao dịch',
  onConfirm,
  onCancel,
  onForgotPin,
  onBiometricSuccess,
  errorMessage,
  isLoading = false,
  lockRemainingSeconds = 0,
}: PinInputModalProps) {
  const reducedMotion = useReducedMotion();
  const [pin, setPin] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(lockRemainingSeconds || 0);
  const [biometricType, setBiometricType] = useState<'fingerprint' | 'face' | null>(null);
  const shakeX = useRef(new Animated.Value(0)).current;
  const shakeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  // Sync lockout countdown
  useEffect(() => {
    setSecondsLeft(lockRemainingSeconds || 0);
  }, [lockRemainingSeconds]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [secondsLeft]);

  // Reset PIN on open
  useEffect(() => {
    if (visible) {
      setPin('');
      shakeX.setValue(0);
    }
  }, [visible, shakeX]);

  // Shake dots gently on error (skip when reduced motion enabled) and clear PIN
  useEffect(() => {
    shakeAnimRef.current?.stop();
    if (!errorMessage) {
      shakeX.setValue(0);
      return;
    }

    if (!reducedMotion) {
      shakeX.setValue(0);
      const anim = Animated.sequence([
        Animated.timing(shakeX, { toValue: -10, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 10, duration: 55, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -7, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 7, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 0, duration: 45, useNativeDriver: true }),
      ]);
      shakeAnimRef.current = anim;
      anim.start();
    } else {
      shakeX.setValue(0);
    }

    const timer = setTimeout(() => {
      setPin('');
    }, 350);
    return () => {
      clearTimeout(timer);
      shakeAnimRef.current?.stop();
    };
  }, [errorMessage, reducedMotion, shakeX]);

  // Detect biometric hardware
  useEffect(() => {
    if (!visible) return;
    let isMounted = true;
    (async () => {
      try {
        const hasHw = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        if (hasHw && isEnrolled) {
          const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
          if (isMounted) {
            if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
              setBiometricType('face');
            } else {
              setBiometricType('fingerprint');
            }
          }
        } else if (isMounted) {
          setBiometricType(null);
        }
      } catch {
        if (isMounted) setBiometricType(null);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [visible]);

  const isLocked = secondsLeft > 0;
  const isKeypadDisabled = isLoading || isLocked;

  const handleDigitPress = (digit: string) => {
    if (isKeypadDisabled || pin.length >= 6) return;
    const nextPin = pin + digit;
    setPin(nextPin);
    if (nextPin.length === 6) {
      onConfirm(nextPin);
    }
  };

  const handleDeletePress = () => {
    if (isKeypadDisabled || pin.length === 0) return;
    setPin((prev) => prev.slice(0, -1));
  };

  const handleBiometricPress = async () => {
    if (isKeypadDisabled || !onBiometricSuccess) return;
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: title || 'Xác thực sinh trắc học',
        fallbackLabel: 'Sử dụng mã PIN',
        cancelLabel: 'Hủy',
      });
      if (result.success) {
        onBiometricSuccess();
      }
    } catch {
      // ignore biometric cancel
    }
  };

  const formatLockTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <ModalSheetFrame
      visible={visible}
      title={title}
      subtitle={subtitle}
      onClose={onCancel}
    >
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.sheetScroll}
      >
        {/* Lockout Banner */}
        {isLocked ? (
          <View style={styles.lockoutBanner}>
            <Lock size={18} color={COLORS.red} />
            <View style={styles.lockoutContent}>
              <Text style={styles.lockoutTitle}>
                Tài khoản tạm khóa: {formatLockTime(secondsLeft)}
              </Text>
              <Text style={styles.lockoutDesc}>
                Bạn đã nhập sai mã PIN quá số lần quy định. Vui lòng đợi hoặc bấm &quot;Quên mã PIN?&quot;.
              </Text>
            </View>
          </View>
        ) : null}

        {/* Error Message */}
        {errorMessage && !isLocked ? (
          <View style={styles.errorBanner}>
            <CircleAlert size={16} color={COLORS.red} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {/* Loading Indicator or PIN Dots */}
        <View style={styles.dotsSection}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={COLORS.plumAccent} />
              <Text style={styles.loadingText}>Đang xác thực mã PIN...</Text>
            </View>
          ) : (
            <Animated.View style={{ transform: [{ translateX: shakeX }] }}>
              <PinDots value={pin} hasError={Boolean(errorMessage)} />
            </Animated.View>
          )}
        </View>

        {/* Numeric Keypad */}
        <NumericKeypad
          onPressDigit={handleDigitPress}
          onPressDelete={handleDeletePress}
          onPressBiometric={onBiometricSuccess ? handleBiometricPress : undefined}
          biometricType={biometricType}
          showBiometric={Boolean(onBiometricSuccess && (biometricType || true))}
          disabled={isKeypadDisabled}
        />

        {/* Forgot PIN Button */}
        {onForgotPin ? (
          <TactilePressable
            minTouchTarget
            style={styles.forgotButton}
            onPress={onForgotPin}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel="Quên mã PIN?"
          >
            <Text style={styles.forgotText}>Quên mã PIN?</Text>
          </TactilePressable>
        ) : null}
      </ScrollView>
    </ModalSheetFrame>
  );
}

const dotStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.lg,
    marginVertical: SPACING.md,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8, // /* circle */
    borderWidth: 1.5,
    borderColor: COLORS.bgBorderStrong,
    backgroundColor: COLORS.bgSoft,
  },
  dotFilled: {
    backgroundColor: COLORS.plumAccent,
    borderColor: COLORS.plumAccent,
  },
  dotError: {
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redSoft,
  },
  dotFilledError: {
    backgroundColor: COLORS.red,
    borderColor: COLORS.red,
  },
});

const keypadStyles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    marginTop: 6,
  },
  containerDisabled: {
    opacity: 0.45,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 6,
  },
  key: {
    width: 68,
    height: 68,
    borderRadius: 34, // /* circle */
    backgroundColor: COLORS.bgChip,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyText: {
    fontSize: 26,
    fontWeight: '600',
    color: COLORS.textPrimary,
    ...TYPOGRAPHY.tabularNum,
  },
  keyAction: {
    width: 68,
    height: 68,
    borderRadius: 34, // /* circle */
    backgroundColor: COLORS.bgSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyPlaceholder: {
    width: 68,
    height: 68,
  },
  keyCompactPlaceholder: {
    width: 58,
    height: 58,
  },
  containerCompact: {
    maxWidth: 276,
    marginTop: 2,
  },
  rowCompact: {
    marginVertical: SPACING.xs,
  },
  keyCompact: {
    width: 58,
    height: 58,
    borderRadius: 29, // /* circle */
  },
  keyTextCompact: {
    fontSize: 22,
  },
});

const styles = StyleSheet.create({
  sheetScroll: {
    alignItems: 'center',
    paddingBottom: SPACING.sm,
  },
  lockoutBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.xs,
    width: '100%',
  },
  lockoutContent: {
    flex: 1,
  },
  lockoutTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.red,
  },
  lockoutDesc: {
    fontSize: 12,
    color: COLORS.red,
    marginTop: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: 6,
    paddingHorizontal: SPACING.md,
    marginTop: 6,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.red,
    fontWeight: '500',
  },
  dotsSection: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.plumAccent,
    fontWeight: '500',
  },
  forgotButton: {
    marginTop: SPACING.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  forgotText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
});

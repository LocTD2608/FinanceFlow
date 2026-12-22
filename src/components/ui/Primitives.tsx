import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import {
  COLORS,
  RADIUS,
  SHADOWS,
  SPACING,
  TYPOGRAPHY,
} from '../../constants/theme';
import { useKeyboardInset } from '../../utils/useKeyboardInset';
import { SpringSheetModal, TactilePressable } from '../Motion';

export interface SurfaceCardProps {
  variant?: 'glass' | 'solid' | 'tinted' | 'dark';
  elevated?: boolean;
  padding?: keyof typeof SPACING;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const SURFACE_VARIANT_STYLES: Record<
  NonNullable<SurfaceCardProps['variant']>,
  ViewStyle
> = {
  glass: {
    backgroundColor: COLORS.surfaceGlass,
    borderColor: COLORS.surfaceGlassBorder,
    borderWidth: 1,
  },
  solid: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.bgBorder,
    borderWidth: 1,
  },
  tinted: {
    backgroundColor: COLORS.surfaceSubtle,
    borderColor: COLORS.bgBorderStrong,
    borderWidth: 1,
  },
  dark: {
    backgroundColor: COLORS.surfaceDarkCard,
    borderColor: COLORS.surfaceDarkBorder,
    borderWidth: 1,
  },
};

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  variant = 'glass',
  elevated = false,
  padding = 'lg',
  style,
  children,
}) => {
  return (
    <View
      style={[
        styles.surfaceBase,
        SURFACE_VARIANT_STYLES[variant],
        { padding: SPACING[padding] },
        elevated ? SHADOWS.glassCard : undefined,
        style,
      ]}
    >
      {children}
    </View>
  );
};

export interface TactileButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const BUTTON_VARIANT_STYLES: Record<
  NonNullable<TactileButtonProps['variant']>,
  { container: ViewStyle; textColor: string }
> = {
  primary: {
    container: {
      backgroundColor: COLORS.plumDark,
      borderColor: COLORS.plumDark,
      borderWidth: 1,
    },
    textColor: COLORS.white,
  },
  secondary: {
    container: {
      backgroundColor: COLORS.bgChip,
      borderColor: COLORS.bgBorderStrong,
      borderWidth: 1,
    },
    textColor: COLORS.plumDark,
  },
  outline: {
    container: {
      backgroundColor: 'transparent',
      borderColor: COLORS.bgBorderStrong,
      borderWidth: 1,
    },
    textColor: COLORS.plumDark,
  },
  danger: {
    container: {
      backgroundColor: COLORS.red,
      borderColor: COLORS.red,
      borderWidth: 1,
    },
    textColor: COLORS.white,
  },
  dark: {
    container: {
      backgroundColor: COLORS.surfaceDarkElevated,
      borderColor: COLORS.surfaceDarkBorder,
      borderWidth: 1,
    },
    textColor: COLORS.textOnDark,
  },
};

const BUTTON_SIZE_STYLES: Record<
  NonNullable<TactileButtonProps['size']>,
  { container: ViewStyle; fontSize: number }
> = {
  sm: {
    container: {
      minHeight: 36,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
    },
    fontSize: 13,
  },
  md: {
    container: {
      minHeight: 44,
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.sm,
    },
    fontSize: 14,
  },
  lg: {
    container: {
      minHeight: 52,
      paddingHorizontal: SPACING.xl,
      paddingVertical: SPACING.md,
    },
    fontSize: 15,
  },
};

const SM_HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 } as const;

export const TactileButton: React.FC<TactileButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon,
  fullWidth = false,
  style,
  accessibilityLabel,
}) => {
  const isDisabled = Boolean(disabled || loading);
  const variantSpec = BUTTON_VARIANT_STYLES[variant];
  const sizeSpec = BUTTON_SIZE_STYLES[size];

  const handlePress = () => {
    if (isDisabled) return;
    onPress();
  };

  return (
    <TactilePressable
      disabled={isDisabled}
      onPress={handlePress}
      hitSlop={size === 'sm' ? SM_HIT_SLOP : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.buttonBase,
        sizeSpec.container,
        variantSpec.container,
        fullWidth ? styles.buttonFullWidth : undefined,
        isDisabled ? styles.buttonDisabled : undefined,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variantSpec.textColor} />
      ) : (
        leftIcon
      )}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={[
          styles.buttonLabel,
          { color: variantSpec.textColor, fontSize: sizeSpec.fontSize },
        ]}
      >
        {label}
      </Text>
    </TactilePressable>
  );
};

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  actionLabel,
  onAction,
  dark = false,
  style,
}) => {
  return (
    <View style={[styles.sectionRow, style]}>
      <View style={styles.sectionTextWrap}>
        <Text
          style={[
            TYPOGRAPHY.h3,
            { color: dark ? COLORS.textOnDark : COLORS.textPrimary },
          ]}
        >
          {title}
        </Text>
        {!!subtitle && (
          <Text
            style={[
              TYPOGRAPHY.bodyMuted,
              styles.sectionSubtitle,
              { color: dark ? COLORS.textOnDarkMuted : COLORS.textSecondary },
            ]}
          >
            {subtitle}
          </Text>
        )}
      </View>

      {!!actionLabel && (
        <TactilePressable
          minTouchTarget
          disabled={!onAction}
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={styles.sectionActionBtn}
        >
          <Text
            style={[
              styles.sectionActionText,
              { color: dark ? COLORS.textOnDark : COLORS.plumAccent },
            ]}
          >
            {actionLabel}
          </Text>
        </TactilePressable>
      )}
    </View>
  );
};

export interface ModalSheetFrameProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  variant?: 'light' | 'dark';
  maxHeightRatio?: number;
  disableSwipeToClose?: boolean;
}

export const ModalSheetFrame: React.FC<ModalSheetFrameProps> = ({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
  variant = 'light',
  maxHeightRatio = 0.88,
  disableSwipeToClose = false,
}) => {
  const insets = useSafeAreaInsets();
  const { keyboardVisible } = useKeyboardInset(visible);
  const isDark = variant === 'dark';
  const clampedRatio = Math.max(0.3, Math.min(0.95, maxHeightRatio));
  const effectiveRatio = keyboardVisible ? Math.max(clampedRatio, 0.95) : clampedRatio;
  const bottomPadding = keyboardVisible ? SPACING.sm : Math.max(insets.bottom, SPACING.lg);

  return (
    <SpringSheetModal
      visible={visible}
      onClose={onClose}
      disableSwipeToClose={disableSwipeToClose}
      sheetStyle={[
        styles.sheetBase,
        isDark ? styles.sheetDark : styles.sheetLight,
        {
          maxHeight: `${Math.round(effectiveRatio * 100)}%`,
          paddingBottom: bottomPadding,
        },
      ]}
    >
      {(dragHandlers) => (
        <>
          <View collapsable={false} {...dragHandlers}>
            <View style={styles.handleRow}>
              <View
                style={[
                  styles.handlePill,
                  {
                    backgroundColor: isDark
                      ? COLORS.surfaceDarkBorder
                      : COLORS.bgBorderStrong,
                  },
                ]}
              />
            </View>

            <View
              style={[
                styles.sheetHeader,
                {
                  borderBottomColor: isDark
                    ? COLORS.surfaceDarkBorder
                    : COLORS.bgBorder,
                },
              ]}
            >
              <View style={styles.sheetHeaderText}>
                <Text
                  style={[
                    TYPOGRAPHY.h2,
                    { color: isDark ? COLORS.textOnDark : COLORS.textPrimary },
                  ]}
                >
                  {title}
                </Text>
                {!!subtitle && (
                  <Text
                    style={[
                      TYPOGRAPHY.bodyMuted,
                      styles.sheetSubtitle,
                      { color: isDark ? COLORS.textOnDarkMuted : COLORS.textSecondary },
                    ]}
                  >
                    {subtitle}
                  </Text>
                )}
              </View>

              <TactilePressable
                minTouchTarget
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
                style={[
                  styles.closeButton,
                  {
                    backgroundColor: isDark
                      ? COLORS.surfaceDarkElevated
                      : COLORS.bgChip,
                  },
                ]}
              >
                <X
                  size={18}
                  color={isDark ? COLORS.textOnDark : COLORS.textPrimary}
                />
              </TactilePressable>
            </View>
          </View>

          <View style={styles.sheetBody}>{children}</View>

          {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
        </>
      )}
    </SpringSheetModal>
  );
};

export interface ConfirmDialogModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialogModal: React.FC<ConfirmDialogModalProps> = ({
  visible,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, SPACING.lg);
  const showCancel = cancelLabel.length > 0;

  return (
    <SpringSheetModal
      visible={visible}
      onClose={loading ? undefined : onCancel}
      sheetStyle={[
        styles.sheetBase,
        styles.sheetLight,
        { paddingBottom: bottomPadding },
      ]}
    >
      <View style={styles.handleRow}>
        <View
          style={[
            styles.handlePill,
            { backgroundColor: COLORS.bgBorderStrong },
          ]}
        />
      </View>

      <View style={styles.confirmContent}>
        <Text style={[TYPOGRAPHY.h2, { color: COLORS.textPrimary }]}>
          {title}
        </Text>
        <Text
          style={[
            TYPOGRAPHY.body,
            styles.confirmMessage,
            { color: COLORS.textSecondary },
          ]}
        >
          {message}
        </Text>
      </View>

      <View style={styles.confirmActions}>
        {showCancel && (
          <View style={styles.confirmActionItem}>
            <TactileButton
              label={cancelLabel}
              variant="outline"
              size="md"
              fullWidth
              disabled={loading}
              onPress={onCancel}
            />
          </View>
        )}
        <View style={styles.confirmActionItem}>
          <TactileButton
            label={confirmLabel}
            variant={destructive ? 'danger' : 'primary'}
            size="md"
            fullWidth
            loading={loading}
            disabled={loading}
            onPress={onConfirm}
          />
        </View>
      </View>
    </SpringSheetModal>
  );
};

const styles = StyleSheet.create({
  surfaceBase: {
    borderRadius: RADIUS.lg,
  },
  buttonBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    borderRadius: RADIUS.md,
  },
  buttonFullWidth: {
    width: '100%',
    alignSelf: 'stretch',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonLabel: {
    fontWeight: '700',
    letterSpacing: -0.1,
    flexShrink: 1,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  sectionTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  sectionSubtitle: {
    marginTop: 2,
  },
  sectionActionBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sheetBase: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  sheetLight: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
  },
  sheetDark: {
    backgroundColor: COLORS.surfaceDark,
    borderTopWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  handlePill: {
    width: 40,
    height: 4,
    borderRadius: RADIUS.pill,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
  },
  sheetHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  sheetSubtitle: {
    marginTop: 2,
  },
  closeButton: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    flexShrink: 1,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
  },
  sheetFooter: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
  },
  confirmContent: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
  },
  confirmMessage: {
    lineHeight: 20,
  },
  confirmActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
  },
  confirmActionItem: {
    flex: 1,
  },
});

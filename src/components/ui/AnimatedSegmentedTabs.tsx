import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS, MOTION, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { TactilePressable, useReducedMotion } from '../Motion';

export interface SegmentedTabOption<T extends string> {
  key: T;
  label: string;
  badge?: number;
}

export interface AnimatedSegmentedTabsProps<T extends string> {
  options: Array<SegmentedTabOption<T>>;
  value: T;
  onChange: (key: T) => void;
  variant?: 'pill' | 'underline' | 'dark';
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

interface OptionLayout {
  x: number;
  width: number;
}

const COMPACT_HIT_SLOP = { top: 6, bottom: 6, left: 4, right: 4 } as const;

export function AnimatedSegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  variant = 'pill',
  compact = false,
  style,
}: AnimatedSegmentedTabsProps<T>): React.ReactElement {
  const reducedMotion = useReducedMotion();
  const [layouts, setLayouts] = useState<Partial<Record<T, OptionLayout>>>({});
  const translateX = useRef(new Animated.Value(0)).current;
  const indicatorOpacity = useRef(new Animated.Value(0)).current;
  const hasPositionedRef = useRef(false);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  const activeLayout = layouts[value];

  const handleOptionLayout = useCallback((key: T, event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    if (!Number.isFinite(x) || !Number.isFinite(width) || width <= 0) {
      return;
    }
    setLayouts((prev) => {
      const existing = prev[key];
      if (existing && existing.x === x && existing.width === width) {
        return prev;
      }
      return { ...prev, [key]: { x, width } };
    });
  }, []);

  useEffect(() => {
    activeAnimRef.current?.stop();

    if (!activeLayout || activeLayout.width <= 0 || !Number.isFinite(activeLayout.x)) {
      return;
    }

    if (reducedMotion || !hasPositionedRef.current) {
      translateX.setValue(activeLayout.x);
      indicatorOpacity.setValue(1);
      hasPositionedRef.current = true;
      return;
    }

    indicatorOpacity.setValue(1);
    const anim = Animated.spring(translateX, {
      toValue: activeLayout.x,
      ...MOTION.springTab,
      useNativeDriver: true,
    });
    activeAnimRef.current = anim;
    anim.start();

    return () => {
      anim.stop();
    };
  }, [activeLayout, reducedMotion, translateX, indicatorOpacity]);

  const trackStyle =
    variant === 'dark'
      ? styles.trackDark
      : variant === 'underline'
        ? styles.trackUnderline
        : styles.trackPill;

  const indicatorStyle =
    variant === 'dark'
      ? styles.indicatorDark
      : variant === 'underline'
        ? styles.indicatorUnderline
        : styles.indicatorPill;

  const indicatorWidth =
    activeLayout && activeLayout.width > 0 ? activeLayout.width : 0;

  return (
    <View style={[styles.trackBase, trackStyle, style]} accessibilityRole="tablist">
      <Animated.View
        pointerEvents="none"
        style={[
          styles.indicatorBase,
          indicatorStyle,
          {
            width: indicatorWidth,
            opacity: indicatorOpacity,
            transform: [{ translateX }],
          },
        ]}
      />

      {options.map((option) => {
        const isActive = option.key === value;
        const showBadge = typeof option.badge === 'number' && option.badge > 0;

        const labelColor =
          variant === 'dark'
            ? isActive
              ? COLORS.textOnDark
              : COLORS.textOnDarkMuted
            : isActive
              ? COLORS.plumDark
              : variant === 'underline'
                ? COLORS.textMuted
                : COLORS.textSecondary;

        const badgeBg =
          variant === 'dark'
            ? isActive
              ? COLORS.surfaceDarkElevated
              : COLORS.surfaceDarkCard
            : isActive
              ? COLORS.plumTintStrong
              : COLORS.bgBorder;

        const badgeTextColor =
          variant === 'dark'
            ? COLORS.textOnDark
            : isActive
              ? COLORS.plumDark
              : COLORS.textSecondary;

        return (
          <View
            key={option.key}
            style={styles.optionSlot}
            onLayout={(e) => handleOptionLayout(option.key, e)}
          >
            <TactilePressable
              minTouchTarget={!compact}
              hitSlop={compact ? COMPACT_HIT_SLOP : undefined}
              onPress={() => onChange(option.key)}
              style={[
                styles.tabBtn,
                variant === 'underline' && styles.tabBtnUnderline,
                compact ? styles.tabBtnCompact : styles.tabBtnRegular,
              ]}
              accessibilityRole="tab"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: isActive }}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[
                  styles.tabLabel,
                  compact && styles.tabLabelCompact,
                  { color: labelColor },
                  isActive && styles.tabLabelActive,
                ]}
              >
                {option.label}
              </Text>
              {showBadge && (
                <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                  <Text style={[styles.badgeText, { color: badgeTextColor }]}>
                    {option.badge}
                  </Text>
                </View>
              )}
            </TactilePressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  trackBase: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  trackPill: {
    backgroundColor: COLORS.bgChip,
    borderRadius: RADIUS.pill,
    padding: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
  },
  trackUnderline: {
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgBorder,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  trackDark: {
    backgroundColor: COLORS.surfaceDarkElevated,
    borderRadius: RADIUS.pill,
    padding: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
  },
  indicatorBase: {
    position: 'absolute',
    left: 0,
  },
  indicatorPill: {
    top: SPACING.xs,
    bottom: SPACING.xs,
    backgroundColor: COLORS.surfaceGlassStrong,
    borderRadius: RADIUS.pill,
    ...SHADOWS.glassOrb,
  },
  indicatorUnderline: {
    bottom: 0,
    height: 3,
    backgroundColor: COLORS.plumDark,
    borderRadius: RADIUS.pill,
  },
  indicatorDark: {
    top: SPACING.xs,
    bottom: SPACING.xs,
    backgroundColor: COLORS.plumAccent,
    borderRadius: RADIUS.pill,
  },
  optionSlot: {
    flex: 1,
    minWidth: 0,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
  },
  tabBtnUnderline: {
    paddingHorizontal: SPACING.xs,
  },
  tabBtnRegular: {
    minHeight: 44,
  },
  tabBtnCompact: {
    minHeight: 34,
    paddingHorizontal: SPACING.sm,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
  },
  tabLabelCompact: {
    fontSize: 12,
  },
  tabLabelActive: {
    fontWeight: '700',
  },
  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: SPACING.xs,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});

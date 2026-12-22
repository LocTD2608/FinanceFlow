import React, { useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { useKeyboardInset } from '../../utils/useKeyboardInset';
import { scheduleScrollTo } from '../KeyboardScreenRoot';
import { TactilePressable, useReducedMotion } from '../Motion';

const GlassAuthScrollContext = React.createContext<React.RefObject<React.ComponentRef<
  typeof ScrollView
> | null> | null>(null);

const WELCOME_CHRISTMAS_BG = require('../../../assets/welcome-christmas-bg.jpg');

export type AuthShellMode = 'welcome' | 'signin' | 'signup';

// Inject clean autofill override on Web so Chrome/Edge don't paint a solid light-blue rectangle inside glass inputs
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const styleId = 'ff-glass-auth-autofill-fix';
  if (!document.getElementById(styleId)) {
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      input.ff-glass-input:-webkit-autofill,
      input.ff-glass-input:-webkit-autofill:hover,
      input.ff-glass-input:-webkit-autofill:focus,
      input.ff-glass-input:-webkit-autofill:active {
        -webkit-text-fill-color: #FFFFFF !important;
        caret-color: #FFFFFF !important;
        transition: background-color 99999s ease-in-out 0s !important;
        box-shadow: 0 0 0 1000px transparent inset !important;
        background-color: transparent !important;
      }
      input.ff-glass-input::placeholder {
        color: rgba(255, 255, 255, 0.82) !important;
      }
    `;
    document.head.appendChild(styleEl);
  }
}

const SNOW_SETTLED_DOTS = [
  { leftPct: '11%', top: 10, size: 5 },
  { leftPct: '24%', top: 8, size: 4 },
  { leftPct: '38%', top: 7, size: 6 },
  { leftPct: '52%', top: 6, size: 5 },
  { leftPct: '67%', top: 8, size: 4.5 },
  { leftPct: '81%', top: 9, size: 5.5 },
  { leftPct: '90%', top: 12, size: 4 },
] as const;

export const SheetSnowCap: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const twinkle = useRef(new Animated.Value(0.75)).current;

  useEffect(() => {
    if (reducedMotion) {
      twinkle.setValue(0.85);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(twinkle, {
          toValue: 0.55,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, twinkle]);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.snowCapWrap,
        Platform.OS === 'web' &&
          ({
            filter:
              'drop-shadow(0 -2px 6px rgba(255, 255, 255, 0.6)) drop-shadow(0 5px 8px rgba(36, 24, 52, 0.32))',
          } as object),
      ]}
    >
      <Svg
        width="100%"
        height={42}
        viewBox="0 0 378 44"
        preserveAspectRatio="none"
        style={styles.snowCapSvg}
      >
        <Defs>
          <LinearGradient id="snowDriftMain" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={COLORS.white} />
            <Stop offset="52%" stopColor={COLORS.bgApp} />
            <Stop offset="84%" stopColor={COLORS.bgBorderStrong} />
            <Stop offset="100%" stopColor={COLORS.plumLight} stopOpacity="0.62" />
          </LinearGradient>
          <LinearGradient id="snowDriftBack" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={COLORS.bgChip} stopOpacity="0.92" />
            <Stop offset="100%" stopColor={COLORS.plumLight} stopOpacity="0.58" />
          </LinearGradient>
        </Defs>

        {/* Layer 1: Background soft snow ridge */}
        <Path
          d="M12,22 C24,9 48,7 68,14 C90,5 122,4 146,13 C172,3 208,3 234,12 C260,4 294,5 318,14 C338,8 358,10 368,22 L368,26 L12,26 Z"
          fill="url(#snowDriftBack)"
        />

        {/* Layer 2: Main organic overhanging snow blanket with drips */}
        <Path
          d="M4,26 C4,17 15,12 28,14 C42,7 66,6 84,13 C104,4 134,3 156,12 C178,2 212,2 236,11 C258,4 288,5 308,13 C328,7 352,9 366,15 C373,18 376,22 375,27 C374,30 369,29 363,26 C355,22 349,31 343,31 C337,31 334,23 322,23 C308,23 301,28 292,28 C283,28 278,22 262,22 C246,22 240,34 231,34 C222,34 218,22 198,22 C180,22 173,27 164,27 C155,27 150,22 132,22 C114,22 108,32 99,32 C90,32 86,22 68,22 C52,22 45,27 36,27 C27,27 22,22 12,24 C7,25 4,28 4,26 Z"
          fill="url(#snowDriftMain)"
        />

        {/* Layer 3: Inner 3D pillow shading curve */}
        <Path
          d="M26,18 C48,13 72,15 92,18 M136,16 C164,12 192,13 218,17 M258,16 C284,12 312,14 338,18"
          fill="none"
          stroke={COLORS.bgBorderStrong}
          strokeWidth={2}
          strokeLinecap="round"
          opacity={0.7}
        />

        {/* Layer 4: Top specular snow highlights */}
        <Path
          d="M36,11 C52,8 68,9 80,11 M112,7 C132,5 148,7 160,9 M186,6 C206,4 224,6 238,9 M268,8 C286,6 302,8 314,10"
          fill="none"
          stroke={COLORS.white}
          strokeWidth={2}
          strokeLinecap="round"
          opacity={0.95}
        />

        {/* Scattered powder snow granules */}
        <Circle cx={54} cy={14} r={1.2} fill={COLORS.white} opacity={0.9} />
        <Circle cx={126} cy={11} r={1.4} fill={COLORS.white} opacity={0.95} />
        <Circle cx={198} cy={10} r={1.5} fill={COLORS.white} opacity={0.95} />
        <Circle cx={276} cy={12} r={1.3} fill={COLORS.white} opacity={0.9} />
        <Circle cx={332} cy={14} r={1.1} fill={COLORS.white} opacity={0.85} />
        <Circle cx={99} cy={29} r={1.1} fill={COLORS.white} opacity={0.8} />
        <Circle cx={231} cy={31} r={1.2} fill={COLORS.white} opacity={0.85} />
      </Svg>

      {SNOW_SETTLED_DOTS.map((d, i) => (
        <Animated.View
          key={i}
          style={[
            styles.settledSnowDot,
            {
              left: d.leftPct as `${number}%`,
              top: d.top,
              width: d.size,
              height: d.size * 0.68,
              opacity: twinkle,
            },
          ]}
        />
      ))}
    </View>
  );
};

interface GlassAuthShellProps {
  mode: AuthShellMode;
  onSelectMode?: (mode: AuthShellMode) => void;
  welcomeContent?: React.ReactNode;
  children?: React.ReactNode;
  footerOverlay?: React.ReactNode;
}

export const GlassAuthShell: React.FC<GlassAuthShellProps> = ({
  mode,
  onSelectMode,
  welcomeContent,
  children,
  footerOverlay,
}) => {
  const insets = useSafeAreaInsets();
  const [viewportH, setViewportH] = useState(844);
  const reducedMotion = useReducedMotion();
  const isWelcome = mode === 'welcome';
  const isAuth = !isWelcome;

  const sheetOffscreenY = Math.round(viewportH * 0.66) + 56;

  const handleRootLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 100 && Math.abs(h - viewportH) > 4) {
      setViewportH(h);
    }
  };

  // Single smooth progress value driving camera zoom, welcome fade, vignette fade, and sheet slide-up
  const progress = useRef(new Animated.Value(isAuth ? 1 : 0)).current;

  useEffect(() => {
    const target = isAuth ? 1 : 0;
    if (reducedMotion) {
      progress.setValue(target);
      return;
    }

    const easeFn =
      typeof Easing.bezier === 'function'
        ? Easing.bezier(0.22, 1, 0.36, 1)
        : Easing.out(Easing.cubic);

    const anim = Animated.timing(progress, {
      toValue: target,
      duration: 550,
      easing: easeFn,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [isAuth, reducedMotion, progress]);

  // Camera rig stays dead-centered on X and smoothly frames the glowing star & tree top when sheet rises
  const cameraTy = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -68],
  });
  const cameraScale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.06],
  });
  // Welcome vignette fades down softly so the bright snowy tree shines cleanly through the translucent glass sheet
  const vignetteOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.18],
  });
  const welcomeOpacity = progress.interpolate({
    inputRange: [0, 0.6, 1],
    outputRange: [1, 0.1, 0],
  });
  const welcomeTy = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 24],
  });
  const sheetTy = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [sheetOffscreenY, 0],
  });
  const { keyboardVisible, keyboardHeight } = useKeyboardInset(isAuth);
  const sheetScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const skyBackOpacity = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });

  const isWeb = Platform.OS === 'web';

  return (
    <View onLayout={handleRootLayout} style={styles.root}>
      {/* Persistent full-bleed background camera rig — centered horizontally, zero horizontal shift */}
      <Animated.View
        style={[
          styles.cameraRig,
          isWeb && ({ transformOrigin: '50% 36%' } as object),
          {
            transform: [{ translateY: cameraTy }, { scale: cameraScale }],
          },
        ]}
      >
        <Image
          source={WELCOME_CHRISTMAS_BG}
          resizeMode="cover"
          style={[
            styles.bgImage,
            isWeb && ({ objectPosition: 'center center' } as object),
          ]}
          accessible={false}
        />

        {/* Bottom pastel-plum vignette for crisp contrast on Welcome; gently clears behind glass sheet */}
        <Animated.View
          pointerEvents="none"
          style={[styles.bottomVignetteWrap, { opacity: vignetteOpacity }]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="authHeroVignette" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={COLORS.plumDark} stopOpacity="0" />
                <Stop offset="48%" stopColor={COLORS.plumAccent} stopOpacity="0.48" />
                <Stop offset="100%" stopColor={COLORS.plumDark} stopOpacity="0.92" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width="100%" height="100%" fill="url(#authHeroVignette)" />
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* Sky tap area to smoothly lower auth sheet back to Welcome */}
      {isAuth && onSelectMode && (
        <Pressable
          onPress={() => onSelectMode('welcome')}
          style={styles.skyTapZone}
          accessibilityRole="button"
          accessibilityLabel="Quay lại màn hình chào"
        />
      )}

      {/* Subtle circular back button in sky */}
      {onSelectMode && (
        <Animated.View
          pointerEvents={isAuth ? 'auto' : 'none'}
          style={[
            styles.skyBackBtnWrap,
            { top: Math.max(insets.top, 18) + 12, opacity: skyBackOpacity },
          ]}
        >
          <TactilePressable
            onPress={() => onSelectMode('welcome')}
            style={styles.skyBackBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <ChevronLeft size={18} strokeWidth={2.4} color={COLORS.white} />
          </TactilePressable>
        </Animated.View>
      )}

      {/* Welcome Overlay (stays mounted & smoothly fades down as sheet rises) */}
      {welcomeContent && (
        <Animated.View
          pointerEvents={isWelcome ? 'auto' : 'none'}
          style={[
            styles.welcomeOverlay,
            {
              paddingBottom: Math.max(insets.bottom, 20) + 46,
              opacity: welcomeOpacity,
              transform: [{ translateY: welcomeTy }],
            },
          ]}
        >
          {welcomeContent}
        </Animated.View>
      )}

      {/* Sliding Frosted Glass Bottom Sheet (glides straight up from bottom edge!) */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.sheetHost,
          Platform.OS === 'ios' && keyboardVisible ? { height: '86%' } : undefined,
          Platform.OS === 'android' && keyboardHeight > 0
            ? {
                bottom: keyboardHeight,
                top: Math.max(insets.top + 48, 64),
                height: undefined,
              }
            : undefined,
        ]}
        pointerEvents={isAuth ? 'box-none' : 'none'}
      >
        <Animated.View
          pointerEvents={isAuth ? 'auto' : 'none'}
          style={[
            styles.bottomSheet,
            isWeb ? BOTTOM_SHEET_WEB_STYLE : styles.bottomSheetNative,
            { transform: [{ translateY: sheetTy }] },
          ]}
        >
          {/* Native fallback gradient (skipped on Web so CSS backdrop-filter + gradient match HTML prototype exactly) */}
          {!isWeb && (
            <Svg
              pointerEvents="none"
              width="100%"
              height="100%"
              style={styles.sheetBgSvg}
            >
              <Defs>
                <LinearGradient id="glassSheetGradNative" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={COLORS.plumSoft} stopOpacity="0.32" />
                  <Stop offset="100%" stopColor={COLORS.plumDark} stopOpacity="0.52" />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width="100%" height="100%" rx={32} fill="url(#glassSheetGradNative)" />
            </Svg>
          )}

          {/* Realistic fluffy 3D snow cap overhanging top rim */}
          <SheetSnowCap />

          {/* Subtle drag handle pill */}
          <Pressable
            onPress={() => onSelectMode?.('welcome')}
            style={styles.dragHandleWrap}
            accessibilityRole="button"
            accessibilityLabel="Quay lại màn hình chào"
          >
            <View style={styles.dragHandlePill} />
          </Pressable>

          <ScrollView
            ref={sheetScrollRef}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.sheetScroll,
              { paddingBottom: keyboardVisible ? 20 : Math.max(insets.bottom, 16) + 20 },
            ]}
          >
            {/* Minimalist text-only tab switcher: Đăng nhập | Đăng ký */}
            <View style={styles.tabRow}>
              <TactilePressable
                onPress={() => onSelectMode?.('signin')}
                style={[styles.tabBtn, mode === 'signin' && styles.tabBtnActive]}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel="Tab Đăng nhập"
              >
                <Text
                  style={[
                    styles.tabText,
                    mode === 'signin' ? styles.tabTextActive : styles.tabTextIdle,
                  ]}
                >
                  Đăng nhập
                </Text>
              </TactilePressable>

              <Text style={styles.tabSep}>|</Text>

              <TactilePressable
                onPress={() => onSelectMode?.('signup')}
                style={[styles.tabBtn, mode === 'signup' && styles.tabBtnActive]}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel="Tab Đăng ký"
              >
                <Text
                  style={[
                    styles.tabText,
                    mode === 'signup' ? styles.tabTextActive : styles.tabTextIdle,
                  ]}
                >
                  Đăng ký
                </Text>
              </TactilePressable>
            </View>

            <GlassAuthScrollContext.Provider value={sheetScrollRef}>
              {isAuth ? children : null}
            </GlassAuthScrollContext.Provider>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>

      {footerOverlay}
    </View>
  );
};

interface GlassAuthInputProps {
  inputRef?: React.RefObject<React.ComponentRef<typeof TextInput> | null>;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  error?: string;
  compact?: boolean;
  rightSlot?: React.ReactNode;
  onFocus?: () => void;
  scrollOffsetOnFocus?: 'end' | number;
}

export const GlassAuthInput: React.FC<GlassAuthInputProps> = ({
  inputRef,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType = 'default',
  maxLength,
  autoCapitalize = 'none',
  error,
  compact = false,
  rightSlot,
  onFocus,
  scrollOffsetOnFocus,
}) => {
  const scrollCtx = useContext(GlassAuthScrollContext);
  const webProps =
    Platform.OS === 'web' ? ({ className: 'ff-glass-input' } as Record<string, unknown>) : {};

  return (
    <View>
      <View
        style={[
          styles.glassInputWrap,
          compact && styles.glassInputWrapCompact,
          !!error && styles.glassInputError,
        ]}
      >
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="rgba(255, 255, 255, 0.82)"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          maxLength={maxLength}
          autoCapitalize={autoCapitalize}
          onFocus={() => {
            if (scrollCtx && scrollOffsetOnFocus !== undefined) {
              scheduleScrollTo(scrollCtx, scrollOffsetOnFocus);
            }
            onFocus?.();
          }}
          style={[
            styles.glassInput,
            Platform.OS === 'web' &&
              ({
                backgroundColor: 'transparent',
                outlineStyle: 'none',
                textShadow: '0 1px 3px rgba(32, 22, 44, 0.35)',
              } as object),
          ]}
          {...webProps}
        />
        {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
      </View>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
};

interface PurpleGradientButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  height?: number;
  width?: number | '100%';
}

export const PurpleGradientButton: React.FC<PurpleGradientButtonProps> = ({
  label,
  onPress,
  loading = false,
  disabled = false,
  height = 50,
  width = '100%',
}) => (
  <TactilePressable
    onPress={onPress}
    disabled={disabled || loading}
    style={[
      styles.gradientBtn,
      { height, width },
      (disabled || loading) && { opacity: 0.72 },
      SHADOWS.plumCta,
    ]}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="purpleCtaGrad" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor={COLORS.plumSoft} />
          <Stop offset="100%" stopColor={COLORS.plumLight} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" rx={14} fill="url(#purpleCtaGrad)" />
    </Svg>
    {loading ? (
      <ActivityIndicator size="small" color={COLORS.white} />
    ) : (
      <Text style={styles.gradientBtnText}>{label}</Text>
    )}
  </TactilePressable>
);

const BOTTOM_SHEET_WEB_STYLE = {
  backgroundImage:
    'linear-gradient(180deg, rgba(62, 46, 88, 0.24) 0%, rgba(45, 34, 53, 0.42) 100%)',
  backgroundColor: 'transparent',
  backdropFilter: 'blur(14px) saturate(135%)',
  WebkitBackdropFilter: 'blur(14px) saturate(135%)',
  boxShadow:
    '0 -14px 40px rgba(45, 34, 53, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
} as object;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.plumLight,
    position: 'relative',
    overflow: 'hidden',
  },
  cameraRig: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  bgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  bottomVignetteWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '52%',
  },
  skyTapZone: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '36%',
    zIndex: 15,
  },
  skyBackBtnWrap: {
    position: 'absolute',
    left: 20,
    zIndex: 35,
  },
  skyBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18 /* circle */,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 25,
    paddingHorizontal: 28,
    paddingTop: 32,
    alignItems: 'center',
  },
  sheetHost: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '64%',
    zIndex: 30,
  },
  bottomSheet: {
    flex: 1,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.42)',
    overflow: 'visible',
  },
  bottomSheetNative: {
    backgroundColor: 'rgba(62, 46, 88, 0.22)',
  },
  sheetBgSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    overflow: 'hidden',
  },
  snowCapWrap: {
    position: 'absolute',
    top: -19,
    left: 6,
    right: 6,
    height: 42,
    zIndex: 35,
  },
  snowCapSvg: {
    overflow: 'visible',
  },
  settledSnowDot: {
    position: 'absolute',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
  },
  dragHandleWrap: {
    width: '100%',
    paddingTop: 18,
    paddingBottom: 6,
    alignItems: 'center',
    zIndex: 32,
  },
  dragHandlePill: {
    width: 40,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
  },
  sheetScroll: {
    flexGrow: 1,
    paddingHorizontal: 26,
    paddingTop: 8,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.lg,
    marginBottom: 18,
  },
  tabBtn: {
    paddingBottom: 4,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: COLORS.amberBorder,
  },
  tabText: {
    fontSize: 16,
  },
  tabTextActive: {
    fontWeight: '800',
    color: COLORS.white,
  },
  tabTextIdle: {
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.64)',
  },
  tabSep: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 14,
    fontWeight: '300',
  },
  glassInputWrap: {
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.34)',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  glassInputWrapCompact: {
    height: 44,
  },
  glassInputError: {
    borderColor: COLORS.redBorder,
    backgroundColor: 'rgba(220, 38, 38, 0.22)',
  },
  glassInput: {
    flex: 1,
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 0,
  },
  rightSlot: {
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: 5,
    paddingHorizontal: 4,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.redBorder,
  },
  gradientBtn: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradientBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.white,
    letterSpacing: 0.2,
  },
});

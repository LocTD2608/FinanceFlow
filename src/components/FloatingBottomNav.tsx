import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { BarChart2, Home, QrCode, Sparkles, Target } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, MOTION, RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useFinanceStore } from '../store/useFinanceStore';
import {
  getFloatingNavVisibility,
  hideFloatingNav,
  showFloatingNav,
  subscribeFloatingNavVisibility,
} from '../utils/floatingNavVisibility';
import { useKeyboardInset } from '../utils/useKeyboardInset';
import { NavSnowCapAndDecor, QrOrbChristmasAccent } from './Mascots';
import { TactilePressable, useReducedMotion } from './Motion';

const ONBOARDING_SCREENS = ['01_welcome', '02_login', '03_register', '04_setup'];
const PIN_KEYPAD_SCREENS = ['11_qr_otp', '13b_transfer_otp'];
const QR_FLOW_SCREENS = ['08_qr_scan', '09_qr_amount', '10_qr_confirm', '11_qr_otp'];
const ANALYTICS_SCREENS = [
  '17_analytics',
  '18_rank_expense',
  '19_rank_category',
  '20_budget_limits',
  '21_category_detail',
];
const GOALS_SCREENS = ['29_goals', '24_goal_add', '30_goal_detail'];

type NonQrTabKey = 'home' | 'ai' | 'analytics' | 'goals';

interface SlotLayout {
  x: number;
  width: number;
}

const DEFAULT_PILL_WIDTH = 44;

const resolveActiveNonQrTab = (activeScreen: string): NonQrTabKey | null => {
  if (activeScreen === '05_home') return 'home';
  if (activeScreen === '25_ai') return 'ai';
  if (ANALYTICS_SCREENS.includes(activeScreen)) return 'analytics';
  if (GOALS_SCREENS.includes(activeScreen)) return 'goals';
  return null;
};

export const FloatingBottomNav: React.FC = () => {
  const activeScreen = useFinanceStore((s) => s.activeScreen);
  const elevated = useFinanceStore((s) => s.elevated);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { keyboardVisible } = useKeyboardInset();

  const [slotLayouts, setSlotLayouts] = useState<Partial<Record<NonQrTabKey, SlotLayout>>>({});
  const [navVisible, setNavVisible] = useState<boolean>(() => getFloatingNavVisibility());
  const pillTranslateX = useRef(new Animated.Value(0)).current;
  const pillOpacity = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(0.9)).current;
  const navHideProgress = useRef(new Animated.Value(getFloatingNavVisibility() ? 0 : 1)).current;
  const hasPositionedRef = useRef(false);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const navHideAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeFloatingNavVisibility(setNavVisible);
    return unsubscribe;
  }, []);

  useEffect(() => {
    showFloatingNav();
  }, [activeScreen]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return;
    }
    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (e.deltaY > 14) {
        hideFloatingNav();
      } else if (e.deltaY < -14) {
        showFloatingNav();
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => {
      window.removeEventListener('wheel', handleWheel);
    };
  }, []);

  useEffect(() => {
    navHideAnimRef.current?.stop();
    const target = navVisible ? 0 : 1;
    if (reducedMotion) {
      navHideProgress.setValue(target);
      return;
    }
    const anim = Animated.timing(navHideProgress, {
      toValue: target,
      duration: navVisible ? 230 : 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    navHideAnimRef.current = anim;
    anim.start();
    return () => {
      anim.stop();
    };
  }, [navVisible, reducedMotion, navHideProgress]);

  const isHidden =
    keyboardVisible ||
    ONBOARDING_SCREENS.includes(activeScreen) ||
    PIN_KEYPAD_SCREENS.includes(activeScreen);
  const activeNonQrTab = resolveActiveNonQrTab(activeScreen);
  const isHomeActive = activeNonQrTab === 'home';
  const isAiActive = activeNonQrTab === 'ai';
  const isQrActive = QR_FLOW_SCREENS.includes(activeScreen);
  const isAnalyticsActive = activeNonQrTab === 'analytics';
  const isGoalsActive = activeNonQrTab === 'goals';

  const activeLayout = activeNonQrTab ? slotLayouts[activeNonQrTab] : undefined;

  const handleSlotLayout = useCallback((key: NonQrTabKey, event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    if (!Number.isFinite(x) || !Number.isFinite(width) || width <= 0) {
      return;
    }
    setSlotLayouts((prev) => {
      const existing = prev[key];
      if (existing && existing.x === x && existing.width === width) {
        return prev;
      }
      return { ...prev, [key]: { x, width } };
    });
  }, []);

  useEffect(() => {
    activeAnimRef.current?.stop();

    if (isHidden) {
      return;
    }

    if (!activeNonQrTab) {
      if (reducedMotion) {
        pillOpacity.setValue(0);
        pillScale.setValue(0.85);
        return;
      }

      const hideAnim = Animated.parallel([
        Animated.timing(pillOpacity, {
          toValue: 0,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(pillScale, {
          toValue: 0.85,
          ...MOTION.springTab,
          useNativeDriver: true,
        }),
      ]);
      activeAnimRef.current = hideAnim;
      hideAnim.start();

      return () => {
        hideAnim.stop();
      };
    }

    if (!activeLayout || activeLayout.width <= 0 || !Number.isFinite(activeLayout.x)) {
      return;
    }

    if (reducedMotion) {
      pillTranslateX.setValue(activeLayout.x);
      pillOpacity.setValue(1);
      pillScale.setValue(1);
      hasPositionedRef.current = true;
      return;
    }

    if (!hasPositionedRef.current) {
      pillTranslateX.setValue(activeLayout.x);
      hasPositionedRef.current = true;
      const revealAnim = Animated.parallel([
        Animated.timing(pillOpacity, {
          toValue: 1,
          duration: MOTION.durationFast,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(pillScale, {
          toValue: 1,
          ...MOTION.springTab,
          useNativeDriver: true,
        }),
      ]);
      activeAnimRef.current = revealAnim;
      revealAnim.start();

      return () => {
        revealAnim.stop();
      };
    }

    const slideAnim = Animated.parallel([
      Animated.spring(pillTranslateX, {
        toValue: activeLayout.x,
        ...MOTION.springTab,
        useNativeDriver: true,
      }),
      Animated.timing(pillOpacity, {
        toValue: 1,
        duration: MOTION.durationFast,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(pillScale, {
        toValue: 1,
        ...MOTION.springTab,
        useNativeDriver: true,
      }),
    ]);
    activeAnimRef.current = slideAnim;
    slideAnim.start();

    return () => {
      slideAnim.stop();
    };
  }, [
    isHidden,
    activeNonQrTab,
    activeLayout,
    reducedMotion,
    pillTranslateX,
    pillOpacity,
    pillScale,
  ]);

  if (isHidden) {
    return null;
  }

  const pillWidth =
    activeLayout && activeLayout.width > 0 ? activeLayout.width : DEFAULT_PILL_WIDTH;

  const navTranslateY = navHideProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 128],
  });
  const navOpacity = navHideProgress.interpolate({
    inputRange: [0, 0.75, 1],
    outputRange: [1, 0.35, 0],
  });
  const navScale = navHideProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.94],
  });

  return (
    <Animated.View
      pointerEvents={navVisible ? 'box-none' : 'none'}
      style={[
        styles.outer,
        {
          bottom: Math.max(insets.bottom, 12) + 6,
          opacity: navOpacity,
          transform: [{ translateY: navTranslateY }, { scale: navScale }],
        },
      ]}
    >
      <View style={[styles.capsule, elevated && SHADOWS.floatingNav]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.slidingPill,
            {
              width: pillWidth,
              opacity: pillOpacity,
              transform: [{ translateX: pillTranslateX }, { scale: pillScale }],
            },
          ]}
        />

        <NavSnowCapAndDecor />

        <View onLayout={(e) => handleSlotLayout('home', e)} style={styles.tabSlot}>
          <TactilePressable
            minTouchTarget
            onPress={() => setActiveScreen('05_home')}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Trang chủ"
            accessibilityState={{ selected: isHomeActive }}
          >
            <Home
              size={20}
              strokeWidth={isHomeActive ? 2.2 : 1.8}
              color={isHomeActive ? COLORS.plumDark : COLORS.textMuted}
            />
          </TactilePressable>
        </View>

        <View onLayout={(e) => handleSlotLayout('ai', e)} style={styles.tabSlot}>
          <TactilePressable
            minTouchTarget
            onPress={() => setActiveScreen('25_ai')}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Chiikawa AI"
            accessibilityState={{ selected: isAiActive }}
          >
            <Sparkles
              size={20}
              strokeWidth={isAiActive ? 2.2 : 1.8}
              color={isAiActive ? COLORS.plumDark : COLORS.textMuted}
            />
          </TactilePressable>
        </View>

        <View style={styles.centerOrbSlot}>
          {isQrActive && (
            <View
              testID="center-orb-halo"
              pointerEvents="none"
              style={styles.centerOrbHalo}
            />
          )}
          <TactilePressable
            minTouchTarget
            onPress={() => setActiveScreen('08_qr_scan')}
            style={[
              styles.centerOrb,
              elevated && SHADOWS.centerOrb,
              isQrActive && styles.centerOrbActive,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Quét QR Thanh toán"
            accessibilityState={{ selected: isQrActive }}
          >
            <QrCode size={22} strokeWidth={2.1} color={COLORS.white} />
          </TactilePressable>
          <QrOrbChristmasAccent />
        </View>

        <View onLayout={(e) => handleSlotLayout('analytics', e)} style={styles.tabSlot}>
          <TactilePressable
            minTouchTarget
            onPress={() => setActiveScreen('17_analytics')}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Phân tích chi tiêu"
            accessibilityState={{ selected: isAnalyticsActive }}
          >
            <BarChart2
              size={20}
              strokeWidth={isAnalyticsActive ? 2.2 : 1.8}
              color={isAnalyticsActive ? COLORS.plumDark : COLORS.textMuted}
            />
          </TactilePressable>
        </View>

        <View onLayout={(e) => handleSlotLayout('goals', e)} style={styles.tabSlot}>
          <TactilePressable
            minTouchTarget
            onPress={() => setActiveScreen('29_goals')}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Mục tiêu tích lũy"
            accessibilityState={{ selected: isGoalsActive }}
          >
            <Target
              size={20}
              strokeWidth={isGoalsActive ? 2.2 : 1.8}
              color={isGoalsActive ? COLORS.plumDark : COLORS.textMuted}
            />
          </TactilePressable>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    zIndex: 30,
  },
  capsule: {
    height: 60,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceGlassStrong,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
  },
  slidingPill: {
    position: 'absolute',
    left: 0,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.plumTintStrong,
  },
  tabSlot: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtn: {
    minWidth: 44,
    minHeight: 44,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOrbSlot: {
    marginTop: -20,
    minWidth: 52,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOrbHalo: {
    position: 'absolute',
    width: 62,
    height: 62,
    borderRadius: RADIUS.xl,
    borderWidth: 2,
    borderColor: COLORS.plumLight,
    backgroundColor: COLORS.plumTintStrong,
  },
  centerOrb: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOrbActive: {
    backgroundColor: COLORS.plumAccent,
    borderWidth: 3,
    borderColor: COLORS.surfaceGlassBorder,
  },
});

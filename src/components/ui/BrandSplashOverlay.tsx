import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { AURORA_PALETTE, COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useReducedMotion } from '../Motion';

export interface BrandSplashOverlayProps {
  onFinish?: () => void;
}

export const BrandSplashOverlay: React.FC<BrandSplashOverlayProps> = ({ onFinish }) => {
  const reducedMotion = useReducedMotion();
  const [fadingOut, setFadingOut] = useState(false);
  const finishedRef = useRef(false);

  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const emblemScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.82)).current;
  const contentOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const wordmarkTranslateY = useRef(new Animated.Value(reducedMotion ? 0 : 12)).current;

  useEffect(() => {
    const finishOnce = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onFinish?.();
    };

    if (reducedMotion) {
      setFadingOut(true);
      emblemScale.setValue(1);
      contentOpacity.setValue(1);
      wordmarkTranslateY.setValue(0);
      overlayOpacity.setValue(0);
      const timer = setTimeout(finishOnce, 80);
      return () => clearTimeout(timer);
    }

    const entrance = Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(emblemScale, {
        toValue: 1,
        friction: 7,
        tension: 64,
        useNativeDriver: true,
      }),
      Animated.timing(wordmarkTranslateY, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    entrance.start();

    const holdTimer = setTimeout(() => {
      setFadingOut(true);
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 280,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }).start(() => {
        finishOnce();
      });
    }, 1050);

    return () => {
      clearTimeout(holdTimer);
    };
  }, [reducedMotion, overlayOpacity, emblemScale, contentOpacity, wordmarkTranslateY, onFinish]);

  return (
    <Animated.View
      pointerEvents={reducedMotion || fadingOut ? 'none' : 'auto'}
      accessibilityLabel="FinanceFlow đang khởi động"
      style={[styles.overlay, { opacity: overlayOpacity }]}
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="splashBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={COLORS.plumDeep} />
            <Stop offset="50%" stopColor={COLORS.plumDark} />
            <Stop offset="100%" stopColor={COLORS.plumAccent} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#splashBg)" />
      </Svg>

      <View style={styles.centerStage}>
        <Animated.View
          style={[
            styles.emblemWrap,
            {
              opacity: contentOpacity,
              transform: [{ scale: emblemScale }],
            },
          ]}
        >
          <Svg width={108} height={108} viewBox="0 0 108 108">
            <Defs>
              <LinearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor={AURORA_PALETTE.blobs.lavenderMist} />
                <Stop offset="55%" stopColor={COLORS.white} />
                <Stop offset="100%" stopColor={AURORA_PALETTE.blobs.blushIvory} />
              </LinearGradient>
              <LinearGradient id="badgeGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={COLORS.plumSoft} />
                <Stop offset="100%" stopColor={COLORS.plumDeep} />
              </LinearGradient>
            </Defs>
            <Circle
              cx={54}
              cy={54}
              r={49}
              fill="none"
              stroke="url(#ringGrad)"
              strokeWidth={3}
              strokeOpacity={0.9}
            />
            <Circle cx={54} cy={54} r={41} fill="url(#badgeGrad)" />
            <G>
              {/* Stylized FF Monogram */}
              <Path
                d="M36 37 H58 V44 H44 V51 H55 V58 H44 V71 H36 Z"
                fill={COLORS.white}
              />
              <Path
                d="M54 45 H74 V52 H62 V58 H71 V65 H62 V75 H54 Z"
                fill={AURORA_PALETTE.blobs.lavenderMist}
              />
            </G>
          </Svg>
        </Animated.View>

        <Animated.View
          style={[
            styles.wordmarkWrap,
            {
              opacity: contentOpacity,
              transform: [{ translateY: wordmarkTranslateY }],
            },
          ]}
        >
          <Text style={styles.wordmark}>FinanceFlow</Text>
          <Text style={styles.subtitle}>Quản lý tài chính thông minh</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.plumDark,
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  emblemWrap: {
    width: 112,
    height: 112,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  wordmarkWrap: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  wordmark: {
    ...TYPOGRAPHY.display,
    color: COLORS.white,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
    letterSpacing: 0.2,
  },
});

export default BrandSplashOverlay;

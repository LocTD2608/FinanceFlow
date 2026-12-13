import React, { useEffect, useId, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { AURORA_PALETTE, COLORS, RADIUS } from '../../constants/theme';
import { useReducedMotion } from '../Motion';

export interface CrystalAuraOrbProps {
  size?: number;
  active?: boolean;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_SIZE = 44;

export const CrystalAuraOrb: React.FC<CrystalAuraOrbProps> = ({
  size = DEFAULT_SIZE,
  active = false,
  paused = false,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const safeSize = Number.isFinite(size) && size > 0 ? size : DEFAULT_SIZE;
  const shouldAnimate = !paused && !reducedMotion;

  const uid = useId().replace(/:/g, '');
  const glowGradId = `crystalGlow_${uid}`;
  const coreGradId = `crystalCore_${uid}`;
  const rimGradId = `crystalRim_${uid}`;
  const prismCwGradId = `crystalPrismCw_${uid}`;
  const prismCcwGradId = `crystalPrismCcw_${uid}`;

  const orbitCw = useRef(new Animated.Value(0)).current;
  const orbitCcw = useRef(new Animated.Value(0)).current;
  const glintPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!shouldAnimate) {
      orbitCw.setValue(0);
      orbitCcw.setValue(0);
      glintPulse.setValue(0);
      return;
    }

    orbitCw.setValue(0);
    orbitCcw.setValue(0);
    glintPulse.setValue(0);

    const cwLoop = Animated.loop(
      Animated.timing(orbitCw, {
        toValue: 1,
        duration: active ? 4200 : 6800,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const ccwLoop = Animated.loop(
      Animated.timing(orbitCcw, {
        toValue: 1,
        duration: active ? 5600 : 9200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glintPulse, {
          toValue: 1,
          duration: active ? 1100 : 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(glintPulse, {
          toValue: 0,
          duration: active ? 1100 : 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    cwLoop.start();
    ccwLoop.start();
    pulseLoop.start();

    return () => {
      cwLoop.stop();
      ccwLoop.stop();
      pulseLoop.stop();
    };
  }, [shouldAnimate, active, orbitCw, orbitCcw, glintPulse]);

  const cwRotate = orbitCw.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const ccwRotate = orbitCcw.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });

  const glintOpacity = glintPulse.interpolate({
    inputRange: [0, 1],
    outputRange: active ? [0.68, 1] : [0.45, 0.85],
  });

  const glintScale = glintPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, active ? 1.08 : 1.03],
  });

  return (
    <View
      pointerEvents="none"
      style={[
        styles.container,
        { width: safeSize, height: safeSize, borderRadius: RADIUS.pill },
        style,
      ]}
    >
      {/* Radial aura glow & concentric frosted rim */}
      <Svg
        width={safeSize}
        height={safeSize}
        viewBox="0 0 100 100"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <RadialGradient id={glowGradId} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <Stop
              offset="0%"
              stopColor={active ? COLORS.plumLight : AURORA_PALETTE.blobs.lavenderMist}
              stopOpacity={active ? 0.55 : 0.36}
            />
            <Stop
              offset="62%"
              stopColor={AURORA_PALETTE.blobs.lilacPearl}
              stopOpacity={active ? 0.24 : 0.14}
            />
            <Stop offset="100%" stopColor={AURORA_PALETTE.blobs.blushIvory} stopOpacity={0} />
          </RadialGradient>

          <RadialGradient id={coreGradId} cx="38" cy="34" r="44" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={COLORS.white} stopOpacity={0.95} />
            <Stop offset="34%" stopColor={AURORA_PALETTE.blobs.periwinkleMist} stopOpacity={0.86} />
            <Stop offset="72%" stopColor={COLORS.plumLight} stopOpacity={0.92} />
            <Stop
              offset="100%"
              stopColor={active ? COLORS.plumAccent : COLORS.plumDark}
              stopOpacity={0.96}
            />
          </RadialGradient>

          <LinearGradient id={rimGradId} x1="18" y1="18" x2="82" y2="82" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={COLORS.white} stopOpacity={0.92} />
            <Stop offset="50%" stopColor={AURORA_PALETTE.blobs.blushIvory} stopOpacity={0.62} />
            <Stop offset="100%" stopColor={COLORS.plumAccent} stopOpacity={0.78} />
          </LinearGradient>
        </Defs>

        <Circle cx={50} cy={50} r={49} fill={`url(#${glowGradId})`} />
        <Circle cx={50} cy={50} r={34} fill={`url(#${coreGradId})`} />
        <Circle
          cx={50}
          cy={50}
          r={35.5}
          fill="none"
          stroke={`url(#${rimGradId})`}
          strokeWidth={2.2}
        />
        <Circle
          cx={50}
          cy={50}
          r={27.5}
          fill="none"
          stroke={COLORS.surfaceGlassBorder}
          strokeOpacity={0.55}
          strokeWidth={1.1}
        />
      </Svg>

      {/* Clockwise orbital prism arc */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { transform: [{ rotate: cwRotate }] }]}
      >
        <Svg width={safeSize} height={safeSize} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={prismCwGradId} x1="12" y1="12" x2="88" y2="88" gradientUnits="userSpaceOnUse">
              <Stop offset="0%" stopColor={COLORS.white} stopOpacity={0.95} />
              <Stop offset="55%" stopColor={AURORA_PALETTE.blobs.blushIvory} stopOpacity={0.75} />
              <Stop offset="100%" stopColor={COLORS.plumLight} stopOpacity={0.1} />
            </LinearGradient>
          </Defs>
          <Path
            d="M 18 38 A 34 34 0 0 1 64 19"
            fill="none"
            stroke={`url(#${prismCwGradId})`}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
          <Path
            d="M 82 62 A 34 34 0 0 1 36 81"
            fill="none"
            stroke={AURORA_PALETTE.blobs.periwinkleMist}
            strokeOpacity={0.72}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>

      {/* Counter-clockwise orbital prism arc */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { transform: [{ rotate: ccwRotate }] }]}
      >
        <Svg width={safeSize} height={safeSize} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={prismCcwGradId} x1="88" y1="14" x2="12" y2="86" gradientUnits="userSpaceOnUse">
              <Stop offset="0%" stopColor={AURORA_PALETTE.blobs.blushIvory} stopOpacity={0.92} />
              <Stop offset="60%" stopColor={AURORA_PALETTE.blobs.lavenderMist} stopOpacity={0.68} />
              <Stop offset="100%" stopColor={COLORS.plumAccent} stopOpacity={0.12} />
            </LinearGradient>
          </Defs>
          <Path
            d="M 24 72 A 38 38 0 0 1 26 26"
            fill="none"
            stroke={`url(#${prismCcwGradId})`}
            strokeWidth={2.1}
            strokeLinecap="round"
          />
          <Path
            d="M 76 28 A 38 38 0 0 1 74 74"
            fill="none"
            stroke={COLORS.white}
            strokeOpacity={0.65}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>

      {/* Subtle starlight glints */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { opacity: glintOpacity, transform: [{ scale: glintScale }] },
        ]}
      >
        <Svg width={safeSize} height={safeSize} viewBox="0 0 100 100">
          <Path
            d="M 35 28 L 36.8 33.2 L 42 35 L 36.8 36.8 L 35 42 L 33.2 36.8 L 28 35 L 33.2 33.2 Z"
            fill={COLORS.white}
            opacity={0.92}
          />
          <Path
            d="M 67 59 L 68.2 62.3 L 71.5 63.5 L 68.2 64.7 L 67 68 L 65.8 64.7 L 62.5 63.5 L 65.8 62.3 Z"
            fill={AURORA_PALETTE.blobs.blushIvory}
            opacity={0.9}
          />
          <Circle cx={63} cy={34} r={2.2} fill={COLORS.white} opacity={0.85} />
        </Svg>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
});

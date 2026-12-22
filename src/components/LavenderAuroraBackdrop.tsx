import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { AURORA_PALETTE, COLORS } from '../constants/theme';
import { useReducedMotion } from './Motion';

const CHRISTMAS_BACKDROP_IMG = require('../../assets/christmas-backdrop.jpg');

export const LavenderAuroraBackdrop: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const d1 = useRef(new Animated.Value(0)).current;
  const d2 = useRef(new Animated.Value(0)).current;
  const d3 = useRef(new Animated.Value(0)).current;
  const d4 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      d1.setValue(0);
      d2.setValue(0);
      d3.setValue(0);
      d4.setValue(0);
      return;
    }

    const mkLoop = (val: Animated.Value, halfDuration: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 1,
            duration: halfDuration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: halfDuration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );

    const a1 = mkLoop(d1, 3250);
    const a2 = mkLoop(d2, 3750);
    const a3 = mkLoop(d3, 3000);
    const a4 = mkLoop(d4, 3500);
    a1.start();
    a2.start();
    a3.start();
    a4.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
      a4.stop();
    };
  }, [d1, d2, d3, d4, reducedMotion]);

  return (
    <View pointerEvents="none" style={styles.container}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="auroraBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={AURORA_PALETTE.backdropGradient[0]} />
            <Stop offset="50%" stopColor={AURORA_PALETTE.backdropGradient[1]} />
            <Stop offset="88%" stopColor={AURORA_PALETTE.backdropGradient[2]} />
            <Stop offset="100%" stopColor={COLORS.bgApp} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#auroraBg)" />
      </Svg>

      {/* Christmas snowy purple town backdrop softly blended into lavender theme */}
      <Image
        source={CHRISTMAS_BACKDROP_IMG}
        resizeMode="cover"
        style={styles.backdropImage}
        accessible={false}
      />

      {/* Pastel lavender veil for crisp dark text legibility & seamless fade into bgApp */}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="christmasVeil" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={AURORA_PALETTE.backdropGradient[0]} stopOpacity="0.48" />
            <Stop offset="34%" stopColor={AURORA_PALETTE.backdropGradient[1]} stopOpacity="0.22" />
            <Stop offset="66%" stopColor={AURORA_PALETTE.backdropGradient[2]} stopOpacity="0.58" />
            <Stop offset="86%" stopColor={COLORS.bgApp} stopOpacity="0.92" />
            <Stop offset="100%" stopColor={COLORS.bgApp} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#christmasVeil)" />
      </Svg>

      {/* Soft ambient aurora shimmer blobs */}
      <View style={[StyleSheet.absoluteFill, styles.auroraLayer]}>
        {/* Blob 1: Muted Lavender-Mist */}
        <Animated.View
          style={[
            styles.blobTopLeft,
            {
              transform: [
                { translateX: d1.interpolate({ inputRange: [0, 1], outputRange: [0, 75] }) },
                { translateY: d1.interpolate({ inputRange: [0, 1], outputRange: [0, 52] }) },
                { scale: d1.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) },
              ],
            },
          ]}
        >
          <Svg width={280} height={280}>
            <Defs>
              <RadialGradient id="auroraBlob1" cx="140" cy="140" r="140" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor={AURORA_PALETTE.blobs.lavenderMist} stopOpacity="0.65" />
                <Stop offset="50%" stopColor={AURORA_PALETTE.blobs.lavenderMist} stopOpacity="0.24" />
                <Stop offset="100%" stopColor={AURORA_PALETTE.blobs.lavenderMist} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={140} cy={140} r={140} fill="url(#auroraBlob1)" />
          </Svg>
        </Animated.View>

        {/* Blob 2: Soft Lilac-Pearl */}
        <Animated.View
          style={[
            styles.blobTopRight,
            {
              transform: [
                { translateX: d2.interpolate({ inputRange: [0, 1], outputRange: [0, -72] }) },
                { translateY: d2.interpolate({ inputRange: [0, 1], outputRange: [0, 42] }) },
                { scale: d2.interpolate({ inputRange: [0, 1], outputRange: [1.05, 0.92] }) },
              ],
            },
          ]}
        >
          <Svg width={280} height={280}>
            <Defs>
              <RadialGradient id="auroraBlob2" cx="140" cy="140" r="140" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor={AURORA_PALETTE.blobs.lilacPearl} stopOpacity="0.6" />
                <Stop offset="50%" stopColor={AURORA_PALETTE.blobs.lilacPearl} stopOpacity="0.22" />
                <Stop offset="100%" stopColor={AURORA_PALETTE.blobs.lilacPearl} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={140} cy={140} r={140} fill="url(#auroraBlob2)" />
          </Svg>
        </Animated.View>

        {/* Blob 3: Pale Blush-Ivory */}
        <Animated.View
          style={[
            styles.blobMidLeft,
            {
              transform: [
                { translateX: d3.interpolate({ inputRange: [0, 1], outputRange: [0, 68] }) },
                { translateY: d3.interpolate({ inputRange: [0, 1], outputRange: [0, -42] }) },
                { scale: d3.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.2] }) },
              ],
            },
          ]}
        >
          <Svg width={250} height={250}>
            <Defs>
              <RadialGradient id="auroraBlob3" cx="125" cy="125" r="125" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor={AURORA_PALETTE.blobs.blushIvory} stopOpacity="0.68" />
                <Stop offset="52%" stopColor={AURORA_PALETTE.blobs.blushIvory} stopOpacity="0.26" />
                <Stop offset="100%" stopColor={AURORA_PALETTE.blobs.blushIvory} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={125} cy={125} r={125} fill="url(#auroraBlob3)" />
          </Svg>
        </Animated.View>

        {/* Blob 4: Periwinkle Mist Accent */}
        <Animated.View
          style={[
            styles.blobTopCenter,
            {
              transform: [
                { translateX: d4.interpolate({ inputRange: [0, 1], outputRange: [0, -56] }) },
                { translateY: d4.interpolate({ inputRange: [0, 1], outputRange: [0, 46] }) },
                { scale: d4.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) },
              ],
            },
          ]}
        >
          <Svg width={210} height={210}>
            <Defs>
              <RadialGradient id="auroraBlob4" cx="105" cy="105" r="105" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor={AURORA_PALETTE.blobs.periwinkleMist} stopOpacity="0.56" />
                <Stop offset="100%" stopColor={AURORA_PALETTE.blobs.periwinkleMist} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={105} cy={105} r={105} fill="url(#auroraBlob4)" />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 460,
    overflow: 'hidden',
  },
  backdropImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width: '100%',
    height: 360,
    opacity: 0.48,
  },
  auroraLayer: {
    opacity: 0.45,
  },
  blobTopLeft: {
    position: 'absolute',
    top: -56,
    left: -68,
  },
  blobTopRight: {
    position: 'absolute',
    top: 12,
    right: -64,
  },
  blobMidLeft: {
    position: 'absolute',
    top: 88,
    left: 28,
  },
  blobTopCenter: {
    position: 'absolute',
    top: 6,
    left: '30%',
  },
});

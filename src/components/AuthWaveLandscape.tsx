import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, X } from 'lucide-react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { AURORA_PALETTE, COLORS, RADIUS } from '../constants/theme';
import { ChristmasTreeCorner } from './Mascots';
import { StaggerItem, TactilePressable, useReducedMotion } from './Motion';

const LOGIN_CHRISTMAS_BG = require('../../assets/login-christmas-bg.jpg');
const SANTA_SLEIGH_SPRITE = require('../../assets/santa-sleigh.png');
const SIGNUP_CHRISTMAS_BG = require('../../assets/signup-christmas-bg.jpg');

const NAV_BTN_HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 } as const;

const LOGIN_HEADER_HEIGHT = 384;
const LOGIN_BG_RATIO = 830 / 720; // exact aspect of assets/login-christmas-bg.jpg
const SANTA_SPRITE_RATIO = 171 / 545; // exact aspect of assets/santa-sleigh.png

const SIGNUP_BG_RATIO = 860 / 1080; // exact aspect of assets/signup-christmas-bg.jpg (390x310)

const LoginChristmasHeader: React.FC<{ title: string; onClose?: () => void }> = ({
  title,
  onClose,
}) => {
  const reducedMotion = useReducedMotion();
  const [headerW, setHeaderW] = useState(390);
  const flightAnim = useRef(new Animated.Value(0)).current;
  const bobAnim = useRef(new Animated.Value(0)).current;
  const sparkleA = useRef(new Animated.Value(0)).current;
  const sparkleB = useRef(new Animated.Value(1)).current;

  const imgH = headerW * LOGIN_BG_RATIO;
  // Slightly bias upward so clouds, full moon, pine hills, bunny, and cozy glowing houses all stay framed
  const imgTop = Math.min(0, -(imgH - LOGIN_HEADER_HEIGHT) * 0.42);
  const moonCenterY = imgTop + imgH * (208.5 / 830);
  const santaW = Math.min(260, headerW * 0.67);
  const santaH = santaW * SANTA_SPRITE_RATIO;
  const santaTop = moonCenterY - santaH * 0.5;
  const restLeft = (headerW - santaW) / 2;

  useEffect(() => {
    if (reducedMotion) {
      flightAnim.setValue(0.5);
      bobAnim.setValue(0.5);
      sparkleA.setValue(0.9);
      sparkleB.setValue(0.9);
      return;
    }

    const flightLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(flightAnim, {
          toValue: 1,
          duration: 10500,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(flightAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, {
          toValue: 1,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bobAnim, {
          toValue: 0,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const mkSparkle = (val: Animated.Value, a: number, b: number, dur: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: a,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: b,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );

    const s1 = mkSparkle(sparkleA, 1, 0.2, 1300);
    const s2 = mkSparkle(sparkleB, 0.2, 1, 1650);

    flightLoop.start();
    bobLoop.start();
    s1.start();
    s2.start();
    return () => {
      flightLoop.stop();
      bobLoop.stop();
      s1.stop();
      s2.stop();
    };
  }, [reducedMotion, flightAnim, bobAnim, sparkleA, sparkleB]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 120 && Math.abs(w - headerW) > 2) {
      setHeaderW(w);
    }
  };

  const santaTx = reducedMotion
    ? restLeft
    : flightAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [-santaW - 36, headerW + 36],
      });
  const santaTy = bobAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [6, -7, 6],
  });
  const santaRotate = bobAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['-3deg', '2.5deg', '-3deg'],
  });

  const s1Scale = sparkleA.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1.15] });
  const s2Scale = sparkleB.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1.15] });

  return (
    <View onLayout={handleLayout} style={styles.loginHero}>
      {/* Clean lavender Christmas night scene (exact uploaded artwork, Santa removed cleanly) */}
      <Image
        source={LOGIN_CHRISTMAS_BG}
        resizeMode="cover"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: imgTop,
          width: '100%',
          height: imgH,
        }}
        accessible={false}
      />

      {/* Twinkling 4-point star accents around the moon */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.loginSparkle,
          { left: '19%', top: moonCenterY - 46, opacity: sparkleA, transform: [{ scale: s1Scale }] },
        ]}
      >
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill="#FFF7DF" />
        </Svg>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.loginSparkle,
          { right: '18%', top: moonCenterY - 30, opacity: sparkleB, transform: [{ scale: s2Scale }] },
        ]}
      >
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
          <Path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill="#FFF7DF" />
        </Svg>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.loginSparkle,
          { left: '34%', top: moonCenterY + 46, opacity: sparkleB, transform: [{ scale: s2Scale }] },
        ]}
      >
        <Svg width={11} height={11} viewBox="0 0 24 24" fill="none">
          <Path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill="#FFF7DF" />
        </Svg>
      </Animated.View>

      {/* Animated 2D Santa Claus sleigh & 3 reindeer gliding smoothly across the glowing moon */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: santaTop,
          width: santaW,
          height: santaH,
          transform: [
            { translateX: santaTx },
            { translateY: santaTy },
            { rotate: santaRotate },
          ],
        }}
      >
        <Image
          source={SANTA_SLEIGH_SPRITE}
          resizeMode="contain"
          style={{ width: santaW, height: santaH }}
          accessible={false}
        />
      </Animated.View>

      {/* Subtle top scrim so white Login title & close button remain crisp */}
      <Svg
        pointerEvents="none"
        width="100%"
        height={96}
        style={styles.loginTopScrim}
      >
        <Defs>
          <LinearGradient id="loginTopFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={COLORS.plumDeep} stopOpacity="0.28" />
            <Stop offset="100%" stopColor={COLORS.plumDeep} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height={96} fill="url(#loginTopFade)" />
      </Svg>

      {onClose && (
        <TactilePressable
          onPress={onClose}
          hitSlop={NAV_BTN_HIT_SLOP}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Đóng"
        >
          <X size={20} strokeWidth={2.2} color={COLORS.white} />
        </TactilePressable>
      )}

      <View pointerEvents="none" style={styles.loginTitleWrap}>
        <StaggerItem delay={40}>
          <Text style={styles.loginHeroTitle}>{title}</Text>
        </StaggerItem>
      </View>

      {/* Sleek curved edge merging forest floor into app background */}
      <View pointerEvents="none" style={styles.waveForeground}>
        <Svg width="100%" height={28} viewBox="0 0 390 28" preserveAspectRatio="none">
          <Path d="M 0 18 Q 195 -4 390 18 L 390 28 L 0 28 Z" fill={COLORS.bgApp} />
        </Svg>
      </View>
    </View>
  );
};

const AnimatedSignupSnowman: React.FC<{ width: number; height: number }> = ({
  width,
  height,
}) => {
  const reducedMotion = useReducedMotion();
  const swayAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const birdAnim = useRef(new Animated.Value(0)).current;
  const scarfAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      swayAnim.setValue(0.5);
      bounceAnim.setValue(0);
      birdAnim.setValue(0);
      scarfAnim.setValue(0.5);
      return;
    }

    const mkLoop = (val: Animated.Value, dur: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 1,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );

    const loops = [
      mkLoop(swayAnim, 1850),
      mkLoop(bounceAnim, 920),
      mkLoop(birdAnim, 720),
      mkLoop(scarfAnim, 1100),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reducedMotion, swayAnim, bounceAnim, birdAnim, scarfAnim]);

  const swayRot = swayAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-3.5deg', '3.5deg'],
  });
  const bodyTy = bounceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -3.5],
  });
  const birdTy = birdAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -3],
  });
  const scarfRot = scarfAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-4deg', '6deg'],
  });

  // Scale helper for sub-layers sharing exact 180x210 coordinate box
  const sx = (px: number) => (px / 180) * width;
  const sy = (py: number) => (py / 210) * height;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        width,
        height,
        transform: [
          { translateY: height * 0.42 },
          { rotate: swayRot },
          { translateY: -height * 0.42 },
          { translateY: bodyTy },
        ],
      }}
    >
      {/* Main snowman body, arms, face, knitted beanie & scarf knot */}
      <Svg width={width} height={height} viewBox="0 0 180 210" fill="none">
        <Defs>
          <LinearGradient id="smBallGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="68%" stopColor="#F4EEF9" />
            <Stop offset="100%" stopColor="#E1D4EE" />
          </LinearGradient>
        </Defs>

        {/* Left & right stick arms */}
        <G stroke="#3D2B38" strokeWidth={3.2} strokeLinecap="round">
          {/* Left arm */}
          <Line x1={68} y1={102} x2={34} y2={76} />
          <Line x1={43} y1={83} x2={26} y2={82} />
          <Line x1={40} y1={80} x2={36} y2={66} />
          {/* Right arm */}
          <Line x1={112} y1={107} x2={156} y2={89} />
          <Line x1={143} y1={94} x2={154} y2={79} />
          <Line x1={146} y1={93} x2={160} y2={96} />
        </G>

        {/* Bottom snowball */}
        <Circle cx={90} cy={165} r={39} fill="url(#smBallGrad)" />
        {/* Middle snowball */}
        <Ellipse cx={90} cy={121} rx={30} ry={27} fill="url(#smBallGrad)" />

        {/* Shiny buttons */}
        <Circle cx={89} cy={115} r={3.1} fill="#18141E" />
        <Circle cx={88} cy={114} r={1} fill="#FFFFFF" />
        <Circle cx={88} cy={132} r={3.2} fill="#18141E" />
        <Circle cx={87} cy={131} r={1} fill="#FFFFFF" />
        <Circle cx={87} cy={156} r={3.6} fill="#18141E" />
        <Circle cx={86} cy={155} r={1.1} fill="#FFFFFF" />

        {/* Head */}
        <Ellipse cx={95} cy={77} rx={23} ry={21} fill="url(#smBallGrad)" />

        {/* Eyes & warm smile */}
        <Circle cx={85} cy={70} r={2.4} fill="#18141E" />
        <Circle cx={105} cy={75} r={2.4} fill="#18141E" />
        <Path
          d="M 84 82 Q 92 91 101 84"
          stroke="#2D2235"
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Carrot nose */}
        <Path
          d="M 93 74 L 64 73 L 91 81 C 94 81, 95 75, 93 74 Z"
          fill="#EC7D32"
        />

        {/* Purple knitted beanie tilted right */}
        <G transform="translate(80, 27) rotate(14)">
          <Path
            d="M 2 34 C 8 18, 22 4, 30 0 C 37 6, 46 20, 48 34 Z"
            fill="#6D5DA6"
          />
          {/* Knitted hat stripes */}
          <Path d="M 10 24 Q 25 19 42 24" stroke="#9B8FD0" strokeWidth={2.2} strokeLinecap="round" />
          <Path d="M 16 14 Q 27 10 37 15" stroke="#9B8FD0" strokeWidth={2} strokeLinecap="round" />
          {/* Folded brim */}
          <Rect x={0} y={29} width={50} height={11} rx={5.5} fill="#5C4D93" />
          {/* White fluffy pom-pom */}
          <Circle cx={30} cy={-2} r={8.5} fill="#F5F0FA" />
        </G>

        {/* Cozy knitted scarf neck collar */}
        <Path
          d="M 71 91 Q 92 97 110 92 L 109 103 Q 91 107 72 101 Z"
          fill="#6C5DA3"
        />
      </Svg>

      {/* Independently fluttering scarf tails */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: sx(70),
          top: sy(96),
          width: sx(62),
          height: sy(48),
          transform: [{ rotate: scarfRot }],
        }}
      >
        <Svg width={sx(62)} height={sy(48)} viewBox="0 0 62 48" fill="none">
          <Path
            d="M 10 2 C 8 16, 4 28, 1 40 L 14 42 C 16 28, 18 16, 18 3 Z"
            fill="#65569B"
          />
          <Path
            d="M 21 3 C 26 16, 36 27, 54 32 L 50 40 C 31 35, 20 22, 14 5 Z"
            fill="#7466AD"
          />
        </Svg>
      </Animated.View>

      {/* Little hopping purple bird perched on snowman's left stick arm */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: sx(16),
          top: sy(52),
          width: sx(32),
          height: sy(28),
          transform: [{ translateY: birdTy }],
        }}
      >
        <Svg width={sx(32)} height={sy(28)} viewBox="0 0 32 28" fill="none">
          {/* Tail */}
          <Path d="M 11 19 L 2 22 L 4 17 Z" fill="#5D4E96" />
          {/* Body */}
          <Ellipse cx={17} cy={17} rx={7} ry={5.5} transform="rotate(-18 17 17)" fill="#6C5CA8" />
          {/* Head */}
          <Circle cx={22} cy={11} r={4.2} fill="#6C5CA8" />
          {/* Little crest & beak */}
          <Path d="M 20 7 L 18 4 L 22 6 Z" fill="#5D4E96" />
          <Path d="M 25.5 11 L 29.5 12 L 25.5 13 Z" fill="#EC7D32" />
          <Circle cx={23.2} cy={10.5} r={0.9} fill="#FFFFFF" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
};

const SignupChristmasHeader: React.FC<{ title: string; onClose?: () => void }> = ({
  title,
  onClose,
}) => {
  const reducedMotion = useReducedMotion();
  const [headerW, setHeaderW] = useState(390);
  const moonGlowAnim = useRef(new Animated.Value(0)).current;

  const headerH = Math.round(headerW * SIGNUP_BG_RATIO);
  // Position snowman right in the reconstructed snowy valley center (x≈56.7%, bottom≈92.4%)
  const snowmanH = headerH * 0.34;
  const snowmanW = snowmanH * (180 / 210);
  const snowmanLeft = headerW * 0.567 - snowmanW / 2;
  const snowmanTop = headerH * 0.924 - snowmanH;

  useEffect(() => {
    if (reducedMotion) {
      moonGlowAnim.setValue(0.5);
      return;
    }

    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(moonGlowAnim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(moonGlowAnim, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    glowLoop.start();
    return () => glowLoop.stop();
  }, [reducedMotion, moonGlowAnim]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 120 && Math.abs(w - headerW) > 2) {
      setHeaderW(w);
    }
  };

  const glowScale = moonGlowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.12],
  });
  const glowOpacity = moonGlowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.22, 0.46],
  });

  return (
    <View onLayout={handleLayout} style={[styles.signupHero, { height: headerH }]}>
      <Image
        source={SIGNUP_CHRISTMAS_BG}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
        accessible={false}
      />

      {/* Soft pulsing glow behind the full moon */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.signupMoonGlow,
          {
            left: headerW * 0.215 - 48,
            top: headerH * 0.16 - 48,
            opacity: glowOpacity,
            transform: [{ scale: glowScale }],
          },
        ]}
      />

      {/* Animated 2D Snowman with fluttering scarf & hopping bluebird */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: snowmanLeft,
          top: snowmanTop,
        }}
      >
        <AnimatedSignupSnowman width={snowmanW} height={snowmanH} />
      </View>

      {/* Subtle top scrim for crisp title & close button */}
      <Svg pointerEvents="none" width="100%" height={88} style={styles.loginTopScrim}>
        <Defs>
          <LinearGradient id="signupTopFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={COLORS.plumDeep} stopOpacity="0.26" />
            <Stop offset="100%" stopColor={COLORS.plumDeep} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height={88} fill="url(#signupTopFade)" />
      </Svg>

      {onClose && (
        <TactilePressable
          onPress={onClose}
          hitSlop={NAV_BTN_HIT_SLOP}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Đóng"
        >
          <X size={20} strokeWidth={2.2} color={COLORS.white} />
        </TactilePressable>
      )}

      <View pointerEvents="none" style={styles.loginTitleWrap}>
        <StaggerItem delay={40}>
          <Text style={styles.loginHeroTitle}>{title}</Text>
        </StaggerItem>
      </View>

      {/* Soft bottom organic curve merging snow hill into app background */}
      <View pointerEvents="none" style={styles.waveForeground}>
        <Svg width="100%" height={24} viewBox="0 0 390 24" preserveAspectRatio="none">
          <Path d="M 0 15 Q 195 -4 390 15 L 390 24 L 0 24 Z" fill={COLORS.bgApp} />
        </Svg>
      </View>
    </View>
  );
};

interface AuthWaveLandscapeProps {
  variant?: 'welcome' | 'login' | 'signup' | 'setup';
  title: string;
  subtitle?: string;
  onClose?: () => void;
}

export const AuthWaveLandscape: React.FC<AuthWaveLandscapeProps> = ({
  variant = 'welcome',
  title,
  subtitle = '',
  onClose,
}) => {
  const reducedMotion = useReducedMotion();
  const isWelcome = variant === 'welcome';
  const isSignup = variant === 'signup';
  const isSetup = variant === 'setup';

  const waveBackAnim = useRef(new Animated.Value(0)).current;
  const waveFrontAnim = useRef(new Animated.Value(0)).current;
  const sunDriftAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (variant === 'login' || variant === 'signup') {
      return;
    }
    if (reducedMotion) {
      waveBackAnim.setValue(0);
      waveFrontAnim.setValue(0);
      sunDriftAnim.setValue(0);
      return;
    }

    const a1 = Animated.loop(
      Animated.sequence([
        Animated.timing(waveBackAnim, {
          toValue: 1,
          duration: 5500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(waveBackAnim, {
          toValue: 0,
          duration: 5500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const a2 = Animated.loop(
      Animated.sequence([
        Animated.timing(waveFrontAnim, {
          toValue: 1,
          duration: 4250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(waveFrontAnim, {
          toValue: 0,
          duration: 4250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const a3 = Animated.loop(
      Animated.sequence([
        Animated.timing(sunDriftAnim, {
          toValue: 1,
          duration: 3500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(sunDriftAnim, {
          toValue: 0,
          duration: 3500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [variant, waveBackAnim, waveFrontAnim, sunDriftAnim, reducedMotion]);

  if (variant === 'login') {
    return <LoginChristmasHeader title={title} onClose={onClose} />;
  }
  if (variant === 'signup') {
    return <SignupChristmasHeader title={title} onClose={onClose} />;
  }

  const backTx = waveBackAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -180] });
  const frontTx = waveFrontAnim.interpolate({ inputRange: [0, 1], outputRange: [-200, 0] });
  const sunTx = sunDriftAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const sunTy = sunDriftAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 7] });
  const sunScale = sunDriftAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });

  const height = isWelcome ? 365 : isSetup ? 198 : 210;
  const gradColors = isWelcome
    ? AURORA_PALETTE.authWaves.welcome
    : isSignup
    ? AURORA_PALETTE.authWaves.signup
    : isSetup
    ? AURORA_PALETTE.authWaves.setup
    : AURORA_PALETTE.authWaves.login;

  return (
    <View style={[styles.container, { height }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`authGrad_${variant}`} x1="0" y1="0" x2={isWelcome ? '0' : '1'} y2="1">
            <Stop offset="0%" stopColor={gradColors[0]} />
            <Stop offset="54%" stopColor={gradColors[1]} />
            <Stop offset="100%" stopColor={gradColors[2]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#authGrad_${variant})`} />
      </Svg>

      {/* Drifting Luminous Sun / Moon Orb */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orb,
          isWelcome
            ? styles.orbWelcome
            : isSignup
            ? styles.orbSignup
            : isSetup
            ? styles.orbSetup
            : styles.orbLogin,
          { transform: [{ translateX: sunTx }, { translateY: sunTy }, { scale: sunScale }] },
        ]}
      />

      {isSetup && onClose && (
        <TactilePressable
          onPress={onClose}
          hitSlop={NAV_BTN_HIT_SLOP}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <ArrowLeft size={18} strokeWidth={2.2} color={COLORS.white} />
        </TactilePressable>
      )}

      {!isWelcome && !isSetup && onClose && (
        <TactilePressable
          onPress={onClose}
          hitSlop={NAV_BTN_HIT_SLOP}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Đóng"
        >
          <X size={20} strokeWidth={2.2} color={COLORS.white} />
        </TactilePressable>
      )}

      <View
        pointerEvents="none"
        style={[
          styles.titleWrap,
          isWelcome ? styles.titleWelcome : isSetup ? styles.titleSetup : styles.titleAuth,
        ]}
      >
        <StaggerItem delay={40}>
          <Text
            style={[
              styles.title,
              { fontSize: isWelcome ? 32 : isSetup ? 25 : 30 },
              isWelcome && styles.centerText,
            ]}
          >
            {title}
          </Text>
        </StaggerItem>
        {isWelcome && (
          <StaggerItem delay={110}>
            <Text style={styles.welcomeTag}>🎄 FinanceFlow • Mùa Giáng Sinh An Lành</Text>
          </StaggerItem>
        )}
        {!!subtitle && (
          <StaggerItem delay={110}>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </StaggerItem>
        )}
      </View>

      {/* Cây thông Noel trang trí bên đồi tuyết chào mừng */}
      <ChristmasTreeCorner
        size={isWelcome ? 62 : 46}
        style={isWelcome ? styles.treeWelcomeLeft : styles.treeAuthRight}
      />
      {isWelcome && (
        <ChristmasTreeCorner size={44} style={styles.treeWelcomeRight} />
      )}

      {/* Layer 1: Back Drifting Ridge (explicit 780px double width for genuine 2D glide) */}
      <Animated.View
        pointerEvents="none"
        style={[styles.waveLayerBack, { transform: [{ translateX: backTx }] }]}
      >
        <Svg width={780} height={96} viewBox="0 0 780 120" preserveAspectRatio="none">
          <Path
            d="M0 52 C 95 14, 195 94, 295 54 C 390 16, 485 94, 585 54 C 680 16, 735 72, 780 52 L 780 120 L 0 120 Z"
            fill={isWelcome ? AURORA_PALETTE.authWaves.ridgeWelcome : AURORA_PALETTE.authWaves.ridgeAuth}
          />
        </Svg>
      </Animated.View>

      {/* Layer 2: Mid Gradient Hill */}
      <Animated.View
        pointerEvents="none"
        style={[styles.waveLayerFront, { transform: [{ translateX: frontTx }] }]}
      >
        <Svg width={780} height={82} viewBox="0 0 780 110" preserveAspectRatio="none">
          <Path
            d="M0 36 C 110 88, 220 8, 330 46 C 430 82, 530 12, 650 48 C 715 68, 750 42, 780 36 L 780 110 L 0 110 Z"
            fill={isWelcome ? AURORA_PALETTE.authWaves.hillWelcome : AURORA_PALETTE.authWaves.hillAuth}
          />
        </Svg>
      </Animated.View>

      {/* Layer 3: Foreground Organic Curve */}
      <View pointerEvents="none" style={styles.waveForeground}>
        <Svg width="100%" height={64} viewBox="0 0 390 74" preserveAspectRatio="none">
          <Path
            d="M 0 14 C 95 -8, 175 74, 275 56 C 332 46, 365 26, 390 20 L 390 74 L 0 74 Z"
            fill={COLORS.bgApp}
          />
        </Svg>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  loginHero: {
    width: '100%',
    height: LOGIN_HEADER_HEIGHT,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: COLORS.info,
  },
  signupHero: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: COLORS.plumLight,
  },
  signupMoonGlow: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48, /* circle */
    backgroundColor: COLORS.white,
  },
  loginTopScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  loginSparkle: {
    position: 'absolute',
  },
  loginTitleWrap: {
    position: 'absolute',
    left: 26,
    top: 44,
    zIndex: 15,
  },
  loginHeroTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.white,
    letterSpacing: -0.6,
    textShadowColor: 'rgba(24, 20, 30, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  orb: {
    position: 'absolute',
    borderRadius: RADIUS.pill,
  },
  orbWelcome: {
    width: 64,
    height: 64,
    right: 44,
    top: 72,
    backgroundColor: 'rgba(255,255,255,0.86)',
  },
  orbSignup: {
    width: 60,
    height: 60,
    left: 28,
    top: 48,
    backgroundColor: AURORA_PALETTE.authWaves.signupOrb,
    opacity: 0.9,
  },
  orbSetup: {
    width: 68,
    height: 68,
    right: 28,
    top: 40,
    backgroundColor: AURORA_PALETTE.authWaves.setupOrb,
    opacity: 0.85,
  },
  orbLogin: {
    width: 56,
    height: 56,
    right: 32,
    top: 48,
    backgroundColor: 'rgba(255,255,255,0.82)',
  },
  backBtn: {
    position: 'absolute',
    left: 20,
    top: 44,
    zIndex: 20,
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    position: 'absolute',
    right: 20,
    top: 44,
    zIndex: 20,
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    position: 'relative',
    zIndex: 10,
    paddingHorizontal: 28,
  },
  titleWelcome: {
    paddingTop: 186,
    alignItems: 'center',
  },
  titleSetup: {
    paddingTop: 84,
  },
  titleAuth: {
    paddingTop: 88,
  },
  title: {
    fontWeight: '700',
    color: COLORS.white,
    letterSpacing: -0.6,
  },
  centerText: {
    textAlign: 'center',
  },
  welcomeTag: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(45, 34, 53, 0.78)',
  },
  subtitle: {
    marginTop: 4,
    fontSize: 11.5,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.88)',
  },
  waveLayerBack: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  waveLayerFront: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  waveForeground: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
  },
  treeWelcomeLeft: {
    position: 'absolute',
    left: 24,
    bottom: 36,
    zIndex: 10,
  },
  treeWelcomeRight: {
    position: 'absolute',
    right: 28,
    bottom: 44,
    zIndex: 10,
    opacity: 0.95,
  },
  treeAuthRight: {
    position: 'absolute',
    right: 24,
    bottom: 28,
    zIndex: 10,
  },
});

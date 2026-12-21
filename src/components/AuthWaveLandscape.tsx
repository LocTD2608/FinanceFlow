import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, X } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { AURORA_PALETTE, COLORS, RADIUS } from '../constants/theme';
import { ChristmasTreeCorner } from './Mascots';
import { StaggerItem, TactilePressable, useReducedMotion } from './Motion';

const NAV_BTN_HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 } as const;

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
  }, [waveBackAnim, waveFrontAnim, sunDriftAnim, reducedMotion]);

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

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, X } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { COLORS } from '../constants/theme';
import { StaggerItem } from './Motion';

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
  const isWelcome = variant === 'welcome';
  const isSignup = variant === 'signup';
  const isSetup = variant === 'setup';

  const waveBackAnim = useRef(new Animated.Value(0)).current;
  const waveFrontAnim = useRef(new Animated.Value(0)).current;
  const sunDriftAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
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
  }, [waveBackAnim, waveFrontAnim, sunDriftAnim]);

  const backTx = waveBackAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -180] });
  const frontTx = waveFrontAnim.interpolate({ inputRange: [0, 1], outputRange: [-200, 0] });
  const sunTx = sunDriftAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const sunTy = sunDriftAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 7] });
  const sunScale = sunDriftAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });

  const height = isWelcome ? 365 : isSetup ? 198 : 210;
  const gradColors = isWelcome
    ? ['#B9A4E6', '#D4C5EE', '#EEDCE5']
    : isSignup
    ? ['#6E4B8E', '#9E7EC8', '#DFBFD3']
    : isSetup
    ? ['#4A3659', '#7B589E', '#C7B8EA']
    : ['#5E3D7A', '#8F6AB2', '#D7BFE5'];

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
        <Pressable onPress={onClose} style={styles.backBtn} accessibilityLabel="Quay lại">
          <ArrowLeft size={18} strokeWidth={2.2} color={COLORS.white} />
        </Pressable>
      )}

      {!isWelcome && !isSetup && onClose && (
        <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Đóng">
          <X size={20} strokeWidth={2.2} color={COLORS.white} />
        </Pressable>
      )}

      <View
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
            <Text style={styles.welcomeTag}>FinanceFlow • Quản lý tài chính cá nhân</Text>
          </StaggerItem>
        )}
        {!!subtitle && (
          <StaggerItem delay={110}>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </StaggerItem>
        )}
      </View>

      {/* Layer 1: Back Drifting Ridge (explicit 780px double width for genuine 2D glide) */}
      <Animated.View
        pointerEvents="none"
        style={[styles.waveLayerBack, { transform: [{ translateX: backTx }] }]}
      >
        <Svg width={780} height={96} viewBox="0 0 780 120" preserveAspectRatio="none">
          <Path
            d="M0 52 C 95 14, 195 94, 295 54 C 390 16, 485 94, 585 54 C 680 16, 735 72, 780 52 L 780 120 L 0 120 Z"
            fill={isWelcome ? 'rgba(110, 75, 142, 0.45)' : 'rgba(94, 61, 122, 0.52)'}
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
            fill={isWelcome ? 'rgba(149, 115, 184, 0.48)' : 'rgba(143, 106, 178, 0.48)'}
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
    borderRadius: 999,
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
    backgroundColor: '#F5B5C5',
    opacity: 0.9,
  },
  orbSetup: {
    width: 68,
    height: 68,
    right: 28,
    top: 40,
    backgroundColor: '#F2ECFA',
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
    borderRadius: 18,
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
    borderRadius: 18,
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
});

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { AURORA_PALETTE, COLORS, RADIUS, SPACING } from '../../constants/theme';
import { useReducedMotion } from '../Motion';

const SPLASH_DOG_IMG = require('../../../assets/splash-dog.png');
const WORDMARK_CHARS = ['F', 'i', 'n', 'a', 'n', 'c', 'e', 'F', 'l', 'o', 'w'] as const;

interface BurstSpec {
  type: 'bill' | 'coin';
  tx: number;
  ty: number;
  rot: string;
  scale: number;
  delay: number;
}

const BURST_SPECS: readonly BurstSpec[] = [
  { type: 'bill', tx: -120, ty: -102, rot: '-38deg', scale: 0.96, delay: 0 },
  { type: 'coin', tx: -90, ty: -136, rot: '22deg', scale: 0.95, delay: 35 },
  { type: 'bill', tx: -138, ty: -54, rot: '-60deg', scale: 0.88, delay: 75 },
  { type: 'coin', tx: -58, ty: -152, rot: '-18deg', scale: 0.86, delay: 50 },
  { type: 'coin', tx: -124, ty: -82, rot: '28deg', scale: 0.82, delay: 110 },
  { type: 'bill', tx: -76, ty: -74, rot: '-22deg', scale: 0.8, delay: 140 },
  { type: 'bill', tx: -14, ty: -144, rot: '-12deg', scale: 0.94, delay: 20 },
  { type: 'coin', tx: 22, ty: -156, rot: '14deg', scale: 0.92, delay: 45 },
  { type: 'bill', tx: 122, ty: -98, rot: '36deg', scale: 0.98, delay: 15 },
  { type: 'coin', tx: 92, ty: -132, rot: '-20deg', scale: 0.95, delay: 40 },
  { type: 'bill', tx: 140, ty: -50, rot: '58deg', scale: 0.88, delay: 80 },
  { type: 'coin', tx: 60, ty: -148, rot: '24deg', scale: 0.86, delay: 60 },
  { type: 'coin', tx: 128, ty: -78, rot: '-26deg', scale: 0.82, delay: 115 },
  { type: 'bill', tx: 78, ty: -70, rot: '24deg', scale: 0.8, delay: 145 },
];

const BillSvg: React.FC = () => (
  <Svg width={46} height={26} viewBox="0 0 46 26" fill="none">
    <Rect
      x={1}
      y={1}
      width={44}
      height={24}
      rx={5}
      fill={COLORS.greenSoft}
      stroke={COLORS.green}
      strokeWidth={1.6}
    />
    <Rect
      x={4.5}
      y={4.5}
      width={37}
      height={17}
      rx={3}
      stroke={COLORS.green}
      strokeWidth={1}
      strokeDasharray="2.5 1.5"
    />
    <Circle cx={8} cy={8} r={1.4} fill={COLORS.green} />
    <Circle cx={38} cy={8} r={1.4} fill={COLORS.green} />
    <Circle cx={8} cy={18} r={1.4} fill={COLORS.green} />
    <Circle cx={38} cy={18} r={1.4} fill={COLORS.green} />
    <Ellipse
      cx={23}
      cy={13}
      rx={7.5}
      ry={6}
      fill={COLORS.white}
      stroke={COLORS.green}
      strokeWidth={1.2}
    />
    <SvgText
      x={23}
      y={16.5}
      textAnchor="middle"
      fill={COLORS.green}
      fontWeight="800"
      fontSize={10.5}
    >
      $
    </SvgText>
  </Svg>
);

const CoinSvg: React.FC = () => (
  <Svg width={26} height={26} viewBox="0 0 26 26" fill="none">
    <Circle
      cx={13}
      cy={13}
      r={11.5}
      fill={COLORS.amberBorder}
      stroke={COLORS.amber}
      strokeWidth={1.7}
    />
    <Circle
      cx={13}
      cy={13}
      r={8.2}
      fill={COLORS.amberSoft}
      stroke={COLORS.amber}
      strokeWidth={1.1}
    />
    <Path
      d="M6.5 8.5A8.5 8.5 0 0 1 17.5 6"
      stroke={COLORS.white}
      strokeWidth={1.5}
      strokeLinecap="round"
    />
    <SvgText
      x={13}
      y={16.8}
      textAnchor="middle"
      fill={COLORS.amber}
      fontWeight="800"
      fontSize={11.5}
    >
      $
    </SvgText>
  </Svg>
);

export interface BrandSplashOverlayProps {
  onFinish?: () => void;
}

export const BrandSplashOverlay: React.FC<BrandSplashOverlayProps> = ({ onFinish }) => {
  const reducedMotion = useReducedMotion();
  const [fadingOut, setFadingOut] = useState(false);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const curtainOpacity = useRef(new Animated.Value(1)).current;
  const curtainScale = useRef(new Animated.Value(1)).current;
  const curtainY = useRef(new Animated.Value(0)).current;

  const accentOpacity = useRef(new Animated.Value(0)).current;
  const bloomScale = useRef(new Animated.Value(0)).current;
  const bloomOpacity = useRef(new Animated.Value(0)).current;

  const dogOpacity = useRef(new Animated.Value(0)).current;
  const dogScale = useRef(new Animated.Value(0.88)).current;
  const dogY = useRef(new Animated.Value(0)).current;

  const wordOpacity = useRef(new Animated.Value(1)).current;
  const wordY = useRef(new Animated.Value(0)).current;
  const charAnims = useRef(WORDMARK_CHARS.map(() => new Animated.Value(1))).current;
  const miniDotAnim = useRef(new Animated.Value(1)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;

  const burstAnims = useRef(BURST_SPECS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const finishOnce = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onFinishRef.current?.();
    };

    if (reducedMotion) {
      setFadingOut(true);
      dogOpacity.setValue(1);
      dogScale.setValue(0.86);
      dogY.setValue(-64);
      wordY.setValue(52);
      subtitleOpacity.setValue(1);
      curtainOpacity.setValue(0);
      const timer = setTimeout(finishOnce, 80);
      return () => clearTimeout(timer);
    }

    // Stage 1 (0 -> 1550ms): Hold warm ivory 'FinanceFlow' clearly after native splash, then cross-fade to pastel gradient & reveal dog
    const stage1 = Animated.sequence([
      Animated.delay(900),
      Animated.parallel([
        Animated.timing(accentOpacity, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.timing(wordOpacity, {
          toValue: 0,
          duration: 560,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.timing(wordY, {
          toValue: -12,
          duration: 560,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.sequence([
          Animated.delay(140),
          Animated.parallel([
            Animated.timing(dogOpacity, {
              toValue: 1,
              duration: 520,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: useNative,
            }),
            Animated.timing(dogScale, {
              toValue: 1,
              duration: 520,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: useNative,
            }),
          ]),
        ]),
      ]),
    ]);

    // Stage 2 (1550 -> 3150ms): Gentle smooth dog breath + Money & Gold Coin Particle Burst
    const burstInParallel = Animated.parallel(
      burstAnims.map((anim, i) =>
        Animated.sequence([
          Animated.delay(BURST_SPECS[i].delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 1450,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: useNative,
          }),
        ])
      )
    );

    const stage2 = Animated.parallel([
      Animated.sequence([
        Animated.timing(dogScale, {
          toValue: 1.05,
          duration: 780,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: useNative,
        }),
        Animated.timing(dogScale, {
          toValue: 1.0,
          duration: 780,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: useNative,
        }),
      ]),
      burstInParallel,
    ]);

    // Stage 3 (3150 -> 4400ms): Single smooth circular ivory bloom wave + dog glides upward
    const stage3 = Animated.parallel([
      Animated.timing(bloomOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: useNative,
      }),
      Animated.timing(bloomScale, {
        toValue: 26,
        duration: 1250,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(dogY, {
        toValue: -64,
        duration: 1250,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(dogScale, {
        toValue: 0.86,
        duration: 1250,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]);

    // Stage 4 (4400 -> 6250ms): Ivory screen, 'FinanceFlow' reveals letter-by-letter + mini dog drops onto 'i' + hold
    const stage4Prep = () => {
      accentOpacity.setValue(0);
      bloomOpacity.setValue(0);
      bloomScale.setValue(0);
      wordY.setValue(52);
      wordOpacity.setValue(1);
      charAnims.forEach((a) => a.setValue(0));
      miniDotAnim.setValue(0);
    };

    const stage4 = Animated.sequence([
      Animated.parallel([
        ...charAnims.map((a, idx) =>
          Animated.sequence([
            Animated.delay(idx * 42),
            Animated.timing(a, {
              toValue: 1,
              duration: 480,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: useNative,
            }),
          ])
        ),
        Animated.sequence([
          Animated.delay(300),
          Animated.spring(miniDotAnim, {
            toValue: 1,
            friction: 7,
            tension: 76,
            useNativeDriver: useNative,
          }),
        ]),
        Animated.sequence([
          Animated.delay(280),
          Animated.timing(subtitleOpacity, {
            toValue: 1,
            duration: 500,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: useNative,
          }),
        ]),
      ]),
      Animated.delay(900),
    ]);

    // Stage 5 (6250 -> 7100ms): Splash curtain shrinks & lifts away smoothly to reveal the app
    const stage5 = Animated.parallel([
      Animated.timing(curtainScale, {
        toValue: 0.78,
        duration: 850,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(curtainY, {
        toValue: -32,
        duration: 850,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(curtainOpacity, {
        toValue: 0,
        duration: 780,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: useNative,
      }),
    ]);

    let cancelled = false;
    let activeAnim: Animated.CompositeAnimation | null = stage1;
    stage1.start(({ finished }) => {
      if (cancelled || !finished) return;
      activeAnim = stage2;
      stage2.start(({ finished: f2 }) => {
        if (cancelled || !f2) return;
        activeAnim = stage3;
        stage3.start(({ finished: f3 }) => {
          if (cancelled || !f3) return;
          stage4Prep();
          activeAnim = stage4;
          stage4.start(({ finished: f4 }) => {
            if (cancelled || !f4) return;
            setFadingOut(true);
            activeAnim = stage5;
            stage5.start(() => {
              if (!cancelled) finishOnce();
            });
          });
        });
      });
    });

    const safetyTimer = setTimeout(finishOnce, 8800);

    return () => {
      cancelled = true;
      activeAnim?.stop();
      clearTimeout(safetyTimer);
    };
  }, [
    reducedMotion,
    curtainOpacity,
    curtainScale,
    curtainY,
    accentOpacity,
    bloomScale,
    bloomOpacity,
    dogOpacity,
    dogScale,
    dogY,
    wordOpacity,
    wordY,
    charAnims,
    miniDotAnim,
    subtitleOpacity,
    burstAnims,
  ]);

  return (
    <Animated.View
      pointerEvents={reducedMotion || fadingOut ? 'none' : 'auto'}
      accessibilityLabel="FinanceFlow đang khởi động"
      style={[
        styles.overlay,
        {
          opacity: curtainOpacity,
          transform: [{ translateY: curtainY }, { scale: curtainScale }],
        },
      ]}
    >
      {/* Pastel Gradient Backdrop (fades in during Stage 1 & 2) */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: accentOpacity }]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="splashPastelBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={AURORA_PALETTE.backdropGradient[0]} />
              <Stop offset="50%" stopColor={AURORA_PALETTE.blobs.blushIvory} />
              <Stop offset="100%" stopColor={AURORA_PALETTE.backdropGradient[1]} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" fill="url(#splashPastelBg)" />
        </Svg>
      </Animated.View>

      {/* Single Smooth Circular Ivory Bloom Wave */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bloomWave,
          {
            opacity: bloomOpacity,
            transform: [{ translateY: dogY }, { scale: bloomScale }],
          },
        ]}
      />

      <View style={styles.centerStage}>
        {/* Money & Coin Burst Layer (Spawns behind the dog) */}
        <View pointerEvents="none" style={styles.burstOrigin}>
          {BURST_SPECS.map((spec, idx) => {
            const anim = burstAnims[idx];
            const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, spec.tx] });
            const ty = anim.interpolate({
              inputRange: [0, 0.55, 1],
              outputRange: [0, spec.ty, spec.ty + 34],
            });
            const scale = anim.interpolate({
              inputRange: [0, 0.25, 1],
              outputRange: [0.4, spec.scale, spec.scale * 0.9],
            });
            const opacity = anim.interpolate({
              inputRange: [0, 0.14, 0.68, 1],
              outputRange: [0, 1, 0.95, 0],
            });
            return (
              <Animated.View
                key={idx}
                style={[
                  styles.burstParticle,
                  {
                    opacity,
                    transform: [
                      { translateX: tx },
                      { translateY: ty },
                      { rotate: spec.rot },
                      { scale },
                    ],
                  },
                ]}
              >
                {spec.type === 'bill' ? <BillSvg /> : <CoinSvg />}
              </Animated.View>
            );
          })}
        </View>

        {/* Full Cutout Dog Mascot */}
        <Animated.View
          style={[
            styles.dogHeroContainer,
            {
              opacity: dogOpacity,
              transform: [{ translateY: dogY }, { scale: dogScale }],
            },
          ]}
        >
          <Image
            source={SPLASH_DOG_IMG}
            resizeMode="contain"
            style={styles.dogHeroImage}
            accessible={false}
          />
        </Animated.View>

        {/* Animated Wordmark + Mini Dog Accent above 'i' + Subtitle */}
        <Animated.View
          style={[
            styles.wordmarkBlock,
            {
              opacity: wordOpacity,
              transform: [{ translateY: wordY }],
            },
          ]}
        >
          <Text style={styles.accessibleWordmark}>FinanceFlow</Text>
          <View style={styles.wordmarkRow}>
            {WORDMARK_CHARS.map((ch, idx) => {
              const anim = charAnims[idx];
              const charTy = anim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
              return (
                <View key={idx} style={styles.charSlot}>
                  {idx === 1 && (
                    <Animated.View
                      style={[
                        styles.miniDogDot,
                        {
                          opacity: miniDotAnim,
                          transform: [
                            {
                              translateY: miniDotAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [-9, 0],
                              }),
                            },
                            {
                              scale: miniDotAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.45, 1],
                              }),
                            },
                          ],
                        },
                      ]}
                    >
                      <Image
                        source={SPLASH_DOG_IMG}
                        resizeMode="contain"
                        style={styles.miniDogImg}
                        accessible={false}
                      />
                    </Animated.View>
                  )}
                  <Animated.Text
                    style={[
                      styles.charGlyph,
                      { opacity: anim, transform: [{ translateY: charTy }] },
                    ]}
                  >
                    {ch}
                  </Animated.Text>
                </View>
              );
            })}
          </View>

          <Animated.Text style={[styles.subtitle, { opacity: subtitleOpacity }]}>
            Quản lý tài chính thông minh
          </Animated.Text>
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
    backgroundColor: COLORS.bgApp,
    overflow: 'hidden',
  },
  bloomWave: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 44,
    height: 44,
    marginLeft: -22,
    marginTop: -22,
    borderRadius: 22 /* circle */,
    backgroundColor: COLORS.bgApp,
    zIndex: 16,
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 25,
    paddingHorizontal: SPACING.xxl,
  },
  burstOrigin: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  burstParticle: {
    position: 'absolute',
  },
  dogHeroContainer: {
    position: 'absolute',
    width: 152,
    height: 152,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 26,
  },
  dogHeroImage: {
    width: 152,
    height: 152,
  },
  wordmarkBlock: {
    alignItems: 'center',
    zIndex: 28,
  },
  accessibleWordmark: {
    position: 'absolute',
    width: 0,
    height: 0,
    opacity: 0,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  charSlot: {
    position: 'relative',
    alignItems: 'center',
  },
  miniDogDot: {
    position: 'absolute',
    top: -11,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  miniDogImg: {
    width: 18,
    height: 18,
  },
  charGlyph: {
    fontSize: 34,
    fontWeight: '800',
    color: COLORS.plumDark,
    letterSpacing: -0.6,
  },
  subtitle: {
    marginTop: SPACING.xs,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    letterSpacing: 0.2,
  },
});

export default BrandSplashOverlay;

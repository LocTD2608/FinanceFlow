import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { COLORS, SHADOWS } from '../constants/theme';
import { useReducedMotion } from './Motion';

const SNOWE_DOG_AVATAR = require('../../assets/splash-dog.png');
const NAV_RUNNING_DOG = require('../../assets/nav-running-dog.png');
const AVATAR_SANTA_HAT = require('../../assets/avatar-santa-hat.png');
const NAV_SANTA_GIFT = require('../../assets/nav-santa-gift.png');
const NAV_CHRISTMAS_TREE = require('../../assets/nav-christmas-tree.png');

export const SantaHatOverlay: React.FC<{
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
}> = ({ x = 76, y = 2, scale = 1, rotate = -10 }) => (
  <G transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${scale})`}>
    {/* Chóp mũ ông già Noel 2D mềm mại rủ xuống bên phải */}
    <Path
      d="M 15 39 C 14 14, 34 3, 56 6 C 72 8, 84 19, 86 30 C 81 32, 74 30, 69 24 C 65 20, 61 23, 66 39 Z"
      fill="#E11D48"
      stroke="#18141E"
      strokeWidth={4.2}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    {/* Mảng sáng 2D trên chóp mũ đỏ */}
    <Path
      d="M 24 27 C 26 16, 40 10, 56 12"
      fill="none"
      stroke="#FB7185"
      strokeWidth={3.6}
      strokeLinecap="round"
    />
    {/* Nếp gấp bóng tối 2D ở phần mũ rủ */}
    <Path
      d="M 56 26 C 60 22, 65 22, 68 26"
      fill="none"
      stroke="#9F1239"
      strokeWidth={3.2}
      strokeLinecap="round"
    />
    {/* Quả bông trắng bồng bềnh ở đuôi mũ */}
    <Circle cx={85} cy={32} r={9.5} fill="#FFFFFF" stroke="#18141E" strokeWidth={3.8} />
    <Path
      d="M 79 35 C 82 39, 89 39, 91 34"
      fill="none"
      stroke="#E6E0F4"
      strokeWidth={2.4}
      strokeLinecap="round"
    />
    {/* Viền lông trắng 2D gợn mây ôm khít đầu */}
    <Path
      d="M 12 36 C 17 31, 27 31, 33 34 C 39 30, 50 30, 56 34 C 63 31, 72 34, 72 41 C 72 48, 63 50, 56 48 C 49 51, 39 51, 32 48 C 25 50, 15 50, 10 46 C 6 43, 7 37, 12 36 Z"
      fill="#FFFFFF"
      stroke="#18141E"
      strokeWidth={4.1}
      strokeLinejoin="round"
    />
    {/* Bóng 2D dịu dọc mép dưới viền lông */}
    <Path
      d="M 14 45 C 24 47, 56 47, 67 44"
      fill="none"
      stroke="#E6E0F4"
      strokeWidth={2.4}
      strokeLinecap="round"
    />
  </G>
);

export const ChristmasTreeCorner: React.FC<{ size?: number; style?: any }> = ({
  size = 56,
  style,
}) => (
  <View pointerEvents="none" style={style}>
    <Svg width={size} height={Math.round(size * 1.15)} viewBox="0 0 64 74" fill="none">
      {/* Đế chậu / gốc cây */}
      <Rect
        x={26}
        y={56}
        width={12}
        height={11}
        rx={2}
        fill="#8B5A2B"
        stroke="#2D2235"
        strokeWidth={2.4}
      />
      {/* 3 tầng tán lá thông xanh */}
      <Path
        d="M 32 10 L 48 29 H 40 L 53 43 H 43 L 57 57 H 7 L 21 43 H 11 L 24 29 H 16 L 32 10 Z"
        fill="#1F7A4C"
        stroke="#2D2235"
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      {/* Dây kim tuyến vàng uốn lượn */}
      <Path
        d="M 22 28 Q 32 33 42 27"
        stroke="#FDE047"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Path
        d="M 16 42 Q 32 48 48 41"
        stroke="#FDE047"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      {/* Quả châu trang trí */}
      <Circle cx={27} cy={23} r={2.4} fill="#EF4444" />
      <Circle cx={37} cy={34} r={2.6} fill="#FACC15" />
      <Circle cx={23} cy={38} r={2.4} fill="#60A5FA" />
      <Circle cx={42} cy={50} r={2.6} fill="#EF4444" />
      <Circle cx={21} cy={51} r={2.4} fill="#F472B6" />
      <Circle cx={32} cy={48} r={2.3} fill="#FFFFFF" />
      {/* Ngôi sao đỉnh cây */}
      <Path
        d="M 32 2 L 34.2 6.8 L 39.5 7.4 L 35.6 11 L 36.6 16.2 L 32 13.6 L 27.4 16.2 L 28.4 11 L 24.5 7.4 L 29.8 6.8 Z"
        fill="#FACC15"
        stroke="#2D2235"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  </View>
);

const SNOWFLAKES = [
  { leftPct: '6%', size: 6, delay: 0, dur: 7500, drift: 14 },
  { leftPct: '14%', size: 4, delay: 2100, dur: 9000, drift: -12 },
  { leftPct: '23%', size: 7, delay: 1200, dur: 8200, drift: 18 },
  { leftPct: '33%', size: 5, delay: 4000, dur: 10000, drift: -15 },
  { leftPct: '42%', size: 6, delay: 700, dur: 7800, drift: 10 },
  { leftPct: '51%', size: 4, delay: 3300, dur: 9400, drift: -16 },
  { leftPct: '61%', size: 7, delay: 1800, dur: 8500, drift: 14 },
  { leftPct: '70%', size: 5, delay: 4600, dur: 10200, drift: -10 },
  { leftPct: '79%', size: 6, delay: 400, dur: 8000, drift: 16 },
  { leftPct: '88%', size: 4, delay: 2700, dur: 9100, drift: -14 },
  { leftPct: '94%', size: 6, delay: 1500, dur: 8700, drift: 11 },
  { leftPct: '18%', size: 5, delay: 5200, dur: 9600, drift: 13 },
  { leftPct: '56%', size: 6, delay: 5800, dur: 8400, drift: -12 },
  { leftPct: '83%', size: 5, delay: 6100, dur: 9800, drift: 15 },
] as const;

export const GlobalSnowfallOverlay: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [viewportH, setViewportH] = useState(844);
  const progressAnims = useRef(SNOWFLAKES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (reducedMotion) {
      progressAnims.forEach((a) => a.setValue(0));
      return;
    }

    const loops = progressAnims.map((anim, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(SNOWFLAKES[idx].delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: SNOWFLAKES[idx].dur,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [progressAnims, reducedMotion]);

  if (reducedMotion) return null;

  const handleLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 100 && Math.abs(h - viewportH) > 8) {
      setViewportH(h);
    }
  };

  return (
    <View
      pointerEvents="none"
      onLayout={handleLayout}
      style={[StyleSheet.absoluteFill, styles.snowOverlay]}
    >
      {SNOWFLAKES.map((f, idx) => {
        const anim = progressAnims[idx];
        const translateY = anim.interpolate({
          inputRange: [0, 1],
          outputRange: [-14, viewportH + 16],
        });
        const translateX = anim.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, f.drift, f.drift * -0.6],
        });
        const opacity = anim.interpolate({
          inputRange: [0, 0.12, 0.88, 1],
          outputRange: [0, 0.92, 0.85, 0],
        });
        const scale = anim.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0.85, 1, 0.9],
        });

        return (
          <Animated.View
            key={idx}
            style={[
              styles.snowflake,
              {
                left: f.leftPct as `${number}%`,
                width: f.size,
                height: f.size,
                borderRadius: f.size / 2, /* circle */
                opacity,
                transform: [{ translateX }, { translateY }, { scale }],
              },
            ]}
          />
        );
      })}
    </View>
  );
};

export const ChiikawaMark: React.FC<{ elevated?: boolean }> = ({ elevated = true }) => (
  <View style={[styles.chiikawaOrb, elevated && SHADOWS.glassOrb]}>
    <Image
      source={SNOWE_DOG_AVATAR}
      style={styles.snoweAvatarImg}
      resizeMode="contain"
      accessibilityLabel="Snowe"
    />
  </View>
);

export const OnigiriMiniIcon: React.FC<{ size?: number; variant?: number }> = ({
  size = 24,
  variant = 0,
}) => {
  const mode = variant % 4;
  // 0: Cây thông Noel mini
  if (mode === 0) {
    return (
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <Rect
          x={13.5}
          y={24}
          width={5}
          height={4.5}
          rx={1}
          fill="#8B5A2B"
          stroke="#2D2235"
          strokeWidth={1.8}
        />
        <Path
          d="M16 4 L24 14 H20 L26 21 H19 L27 25 H5 L13 21 H6 L12 14 H8 L16 4 Z"
          fill="#2E8B57"
          stroke="#2D2235"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <Circle cx={16} cy={4.2} r={2.2} fill="#FACC15" />
        <Circle cx={14} cy={14} r={1.4} fill="#EF4444" />
        <Circle cx={18.5} cy={18.5} r={1.4} fill="#FACC15" />
        <Circle cx={12.5} cy={22} r={1.4} fill="#F472B6" />
      </Svg>
    );
  }
  // 1: Hộp quà Giáng sinh
  if (mode === 1) {
    return (
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <Rect
          x={6}
          y={12}
          width={20}
          height={15}
          rx={2.5}
          fill="#DC2626"
          stroke="#2D2235"
          strokeWidth={2.1}
        />
        <Rect
          x={5}
          y={9.5}
          width={22}
          height={4.5}
          rx={1.5}
          fill="#EF4444"
          stroke="#2D2235"
          strokeWidth={2}
        />
        <Rect x={14} y={9.5} width={4} height={17.5} fill="#FACC15" />
        <Path
          d="M16 9.5 C12 4 8 6.5 11.5 9.5"
          stroke="#2D2235"
          strokeWidth={2}
          strokeLinecap="round"
          fill="#FACC15"
        />
        <Path
          d="M16 9.5 C20 4 24 6.5 20.5 9.5"
          stroke="#2D2235"
          strokeWidth={2}
          strokeLinecap="round"
          fill="#FACC15"
        />
      </Svg>
    );
  }
  // 2: Kẹo gậy Noel (Candy Cane)
  if (mode === 2) {
    return (
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <Path
          d="M12 13 C12 7 21 7 21 13 L21 25 C21 27.5 17 27.5 17 25 L17 13.5 C17 11.5 16 11.5 16 13.5"
          stroke="#FFFFFF"
          strokeWidth={5.5}
          strokeLinecap="round"
        />
        <Path
          d="M12 13 C12 7 21 7 21 13 L21 25 C21 27.5 17 27.5 17 25 L17 13.5 C17 11.5 16 11.5 16 13.5"
          stroke="#DC2626"
          strokeWidth={5.5}
          strokeLinecap="round"
          strokeDasharray="3.5 4"
        />
        <Path
          d="M12 13 C12 7 21 7 21 13 L21 25 C21 27.5 17 27.5 17 25 L17 13.5 C17 11.5 16 11.5 16 13.5"
          stroke="#2D2235"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  // 3: Bông tuyết pha lê
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <G stroke="#38BDF8" strokeWidth={2.4} strokeLinecap="round">
        <Line x1={16} y1={4} x2={16} y2={28} />
        <Line x1={5.6} y1={10} x2={26.4} y2={22} />
        <Line x1={26.4} y1={10} x2={5.6} y2={22} />
        <Path d="M13 7 L16 10 L19 7" />
        <Path d="M13 25 L16 22 L19 25" />
      </G>
      <Circle cx={16} cy={16} r={2.6} fill="#FFFFFF" stroke="#2D2235" strokeWidth={1.6} />
    </Svg>
  );
};

const BURST_PIECES = [
  { tx: -110, ty: -46, rot: '-25deg', size: 26, variant: 0 },
  { tx: 110, ty: -42, rot: '28deg', size: 26, variant: 1 },
  { tx: -90, ty: 26, rot: '-40deg', size: 22, variant: 2 },
  { tx: 92, ty: 22, rot: '35deg', size: 22, variant: 3 },
  { tx: -52, ty: -70, rot: '-15deg', size: 20, variant: 1 },
  { tx: 56, ty: -68, rot: '18deg', size: 20, variant: 0 },
];

const FALLING_PIECES = [
  { leftPct: '12%', delay: 0, rot: '-18deg', size: 22, variant: 0 },
  { leftPct: '28%', delay: 900, rot: '14deg', size: 18, variant: 1 },
  { leftPct: '72%', delay: 500, rot: '-12deg', size: 20, variant: 2 },
  { leftPct: '86%', delay: 1400, rot: '22deg', size: 23, variant: 3 },
];

export const OnigiriStageEffects: React.FC<{ burst?: boolean }> = ({ burst = true }) => {
  const burstProg = useRef(new Animated.Value(0)).current;
  const fallAnims = useRef(FALLING_PIECES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (burst) {
      burstProg.setValue(0);
      Animated.sequence([
        Animated.delay(140),
        Animated.timing(burstProg, {
          toValue: 1,
          duration: 1350,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }

    const loops = fallAnims.map((anim, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(FALLING_PIECES[idx].delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 3600,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [burst, burstProg, fallAnims]);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 5 }]}>
      {FALLING_PIECES.map((p, i) => {
        const ty = fallAnims[i].interpolate({ inputRange: [0, 1], outputRange: [-20, 220] });
        const opacity = fallAnims[i].interpolate({
          inputRange: [0, 0.15, 0.85, 1],
          outputRange: [0, 0.85, 0.85, 0],
        });
        return (
          <Animated.View
            key={`fall-${i}`}
            style={{
              position: 'absolute',
              left: p.leftPct as `${number}%`,
              top: 0,
              opacity,
              transform: [{ translateY: ty }, { rotate: p.rot }],
            }}
          >
            <OnigiriMiniIcon size={p.size} variant={p.variant} />
          </Animated.View>
        );
      })}

      {burst &&
        BURST_PIECES.map((b, i) => {
          const tx = burstProg.interpolate({ inputRange: [0, 1], outputRange: [0, b.tx] });
          const ty = burstProg.interpolate({ inputRange: [0, 1], outputRange: [0, b.ty] });
          const opacity = burstProg.interpolate({
            inputRange: [0, 0.25, 1],
            outputRange: [0, 1, 0],
          });
          const scale = burstProg.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
          return (
            <Animated.View
              key={`burst-${i}`}
              style={{
                position: 'absolute',
                left: '50%',
                top: '56%',
                marginLeft: -b.size / 2,
                marginTop: -b.size / 2,
                opacity,
                transform: [{ translateX: tx }, { translateY: ty }, { scale }, { rotate: b.rot }],
              }}
            >
              <OnigiriMiniIcon size={b.size} variant={b.variant} />
            </Animated.View>
          );
        })}
    </View>
  );
};

export const SnoweMascot: React.FC = () => {
  const peekAnim = useRef(new Animated.Value(0)).current;
  const tiltAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(80),
      Animated.spring(peekAnim, {
        toValue: 1,
        useNativeDriver: true,
        bounciness: 10,
        speed: 11,
      }),
    ]).start();

    const tiltLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(tiltAnim, {
          toValue: -1,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(tiltAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(tiltAnim, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    tiltLoop.start();
    return () => tiltLoop.stop();
  }, [peekAnim, tiltAnim]);

  const translateY = peekAnim.interpolate({ inputRange: [0, 1], outputRange: [44, 0] });
  const scale = peekAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const rotate = tiltAnim.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-3deg', '0deg', '3deg'] });
  const bobY = tiltAnim.interpolate({ inputRange: [-1, 0, 1], outputRange: [-2.5, 0, -2.5] });

  return (
    <Animated.View
      style={[
        styles.snoweMascotStage,
        {
          opacity: peekAnim,
          transform: [{ translateY }, { translateY: bobY }, { scale }, { rotate }],
        },
      ]}
    >
      <Image
        source={SNOWE_DOG_AVATAR}
        style={styles.snoweMascotImg}
        resizeMode="contain"
        accessibilityLabel="Snowe"
      />
      {/* Mũ ông già Noel đội nghiêng xinh xắn trên đỉnh đầu chú chó Snowe */}
      <Svg
        pointerEvents="none"
        width={212}
        height={194}
        viewBox="0 -14 240 219"
        fill="none"
        style={StyleSheet.absoluteFill}
      >
        <SantaHatOverlay x={70} y={-6} scale={1.12} rotate={-7} />
      </Svg>
    </Animated.View>
  );
};

export const SnoweReceiptWaving: React.FC = () => <SnoweMascot />;

export const AnimatedReceiptCheck: React.FC = () => {
  const pulse1 = useRef(new Animated.Value(0)).current;
  const pulse2 = useRef(new Animated.Value(0)).current;
  const popScale = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    Animated.spring(popScale, {
      toValue: 1,
      bounciness: 10,
      speed: 14,
      useNativeDriver: true,
    }).start();

    const a1 = Animated.loop(
      Animated.timing(pulse1, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    const a2 = Animated.loop(
      Animated.sequence([
        Animated.delay(600),
        Animated.timing(pulse2, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse2, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    a1.start();
    a2.start();
    return () => {
      a1.stop();
      a2.stop();
    };
  }, [pulse1, pulse2, popScale]);

  return (
    <View style={styles.checkWrap}>
      <Animated.View
        style={[
          styles.checkRing,
          {
            opacity: pulse1.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }),
            transform: [
              { scale: pulse1.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.55] }) },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.checkRing,
          {
            opacity: pulse2.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
            transform: [
              { scale: pulse2.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.55] }) },
            ],
          },
        ]}
      />
      <Animated.View style={[styles.checkBadge, { transform: [{ scale: popScale }] }]}>
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path
            d="M 5.5 12.5 L 10 17 L 18.8 7.5"
            stroke="#FFFFFF"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
};

const NAV_SETTLING_FLAKES = [
  { leftPct: '14%', size: 5.5, driftX: 4, dur: 2900, leadDur: 0 },
  { leftPct: '26%', size: 4.5, driftX: -5, dur: 3300, leadDur: 700 },
  { leftPct: '35%', size: 5, driftX: 3, dur: 3100, leadDur: 1500 },
  { leftPct: '65%', size: 5, driftX: -4, dur: 3000, leadDur: 400 },
  { leftPct: '75%', size: 4.5, driftX: 5, dur: 3400, leadDur: 1200 },
  { leftPct: '86%', size: 5.5, driftX: -3, dur: 2800, leadDur: 1900 },
] as const;

const NAV_FAIRY_LIGHTS_LEFT = [
  { left: '8%', top: 4, color: '#FACC15', glow: 'rgba(250, 204, 21, 0.45)', tilt: '-10deg', group: 'A' },
  { left: '15%', top: 7, color: '#F43F5E', glow: 'rgba(244, 63, 94, 0.42)', tilt: '8deg', group: 'B' },
  { left: '22.5%', top: 5, color: '#38BDF8', glow: 'rgba(56, 189, 248, 0.42)', tilt: '-6deg', group: 'A' },
  { left: '30%', top: 7, color: '#22C55E', glow: 'rgba(34, 197, 94, 0.42)', tilt: '10deg', group: 'B' },
  { left: '36.5%', top: 4, color: '#FB923C', glow: 'rgba(251, 146, 60, 0.45)', tilt: '-8deg', group: 'A' },
] as const;

const NAV_FAIRY_LIGHTS_RIGHT = [
  { right: '36.5%', top: 4, color: '#F43F5E', glow: 'rgba(244, 63, 94, 0.42)', tilt: '8deg', group: 'B' },
  { right: '30%', top: 7, color: '#FACC15', glow: 'rgba(250, 204, 21, 0.45)', tilt: '-10deg', group: 'A' },
  { right: '22.5%', top: 5, color: '#22C55E', glow: 'rgba(34, 197, 94, 0.42)', tilt: '6deg', group: 'B' },
  { right: '15%', top: 7, color: '#38BDF8', glow: 'rgba(56, 189, 248, 0.42)', tilt: '-8deg', group: 'A' },
  { right: '8%', top: 4, color: '#F43F5E', glow: 'rgba(244, 63, 94, 0.42)', tilt: '10deg', group: 'B' },
] as const;

const NavFairyBulb2D: React.FC<{ color: string; glow: string }> = ({ color, glow }) => (
  <Svg width={9} height={11} viewBox="0 0 12 15" fill="none">
    {/* Vầng sáng mềm xung quanh bóng đèn */}
    <Circle cx={6} cy={9.2} r={5.4} fill={glow} />
    {/* Đui đèn gắn dây */}
    <Rect x={4.3} y={1.4} width={3.4} height={2.5} rx={0.9} fill="#3B2F4D" />
    {/* Bóng đèn hình giọt nước 2D */}
    <Path
      d="M 6 3.5 C 3.4 3.5, 2.3 6.2, 2.6 9.1 C 2.9 11.4, 4.3 13, 6 13 C 7.7 13, 9.1 11.4, 9.4 9.1 C 9.7 6.2, 8.6 3.5, 6 3.5 Z"
      fill={color}
      stroke="#2D2235"
      strokeWidth={0.75}
    />
    {/* Ánh lóe trắng 2D trên mặt thủy tinh */}
    <Path
      d="M 4.4 6.2 C 4 7.5, 4.1 8.9, 4.7 9.9"
      stroke="#FFFFFF"
      strokeWidth={1.15}
      strokeLinecap="round"
      opacity={0.85}
    />
  </Svg>
);

export const NavSnowCapAndDecor: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const pileSwell = useRef(new Animated.Value(0)).current;
  const swayAnim = useRef(new Animated.Value(0)).current;
  const bobAnim = useRef(new Animated.Value(0)).current;
  const twinkleA = useRef(new Animated.Value(0.35)).current;
  const twinkleB = useRef(new Animated.Value(1)).current;
  const dogHop = useRef(new Animated.Value(0)).current;
  const flakeAnims = useRef(NAV_SETTLING_FLAKES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (reducedMotion) {
      pileSwell.setValue(0.5);
      swayAnim.setValue(0.5);
      bobAnim.setValue(0.5);
      twinkleA.setValue(0.85);
      twinkleB.setValue(0.85);
      dogHop.setValue(0);
      flakeAnims.forEach((a) => a.setValue(0.8));
      return;
    }

    const mkPulse = (val: Animated.Value, toFirst: number, toSecond: number, dur: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: toFirst,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: toSecond,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );

    const flakeLoops = flakeAnims.map((val, idx) => {
      const spec = NAV_SETTLING_FLAKES[idx];
      return Animated.loop(
        Animated.sequence([
          ...(spec.leadDur > 0
            ? [
                Animated.timing(val, {
                  toValue: 0,
                  duration: spec.leadDur,
                  easing: Easing.linear,
                  useNativeDriver: true,
                }),
              ]
            : []),
          Animated.timing(val, {
            toValue: 1,
            duration: spec.dur,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );
    });

    const loops = [
      mkPulse(pileSwell, 1, 0, 2600),
      mkPulse(swayAnim, 1, 0, 1800),
      mkPulse(bobAnim, 1, 0, 1500),
      mkPulse(twinkleA, 1, 0.3, 950),
      mkPulse(twinkleB, 0.3, 1, 1150),
      mkPulse(dogHop, 1, 0, 950),
      ...flakeLoops,
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [
    reducedMotion,
    pileSwell,
    swayAnim,
    bobAnim,
    twinkleA,
    twinkleB,
    dogHop,
    flakeAnims,
  ]);

  const treeRotate = swayAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-4deg', '4deg'],
  });
  const giftTy = bobAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -2.2],
  });
  const snowSwellScaleY = pileSwell.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.06],
  });
  const dogHopTy = dogHop.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -2.4],
  });
  const dogHopRot = dogHop.interpolate({
    inputRange: [0, 1],
    outputRange: ['-3deg', '3deg'],
  });

  return (
    <View pointerEvents="none" style={styles.navDecorWrap}>
      {/* Lớp tuyết 2D liền mạch ôm sát viền trên thanh điều hướng + trang trí Giáng Sinh 2D */}
      <Animated.View
        style={[
          styles.navSnowSvg,
          { transform: [{ scaleY: snowSwellScaleY }] },
        ]}
      >
        <Svg
          width="100%"
          height={26}
          viewBox="0 0 360 26"
          preserveAspectRatio="none"
        >
          {/* Bóng tuyết 2D ánh tím băng dịu hòa cùng giao diện */}
          <Path
            d="M 4 12 C 12 4, 28 3, 44 6 C 60 2, 78 3, 94 7 C 110 3, 128 5, 146 11 L 146 16 C 138 19, 130 14, 121 18 C 112 22, 102 15, 92 18 C 80 22, 70 14, 58 19 C 46 23, 36 15, 24 19 C 14 21, 6 18, 4 12 Z"
            fill="#E4DCF4"
          />
          <Path
            d="M 214 11 C 232 5, 250 3, 266 7 C 282 3, 300 2, 316 6 C 332 3, 348 4, 356 12 C 354 18, 346 21, 336 19 C 324 15, 314 23, 302 19 C 290 14, 280 22, 268 18 C 258 15, 248 22, 239 18 C 230 14, 222 19, 214 16 Z"
            fill="#E4DCF4"
          />
          {/* Mặt tuyết trắng phẳng 2D sắc nét, mềm mại */}
          <Path
            d="M 4 11 C 12 3, 28 2, 44 5 C 60 1, 78 2, 94 6 C 110 2, 128 4, 146 10 L 146 13 C 138 16, 130 11, 121 15 C 112 18, 102 12, 92 15 C 80 18, 70 11, 58 15 C 46 19, 36 12, 24 16 C 14 18, 6 15, 4 11 Z"
            fill="#FFFFFF"
          />
          <Path
            d="M 214 10 C 232 4, 250 2, 266 6 C 282 2, 300 1, 316 5 C 332 2, 348 3, 356 11 C 354 15, 346 18, 336 16 C 324 12, 314 19, 302 15 C 290 11, 280 18, 268 15 C 258 12, 248 18, 239 15 C 230 11, 222 16, 214 13 Z"
            fill="#FFFFFF"
          />
          {/* Viền sáng 2D tinh tế trên sống tuyết */}
          <Path
            d="M 12 7 Q 44 2 76 5 Q 112 3 140 9"
            fill="none"
            stroke="#F4F0FD"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
          <Path
            d="M 220 9 Q 248 3 284 5 Q 316 2 348 7"
            fill="none"
            stroke="#F4F0FD"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
          {/* Dây đèn nháy mảnh uốn lượn dọc theo mép tuyết phía trên icon */}
          <Path
            d="M 10 5 Q 36 11 62 6 Q 88 11 114 6 Q 130 9 144 5"
            fill="none"
            stroke="#4B3B63"
            strokeWidth={0.85}
            strokeLinecap="round"
          />
          <Path
            d="M 216 5 Q 230 9 246 6 Q 272 11 298 6 Q 324 11 350 5"
            fill="none"
            stroke="#4B3B63"
            strokeWidth={0.85}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>

      {/* Dàn đèn nháy giọt nước 2D chạy dọc cánh trái */}
      {NAV_FAIRY_LIGHTS_LEFT.map((b, idx) => (
        <Animated.View
          key={`l-${idx}`}
          style={[
            styles.navFairyBulbWrap,
            {
              left: b.left as `${number}%`,
              top: b.top,
              opacity: b.group === 'A' ? twinkleA : twinkleB,
              transform: [{ rotate: b.tilt }],
            },
          ]}
        >
          <NavFairyBulb2D color={b.color} glow={b.glow} />
        </Animated.View>
      ))}

      {/* Dàn đèn nháy giọt nước 2D chạy dọc cánh phải */}
      {NAV_FAIRY_LIGHTS_RIGHT.map((b, idx) => (
        <Animated.View
          key={`r-${idx}`}
          style={[
            styles.navFairyBulbWrap,
            {
              right: b.right as `${number}%`,
              top: b.top,
              opacity: b.group === 'A' ? twinkleA : twinkleB,
              transform: [{ rotate: b.tilt }],
            },
          ]}
        >
          <NavFairyBulb2D color={b.color} glow={b.glow} />
        </Animated.View>
      ))}

      {/* Chú chó Snowe 2D đứng gọn 1 chỗ nhún nhẹ trên dải tuyết thanh điều hướng */}
      <Animated.View
        style={[
          styles.navRunningDogWrap,
          {
            transform: [
              { translateY: dogHopTy },
              { rotate: dogHopRot },
            ],
          },
        ]}
      >
        <Image
          source={NAV_RUNNING_DOG}
          style={styles.navRunningDogImg}
          resizeMode="contain"
          accessible={false}
        />
      </Animated.View>

      {/* Cây thông Noel chibi 2D đung đưa gọn trên dải tuyết trái */}
      <Animated.View
        style={[
          styles.navTreeLeft,
          { transform: [{ rotate: treeRotate }] },
        ]}
      >
        <Image
          source={NAV_CHRISTMAS_TREE}
          style={styles.navTreeImg}
          resizeMode="contain"
          accessible={false}
        />
      </Animated.View>

      {/* Chú ông già Noel ôm quà 2D đứng gọn bên góc phải dải tuyết */}
      <Animated.View
        style={[
          styles.navGiftRight,
          { transform: [{ translateY: giftTy }] },
        ]}
      >
        <Image
          source={NAV_SANTA_GIFT}
          style={styles.navSantaGiftImg}
          resizeMode="contain"
          accessible={false}
        />
      </Animated.View>

      {/* Bông tuyết 2D rơi từ trên xuống rồi đọng lại, dẹt nhẹ hòa vào lớp tuyết */}
      {NAV_SETTLING_FLAKES.map((spec, idx) => {
        const anim = flakeAnims[idx];
        const ty = anim.interpolate({
          inputRange: [0, 0.68, 0.85, 1],
          outputRange: [-30, 3, 4.5, 5],
        });
        const tx = anim.interpolate({
          inputRange: [0, 0.35, 0.68, 1],
          outputRange: [0, spec.driftX, spec.driftX * 0.4, spec.driftX * 0.4],
        });
        const scaleX = anim.interpolate({
          inputRange: [0, 0.68, 0.82, 1],
          outputRange: [0.85, 1, 1.5, 1.65],
        });
        const scaleY = anim.interpolate({
          inputRange: [0, 0.68, 0.82, 1],
          outputRange: [0.85, 1, 0.52, 0.4],
        });
        const opacity = anim.interpolate({
          inputRange: [0, 0.12, 0.72, 0.9, 1],
          outputRange: [0, 0.95, 0.95, 0.75, 0],
        });

        return (
          <Animated.View
            key={idx}
            style={[
              styles.navMicroFlake,
              {
                left: spec.leftPct as `${number}%`,
                width: spec.size,
                height: spec.size,
                borderRadius: spec.size / 2,
                opacity,
                transform: [
                  { translateX: tx },
                  { translateY: ty },
                  { scaleX },
                  { scaleY },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
};

export const QrOrbChristmasAccent: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const tiltAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      tiltAnim.setValue(0.5);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(tiltAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(tiltAnim, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, tiltAnim]);

  const hatRotate = tiltAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['10deg', '20deg'],
  });

  return (
    <View pointerEvents="none" style={styles.qrAccentWrap}>
      {/* Cụm tuyết nhỏ bám góc trái nút QR */}
      <Svg width={24} height={14} viewBox="0 0 24 14" fill="none" style={styles.qrSnowPuff}>
        <Path
          d="M 2 9 C 2 3, 9 2, 13 5 C 16 2, 22 4, 21 9 C 18 11, 14 9, 10 11 C 6 9, 3 11, 2 9 Z"
          fill="#FFFFFF"
          stroke="#CBD8EC"
          strokeWidth={1}
        />
      </Svg>

      {/* Mũ ông già Noel nghiêng dễ thương trên góc phải nút QR */}
      <Animated.View
        style={[
          styles.qrHatWrap,
          { transform: [{ rotate: hatRotate }, { scaleX: -1 }] },
        ]}
      >
        <Image
          source={AVATAR_SANTA_HAT}
          style={styles.qrHatImg}
          resizeMode="contain"
          accessible={false}
        />
      </Animated.View>
    </View>
  );
};

interface MoneyDrop {
  leftPct: string;
  kind: 'bill_green' | 'bill_gold' | 'coin';
  size: number;
  delay: number;
  dur: number;
  drift: number;
  rotFrom: string;
  rotTo: string;
}

const MONEY_DROPS: readonly MoneyDrop[] = [
  { leftPct: '4%', kind: 'bill_green', size: 30, delay: 0, dur: 5200, drift: 18, rotFrom: '-22deg', rotTo: '26deg' },
  { leftPct: '13%', kind: 'coin', size: 18, delay: 1400, dur: 4400, drift: -14, rotFrom: '0deg', rotTo: '30deg' },
  { leftPct: '22%', kind: 'bill_gold', size: 28, delay: 700, dur: 5800, drift: 22, rotFrom: '18deg', rotTo: '-24deg' },
  { leftPct: '31%', kind: 'coin', size: 16, delay: 2600, dur: 4600, drift: -16, rotFrom: '-12deg', rotTo: '18deg' },
  { leftPct: '40%', kind: 'bill_green', size: 26, delay: 3300, dur: 5400, drift: -20, rotFrom: '-14deg', rotTo: '32deg' },
  { leftPct: '50%', kind: 'coin', size: 20, delay: 400, dur: 4200, drift: 14, rotFrom: '8deg', rotTo: '-20deg' },
  { leftPct: '59%', kind: 'bill_green', size: 32, delay: 1900, dur: 5600, drift: -18, rotFrom: '24deg', rotTo: '-22deg' },
  { leftPct: '68%', kind: 'coin', size: 17, delay: 900, dur: 4500, drift: 15, rotFrom: '-10deg', rotTo: '24deg' },
  { leftPct: '77%', kind: 'bill_gold', size: 27, delay: 2900, dur: 5100, drift: -22, rotFrom: '-28deg', rotTo: '16deg' },
  { leftPct: '86%', kind: 'bill_green', size: 29, delay: 1100, dur: 5500, drift: -14, rotFrom: '16deg', rotTo: '-26deg' },
  { leftPct: '92%', kind: 'coin', size: 15, delay: 3700, dur: 4300, drift: -12, rotFrom: '0deg', rotTo: '-28deg' },
  { leftPct: '18%', kind: 'bill_green', size: 25, delay: 4100, dur: 5300, drift: 16, rotFrom: '12deg', rotTo: '-18deg' },
  { leftPct: '46%', kind: 'bill_gold', size: 24, delay: 4600, dur: 5900, drift: 20, rotFrom: '-20deg', rotTo: '22deg' },
  { leftPct: '73%', kind: 'coin', size: 19, delay: 4900, dur: 4400, drift: -15, rotFrom: '14deg', rotTo: '-14deg' },
];

const MoneyDropIcon: React.FC<{ kind: MoneyDrop['kind']; size: number }> = ({ kind, size }) => {
  if (kind === 'coin') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={10} fill="#FACC15" stroke="#B45309" strokeWidth={1.8} />
        <Circle cx={12} cy={12} r={7} fill="#FDE047" stroke="#D97706" strokeWidth={1} strokeDasharray="2 1.6" />
        <Path
          d="M12 7 L13.4 10.2 L16.8 10.6 L14.2 12.9 L14.9 16.3 L12 14.5 L9.1 16.3 L9.8 12.9 L7.2 10.6 L10.6 10.2 Z"
          fill="#B45309"
        />
      </Svg>
    );
  }

  const isGold = kind === 'bill_gold';
  const fillOuter = isGold ? '#FEF08A' : '#BBF7D0';
  const fillInner = isGold ? '#FACC15' : '#4ADE80';
  const strokeMain = isGold ? '#B45309' : '#15803D';
  const emblemFill = isGold ? '#92400E' : '#14532D';
  const h = Math.round(size * 0.62);

  return (
    <Svg width={size} height={h} viewBox="0 0 36 22" fill="none">
      <Rect
        x={1}
        y={1}
        width={34}
        height={20}
        rx={3.5}
        fill={fillOuter}
        stroke={strokeMain}
        strokeWidth={1.8}
      />
      <Rect
        x={4}
        y={4}
        width={28}
        height={14}
        rx={2}
        fill="none"
        stroke={strokeMain}
        strokeWidth={1}
        strokeOpacity={0.65}
      />
      <Circle cx={18} cy={11} r={4.6} fill={fillInner} stroke={strokeMain} strokeWidth={1.1} />
      <Circle cx={8} cy={11} r={1.4} fill={emblemFill} opacity={0.7} />
      <Circle cx={28} cy={11} r={1.4} fill={emblemFill} opacity={0.7} />
      <Line x1={16.4} y1={8.6} x2={19.6} y2={8.6} stroke={emblemFill} strokeWidth={1.1} strokeLinecap="round" />
      <Line x1={18} y1={7.8} x2={18} y2={14.2} stroke={emblemFill} strokeWidth={1.1} strokeLinecap="round" />
      <Line x1={15.8} y1={11.5} x2={19.8} y2={11.5} stroke={emblemFill} strokeWidth={1.1} strokeLinecap="round" />
    </Svg>
  );
};

export const MoneyRainOverlay: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [viewportH, setViewportH] = useState(844);
  const progressAnims = useRef(MONEY_DROPS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (reducedMotion) {
      progressAnims.forEach((a) => a.setValue(0));
      return;
    }

    const loops = progressAnims.map((anim, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(MONEY_DROPS[idx].delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: MONEY_DROPS[idx].dur,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [progressAnims, reducedMotion]);

  if (reducedMotion) return null;

  const handleLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 100 && Math.abs(h - viewportH) > 8) {
      setViewportH(h);
    }
  };

  return (
    <View
      pointerEvents="none"
      onLayout={handleLayout}
      style={[StyleSheet.absoluteFill, styles.moneyRainOverlay]}
    >
      {MONEY_DROPS.map((d, idx) => {
        const anim = progressAnims[idx];
        const translateY = anim.interpolate({
          inputRange: [0, 1],
          outputRange: [-36, viewportH + 30],
        });
        const translateX = anim.interpolate({
          inputRange: [0, 0.35, 0.7, 1],
          outputRange: [0, d.drift, d.drift * -0.55, d.drift * 0.4],
        });
        const rotate = anim.interpolate({
          inputRange: [0, 1],
          outputRange: [d.rotFrom, d.rotTo],
        });
        const opacity = anim.interpolate({
          inputRange: [0, 0.1, 0.88, 1],
          outputRange: [0, 0.94, 0.88, 0],
        });

        return (
          <Animated.View
            key={idx}
            style={{
              position: 'absolute',
              top: 0,
              left: d.leftPct as `${number}%`,
              opacity,
              transform: [{ translateX }, { translateY }, { rotate }],
            }}
          >
            <MoneyDropIcon kind={d.kind} size={d.size} />
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  snowOverlay: {
    zIndex: 30,
    overflow: 'hidden',
  },
  moneyRainOverlay: {
    zIndex: 12,
    overflow: 'hidden',
  },
  navDecorWrap: {
    position: 'absolute',
    top: -6,
    left: 0,
    right: 0,
    height: 26,
    zIndex: 2,
  },
  navSnowSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  navTreeLeft: {
    position: 'absolute',
    left: 10,
    top: -17,
    zIndex: 4,
  },
  navTreeImg: {
    width: 24,
    height: 27,
  },
  navGiftRight: {
    position: 'absolute',
    right: 8,
    top: -18,
    zIndex: 4,
  },
  navSantaGiftImg: {
    width: 22,
    height: 28,
  },
  navFairyBulbWrap: {
    position: 'absolute',
    width: 9,
    height: 11,
    zIndex: 3,
  },
  navRunningDogWrap: {
    position: 'absolute',
    right: '17%',
    top: -17,
    zIndex: 4,
  },
  navRunningDogImg: {
    width: 21,
    height: 26,
  },
  navMicroFlake: {
    position: 'absolute',
    top: 0,
    width: 5,
    height: 5,
    borderRadius: 2.5, /* circle */
    backgroundColor: '#FFFFFF',
    borderWidth: 0.75,
    borderColor: '#D8CEF0',
  },
  qrAccentWrap: {
    position: 'absolute',
    top: -11,
    left: -5,
    right: -10,
    height: 24,
    zIndex: 4,
  },
  qrSnowPuff: {
    position: 'absolute',
    left: 0,
    top: 4,
  },
  qrHatWrap: {
    position: 'absolute',
    right: -4,
    top: -5,
  },
  qrHatImg: {
    width: 32,
    height: 24,
  },
  snowflake: {
    position: 'absolute',
    top: 0,
    backgroundColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 4,
    elevation: 2,
  },
  chiikawaOrb: {
    width: 44,
    height: 44,
    borderRadius: 22, /* circle */
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  snoweAvatarImg: {
    width: 34,
    height: 30,
  },
  snoweMascotStage: {
    width: 212,
    height: 194,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 14,
  },
  snoweMascotImg: {
    width: 178,
    height: 152,
  },
  checkWrap: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22, /* circle */
    borderWidth: 2,
    borderColor: 'rgba(21, 128, 61, 0.5)',
  },
  checkBadge: {
    width: 44,
    height: 44,
    borderRadius: 22, /* circle */
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

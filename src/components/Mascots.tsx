import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { COLORS, SHADOWS } from '../constants/theme';
import { useReducedMotion } from './Motion';

export const SantaHatOverlay: React.FC<{
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
}> = ({ x = 76, y = 2, scale = 1, rotate = -10 }) => (
  <G transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${scale})`}>
    {/* Chóp mũ đỏ rủ sang bên */}
    <Path
      d="M 14 38 C 18 10, 56 2, 82 22 C 88 27, 86 35, 78 34 C 66 32, 62 24, 54 26 L 64 38 Z"
      fill="#DC2626"
      stroke="#18141E"
      strokeWidth={4.6}
      strokeLinejoin="round"
    />
    {/* Quả bông trắng ở đuôi mũ */}
    <Circle cx={84} cy={29} r={9.5} fill="#FFFFFF" stroke="#18141E" strokeWidth={4.2} />
    {/* Viền lông trắng bồng bềnh */}
    <Rect
      x={6}
      y={31}
      width={66}
      height={15}
      rx={7.5}
      fill="#FFFFFF"
      stroke="#18141E"
      strokeWidth={4.5}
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
    <Svg width={28} height={26} viewBox="0 0 64 58" fill="none">
      <Path
        d="M 18 22 C 15 8 25 8 27 20"
        fill="#FFFFFF"
        stroke="#2D2235"
        strokeWidth={3.2}
        strokeLinecap="round"
      />
      <Path
        d="M 46 22 C 49 8 39 8 37 20"
        fill="#FFFFFF"
        stroke="#2D2235"
        strokeWidth={3.2}
        strokeLinecap="round"
      />
      <Ellipse
        cx={32}
        cy={35}
        rx={20}
        ry={17}
        fill="#FFFFFF"
        stroke="#2D2235"
        strokeWidth={3.2}
      />
      <Circle cx={25} cy={33} r={2.3} fill="#2D2235" />
      <Circle cx={39} cy={33} r={2.3} fill="#2D2235" />
      <Ellipse cx={20} cy={37} rx={3} ry={1.8} fill="#F4A8B8" opacity={0.8} />
      <Ellipse cx={44} cy={37} rx={3} ry={1.8} fill="#F4A8B8" opacity={0.8} />
      <Path
        d="M 29 38 Q 32 41 35 38"
        stroke="#2D2235"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      {/* Mũ Noel mini trên avatar linh vật */}
      <Path
        d="M 21 18 C 23 7, 36 5, 44 12 L 40 18 Z"
        fill="#DC2626"
        stroke="#2D2235"
        strokeWidth={2}
      />
      <Circle cx={45} cy={13} r={2.6} fill="#FFFFFF" stroke="#2D2235" strokeWidth={1.6} />
      <Rect
        x={19}
        y={16}
        width={24}
        height={5}
        rx={2.5}
        fill="#FFFFFF"
        stroke="#2D2235"
        strokeWidth={1.8}
      />
    </Svg>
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
  const eyeGlanceAnim = useRef(new Animated.Value(0)).current;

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

    const glanceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(eyeGlanceAnim, {
          toValue: -4.8,
          duration: 950,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(eyeGlanceAnim, {
          toValue: 4.8,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(eyeGlanceAnim, {
          toValue: 0,
          duration: 950,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    glanceLoop.start();
    return () => glanceLoop.stop();
  }, [peekAnim, eyeGlanceAnim]);

  const translateY = peekAnim.interpolate({ inputRange: [0, 1], outputRange: [44, 0] });
  const scale = peekAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });

  return (
    <Animated.View
      style={{
        width: 212,
        height: 194,
        opacity: peekAnim,
        transform: [{ translateY }, { scale }],
      }}
    >
      <Svg width={212} height={194} viewBox="0 -14 240 219" fill="none">
        <Path
          d="M 46 66 C 42 22 82 14 96 42 C 112 37 128 37 144 42 C 158 14 198 22 194 66 C 199 78 201 90 201 100 C 219 105 220 128 205 136 C 206 154 189 168 168 167 C 155 182 138 186 120 186 C 102 186 85 182 72 167 C 51 168 34 154 35 136 C 20 128 21 105 39 100 C 39 90 41 78 46 66 Z"
          fill="#FFFFFF"
          stroke="#18141E"
          strokeWidth={6.4}
          strokeLinejoin="round"
        />
        <Path
          d="M 88 45 Q 120 36 152 45"
          stroke="#18141E"
          strokeWidth={5.4}
          strokeLinecap="round"
        />
        <Path d="M 59 58 C 56 35 76 32 85 49 C 76 54 66 57 59 58 Z" fill="#EF75B6" />
        <Path d="M 181 58 C 184 35 164 32 155 49 C 164 54 174 57 181 58 Z" fill="#EF75B6" />

        {/* Mũ ông già Noel đội nghiêng xinh xắn trên đỉnh đầu chú chó Snowe */}
        <SantaHatOverlay x={76} y={-2} scale={1.12} rotate={-8} />

        <Circle cx={88} cy={138} r={3.2} fill="#18141E" />
        <Circle cx={134} cy={132} r={3} fill="#18141E" />
        <Ellipse cx={119} cy={131} rx={9} ry={6.8} fill="#18141E" />
        <Path d="M 119 136 L 119 147" stroke="#18141E" strokeWidth={5.2} strokeLinecap="round" />
        <Path d="M 97 149 Q 120 149 143 144" stroke="#18141E" strokeWidth={5.2} strokeLinecap="round" />
        <Path
          d="M 127 147 C 127 159 138 159 138 145"
          fill="#FFFFFF"
          stroke="#18141E"
          strokeWidth={4.8}
          strokeLinecap="round"
        />
      </Svg>

      {/* Overlaid 2D Eye & Eyebrow Glance Layer */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ translateX: eyeGlanceAnim }] },
        ]}
      >
        <Svg width={212} height={194} viewBox="0 -14 240 219" fill="none">
          <Rect
            x={83}
            y={96}
            width={28}
            height={9}
            rx={4.5}
            rotation={7}
            origin="83, 96"
            fill="#18141E"
          />
          <Rect
            x={128}
            y={100}
            width={28}
            height={9}
            rx={4.5}
            rotation={-9}
            origin="128, 100"
            fill="#18141E"
          />
          <Circle cx={94} cy={121} r={8.2} fill="#18141E" />
          <Circle cx={143} cy={120} r={8.2} fill="#18141E" />
        </Svg>
      </Animated.View>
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

export const NavSnowCapAndDecor: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const twinkleA = useRef(new Animated.Value(0)).current;
  const twinkleB = useRef(new Animated.Value(1)).current;
  const swayAnim = useRef(new Animated.Value(0)).current;
  const bobAnim = useRef(new Animated.Value(0)).current;
  const drift1 = useRef(new Animated.Value(0)).current;
  const drift2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      twinkleA.setValue(0.8);
      twinkleB.setValue(0.8);
      swayAnim.setValue(0.5);
      bobAnim.setValue(0.5);
      drift1.setValue(0);
      drift2.setValue(0);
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

    const mkDrift = (val: Animated.Value, dur: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 1,
            duration: dur,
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

    const loops = [
      mkPulse(twinkleA, 1, 0.25, 950),
      mkPulse(twinkleB, 0.25, 1, 1150),
      mkPulse(swayAnim, 1, 0, 1700),
      mkPulse(bobAnim, 1, 0, 1400),
      mkDrift(drift1, 3200),
      mkDrift(drift2, 3900),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reducedMotion, twinkleA, twinkleB, swayAnim, bobAnim, drift1, drift2]);

  const treeRotate = swayAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-5deg', '5deg'],
  });
  const giftTy = bobAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -2.6],
  });
  const flake1Ty = drift1.interpolate({
    inputRange: [0, 1],
    outputRange: [-18, 8],
  });
  const flake1Opacity = drift1.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [0, 0.95, 0.85, 0],
  });
  const flake2Ty = drift2.interpolate({
    inputRange: [0, 1],
    outputRange: [-22, 10],
  });
  const flake2Opacity = drift2.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [0, 0.9, 0.8, 0],
  });

  return (
    <View pointerEvents="none" style={styles.navDecorWrap}>
      {/* Lớp tuyết phủ bồng bềnh trên đỉnh thanh điều hướng (trái & phải) */}
      <Svg
        width="100%"
        height={24}
        viewBox="0 0 350 24"
        preserveAspectRatio="none"
        style={styles.navSnowSvg}
      >
        {/* Đáy bóng băng xanh nhạt tạo khối tuyết 2D */}
        <Path
          d="M 8 10 C 16 1, 36 1, 48 9 C 60 2, 82 2, 96 10 C 108 3, 126 4, 134 11 L 134 14 C 122 18, 112 13, 102 18 C 90 12, 74 17, 60 12 C 44 18, 28 11, 16 17 C 10 15, 7 13, 8 10 Z"
          fill="#DCE7F7"
        />
        <Path
          d="M 216 11 C 226 4, 244 3, 256 10 C 270 2, 290 2, 304 9 C 316 1, 334 2, 342 10 C 343 13, 340 15, 334 17 C 322 11, 306 18, 290 12 C 276 17, 260 12, 248 18 C 238 13, 228 18, 216 14 Z"
          fill="#DCE7F7"
        />
        {/* Mặt tuyết trắng mịn phủ trên */}
        <Path
          d="M 8 9 C 16 0, 36 0, 48 8 C 60 1, 82 1, 96 9 C 108 2, 126 3, 134 10 C 124 14, 114 9, 102 14 C 90 8, 74 13, 60 8 C 44 14, 28 7, 16 13 C 10 11, 7 11, 8 9 Z"
          fill="#FFFFFF"
          stroke="#CBD8EC"
          strokeWidth={0.9}
        />
        <Path
          d="M 216 10 C 226 3, 244 2, 256 9 C 270 1, 290 1, 304 8 C 316 0, 334 1, 342 9 C 343 11, 340 11, 334 13 C 322 7, 306 14, 290 8 C 276 13, 260 8, 248 14 C 238 9, 228 14, 216 10 Z"
          fill="#FFFFFF"
          stroke="#CBD8EC"
          strokeWidth={0.9}
        />
        {/* Dây đèn nháy xanh thông uốn lượn 2 bên */}
        <Path
          d="M 18 11 Q 44 20 72 12 Q 100 20 126 11"
          fill="none"
          stroke="#2E6F4E"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
        <Path
          d="M 224 11 Q 250 20 278 12 Q 306 20 332 11"
          fill="none"
          stroke="#2E6F4E"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      </Svg>

      {/* Đèn Noel nhấp nháy bên trái */}
      <Animated.View
        style={[
          styles.navBulb,
          { left: '11%', top: 7, backgroundColor: '#EF4444', opacity: twinkleA },
        ]}
      />
      <Animated.View
        style={[
          styles.navBulb,
          { left: '20%', top: 9, backgroundColor: '#FACC15', opacity: twinkleB },
        ]}
      />
      <Animated.View
        style={[
          styles.navBulb,
          { left: '29%', top: 7, backgroundColor: '#22C55E', opacity: twinkleA },
        ]}
      />

      {/* Đèn Noel nhấp nháy bên phải */}
      <Animated.View
        style={[
          styles.navBulb,
          { right: '29%', top: 7, backgroundColor: '#38BDF8', opacity: twinkleB },
        ]}
      />
      <Animated.View
        style={[
          styles.navBulb,
          { right: '20%', top: 9, backgroundColor: '#EF4444', opacity: twinkleA },
        ]}
      />
      <Animated.View
        style={[
          styles.navBulb,
          { right: '11%', top: 7, backgroundColor: '#FACC15', opacity: twinkleB },
        ]}
      />

      {/* Cây thông Noel mini đung đưa bên góc trái */}
      <Animated.View
        style={[
          styles.navTreeLeft,
          { transform: [{ rotate: treeRotate }] },
        ]}
      >
        <ChristmasTreeCorner size={20} />
      </Animated.View>

      {/* Hộp quà Noel nhỏ nhún nhẹ bên góc phải */}
      <Animated.View
        style={[
          styles.navGiftRight,
          { transform: [{ translateY: giftTy }] },
        ]}
      >
        <OnigiriMiniIcon size={17} variant={1} />
      </Animated.View>

      {/* Bông tuyết rơi đậu xuống đỉnh thanh điều hướng */}
      <Animated.View
        style={[
          styles.navMicroFlake,
          { left: '24%', opacity: flake1Opacity, transform: [{ translateY: flake1Ty }] },
        ]}
      />
      <Animated.View
        style={[
          styles.navMicroFlake,
          { right: '24%', width: 4, height: 4, opacity: flake2Opacity, transform: [{ translateY: flake2Ty }] },
        ]}
      />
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
          { transform: [{ rotate: hatRotate }] },
        ]}
      >
        <Svg width={30} height={22} viewBox="0 0 96 60" fill="none">
          <SantaHatOverlay x={2} y={4} scale={0.96} rotate={0} />
        </Svg>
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
    top: -8,
    left: 0,
    right: 0,
    height: 28,
    zIndex: 2,
  },
  navSnowSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  navBulb: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5, /* circle */
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 3,
    elevation: 2,
  },
  navTreeLeft: {
    position: 'absolute',
    left: 10,
    top: -13,
  },
  navGiftRight: {
    position: 'absolute',
    right: 12,
    top: -7,
  },
  navMicroFlake: {
    position: 'absolute',
    top: 0,
    width: 5,
    height: 5,
    borderRadius: 2.5, /* circle */
    backgroundColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 3,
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
    right: -2,
    top: -3,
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

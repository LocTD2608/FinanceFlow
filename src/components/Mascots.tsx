import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { COLORS, SHADOWS } from '../constants/theme';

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
    </Svg>
  </View>
);

export const OnigiriMiniIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <Path
      d="M16 4 C20 4 27 18 28 23 C28.5 26 26 28 22 28 L10 28 C6 28 3.5 26 4 23 C5 18 12 4 16 4 Z"
      fill="#FFFFFF"
      stroke="#2D2235"
      strokeWidth={2.4}
      strokeLinejoin="round"
    />
    <Rect x={11.5} y={19} width={9} height={8.5} rx={1.8} fill="#2D2235" />
  </Svg>
);

const BURST_PIECES = [
  { tx: -110, ty: -46, rot: '-25deg', size: 26 },
  { tx: 110, ty: -42, rot: '28deg', size: 26 },
  { tx: -90, ty: 26, rot: '-40deg', size: 22 },
  { tx: 92, ty: 22, rot: '35deg', size: 22 },
  { tx: -52, ty: -70, rot: '-15deg', size: 20 },
  { tx: 56, ty: -68, rot: '18deg', size: 20 },
];

const FALLING_PIECES = [
  { leftPct: '12%', delay: 0, rot: '-18deg', size: 22 },
  { leftPct: '28%', delay: 900, rot: '14deg', size: 18 },
  { leftPct: '72%', delay: 500, rot: '-12deg', size: 20 },
  { leftPct: '86%', delay: 1400, rot: '22deg', size: 23 },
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
            <OnigiriMiniIcon size={p.size} />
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
              <OnigiriMiniIcon size={b.size} />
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
        height: 186,
        opacity: peekAnim,
        transform: [{ translateY }, { scale }],
      }}
    >
      <Svg width={212} height={186} viewBox="0 0 240 205" fill="none">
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
        <Svg width={212} height={186} viewBox="0 0 240 205" fill="none">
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

const styles = StyleSheet.create({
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

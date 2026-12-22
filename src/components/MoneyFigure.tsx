import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import { COLORS, fmtVND } from '../constants/theme';
import { useReducedMotion } from './Motion';

interface MoneyFigureProps {
  sign?: string;
  value: string;
  unit?: string;
  fontSize?: number;
  color?: string;
  style?: TextStyle;
}

export const MoneyFigure: React.FC<MoneyFigureProps> = ({
  sign = '',
  value,
  unit = '',
  fontSize = 16,
  color = COLORS.textPrimary,
  style,
}) => {
  return (
    <View style={styles.row}>
      {!!sign && (
        <Text style={[styles.sign, { fontSize, color }, style]}>{sign}</Text>
      )}
      <Text style={[styles.value, { fontSize, color }, style]}>{value}</Text>
      {!!unit && (
        <Text style={[styles.unit, { fontSize: Math.round(fontSize * 0.62), color }, style]}>
          {' '}
          {unit}
        </Text>
      )}
    </View>
  );
};

export const useAnimatedNumber = (target: number, duration = 420): number => {
  const reducedMotion = useReducedMotion();
  const numericTarget = Number(target) || 0;
  const [display, setDisplay] = useState(numericTarget);
  const currentRef = useRef(numericTarget);

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = numericTarget;
      setDisplay(numericTarget);
      return;
    }

    const startVal = currentRef.current;
    const endVal = numericTarget;
    if (Math.abs(endVal - startVal) < 0.0001) {
      currentRef.current = endVal;
      setDisplay(endVal);
      return;
    }
    const t0 = Date.now();
    let frameId: ReturnType<typeof requestAnimationFrame>;

    const step = () => {
      const raw = Math.min((Date.now() - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - raw, 3);
      const next = startVal + (endVal - startVal) * ease;
      currentRef.current = next;
      setDisplay(next);
      if (raw < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        currentRef.current = endVal;
        setDisplay(endVal);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [numericTarget, duration, reducedMotion]);

  return display;
};

export const AnimatedVndText: React.FC<{ amount?: number; suffix?: string }> = ({
  amount = 0,
  suffix = '',
}) => {
  const animated = useAnimatedNumber(amount, 420);
  return (
    <Text>
      {fmtVND(animated)}
      {suffix}
    </Text>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  sign: {
    fontWeight: '600',
    marginRight: 1,
    fontVariant: ['tabular-nums'],
  },
  value: {
    fontWeight: '700',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontWeight: '600',
    opacity: 0.62,
  },
});

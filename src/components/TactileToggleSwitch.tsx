import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useReducedMotion } from './Motion';

interface TactileToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  label?: string;
}

export const TactileToggleSwitch: React.FC<TactileToggleSwitchProps> = ({
  checked,
  onChange,
  label,
}) => {
  const reducedMotion = useReducedMotion();
  const translateX = useRef(new Animated.Value(checked ? 20 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      translateX.setValue(checked ? 20 : 0);
      return;
    }
    Animated.spring(translateX, {
      toValue: checked ? 20 : 0,
      useNativeDriver: true,
      bounciness: 6,
      speed: 18,
    }).start();
  }, [checked, reducedMotion, translateX]);

  return (
    <Pressable
      onPress={onChange}
      hitSlop={{ top: 9, bottom: 9, left: 4, right: 4 }}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      style={styles.container}
    >
      <Text style={[styles.statusText, checked ? styles.statusOn : styles.statusOff]}>
        {checked ? 'Bật' : 'Tắt'}
      </Text>
      <View style={[styles.track, checked ? styles.trackOn : styles.trackOff]}>
        <Animated.View
          style={[
            styles.thumb,
            SHADOWS.glassOrb,
            { transform: [{ translateX }] },
          ]}
        />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  statusOn: {
    color: COLORS.green,
  },
  statusOff: {
    color: COLORS.textMuted,
  },
  track: {
    width: 46,
    height: 26,
    borderRadius: RADIUS.pill,
    padding: 3,
    justifyContent: 'center',
  },
  trackOn: {
    backgroundColor: COLORS.plumDark,
  },
  trackOff: {
    backgroundColor: COLORS.bgBorderStrong,
  },
  thumb: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
  },
});

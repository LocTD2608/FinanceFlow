import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, SHADOWS } from '../constants/theme';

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
  const translateX = useRef(new Animated.Value(checked ? 20 : 0)).current;

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: checked ? 20 : 0,
      useNativeDriver: true,
      bounciness: 6,
      speed: 18,
    }).start();
  }, [checked, translateX]);

  return (
    <Pressable
      onPress={onChange}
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
    gap: 8,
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
    borderRadius: 13,
    padding: 3,
    justifyContent: 'center',
  },
  trackOn: {
    backgroundColor: COLORS.plumDark,
  },
  trackOff: {
    backgroundColor: '#E5DFEC',
  },
  thumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.white,
  },
});

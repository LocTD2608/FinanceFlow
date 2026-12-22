import React, { useEffect, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControlProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS, RADIUS, SHADOWS } from '../constants/theme';

interface ScrollableBottomSheetProps {
  children: React.ReactNode;
  elevated?: boolean;
  resetKey?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  onScrollDelta?: (delta: number, currentTop: number) => void;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

export const ScrollableBottomSheet: React.FC<ScrollableBottomSheetProps> = ({
  children,
  elevated = true,
  resetKey,
  contentContainerStyle,
  style,
  onScrollDelta,
  refreshControl,
}) => {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lastScrollTopRef = useRef(0);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    lastScrollTopRef.current = 0;
    setIsScrolled(false);
  }, [resetKey]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const currentTop = e.nativeEvent.contentOffset.y;
    const delta = currentTop - lastScrollTopRef.current;
    lastScrollTopRef.current = currentTop;

    const nextScrolled = currentTop > 4;
    if (nextScrolled !== isScrolled) {
      setIsScrolled(nextScrolled);
    }

    if (onScrollDelta && Math.abs(delta) > 2) {
      onScrollDelta(delta, currentTop);
    }
  };

  return (
    <View style={[styles.sheet, elevated && SHADOWS.bottomSheet, style]}>
      {isScrolled && <View pointerEvents="none" style={styles.topEdgeIndicator} />}
      <ScrollView
        ref={scrollRef}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        contentContainerStyle={[styles.defaultContent, contentContainerStyle]}
      >
        {children}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: COLORS.surfaceGlassStrong,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceGlassBorder,
    overflow: 'hidden',
  },
  topEdgeIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: COLORS.plumTint,
    zIndex: 20,
  },
  defaultContent: {
    paddingBottom: 112,
  },
});

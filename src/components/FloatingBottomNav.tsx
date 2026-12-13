import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BarChart2, Home, QrCode, Sparkles, Target } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SHADOWS } from '../constants/theme';
import { useFinanceStore } from '../store/useFinanceStore';

const ONBOARDING_SCREENS = ['01_welcome', '02_login', '03_register', '04_setup'];
const PIN_KEYPAD_SCREENS = ['11_qr_otp', '13b_transfer_otp'];
const QR_FLOW_SCREENS = ['08_qr_scan', '09_qr_amount', '10_qr_confirm', '11_qr_otp'];
const ANALYTICS_SCREENS = [
  '17_analytics',
  '18_rank_expense',
  '19_rank_category',
  '20_budget_limits',
  '21_category_detail',
];
const GOALS_SCREENS = ['29_goals', '24_goal_add', '30_goal_detail'];

export const FloatingBottomNav: React.FC = () => {
  const activeScreen = useFinanceStore((s) => s.activeScreen);
  const elevated = useFinanceStore((s) => s.elevated);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const insets = useSafeAreaInsets();

  if (ONBOARDING_SCREENS.includes(activeScreen) || PIN_KEYPAD_SCREENS.includes(activeScreen)) {
    return null;
  }

  const isHomeActive = activeScreen === '05_home';
  const isAiActive = activeScreen === '25_ai';
  const isQrActive = QR_FLOW_SCREENS.includes(activeScreen);
  const isAnalyticsActive = ANALYTICS_SCREENS.includes(activeScreen);
  const isGoalsActive = GOALS_SCREENS.includes(activeScreen);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outer, { bottom: Math.max(insets.bottom, 12) + 6 }]}
    >
      <View style={[styles.capsule, elevated && SHADOWS.floatingNav]}>
        <Pressable
          onPress={() => setActiveScreen('05_home')}
          style={[styles.navBtn, isHomeActive && styles.navBtnActive]}
          accessibilityLabel="Trang chủ"
        >
          <Home
            size={20}
            strokeWidth={isHomeActive ? 2.2 : 1.8}
            color={isHomeActive ? COLORS.plumDark : COLORS.textMuted}
          />
        </Pressable>

        <Pressable
          onPress={() => setActiveScreen('25_ai')}
          style={[styles.navBtn, isAiActive && styles.navBtnActive]}
          accessibilityLabel="Chiikawa AI"
        >
          <Sparkles
            size={20}
            strokeWidth={isAiActive ? 2.2 : 1.8}
            color={isAiActive ? COLORS.plumDark : COLORS.textMuted}
          />
        </Pressable>

        <Pressable
          onPress={() => setActiveScreen('08_qr_scan')}
          style={[
            styles.centerOrb,
            elevated && SHADOWS.centerOrb,
            isQrActive && styles.centerOrbActive,
          ]}
          accessibilityLabel="Quét QR Thanh toán"
        >
          <QrCode size={22} strokeWidth={2.1} color={COLORS.white} />
        </Pressable>

        <Pressable
          onPress={() => setActiveScreen('17_analytics')}
          style={[styles.navBtn, isAnalyticsActive && styles.navBtnActive]}
          accessibilityLabel="Phân tích chi tiêu"
        >
          <BarChart2
            size={20}
            strokeWidth={isAnalyticsActive ? 2.2 : 1.8}
            color={isAnalyticsActive ? COLORS.plumDark : COLORS.textMuted}
          />
        </Pressable>

        <Pressable
          onPress={() => setActiveScreen('29_goals')}
          style={[styles.navBtn, isGoalsActive && styles.navBtnActive]}
          accessibilityLabel="Mục tiêu tích lũy"
        >
          <Target
            size={20}
            strokeWidth={isGoalsActive ? 2.2 : 1.8}
            color={isGoalsActive ? COLORS.plumDark : COLORS.textMuted}
          />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 30,
  },
  capsule: {
    height: 60,
    paddingHorizontal: 20,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  navBtn: {
    padding: 8,
    borderRadius: 12,
  },
  navBtnActive: {
    backgroundColor: 'rgba(45, 34, 53, 0.06)',
  },
  centerOrb: {
    marginTop: -20,
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOrbActive: {
    backgroundColor: COLORS.plumAccent,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.88)',
  },
});

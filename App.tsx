import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  LogBox,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShieldCheck } from 'lucide-react-native';
import { AppPopups } from './src/components/AppPopups';
import BalanceToastBanner from './src/components/notification/BalanceToastBanner';
import GoalOverdueDecisionModal from './src/components/GoalOverdueDecisionModal';
import { TransactionDetailModal } from './src/components/TransactionDetailModal';
import { goalApi, PendingDecisionGoal } from './src/api/goal';
import { FloatingBottomNav } from './src/components/FloatingBottomNav';
import { GlobalSnowfallOverlay } from './src/components/Mascots';
import { ScreenEnterView } from './src/components/Motion';
import { BrandSplashOverlay } from './src/components/ui/BrandSplashOverlay';
import { COLORS, SHADOWS } from './src/constants/theme';
import AdminPortalScreen from './src/screens/admin/AdminPortalScreen';
import { ChiikawaAiScreen } from './src/screens/ai/ChiikawaAiScreen';
import { AnalyticsScreens, CategoryDetailScreen } from './src/screens/analytics/AnalyticsScreens';
import {
  AuthFlowContainer,
  WalletSetupScreen,
} from './src/screens/auth/OnboardingScreens';
import { BudgetConfirmScreen, BudgetFormScreen } from './src/screens/budgets/BudgetFormScreens';
import { ContactsScreen } from './src/screens/dashboard/ContactsScreen';
import { GlobalSearchScreen } from './src/screens/dashboard/GlobalSearchScreen';
import { HomeScreen } from './src/screens/dashboard/HomeScreen';
import { NotificationsScreen } from './src/screens/dashboard/NotificationsScreen';
import { TxHistoryScreen } from './src/screens/dashboard/TxHistoryScreen';
import { GoalAddScreen, GoalDetailScreen, GoalsOverviewScreen } from './src/screens/goals/GoalsScreens';
import { CashbookScreen } from './src/screens/payments/CashbookScreens';
import {
  QrAmountScreen,
  QrConfirmScreen,
  QrOtpScreen,
  QrScanScreen,
} from './src/screens/payments/QrPaymentScreens';
import {
  TransferConfirmScreen,
  TransferInputScreen,
  TransferOtpScreen,
  TransferSuccessScreen,
} from './src/screens/payments/TransferScreens';
import { ProfileEditScreen, ProfileScreen } from './src/screens/profile/ProfileScreens';
import { initSocketConnection, disconnectSocket } from './src/services/socketService';
import { useAuthStore } from './src/store/useAuthStore';
import { useFinanceStore } from './src/store/useFinanceStore';
import { useNotificationStore } from './src/store/useNotificationStore';
import { useSettingsStore } from './src/store/useSettingsStore';
import { canReturnToAdminPortal, shouldRenderAdminPortal } from './src/utils/adminRouting';
import { checkAndApplyOtaUpdate } from './src/utils/appUpdates';
import { hideFloatingNav, showFloatingNav } from './src/utils/floatingNavVisibility';
import { registerForPushNotifications } from './src/utils/pushNotifications';
import { applyGlobalTextScaleGuard } from './src/utils/textScaleGuard';

applyGlobalTextScaleGuard(1.2);
LogBox.ignoreLogs(['[expo-notifications]']);

function FinanceFlowRoot() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { user, token, isLoading, activeMode, setActiveMode, logout, loadSession } = useAuthStore();
  const { loadSettings } = useSettingsStore();
  const activeScreen = useFinanceStore((s) => s.activeScreen);
  const navDirection = useFinanceStore((s) => s.navDirection);
  const navTransitionKind = useFinanceStore((s) => s.navTransitionKind);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const hydrateFinanceData = useFinanceStore((s) => s.hydrateFinanceData);
  const currentNotification = useNotificationStore((s) => s.currentNotification);
  const [pendingGoals, setPendingGoals] = useState<PendingDecisionGoal[]>([]);
  const otaLastCheckRef = useRef<number>(0);
  const otaInFlightRef = useRef<boolean>(false);
  const navTouchRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const triggerOtaCheck = () => {
      const now = Date.now();
      if (otaInFlightRef.current || now - otaLastCheckRef.current < 60_000) return;
      otaLastCheckRef.current = now;
      otaInFlightRef.current = true;
      void checkAndApplyOtaUpdate({ reloadImmediately: true }).finally(() => {
        otaInFlightRef.current = false;
      });
    };

    triggerOtaCheck();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        triggerOtaCheck();
      }
    });
    return () => {
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!token || !user) {
      disconnectSocket();
      setPendingGoals([]);
      return;
    }
    initSocketConnection(token);
    void registerForPushNotifications(token);
    if (user.role === 'admin') {
      setPendingGoals([]);
      return;
    }
    let cancelled = false;
    goalApi
      .getPendingDecisions(token)
      .then((list) => {
        if (!cancelled) setPendingGoals(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, user]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (!isLoading) {
      if (user) {
        if (activeScreen === '01_welcome') {
          setActiveScreen('05_home');
        }
        void hydrateFinanceData(token);
      } else if (
        !['01_welcome', '02_login', '03_register', '04_setup'].includes(activeScreen)
      ) {
        setActiveScreen('01_welcome');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, user]);

  useEffect(() => {
    if (token && currentNotification) {
      void hydrateFinanceData(token);
    }
  }, [token, currentNotification, hydrateFinanceData]);

  const isGlassAuthFlow =
    activeScreen === '01_welcome' ||
    activeScreen === '02_login' ||
    activeScreen === '03_register';

  const isAnalyticsSubTab =
    activeScreen === '17_analytics' ||
    activeScreen === '18_rank_expense' ||
    activeScreen === '19_rank_category' ||
    activeScreen === '20_budget_limits';
  const screenTransitionKey = isAnalyticsSubTab ? 'analytics_tabs_group' : activeScreen;

  const renderViewport = () => {
    switch (activeScreen) {
      case '04_setup':
        return <WalletSetupScreen />;
      case '05_home':
        return <HomeScreen />;
      case '05b_contacts':
        return <ContactsScreen />;
      case '05c_tx_history':
        return <TxHistoryScreen />;
      case '05d_global_search':
        return <GlobalSearchScreen />;
      case '06_budget_form':
        return <BudgetFormScreen />;
      case '07_budget_confirm':
        return <BudgetConfirmScreen />;
      case '08_qr_scan':
        return <QrScanScreen />;
      case '09_qr_amount':
        return <QrAmountScreen />;
      case '10_qr_confirm':
        return <QrConfirmScreen />;
      case '11_qr_otp':
        return <QrOtpScreen />;
      case '12_transfer':
        return <TransferInputScreen />;
      case '13_transfer_confirm':
        return <TransferConfirmScreen />;
      case '13b_transfer_otp':
        return <TransferOtpScreen />;
      case '14_transfer_success':
        return <TransferSuccessScreen />;
      case '16_cash_out':
        return <CashbookScreen />;
      case '17_analytics':
      case '18_rank_expense':
      case '19_rank_category':
      case '20_budget_limits':
        return <AnalyticsScreens />;
      case '21_category_detail':
        return <CategoryDetailScreen />;
      case '22_profile':
        return <ProfileScreen />;
      case '23_profile_edit':
        return <ProfileEditScreen />;
      case '24_goal_add':
        return <GoalAddScreen />;
      case '25_ai':
        return <ChiikawaAiScreen />;
      case '26_popup_goal':
      case '27_popup_budget':
      case '28_popup_balance':
        return <NotificationsScreen />;
      case '29_goals':
        return <GoalsOverviewScreen />;
      case '30_goal_detail':
        return <GoalDetailScreen />;
      default:
        return <HomeScreen />;
    }
  };

  const isWideWeb = Platform.OS === 'web' && width > 500;
  const isAdminPortalView = shouldRenderAdminPortal(user, activeMode);
  const showAdminReturnPill = canReturnToAdminPortal(user, activeMode);

  const handleAdminLogout = async () => {
    await logout();
    setActiveScreen('01_welcome');
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.plumAccent} />
        <StatusBar style="dark" />
      </View>
    );
  }

  if (isAdminPortalView) {
    return (
      <View style={[styles.outerShell, isWideWeb && styles.outerShellWeb]}>
        <StatusBar style="light" />
        <View
        style={[styles.appViewport, isWideWeb && styles.appViewportWeb]}
        onTouchStart={(e) => {
          const touch = e.nativeEvent;
          navTouchRef.current = { x: touch.pageX, y: touch.pageY };
        }}
        onTouchMove={(e) => {
          const prev = navTouchRef.current;
          if (!prev) return;
          const touch = e.nativeEvent;
          const dx = touch.pageX - prev.x;
          const dy = touch.pageY - prev.y;
          if (Math.abs(dy) < 14 || Math.abs(dy) <= Math.abs(dx) * 1.35) return;
          if (dy < -14) {
            hideFloatingNav();
          } else if (dy > 14) {
            showFloatingNav();
          }
          navTouchRef.current = { x: touch.pageX, y: touch.pageY };
        }}
        onTouchEnd={() => {
          navTouchRef.current = null;
        }}
        onTouchCancel={() => {
          navTouchRef.current = null;
        }}
      >
          <AdminPortalScreen onLogout={handleAdminLogout} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.outerShell, isWideWeb && styles.outerShellWeb]}>
      <StatusBar style={activeScreen === '08_qr_scan' ? 'light' : 'dark'} />
      <View
        style={[styles.appViewport, isWideWeb && styles.appViewportWeb]}
        onTouchStart={(e) => {
          const touch = e.nativeEvent;
          navTouchRef.current = { x: touch.pageX, y: touch.pageY };
        }}
        onTouchMove={(e) => {
          const prev = navTouchRef.current;
          if (!prev) return;
          const touch = e.nativeEvent;
          const dx = touch.pageX - prev.x;
          const dy = touch.pageY - prev.y;
          if (Math.abs(dy) < 14 || Math.abs(dy) <= Math.abs(dx) * 1.35) return;
          if (dy < -14) {
            hideFloatingNav();
          } else if (dy > 14) {
            showFloatingNav();
          }
          navTouchRef.current = { x: touch.pageX, y: touch.pageY };
        }}
        onTouchEnd={() => {
          navTouchRef.current = null;
        }}
        onTouchCancel={() => {
          navTouchRef.current = null;
        }}
      >
        <GlobalSnowfallOverlay />
        {isGlassAuthFlow ? (
          <AuthFlowContainer
            activeScreen={activeScreen as '01_welcome' | '02_login' | '03_register'}
          />
        ) : (
          <ScreenEnterView
            screenKey={screenTransitionKey}
            direction={navDirection}
            transitionKind={navTransitionKind}
          >
            {renderViewport()}
          </ScreenEnterView>
        )}
        {!['11_qr_otp', '13b_transfer_otp'].includes(activeScreen) && <FloatingBottomNav />}
        {showAdminReturnPill && (
          <Pressable
            onPress={() => setActiveMode('admin')}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Admin Portal"
            style={[
              styles.adminReturnPill,
              { bottom: Math.max(insets.bottom, 12) + 76 },
            ]}
          >
            <ShieldCheck size={14} color={COLORS.white} />
            <Text style={styles.adminReturnPillText}>Quay lại Admin Portal</Text>
          </Pressable>
        )}
      </View>
      <AppPopups />
      <TransactionDetailModal />
      <GoalOverdueDecisionModal
        visible={pendingGoals.length > 0 && !!token && user?.role !== 'admin'}
        goal={pendingGoals[0] || null}
        token={token}
        onResolved={(resolvedId) => {
          setPendingGoals((prev) => prev.filter((g) => g._id !== resolvedId));
          if (token) void hydrateFinanceData(token);
        }}
      />
      <BalanceToastBanner />
    </View>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashFinish = React.useCallback(() => setShowSplash(false), []);

  return (
    <SafeAreaProvider>
      <FinanceFlowRoot />
      {showSplash && <BrandSplashOverlay onFinish={handleSplashFinish} />}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgApp,
  },
  outerShell: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
  },
  outerShellWeb: {
    backgroundColor: COLORS.bgOuter,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  appViewport: {
    flex: 1,
    width: '100%',
    backgroundColor: COLORS.bgApp,
    position: 'relative',
    overflow: 'hidden',
  },
  appViewportWeb: {
    maxWidth: 390,
    maxHeight: 844,
    borderRadius: 40,
    borderWidth: 6,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    ...SHADOWS.aiCard,
  },
  adminReturnPill: {
    position: 'absolute',
    right: 16,
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.plumDeep,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    ...SHADOWS.activePill,
  },
  adminReturnPillText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
});

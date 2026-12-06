<<<<<<< HEAD
import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppPopups } from './src/components/AppPopups';
import { FloatingBottomNav } from './src/components/FloatingBottomNav';
import { ScreenEnterView } from './src/components/Motion';
import { COLORS, SHADOWS } from './src/constants/theme';
import { ChiikawaAiScreen } from './src/screens/ai/ChiikawaAiScreen';
import { AnalyticsScreens, CategoryDetailScreen } from './src/screens/analytics/AnalyticsScreens';
import {
  LoginScreen,
  RegisterScreen,
  WalletSetupScreen,
  WelcomeScreen,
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
import { useAuthStore } from './src/store/useAuthStore';
import { useFinanceStore } from './src/store/useFinanceStore';

function FinanceFlowRoot() {
  const { width } = useWindowDimensions();
  const { user, token, isLoading, loadSession } = useAuthStore();
  const activeScreen = useFinanceStore((s) => s.activeScreen);
  const navDirection = useFinanceStore((s) => s.navDirection);
  const setActiveScreen = useFinanceStore((s) => s.setActiveScreen);
  const syncCategoriesFromBackend = useFinanceStore((s) => s.syncCategoriesFromBackend);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (!isLoading) {
      if (user) {
        if (activeScreen === '01_welcome') {
          setActiveScreen('05_home');
        }
        void syncCategoriesFromBackend(token);
      } else if (
        !['01_welcome', '02_login', '03_register', '04_setup'].includes(activeScreen)
      ) {
        setActiveScreen('01_welcome');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, user]);

  const renderViewport = () => {
    switch (activeScreen) {
      case '01_welcome':
        return <WelcomeScreen />;
      case '02_login':
        return <LoginScreen />;
      case '03_register':
        return <RegisterScreen />;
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
      case '15_cash_in':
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

=======
import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, LogBox, Alert } from 'react-native';

// Bỏ qua cảnh báo thông báo đẩy của Expo Go trên Android để không hiện thanh vàng
LogBox.ignoreLogs(['[expo-notifications]']);
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthStore } from './src/store/useAuthStore';
import { useSettingsStore } from './src/store/useSettingsStore';
import { soundService } from './src/services/soundService';
import { initSocketConnection, disconnectSocket } from './src/services/socketService';
import WelcomeScreen from './src/screens/auth/WelcomeScreen';
import LoginScreen from './src/screens/auth/LoginScreen';
import RegisterScreen from './src/screens/auth/RegisterScreen';
import SuccessScreen from './src/screens/auth/SuccessScreen';
import FinancialCenterScreen from './src/screens/dashboard/FinancialCenterScreen';
import AdminPortalScreen from './src/screens/admin/AdminPortalScreen';
import BalanceToastBanner from './src/components/notification/BalanceToastBanner';
import { registerForPushNotifications } from './src/utils/pushNotifications';

type ScreenType = 'welcome' | 'login' | 'register' | 'success' | 'home';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('welcome');
  const [successUsername, setSuccessUsername] = useState<string>('');
  const { isLoading, loadSession, token, user, activeMode, logout } = useAuthStore();
  const { loadSettings } = useSettingsStore();

  useEffect(() => {
    loadSession();
    loadSettings();
    const timer = setTimeout(() => {
      if (useAuthStore.getState().isLoading) {
        useAuthStore.setState({ isLoading: false });
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  // Mở khóa Web Audio khi có tương tác đầu tiên
  useEffect(() => {
    soundService.unlockAudio();
  }, []);

  // Kết nối Socket.io lắng nghe thông báo biến động số dư thời gian thực
  useEffect(() => {
    if (token) {
      initSocketConnection(token);
    } else {
      disconnectSocket();
    }
    return () => {
      disconnectSocket();
    };
  }, [token]);

  // Đăng ký nhận thông báo nhắc hóa đơn khi đã đăng nhập (chỉ thiết bị thật)
  useEffect(() => {
    if (currentScreen === 'home' && token) registerForPushNotifications(token);
  }, [currentScreen, token]);

  // Kiểm tra an toàn: nếu tài khoản bị khóa trong phiên, tự động logout
  useEffect(() => {
    if (token && user?.status === 'locked') {
      Alert.alert(
        'Tài khoản bị khóa',
        'Tài khoản của bạn đã bị khóa bởi Quản trị viên. Vui lòng liên hệ bộ phận hỗ trợ.',
        [
          {
            text: 'Đăng xuất',
            onPress: async () => {
              await logout();
              setCurrentScreen('welcome');
            },
          },
        ]
      );
    }
  }, [token, user?.status, logout]);

  console.log('[App] render - isLoading:', isLoading, 'screen:', currentScreen, 'user:', user?.username);
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.plumAccent} />
        <StatusBar style="dark" />
      </View>
    );
  }

  return (
<<<<<<< HEAD
    <View style={[styles.outerShell, isWideWeb && styles.outerShellWeb]}>
      <StatusBar style={activeScreen === '08_qr_scan' ? 'light' : 'dark'} />
      <View style={[styles.appViewport, isWideWeb && styles.appViewportWeb]}>
        <ScreenEnterView screenKey={activeScreen} direction={navDirection}>
          {renderViewport()}
        </ScreenEnterView>
        <FloatingBottomNav />
      </View>
      <AppPopups />
    </View>
=======
    <SafeAreaProvider style={styles.container}>
      <StatusBar style="dark" />



      {/* 1. Màn hình mở đầu (Onboarding) chuẩn mascot chú gấu cầm tiền */}
      {currentScreen === 'welcome' && (
        <WelcomeScreen onStart={() => setCurrentScreen('login')} />
      )}

      {/* 2. Màn hình Đăng nhập (Login) */}
      {currentScreen === 'login' && (
        <LoginScreen
          onNavigateToRegister={() => setCurrentScreen('register')}
          onLoginSuccess={handleLoginSuccess}
        />
      )}

      {/* 3. Màn hình Đăng ký (Register) */}
      {currentScreen === 'register' && (
        <RegisterScreen
          onNavigateToLogin={() => setCurrentScreen('login')}
          onRegisterSuccess={handleRegisterSuccess}
        />
      )}

      {/* 4. Màn hình Đăng nhập thành công với Mascot nhảy vui mừng */}
      {currentScreen === 'success' && (
        <SuccessScreen
          username={successUsername}
          onContinue={() => setCurrentScreen('home')}
        />
      )}

      {/* 5. Điều hướng theo Vai trò (Role Guard): Admin Portal vs Financial Center */}
      {currentScreen === 'home' && (
        user?.role === 'admin' && activeMode === 'admin' ? (
          <AdminPortalScreen onLogout={() => setCurrentScreen('welcome')} />
        ) : (
          <FinancialCenterScreen onLogout={() => setCurrentScreen('welcome')} />
        )
      )}

      {/* Floating Realtime Balance Notification Banner ("Ting Ting") - Đặt ở cuối cùng để nổi trên tất cả màn hình */}
      <BalanceToastBanner />
    </SafeAreaProvider>
>>>>>>> e2f62775790e4de734fcfa608e4b8bb6f56f08fe
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <FinanceFlowRoot />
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
});

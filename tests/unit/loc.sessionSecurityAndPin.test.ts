jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('expo-constants', () => ({
  expoConfig: { hostUri: 'localhost:8081' },
  default: { expoConfig: { hostUri: 'localhost:8081' } },
}));

jest.mock('expo-local-authentication', () => ({
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  supportedAuthenticationTypesAsync: jest.fn(async () => [2]),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const Svg = ({ children, ...props }: Record<string, unknown>) =>
    React.createElement('Svg', props, children);
  return new Proxy(
    { __esModule: true, default: Svg },
    {
      get: (target, prop) => {
        if (prop in target) return (target as any)[prop];
        return ({ children, ...props }: Record<string, unknown>) =>
          React.createElement(String(prop), props, children);
      },
    }
  );
});

jest.mock('react-native', () => {
  const React = require('react');

  class MockAnimatedValue {
    _value: number;
    constructor(initial: number) {
      this._value = initial;
    }
    setValue(v: number) {
      this._value = v;
    }
    interpolate(config: { inputRange: number[]; outputRange: number[] }) {
      return {
        _isInterpolation: true,
        inputRange: config.inputRange,
        outputRange: config.outputRange,
        source: this,
      };
    }
  }

  const makeComposite = (onStart?: () => void) => ({
    start: (cb?: (result: { finished: boolean }) => void) => {
      onStart?.();
      cb?.({ finished: true });
    },
    stop: jest.fn(),
  });

  const Animated = {
    Value: MockAnimatedValue,
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('AnimatedView', props, children),
    timing: jest.fn((value: MockAnimatedValue, config: { toValue: number }) =>
      makeComposite(() => {
        if (typeof value?.setValue === 'function' && typeof config?.toValue === 'number') {
          value.setValue(config.toValue);
        }
      })
    ),
    spring: jest.fn((value: MockAnimatedValue, config: { toValue: number }) =>
      makeComposite(() => {
        if (typeof value?.setValue === 'function' && typeof config?.toValue === 'number') {
          value.setValue(config.toValue);
        }
      })
    ),
    parallel: jest.fn((anims: Array<{ start: (cb?: (res: { finished: boolean }) => void) => void; stop: () => void }>) => ({
      start: (cb?: (res: { finished: boolean }) => void) => {
        anims.forEach((a) => a.start());
        cb?.({ finished: true });
      },
      stop: jest.fn(() => {
        anims.forEach((a) => a.stop?.());
      }),
    })),
    sequence: jest.fn((anims: Array<{ start: (cb?: (res: { finished: boolean }) => void) => void; stop: () => void }>) => ({
      start: (cb?: (res: { finished: boolean }) => void) => {
        anims.forEach((a) => a.start());
        cb?.({ finished: true });
      },
      stop: jest.fn(() => {
        anims.forEach((a) => a.stop?.());
      }),
    })),
    loop: jest.fn((anim: { start: () => void; stop: () => void }) => ({
      start: () => anim.start?.(),
      stop: jest.fn(() => anim.stop?.()),
    })),
  };

  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(() => Promise.resolve(false)),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    ActivityIndicator: (props: Record<string, unknown>) =>
      React.createElement('ActivityIndicator', props),
    Animated,
    Easing: {
      out: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
      cubic: (t: number) => t,
      ease: (t: number) => t,
    },
    Image: (props: Record<string, unknown>) => React.createElement('Image', props),
    KeyboardAvoidingView: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('KeyboardAvoidingView', props, children),
    Modal: ({ children, visible, ...props }: Record<string, unknown>) =>
      visible ? React.createElement('Modal', { visible, ...props }, children) : null,
    PanResponder: { create: () => ({ panHandlers: {} }) },
    Platform: {
      OS: 'ios',
      select: (map: Record<string, unknown>) => map.ios ?? map.default,
    },
    Pressable: ({ children, style, ...props }: Record<string, unknown>) => {
      const resolvedStyle =
        typeof style === 'function' ? style({ pressed: false }) : style;
      return React.createElement('Pressable', { ...props, style: resolvedStyle }, children);
    },
    ScrollView: React.forwardRef(({ children, ...props }: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref, () => ({
        scrollTo: jest.fn(),
        scrollToEnd: jest.fn(),
      }));
      return React.createElement('ScrollView', props, children);
    }),
    StyleSheet: {
      create: <T extends Record<string, unknown>>(styles: T) => styles,
      flatten: (style: unknown): Record<string, unknown> => {
        if (!style) return {};
        if (Array.isArray(style)) {
          return style.reduce<Record<string, unknown>>(
            (acc, item) => ({
              ...acc,
              ...((item && typeof item === 'object' ? item : {}) as Record<string, unknown>),
            }),
            {}
          );
        }
        return typeof style === 'object' ? (style as Record<string, unknown>) : {};
      },
      hairlineWidth: 0.75,
      absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    },
    Text: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('Text', props, children),
    TextInput: (props: Record<string, unknown>) => React.createElement('TextInput', props),
    TouchableOpacity: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('TouchableOpacity', props, children),
    View: ({ children, ...props }: Record<string, unknown>) =>
      React.createElement('View', props, children),
  };
});

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { createRoot, type Root } from 'test-renderer';
import { securityApi } from '../../src/api/security';
import { goalApi } from '../../src/api/goal';
import { walletApi } from '../../src/api/wallet';
import { authApi } from '../../src/api/auth';
import {
  useAuthStore,
  BIOMETRIC_SESSION_KEY,
  saveBiometricSession,
  getBiometricSession,
  clearBiometricSession,
} from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';
import { useNotificationStore } from '../../src/store/useNotificationStore';
import { useSettingsStore } from '../../src/store/useSettingsStore';
import { useTransactionStore } from '../../src/store/useTransactionStore';
import ForgotPinModal from '../../src/components/ForgotPinModal';
import {
  LoginScreen,
  WalletSetupScreen,
} from '../../src/screens/auth/OnboardingScreens';
import { ProfileScreen } from '../../src/screens/profile/ProfileScreens';

const flush = async () => {
  await React.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('Task 3: Session Isolation, Unique STK, Goal 100%, ForgotPin OTP, Profile 2FA/Alerts/FaceID', () => {
  let root: Root | null = null;
  const originalFetch = global.fetch;

  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    useAuthStore.setState({
      user: null,
      token: null,
      activeMode: 'user',
      customStk: '',
      faceIdEnabled: false,
      twoFactorEnabled: false,
      avatarPhoto: null,
      privacyHideBalances: false,
      instantAlerts: true,
    });
  });

  afterEach(async () => {
    global.fetch = originalFetch;
    if (root) {
      await React.act(async () => {
        root?.unmount();
      });
      root = null;
    }
  });

  describe('1. securityApi & goalApi endpoints', () => {
    it('securityApi.verifyPinResetOtp posts to /security/pin/verify-reset-otp', async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        json: async () => ({ success: true, message: 'OTP hợp lệ' }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const res = await securityApi.verifyPinResetOtp('jwt_tok', '654321');
      expect(res.success).toBe(true);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/security/pin/verify-reset-otp'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ otp: '654321' }),
        })
      );
    });

    it('securityApi.toggleTwoFactor posts to /security/pin/2fa/toggle', async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        json: async () => ({ success: true, twoFactorEnabled: true }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const res = await securityApi.toggleTwoFactor('jwt_tok', true);
      expect(res.success).toBe(true);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/security/pin/2fa/toggle'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ enabled: true }),
        })
      );
    });

    it('goalApi.contribute passes deferCompletion and goalApi.disburse posts to /goals/:id/disburse', async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, data: { goal: { _id: 'g1', currentAmount: 100 } } }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      await goalApi.contribute('jwt_tok', 'g1', {
        amount: 500000,
        walletId: 'w1',
        note: 'Nap',
        deferCompletion: true,
      });
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/goals/g1/contributions'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            amount: 500000,
            walletId: 'w1',
            note: 'Nap',
            deferCompletion: true,
          }),
        })
      );

      await goalApi.disburse('jwt_tok', 'g1');
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/goals/g1/disburse'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('2. useAuthStore & useFinanceStore session isolation', () => {
    it('defaults customStk to empty, faceIdEnabled false, twoFactorEnabled false and syncs from setUser', async () => {
      await useAuthStore.getState().setUser(
        {
          id: 'u1',
          username: 'Test',
          email: 't@ff.vn',
          twoFactorEnabled: true,
          biometricEnabled: true,
        } as any,
        'tok_1'
      );
      expect(useAuthStore.getState().twoFactorEnabled).toBe(true);
      expect(useAuthStore.getState().faceIdEnabled).toBe(true);
    });

    it('logout() wipes all session state across auth, finance, notification, and transaction stores', async () => {
      useAuthStore.setState({
        user: { id: 'u1', username: 'A', email: 'a@ff.vn' },
        token: 'real_token',
        customStk: '1234 5678 90',
        privacyHideBalances: true,
        instantAlerts: false,
        twoFactorEnabled: true,
        faceIdEnabled: true,
        avatarPhoto: 'https://img/a.png',
      });
      useFinanceStore.setState({
        aiConversationId: 'conv_99',
        messages: [
          { id: 'm1', role: 'ai', text: 'hi' },
          { id: 'm2', role: 'user', text: 'private user data' },
        ],
        transactions: [{ id: 'tx1' } as any],
        wallets: [{ id: 'w1', name: 'Bank', balance: 5000, type: 'bank' } as any],
        bankWallets: [{ id: 'w1', name: 'Bank', balance: 5000, type: 'bank' } as any],
        goals: [{ id: 'g1', name: 'Goal', current: 10, target: 100, deadline: '12/2027' } as any],
        budgets: [{ id: 'b1' } as any],
        readNotifIds: ['n1'],
        hiddenNotifIds: ['n2'],
        selectedBankWalletId: 'w1',
        verifiedRecipient: { name: 'Bob', stk: '111' } as any,
        goalCompletionPopup: { goalId: 'g1', goalName: 'Goal', current: 100, target: 100 },
      });
      useNotificationStore.getState().notify({ id: 'n1', title: 'Alert' });
      const txResetSpy = jest.spyOn(useTransactionStore.getState(), 'reset');

      await useAuthStore.getState().logout();

      const authState = useAuthStore.getState();
      expect(authState.user).toBeNull();
      expect(authState.token).toBeNull();
      expect(authState.customStk).toBe('');
      expect(authState.privacyHideBalances).toBe(false);
      expect(authState.instantAlerts).toBe(true);
      expect(authState.twoFactorEnabled).toBe(false);
      expect(authState.faceIdEnabled).toBe(false);
      expect(authState.avatarPhoto).toBeNull();

      const finState = useFinanceStore.getState();
      expect(finState.aiConversationId).toBeNull();
      expect(finState.messages).toHaveLength(1);
      expect(finState.messages[0].id).toBe('m1');
      expect(finState.transactions).toEqual([]);
      expect(finState.wallets).toEqual([]);
      expect(finState.bankWallets).toEqual([]);
      expect(finState.goals).toEqual([]);
      expect(finState.budgets).toEqual([]);
      expect(finState.readNotifIds).toEqual([]);
      expect(finState.hiddenNotifIds).toEqual([]);
      expect(finState.selectedBankWalletId).toBe('');
      expect(finState.verifiedRecipient).toBeNull();
      expect(finState.goalCompletionPopup).toBeNull();

      expect(useNotificationStore.getState().notifications).toEqual([]);
      expect(useNotificationStore.getState().currentNotification).toBeNull();
      expect(txResetSpy).toHaveBeenCalled();
    });

    it('manages biometric session in AsyncStorage via helpers', async () => {
      await saveBiometricSession({
        token: 'bio_tok',
        username: 'Lien',
        email: 'lien@ff.vn',
      });
      expect(await getBiometricSession()).toEqual({
        token: 'bio_tok',
        username: 'Lien',
        email: 'lien@ff.vn',
      });
      await clearBiometricSession();
      expect(await getBiometricSession()).toBeNull();
      expect(await AsyncStorage.getItem(BIOMETRIC_SESSION_KEY)).toBeNull();
    });
  });

  describe('3. Goals 100% completion, disburse & extend sync', () => {
    it('executeGoalTransaction passes deferCompletion: true and opens goalCompletionPopup when reachedTarget', async () => {
      useAuthStore.setState({ token: 'real_jwt_1' });
      useFinanceStore.setState({
        bankWallets: [{ id: 'w1', _id: 'w1', name: 'Bank', balance: 5000000, type: 'bank' } as any],
        selectedBankWalletId: 'w1',
        goals: [{ id: 'g1', backendId: 'g1', name: 'Laptop', current: 9000000, target: 10000000, deadline: '12/2027' } as any],
      });
      const contributeSpy = jest.spyOn(goalApi, 'contribute').mockResolvedValue({
        success: true,
        data: {
          goal: { _id: 'g1', name: 'Laptop', currentAmount: 10000000, targetAmount: 10000000, status: 'active' },
          reachedTarget: true,
        } as any,
      });
      jest.spyOn(useFinanceStore.getState(), 'hydrateFinanceData').mockResolvedValue();
      jest.spyOn(useFinanceStore.getState(), 'fetchGoalDetail').mockResolvedValue();

      await useFinanceStore.getState().executeGoalTransaction(
        { id: 'g1', backendId: 'g1', name: 'Laptop', current: 9000000, target: 10000000, deadline: '12/2027' } as any,
        'deposit',
        1000000,
        true
      );

      expect(contributeSpy).toHaveBeenCalledWith(
        'real_jwt_1',
        'g1',
        expect.objectContaining({ deferCompletion: true })
      );
      expect(useFinanceStore.getState().goalCompletionPopup).toEqual({
        goalId: 'g1',
        goalName: 'Laptop',
        current: 10000000,
        target: 10000000,
      });
    });

    it('disburseCompletedGoal calls goalApi.disburse and shows success popup', async () => {
      useAuthStore.setState({ token: 'real_jwt_1' });
      useFinanceStore.setState({
        goalCompletionPopup: { goalId: 'g1', goalName: 'Laptop', current: 10000000, target: 10000000 },
        successPopup: null,
      });
      const disburseSpy = jest.spyOn(goalApi, 'disburse').mockResolvedValue({
        success: true,
        data: { refundAmount: 10000000 } as any,
      });
      const hydrateSpy = jest.spyOn(useFinanceStore.getState(), 'hydrateFinanceData').mockResolvedValue();

      await useFinanceStore.getState().disburseCompletedGoal();

      expect(disburseSpy).toHaveBeenCalledWith('real_jwt_1', 'g1');
      expect(hydrateSpy).toHaveBeenCalledWith('real_jwt_1');
      expect(useFinanceStore.getState().goalCompletionPopup).toBeNull();
      expect(useFinanceStore.getState().successPopup).not.toBeNull();
    });

    it('extendCompletedGoal does NOT show fake success when goalApi.updateGoal fails', async () => {
      useAuthStore.setState({ token: 'real_jwt_1' });
      useFinanceStore.setState({
        goals: [{ id: 'g1', backendId: 'g1', name: 'Laptop', current: 10000000, target: 10000000, deadline: '12/2027' } as any],
        goalCompletionPopup: { goalId: 'g1', goalName: 'Laptop', current: 10000000, target: 10000000 },
        successPopup: null,
        validationPopup: null,
      });
      jest.spyOn(goalApi, 'updateGoal').mockRejectedValue(new Error('Update failed'));

      await useFinanceStore.getState().extendCompletedGoal();

      expect(useFinanceStore.getState().successPopup).toBeNull();
      expect(useFinanceStore.getState().validationPopup).not.toBeNull();
      expect(useFinanceStore.getState().goalCompletionPopup).not.toBeNull();
    });
  });

  describe('4. ForgotPinModal OTP verification', () => {
    it('verifies 6-digit OTP via securityApi.verifyPinResetOtp and stays on enter_otp on error', async () => {
      jest.spyOn(securityApi, 'forgotPin').mockResolvedValue({
        success: true,
        email: 'u@ff.vn',
      });
      const verifyOtpSpy = jest.spyOn(securityApi, 'verifyPinResetOtp').mockResolvedValue({
        success: false,
        message: 'Mã OTP không chính xác.',
      });

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(ForgotPinModal, {
            visible: true,
            token: 'real_jwt_1',
            onSuccess: jest.fn(),
            onCancel: jest.fn(),
          })
        );
      });
      await flush();

      const reqBtn = root!.container
        .queryAll((n) => n.type === 'Pressable')
        .find((n) =>
          n.queryAll((t) => t.type === 'Text').some((t) => String(t.props.children).includes('Gửi mã OTP'))
        );
      expect(reqBtn).toBeDefined();
      await React.act(async () => {
        reqBtn!.props.onPress();
      });
      await flush();

      // Press 6 digits: 1 2 3 4 5 6
      for (const d of ['1', '2', '3', '4', '5', '6']) {
        const keyBtn = root!.container
          .queryAll((n) => n.type === 'Pressable')
          .find((n) => n.queryAll((t) => t.type === 'Text').some((t) => t.props.children === d));
        expect(keyBtn).toBeDefined();
        await React.act(async () => {
          keyBtn!.props.onPress();
        });
      }
      await flush();

      expect(verifyOtpSpy).toHaveBeenCalledWith('real_jwt_1', '123456');
      const allTexts = root!.container
        .queryAll((t) => t.type === 'Text')
        .map((t) => (Array.isArray(t.props.children) ? t.props.children.join('') : String(t.props.children)));
      expect(allTexts.some((txt) => txt.includes('Mã OTP không chính xác'))).toBe(true);
      expect(allTexts.some((txt) => txt.includes('Nhập mã xác thực OTP'))).toBe(true);
    });
  });

  describe('5. WalletSetupScreen empty STK & uniqueness + LoginScreen FaceID', () => {
    it('WalletSetupScreen starts with empty STK even if store had stale customStk, and blocks duplicate STK', async () => {
      useAuthStore.setState({
        token: 'real_jwt_1',
        customStk: '9999 8888 77',
        user: { id: 'u1', username: 'NewUser', email: 'new@ff.vn' },
      });
      const checkSpy = jest.spyOn(walletApi, 'checkAccount').mockResolvedValue({
        success: false,
        available: false,
        message: 'STK đã tồn tại.',
      } as any);
      const createSpy = jest.spyOn(walletApi, 'createWallet');

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(WalletSetupScreen));
      });
      await flush();

      const stkInputNode = root!.container
        .queryAll((n) => n.type === 'TextInput')
        .find((n) => n.props.placeholder === 'Nhập đúng 10 chữ số...');
      expect(stkInputNode).toBeDefined();
      expect(stkInputNode!.props.value).toBe('');

      await React.act(async () => {
        stkInputNode!.props.onChangeText('1234567890');
      });
      await flush();

      const submitBtn = root!.container
        .queryAll((n) => n.type === 'Pressable')
        .find((n) =>
          n.queryAll((t) => t.type === 'Text').some((t) => String(t.props.children).includes('Hoàn tất thiết lập'))
        );
      expect(submitBtn).toBeDefined();
      await React.act(async () => {
        await submitBtn!.props.onPress();
      });
      await flush();

      expect(checkSpy).toHaveBeenCalledWith('real_jwt_1', '1234567890');
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('LoginScreen renders FaceID quick-login button when biometric session exists and restores session', async () => {
      await saveBiometricSession({
        token: 'saved_bio_token',
        username: 'Lien',
        email: 'lien@ff.vn',
      });
      jest.spyOn(authApi, 'me').mockResolvedValue({
        success: true,
        user: { id: 'u1', username: 'Lien', email: 'lien@ff.vn' },
      } as any);
      jest.spyOn(useFinanceStore.getState(), 'syncCategoriesFromBackend').mockResolvedValue();
      jest.spyOn(useFinanceStore.getState(), 'syncGoalsFromBackend').mockResolvedValue();

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(LoginScreen));
      });
      await flush();

      const faceIdBtn = root!.container
        .queryAll((n) => n.type === 'Pressable')
        .find((n) =>
          n.queryAll((t) => t.type === 'Text').some((t) =>
            String(t.props.children).includes('Đăng nhập bằng FaceID / Vân tay')
          )
        );
      expect(faceIdBtn).toBeDefined();

      await React.act(async () => {
        await faceIdBtn!.props.onPress();
      });
      await flush();

      expect(LocalAuthentication.authenticateAsync).toHaveBeenCalled();
      expect(useAuthStore.getState().token).toBe('saved_bio_token');
      expect(useFinanceStore.getState().activeScreen).toBe('05_home');
    });
  });

  describe('6. ProfileScreen toggles sync 2FA, instantAlerts -> settingsStore, and FaceID session', () => {
    it('syncs 2FA from getPinStatus, toggles 2FA via API, and syncs instantAlerts with useSettingsStore', async () => {
      useAuthStore.setState({
        token: 'real_jwt_1',
        user: { id: 'u1', username: 'Lien', email: 'lien@ff.vn' },
        instantAlerts: true,
        twoFactorEnabled: false,
        faceIdEnabled: false,
      });
      jest.spyOn(securityApi, 'getPinStatus').mockResolvedValue({
        success: true,
        data: {
          hasPin: true,
          isLocked: false,
          lockRemainingSeconds: 0,
          biometricEnabled: false,
          twoFactorEnabled: true,
        },
      });
      const twoFactorSpy = jest.spyOn(securityApi, 'toggleTwoFactor').mockResolvedValue({
        success: true,
        twoFactorEnabled: false,
      });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(ProfileScreen));
      });
      await flush();

      expect(useAuthStore.getState().twoFactorEnabled).toBe(true);

      const alertSwitch = root!.container
        .queryAll((n) => n.props?.accessibilityLabel === 'Thông báo biến động giao dịch')
        .find((n) => typeof n.props.onPress === 'function');
      expect(alertSwitch).toBeDefined();
      await React.act(async () => {
        await alertSwitch!.props.onPress();
      });
      await flush();

      expect(useAuthStore.getState().instantAlerts).toBe(false);
      expect(useSettingsStore.getState().toastEnabled).toBe(false);
      expect(useSettingsStore.getState().soundEnabled).toBe(false);

      const twoFaSwitch = root!.container
        .queryAll((n) => n.props?.accessibilityLabel === 'Xác thực 2 lớp')
        .find((n) => typeof n.props.onPress === 'function');
      expect(twoFaSwitch).toBeDefined();
      await React.act(async () => {
        await twoFaSwitch!.props.onPress();
      });
      await flush();

      expect(twoFactorSpy).toHaveBeenCalledWith('real_jwt_1', false);
      expect(useAuthStore.getState().twoFactorEnabled).toBe(false);
    });
  });
});

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi, User } from '../api/auth';

export interface ProfileExtras {
  financeFlowId: string;
  userDob: string;
  userGoalFocus: string;
  avatarGradientIdx: number;
  avatarPhoto: string | null;
  privacyHideBalances: boolean;
  instantAlerts: boolean;
}

interface AuthState extends ProfileExtras {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  customStk: string;
  faceIdEnabled: boolean;
  twoFactorEnabled: boolean;
  activeMode: 'admin' | 'user';
  setUser: (user: User | null, token: string | null) => Promise<void>;
  setCustomStk: (stk: string) => void;
  setFaceIdEnabled: (enabled: boolean) => void;
  setTwoFactorEnabled: (enabled: boolean) => void;
  setProfileExtras: (extras: Partial<ProfileExtras>) => void;
  setActiveMode: (mode: 'admin' | 'user') => void;
  updateProfile: (data: Partial<User>) => Promise<{ success: boolean; message: string }>;
  logout: () => Promise<void>;
  loadSession: () => Promise<void>;
}

const AUTH_STORAGE_KEY = '@financeflow_auth_session';
export const BIOMETRIC_SESSION_KEY = '@financeflow_biometric_session';

export interface BiometricSession {
  token: string;
  username: string;
  email: string;
}

export const saveBiometricSession = async (session: BiometricSession): Promise<void> => {
  try {
    await AsyncStorage.setItem(BIOMETRIC_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
};

export const getBiometricSession = async (): Promise<BiometricSession | null> => {
  try {
    const raw = await AsyncStorage.getItem(BIOMETRIC_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.token === 'string' && parsed.token.length > 0) {
      return {
        token: parsed.token,
        username: String(parsed.username || ''),
        email: String(parsed.email || ''),
      };
    }
  } catch {
    // ignore json/storage errors
  }
  return null;
};

export const clearBiometricSession = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(BIOMETRIC_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  customStk: '',
  faceIdEnabled: false,
  twoFactorEnabled: false,
  activeMode: 'user',
  financeFlowId: '@lien.hn',
  userDob: '14/08/1999',
  userGoalFocus: 'Product Designer • Tự do tài chính tuổi 30',
  avatarGradientIdx: 0,
  avatarPhoto: null,
  privacyHideBalances: false,
  instantAlerts: true,

  setUser: async (user, token) => {
    if (user && token) {
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user, token }));
    } else {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    }
    const activeMode = user?.role === 'admin' ? 'admin' : 'user';
    const userExt = user as (User & { twoFactorEnabled?: boolean; biometricEnabled?: boolean }) | null;
    set({
      user,
      token,
      activeMode,
      avatarPhoto: user?.avatar ?? null,
      ...(userExt && typeof userExt.twoFactorEnabled === 'boolean'
        ? { twoFactorEnabled: Boolean(userExt.twoFactorEnabled) }
        : !user
        ? { twoFactorEnabled: false }
        : {}),
      ...(userExt && typeof userExt.biometricEnabled === 'boolean'
        ? { faceIdEnabled: Boolean(userExt.biometricEnabled) }
        : !user
        ? { faceIdEnabled: false }
        : {}),
    });
  },

  setCustomStk: (customStk) => set({ customStk }),
  setFaceIdEnabled: (faceIdEnabled) => set({ faceIdEnabled }),
  setTwoFactorEnabled: (twoFactorEnabled) => set({ twoFactorEnabled }),
  setProfileExtras: (extras) => set((state) => ({ ...state, ...extras })),

  setActiveMode: (mode) => set({ activeMode: mode }),

  updateProfile: async (data) => {
    const { user, token } = get();
    try {
      const res = await authApi.updateProfile(token || undefined, {
        ...user,
        ...data,
      });
      if (res.success && res.user) {
        const mergedUser = { ...(user || {}), ...res.user } as User;
        await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user: mergedUser, token }));
        set({
          user: mergedUser,
          ...(mergedUser.avatar !== undefined ? { avatarPhoto: mergedUser.avatar } : {}),
        });
        return { success: true, message: res.message || 'Cập nhật thành công!' };
      }
      return { success: false, message: res.message || 'Cập nhật thất bại.' };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra.';
      return { success: false, message: msg };
    }
  },

  logout: async () => {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    try {
      const { useFinanceStore } = require('./useFinanceStore');
      useFinanceStore.getState().resetSessionState?.();
    } catch {
      // ignore if store not initialized
    }
    try {
      const { useNotificationStore } = require('./useNotificationStore');
      const notifState = useNotificationStore.getState();
      if (typeof notifState.clearAll === 'function') {
        notifState.clearAll();
      } else {
        notifState.dismiss?.();
        notifState.clearHistory?.();
      }
    } catch {
      // ignore if store not initialized
    }
    try {
      const { useTransactionStore } = require('./useTransactionStore');
      useTransactionStore.getState().reset();
    } catch {
      // ignore if store not initialized
    }
    set({
      user: null,
      token: null,
      activeMode: 'user',
      avatarPhoto: null,
      customStk: '',
      privacyHideBalances: false,
      instantAlerts: true,
      twoFactorEnabled: false,
      faceIdEnabled: false,
    });
  },

  loadSession: async () => {
    try {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const timeoutPromise = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 1500);
      });
      const raw = await Promise.race([
        AsyncStorage.getItem(AUTH_STORAGE_KEY),
        timeoutPromise,
      ]);
      if (timer) clearTimeout(timer);

      if (raw) {
        const { user, token } = JSON.parse(raw);
        if (!token || !user) {
          await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
          set({ user: null, token: null, isLoading: false, activeMode: 'user' });
          return;
        }

        // Xác thực token đang lưu với máy chủ; nếu 401/403 (token hết hạn, đổi JWT_SECRET, hoặc mock_jwt_token) -> xóa phiên ngay
        const meRes = await authApi.me(token);
        if (meRes.status === 401 || meRes.status === 403 || (!meRes.offline && meRes.success === false)) {
          await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
          set({ user: null, token: null, isLoading: false, activeMode: 'user' });
          return;
        }

        const mergedUser = meRes.success && meRes.user ? ({ ...user, ...meRes.user } as User) : user;
        const activeMode = mergedUser?.role === 'admin' ? 'admin' : 'user';
        if (meRes.success && meRes.user) {
          await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user: mergedUser, token }));
        }
        set({
          user: mergedUser,
          token,
          activeMode,
          isLoading: false,
          ...(mergedUser?.avatar !== undefined ? { avatarPhoto: mergedUser.avatar } : {}),
        });
        return;
      }
    } catch {
      // ignore error
    }
    set({ isLoading: false, activeMode: 'user' });
  },
}));

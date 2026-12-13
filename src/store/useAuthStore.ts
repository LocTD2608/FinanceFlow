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

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  customStk: '8888 6688 99',
  faceIdEnabled: true,
  twoFactorEnabled: true,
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
    set({ user, token, activeMode });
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
        set({ user: mergedUser });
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
      const { useTransactionStore } = require('./useTransactionStore');
      useTransactionStore.getState().reset();
    } catch {
      // ignore if store not initialized
    }
    set({ user: null, token: null, activeMode: 'user' });
  },

  loadSession: async () => {
    try {
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500));
      const raw = await Promise.race([
        AsyncStorage.getItem(AUTH_STORAGE_KEY),
        timeoutPromise,
      ]);
      if (raw) {
        const { user, token } = JSON.parse(raw);
        const activeMode = user?.role === 'admin' ? 'admin' : 'user';
        set({ user, token, activeMode, isLoading: false });
        return;
      }
    } catch {
      // ignore error
    }
    set({ isLoading: false, activeMode: 'user' });
  },
}));

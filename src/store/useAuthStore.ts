import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, authApi } from '../api/auth';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;

  customStk: string;
  faceIdEnabled: boolean;
  twoFactorEnabled: boolean;
  setCustomStk: (stk: string) => void;
  setFaceIdEnabled: (enabled: boolean) => void;
  setTwoFactorEnabled: (enabled: boolean) => void;
  activeMode: 'admin' | 'user';
  setUser: (user: User | null, token: string | null) => Promise<void>;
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


  setUser: async (user, token) => {
    if (user && token) {
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user, token }));
    } else {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    }
    const activeMode = user?.role === 'admin' ? 'admin' : 'user';
    set({ user, token, activeMode });
  },

  setActiveMode: (mode: 'admin' | 'user') => {
    set({ activeMode: mode });
  },

  updateProfile: async (data: Partial<User>) => {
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
    } catch (err: any) {
      return { success: false, message: err?.message || 'Có lỗi xảy ra.' };
    }
  },

  setCustomStk: (customStk) => set({ customStk }),
  setFaceIdEnabled: (faceIdEnabled) => set({ faceIdEnabled }),
  setTwoFactorEnabled: (twoFactorEnabled) => set({ twoFactorEnabled }),

  logout: async () => {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    try {
      const { useTransactionStore } = require('./useTransactionStore');
      useTransactionStore.getState().reset();
    } catch { }
    set({ user: null, token: null, activeMode: 'user' });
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
        set({ user: mergedUser, token, activeMode, isLoading: false });
        return;
      }
    } catch {
      // ignore error
    }
    set({ isLoading: false, activeMode: 'user' });
  },
}));

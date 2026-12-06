import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../api/auth';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  customStk: string;
  faceIdEnabled: boolean;
  twoFactorEnabled: boolean;
  setUser: (user: User | null, token: string | null) => Promise<void>;
  setCustomStk: (stk: string) => void;
  setFaceIdEnabled: (enabled: boolean) => void;
  setTwoFactorEnabled: (enabled: boolean) => void;
  logout: () => Promise<void>;
  loadSession: () => Promise<void>;
}

const AUTH_STORAGE_KEY = '@financeflow_auth_session';

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,
  customStk: '8888 6688 99',
  faceIdEnabled: true,
  twoFactorEnabled: true,

  setUser: async (user, token) => {
    if (user && token) {
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user, token }));
    } else {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    }
    set({ user, token });
  },

  setCustomStk: (customStk) => set({ customStk }),
  setFaceIdEnabled: (faceIdEnabled) => set({ faceIdEnabled }),
  setTwoFactorEnabled: (twoFactorEnabled) => set({ twoFactorEnabled }),

  logout: async () => {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    set({ user: null, token: null });
  },

  loadSession: async () => {
    try {
      const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const { user, token } = JSON.parse(raw);
        set({ user, token, isLoading: false });
        return;
      }
    } catch {
      // ignore error
    }
    set({ isLoading: false });
  },
}));

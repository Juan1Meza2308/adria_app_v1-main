import { create } from 'zustand';
import { User, Profile, Driver } from '../types/auth';
import { mockProfile, mockDriver } from '../data/mockData';

interface AuthStore {
  user: User | null;
  profile: Profile | null;
  driver: Driver | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  profile: null,
  driver: null,
  isLoading: false,
  isAuthenticated: false,

  signIn: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const mockUser: User = {
        id: 'user-001',
        email,
        role: 'driver',
        createdAt: new Date().toISOString(),
      };
      set({
        user: mockUser,
        profile: mockProfile,
        driver: mockDriver,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  signOut: () => {
    set({
      user: null,
      profile: null,
      driver: null,
      isAuthenticated: false,
    });
  },

  setLoading: (loading: boolean) => set({ isLoading: loading }),
}));

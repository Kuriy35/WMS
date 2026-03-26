import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CurrentUser {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: string;
  isSystem: boolean;
  phone: string | null;
  warehouseIds: number[] | null;
}

interface AuthState {
  user: CurrentUser | null;
  isAuthenticated: boolean;
  setUser: (user: CurrentUser) => void;
  clearUser: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      setUser: (user) => set({ user, isAuthenticated: true }),
      clearUser: () => set({ user: null, isAuthenticated: false }),
    }),
    { name: 'wms-auth' }
  )
);

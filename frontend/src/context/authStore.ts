import { create } from 'zustand';
import Cookies from 'js-cookie';

interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
}

interface AuthStore {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  setIsAuthenticated: (isAuthenticated: boolean) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
  initAuth: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  
  setUser: (user) => set({ user }),
  setToken: (token) => {
    if (token) {
      Cookies.set('auth_token', token, { expires: 7 });
    } else {
      Cookies.remove('auth_token');
    }
    set({ token });
  },
  setIsAuthenticated: (isAuthenticated) => set({ isAuthenticated }),
  setLoading: (loading) => set({ isLoading: loading }),
  
  logout: () => {
    Cookies.remove('auth_token');
    set({ user: null, token: null, isAuthenticated: false });
  },
  
  initAuth: () => {
    const token = Cookies.get('auth_token');
    if (token) {
      set({ token, isAuthenticated: true });
    }
  },
}));

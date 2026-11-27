import { create } from "zustand";
import { api } from "@/lib/api";

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
}

interface Organization {
  id: string;
  name: string;
  slug: string;
  role?: string;
  plan?: string;
}

interface AuthState {
  user: User | null;
  organization: Organization | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; firstName: string; lastName: string; organizationName?: string }) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  organization: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (email, password) => {
    const res: any = await api.post("/auth/login", { email, password });
    api.setToken(res.data.token);
    set({
      user: res.data.user,
      organization: res.data.organization,
      isAuthenticated: true,
    });
  },

  register: async (data) => {
    const res: any = await api.post("/auth/register", data);
    api.setToken(res.data.token);
    set({
      user: res.data.user,
      organization: res.data.organization,
      isAuthenticated: true,
    });
  },

  logout: () => {
    api.setToken(null);
    set({ user: null, organization: null, isAuthenticated: false });
  },

  checkAuth: async () => {
    try {
      const token = api.getToken();
      if (!token) {
        set({ isLoading: false });
        return;
      }
      const res: any = await api.get("/auth/me");
      set({
        user: res.data,
        organization: res.data.organization,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch {
      api.setToken(null);
      set({ user: null, organization: null, isAuthenticated: false, isLoading: false });
    }
  },
}));

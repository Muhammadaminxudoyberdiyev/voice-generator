import { create } from "zustand";

export type AuthStatus = "loading" | "authenticated" | "guest";

interface AuthState {
  accessToken: string | null;
  status: AuthStatus;
  setToken: (token: string) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  status: "loading",
  setToken: (token) => set({ accessToken: token, status: "authenticated" }),
  clear: () => set({ accessToken: null, status: "guest" }),
}));

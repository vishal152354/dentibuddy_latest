import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, getToken, removeToken, saveToken } from "@/lib/api";

export interface AuthUser {
  id: string;
  email: string;
  full_name?: string;
  role: 'admin' | 'doctor' | 'patient';
  city: string;
  pincode: string;
}

interface AuthCtx {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    full_name: string,
    role?: 'patient' | 'doctor',
    doctorInfo?: { clinic_name: string; city: string; pincode?: string; specialty?: string },
  ) => Promise<void>;
  signOut: () => void;
  refreshUser: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  user: null,
  loading: true,
  signIn: async () => {},
  signUp: async () => {},
  signOut: () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) { setLoading(false); return; }

    api.get<AuthUser>('/auth/me')
      .then(setUser)
      .catch(() => removeToken())
      .finally(() => setLoading(false));
  }, []);

  async function signIn(email: string, password: string) {
    const { token, user: u } = await api.post<{ token: string; user: AuthUser }>('/auth/login', { email, password });
    saveToken(token);
    setUser(u);
  }

  async function signUp(
    email: string,
    password: string,
    full_name: string,
    role: 'patient' | 'doctor' = 'patient',
    doctorInfo?: { clinic_name: string; city: string; pincode?: string; specialty?: string },
  ) {
    const { token, user: u } = await api.post<{ token: string; user: AuthUser }>('/auth/register', {
      email,
      password,
      full_name,
      role,
      ...(role === 'doctor' ? doctorInfo : {}),
    });
    saveToken(token);
    setUser(u);
  }

  function signOut() {
    removeToken();
    setUser(null);
  }

  async function refreshUser() {
    const u = await api.get<AuthUser>('/auth/me');
    setUser(u);
  }

  return (
    <Ctx.Provider value={{ user, loading, signIn, signUp, signOut, refreshUser }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);

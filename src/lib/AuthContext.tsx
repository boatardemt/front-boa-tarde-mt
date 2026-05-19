import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { login as apiLogin, getMe, logoutApi, LoginCredentials } from '../services/authService';
import { User } from '../types';
import toast from 'react-hot-toast';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  loading: boolean;
  refreshUser: () => Promise<void>;
  updateUser: (user: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  login: async () => {},
  logout: async () => {},
  loading: true,
  refreshUser: async () => {},
  updateUser: () => {},
});

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    const u = JSON.parse(raw);
    if (u && typeof u.role === 'string') {
      return { ...u, role: u.role.toLowerCase().trim() };
    }
    return u;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(readStoredUser);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const userData = await getMe();
      setUser(userData);
    } catch (e: any) {
      if (e?.response?.status === 401) {
        // Refresh token logic já tratou no interceptor
        setToken(null);
        setUser(null);
      } else {
        console.error('Erro ao buscar usuário:', e);
      }
    }
  }, [token]);

  useEffect(() => {
    const init = async () => {
      await fetchMe();
      setLoading(false);
    };
    init();
  }, [fetchMe]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && typeof detail === 'object') {
        setUser(detail as User);
      }
    };
    window.addEventListener('auth:user-updated', handler);
    return () => window.removeEventListener('auth:user-updated', handler);
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    try {
      const data = await apiLogin(credentials);
      setToken(data.token);
      setUser(data.user);
    } catch (error: any) {
      const status = error.response?.status;
      const errData = error.response?.data;
      
      if (status === 429) {
        throw new Error('Muitas tentativas de login. Aguarde 1 minuto.');
      }
      if (status === 401) {
        throw new Error('Email ou senha incorretos');
      }
      
      const msg = errData?.error || errData?.message || error.message || 'Erro ao fazer login';
      throw new Error(typeof msg === 'string' ? msg : 'Erro desconhecido');
    }
  }, []);

  const logout = useCallback(async () => {
    await logoutApi();
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    await fetchMe();
  }, [fetchMe]);

  const updateUser = useCallback((updatedFields: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : null));
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, token, login, logout, loading, refreshUser, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

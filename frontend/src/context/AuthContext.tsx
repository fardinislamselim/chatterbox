'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import api, { clearStoredToken, getStoredToken, setStoredToken } from '@/lib/api';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import type { AuthResponse, User } from '@/types';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  name: string;
  email: string;
  password: string;
  avatarUrl?: string;
}

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginCredentials) => Promise<User>;
  register: (credentials: RegisterCredentials) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const applySession = useCallback((nextUser: User, accessToken: string) => {
    setStoredToken(accessToken);
    setToken(accessToken);
    setUser(nextUser);
    connectSocket(accessToken);
  }, []);

  const clearSession = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    disconnectSocket();
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const storedToken = getStoredToken();
    if (!storedToken) {
      clearSession();
      return null;
    }

    try {
      const profile = await api.get<User>('/auth/me', { token: storedToken });
      setToken(storedToken);
      setUser(profile);
      connectSocket(storedToken);
      return profile;
    } catch {
      clearSession();
      return null;
    }
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    const hydrateAuth = async () => {
      const storedToken = getStoredToken();
      if (!storedToken) {
        if (active) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const profile = await api.get<User>('/auth/me', { token: storedToken });
        if (active) {
          setToken(storedToken);
          setUser(profile);
          connectSocket(storedToken);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void hydrateAuth();

    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<User> => {
      const result = await api.post<AuthResponse>('/auth/login', credentials, {
        token: null,
      });
      applySession(result.user, result.accessToken);
      return result.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (credentials: RegisterCredentials): Promise<User> => {
      const result = await api.post<AuthResponse>('/auth/register', credentials, {
        token: null,
      });
      applySession(result.user, result.accessToken);
      return result.user;
    },
    [applySession],
  );

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(user && token),
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, token, isLoading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

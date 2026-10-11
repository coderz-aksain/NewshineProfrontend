import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User, UserRole } from '@/types';
import { ApiError, api, AUTH_TOKEN_KEY, AUTH_USER_KEY, normalizeUser } from '@/services/api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<User>;
  loginWithOtp: (email: string, otp: string) => Promise<User>;
  sendOtpToEmail: (email: string) => Promise<{ message: string }>;
  signup: (name: string, email: string, password: string, phone: string) => Promise<User>;
  updateProfile: (input: { name: string; phone: string; avatar?: string }) => Promise<User>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The request could not be completed.';
}

function readCachedUser(): User | null {
  if (!sessionStorage.getItem(AUTH_TOKEN_KEY)) {
    sessionStorage.removeItem(AUTH_USER_KEY);
    return null;
  }
  const cached = sessionStorage.getItem(AUTH_USER_KEY);
  if (!cached) return null;
  try {
    return normalizeUser(JSON.parse(cached));
  } catch {
    sessionStorage.removeItem(AUTH_USER_KEY);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readCachedUser);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = sessionStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    api.auth.me()
      .then((profile) => {
        setUser(profile);
        sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(profile));
      })
      .catch((reason: unknown) => {
        sessionStorage.removeItem(AUTH_TOKEN_KEY);
        sessionStorage.removeItem(AUTH_USER_KEY);
        setError(reason instanceof ApiError && reason.status === 401
          ? 'Your session has expired. Please sign in again.'
          : getErrorMessage(reason));
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setError('Your session has expired. Please sign in again.');
    };
    window.addEventListener('shinepro:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('shinepro:unauthorized', handleUnauthorized);
  }, []);

  const persistSession = (token: string, profile: User) => {
    sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(profile));
    setUser(profile);
    setError(null);
  };

  const login = async (email: string, password: string) => {
    const session = await api.auth.login(email, password);
    persistSession(session.token, session.user);
    return session.user;
  };

  const loginWithOtp = async (email: string, otp: string) => {
    const session = await api.auth.loginWithOtp(email, otp);
    persistSession(session.token, session.user);
    return session.user;
  };

  const sendOtpToEmail = async (email: string) => {
    return api.auth.sendOtp(email);
  };

  const signup = async (name: string, email: string, password: string, phone: string) => {
    const session = await api.auth.register({ name, email, password, phone });
    if (session) {
      persistSession(session.token, session.user);
      return session.user;
    }
    const authenticatedSession = await api.auth.login(email, password);
    persistSession(authenticatedSession.token, authenticatedSession.user);
    return authenticatedSession.user;
  };

  const updateProfile = async (input: { name: string; phone: string; avatar?: string }) => {
    await api.auth.updateMe(input);
    const profile = await api.auth.me();
    setUser(profile);
    sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(profile));
    return profile;
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    await api.auth.changePassword({ currentPassword, newPassword });
  };

  const logout = () => {
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_USER_KEY);
    setUser(null);
    setError(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, loginWithOtp, sendOtpToEmail, signup, updateProfile, changePassword, logout, clearError: () => setError(null) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case 'customer': return 'Customer';
    case 'stock_manager': return 'Stock Manager';
    case 'admin': return 'Admin';
    case 'super_admin': return 'Super Admin';
    case 'delivery_partner': return 'Delivery Partner';
  }
}

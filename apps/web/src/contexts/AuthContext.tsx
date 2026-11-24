import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, type UserRow, type RegisterRequest } from '../lib/api';

interface AuthContextType {
  user: UserRow | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => void;
  hasRole: (roles: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('confidex_token'));
  const [user, setUser] = useState<UserRow | null>(() => {
    const saved = localStorage.getItem('confidex_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function verifySession() {
      if (token) {
        try {
          const freshUser = await api.me();
          setUser(freshUser);
          localStorage.setItem('confidex_user', JSON.stringify(freshUser));
        } catch {
          // Token expired or invalid
          setToken(null);
          setUser(null);
          localStorage.removeItem('confidex_token');
          localStorage.removeItem('confidex_user');
        }
      }
      setIsLoading(false);
    }
    verifySession();
  }, [token]);

  const login = async (email: string, pass: string) => {
    const res = await api.login(email, pass);
    setToken(res.access_token);
    setUser(res.user);
    localStorage.setItem('confidex_token', res.access_token);
    localStorage.setItem('confidex_user', JSON.stringify(res.user));
  };

  const register = async (data: RegisterRequest) => {
    const res = await api.register(data);
    setToken(res.access_token);
    setUser(res.user);
    localStorage.setItem('confidex_token', res.access_token);
    localStorage.setItem('confidex_user', JSON.stringify(res.user));
  };

  const logout = () => {
    api.logout();
    setToken(null);
    setUser(null);
    localStorage.removeItem('confidex_token');
    localStorage.removeItem('confidex_user');
  };

  const hasRole = (roles: string[]) => {
    if (!user) return false;
    return roles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        register,
        logout,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

export interface User {
  id: string;
  email: string;
  username?: string;
  name: string;
  phone?: string;
  avatarUrl?: string | null;
  district?: string | null;
  state?: string | null;
  country?: string | null;
  pinCode?: string | null;
  role: 'SUPER_ADMIN' | 'HR' | 'MANAGER' | 'SUPERVISOR' | 'EMPLOYEE' | 'MARKETING_EXECUTIVE';
  roleDisplayName: string;
  employee?: any;
  supervisor?: any;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  updateUser: (patch: Partial<User>) => void;
  refreshUser: () => Promise<void>;
  switchRoleQuick: (role: 'SUPER_ADMIN' | 'HR' | 'SUPERVISOR') => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    // Check sessionStorage first (enables multiple tabs with different logins)
    const storedToken = sessionStorage.getItem('geo_token') || localStorage.getItem('geo_token');
    const storedUser = sessionStorage.getItem('geo_user') || localStorage.getItem('geo_user');

    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      } catch (e) {
        console.error('Failed to parse stored user', e);
      }
    }
    setIsLoading(false);
  }, []);

  const login = async (username: string, password: string) => {
    try {
      // Username-only, server-side authentication. portal:'admin' => one generic error message.
      const response = await api.post('/auth/login', { username: username.trim(), password, portal: 'admin' });
      if (response.data.success) {
        const { token, user } = response.data;
        // Allow Super Admin, HR, and Manager to access the Web Portal
        if (user.role !== 'SUPER_ADMIN' && user.role !== 'HR' && user.role !== 'MANAGER') {
          return {
            success: false,
            message: 'Access Restricted: Web Portal is exclusively for Super Admin, HR, and Operations Managers. Field Staff must use the KVR BEST Mobile Application.',
          };
        }
        setToken(token);
        setUser(user);
        // Save to sessionStorage for tab isolation
        sessionStorage.setItem('geo_token', token);
        sessionStorage.setItem('geo_user', JSON.stringify(user));
        return { success: true };
      }
      return { success: false, message: response.data.message || 'Invalid username or password.' };
    } catch (error: any) {
      return {
        success: false,
        message: error.response
          ? error.response.data?.message || 'Invalid username or password.'
          : 'Cannot reach the server. Make sure the backend is running and try again.',
      };
    }
  };

  const logout = () => {
    // Also close the Website CMS (Firebase) session, if one was opened. Best effort.
    import('../../site/lib/jobsDb').then((m) => m.adminSignOut()).catch(() => {});
    sessionStorage.removeItem('geo_token');
    sessionStorage.removeItem('geo_user');
    localStorage.removeItem('geo_token');
    localStorage.removeItem('geo_user');
    setToken(null);
    setUser(null);
  };

  const updateUser = (patch: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      sessionStorage.setItem('geo_user', JSON.stringify(next));
      if (localStorage.getItem('geo_user')) {
        localStorage.setItem('geo_user', JSON.stringify(next));
      }
      return next;
    });
  };

  const refreshUser = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.data?.success && res.data.user) {
        setUser(res.data.user);
        sessionStorage.setItem('geo_user', JSON.stringify(res.data.user));
        if (localStorage.getItem('geo_user')) {
          localStorage.setItem('geo_user', JSON.stringify(res.data.user));
        }
      }
    } catch {
      // ignore
    }
  };

  // Kept for compatibility; the web portal is Super Admin only, so this just re-authenticates the admin.
  const switchRoleQuick = async (_role: 'SUPER_ADMIN' | 'HR' | 'SUPERVISOR') => {};

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, updateUser, refreshUser, switchRoleQuick }}>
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

'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { AuthUser } from '@/types';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (token: string, user: AuthUser, redirectUrl?: string) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: () => {},
  logout: async () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const refreshUser = async () => {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (data.success && data.data?.user) {
        setUser(data.data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  // Route protection
  useEffect(() => {
    if (loading) return;
    const publicPaths = ['/login', '/register'];
    const isPublic = publicPaths.includes(pathname);

    if (!user && !isPublic) {
      router.push('/login');
    } else if (user && isPublic) {
      if (user.role === 'COLLEGE') {
        router.push('/college/dashboard');
      } else if (user.role === 'COLLEGE_TEACHER') {
        router.push('/college-teacher/dashboard');
      } else {
        router.push('/dashboard');
      }
    }
  }, [user, loading, pathname, router]);

  const login = (token: string, authUser: AuthUser, redirectUrl?: string) => {
    setUser(authUser);
    if (redirectUrl) {
      router.push(redirectUrl);
    } else if (authUser.role === 'COLLEGE') {
      router.push('/college/dashboard');
    } else if (authUser.role === 'COLLEGE_TEACHER') {
      router.push('/college-teacher/dashboard');
    } else {
      router.push('/dashboard');
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      console.error(e);
    } finally {
      setUser(null);
      router.push('/login');
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

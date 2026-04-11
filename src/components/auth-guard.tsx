'use client';

import { useEffect, ReactNode } from 'react';
import { useAuth } from '@/components/auth-provider';

export function AuthGuard({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  useEffect(() => {
    // 当没有用户时，跳转到登录页
    if (user === null && typeof window !== 'undefined') {
      // 延迟检查，等待 localStorage 同步
      const storedUser = localStorage.getItem('user');
      if (!storedUser) {
        window.location.href = '/login';
      }
    }
  }, [user]);

  // 有用户信息，渲染子组件
  if (user) {
    return <>{children}</>;
  }

  return null;
}

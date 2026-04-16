'use client';

import { useEffect, ReactNode } from 'react';
import { useAuth } from '@/components/auth-provider';

export function AuthGuard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  useEffect(() => {
    // 加载完毕且无用户时，跳转到登录页
    if (!loading && user === null) {
      window.location.href = '/login';
    }
  }, [user, loading]);

  // 加载中：返回 null，与服务端渲染一致
  // 未登录：返回 null（即将跳转）
  // 已登录：渲染子组件
  if (loading || user === null) {
    return null;
  }

  return <>{children}</>;
}

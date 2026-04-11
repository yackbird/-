'use client';

import { useEffect, ReactNode } from 'react';
import { useAuth } from '@/components/auth-provider';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export function AuthGuard({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // 当没有用户时，跳转到登录页
    if (!user) {
      router.replace('/login');
    }
  }, [user, router]);

  // 有用户信息，渲染子组件
  if (user) {
    return <>{children}</>;
  }

  // 无用户信息，显示加载状态（防止闪烁）
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
        <p className="text-slate-500">正在验证登录状态...</p>
      </div>
    </div>
  );
}

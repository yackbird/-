'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Cloud, Lock, User, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!username || !password) {
      toast.error('请输入用户名和密码 😟');
      return;
    }

    setLoading(true);
    
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '登录失败');
      }

      // 保存token到localStorage
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      
      toast.success('登录成功 🎉');
      
      // 使用 window.location 强制跳转
      window.location.href = '/admin';
    } catch (error) {
      console.error('登录失败:', error);
      toast.error(error instanceof Error ? error.message : '登录失败 😢');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-100 via-purple-50 to-pink-100 dark:from-slate-900 dark:via-purple-950/50 dark:to-slate-900 p-4">
      {/* 背景装饰 */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-20 text-6xl opacity-20 animate-bounce">☁️</div>
        <div className="absolute top-40 right-32 text-4xl opacity-20 animate-pulse">✨</div>
        <div className="absolute bottom-32 left-40 text-5xl opacity-20 animate-bounce" style={{animationDelay: '0.5s'}}>🚀</div>
        <div className="absolute bottom-20 right-20 text-6xl opacity-20 animate-pulse" style={{animationDelay: '1s'}}>🔐</div>
        <div className="absolute top-1/2 left-10 text-4xl opacity-20 animate-bounce" style={{animationDelay: '1.5s'}}>💫</div>
        <div className="absolute top-1/3 right-10 text-5xl opacity-20 animate-pulse" style={{animationDelay: '2s'}}>⭐</div>
      </div>

      <Card className="w-full max-w-md shadow-2xl border-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm relative z-10">
        <CardHeader className="space-y-6 text-center">
          {/* Logo */}
          <div className="flex justify-center">
            <div className="flex items-center justify-center w-20 h-20 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-2xl shadow-xl">
              <Cloud className="w-12 h-12 text-white" />
            </div>
          </div>
          
          {/* 表情装饰 */}
          <div className="text-4xl space-x-1">
            <span className="inline-block animate-bounce" style={{animationDelay: '0s'}}>👋</span>
            <span className="inline-block animate-bounce" style={{animationDelay: '0.1s'}}>👋</span>
            <span className="inline-block animate-bounce" style={{animationDelay: '0.2s'}}>👋</span>
          </div>
          
          <div>
            <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              欢迎回来
              <span className="inline-block ml-1">🌟</span>
            </CardTitle>
            <CardDescription className="text-base mt-2">
              <span>登录到云端网盘</span>
              <span className="ml-1 text-sm text-purple-500">1.0^_^</span>
              <span className="ml-1">☁️</span>
            </CardDescription>
          </div>
        </CardHeader>
        
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-5">
            {/* 用户名输入 */}
            <div className="space-y-2">
              <Label htmlFor="username" className="flex items-center gap-2 text-base font-medium">
                <span>👤</span> 用户名
              </Label>
              <div className="relative">
                <Input
                  id="username"
                  type="text"
                  placeholder="请输入用户名"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-12 pl-10 text-base"
                  autoComplete="username"
                />
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              </div>
            </div>
            
            {/* 密码输入 */}
            <div className="space-y-2">
              <Label htmlFor="password" className="flex items-center gap-2 text-base font-medium">
                <span>🔒</span> 密码
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type="password"
                  placeholder="请输入密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 pl-10 text-base"
                  autoComplete="current-password"
                />
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              </div>
            </div>
            
            {/* 登录按钮 */}
            <Button 
              type="submit" 
              className="w-full h-12 text-base bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg shadow-purple-500/30"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  登录中...
                  <span className="ml-2">⏳</span>
                </>
              ) : (
                <>
                  登录
                  <span className="ml-2">🚀</span>
                </>
              )}
            </Button>
          </form>
          
          {/* 测试账号提示 */}
          <div className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 rounded-xl">
            <p className="text-center text-sm text-slate-600 dark:text-slate-400 flex items-center justify-center gap-2">
              <span>💡</span>
              <span>测试账号</span>
              <span className="font-mono font-bold">admin / admin123</span>
            </p>
          </div>

          {/* 注册入口 */}
          <div className="mt-3 p-4 bg-gradient-to-r from-indigo-50 to-pink-50 dark:from-indigo-950/30 dark:to-pink-950/30 rounded-xl">
            <p className="text-center text-sm text-slate-600 dark:text-slate-400 flex items-center justify-center gap-2">
              <span>🌟</span>
              <span>还没有账号？</span>
              <a
                href="/register"
                className="font-bold text-blue-600 dark:text-blue-400 hover:underline transition-all"
              >
                立即注册 →
              </a>
            </p>
          </div>
          
          {/* 底部表情 */}
          <div className="mt-4 text-center text-2xl space-x-1">
            <span>☁️</span>
            <span>📁</span>
            <span>📂</span>
            <span>🗂️</span>
            <span>📄</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

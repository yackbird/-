'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Cloud, Lock, User, Loader2, Mail, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

export default function RegisterPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username || !password || !confirmPassword) {
      toast.error('请填写完整注册信息 😟');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('两次输入的密码不一致 😅');
      return;
    }

    if (password.length < 6) {
      toast.error('密码长度至少6位 🔐');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, confirmPassword, name }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '注册失败');
      }

      // 注册成功，自动登录（保存token）
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

      toast.success(`欢迎加入，${data.user.name}！🎉`);

      // 跳转到管理后台
      window.location.href = '/admin';
    } catch (error) {
      console.error('注册失败:', error);
      toast.error(error instanceof Error ? error.message : '注册失败 😢');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-100 via-teal-50 to-cyan-100 dark:from-slate-900 dark:via-teal-950/50 dark:to-slate-900 p-4">
      {/* 背景装饰 */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-20 text-6xl opacity-20 animate-bounce">🎊</div>
        <div className="absolute top-40 right-32 text-4xl opacity-20 animate-pulse">🌈</div>
        <div className="absolute bottom-32 left-40 text-5xl opacity-20 animate-bounce" style={{ animationDelay: '0.5s' }}>🎯</div>
        <div className="absolute bottom-20 right-20 text-6xl opacity-20 animate-pulse" style={{ animationDelay: '1s' }}>🎁</div>
        <div className="absolute top-1/2 left-10 text-4xl opacity-20 animate-bounce" style={{ animationDelay: '1.5s' }}>✨</div>
        <div className="absolute top-1/3 right-10 text-5xl opacity-20 animate-pulse" style={{ animationDelay: '2s' }}>🌟</div>
      </div>

      <Card className="w-full max-w-md shadow-2xl border-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm relative z-10">
        <CardHeader className="space-y-6 text-center">
          {/* Logo */}
          <div className="flex justify-center">
            <div className="flex items-center justify-center w-20 h-20 bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-500 rounded-2xl shadow-xl animate-pulse">
              <Cloud className="w-12 h-12 text-white" />
            </div>
          </div>

          {/* 表情装饰 */}
          <div className="text-4xl space-x-1">
            <span className="inline-block animate-bounce" style={{ animationDelay: '0s' }}>👋</span>
            <span className="inline-block animate-bounce" style={{ animationDelay: '0.15s' }}>🎉</span>
            <span className="inline-block animate-bounce" style={{ animationDelay: '0.3s' }}>✨</span>
          </div>

          <div>
            <CardTitle className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent">
              创建账号
              <span className="inline-block ml-1">🚀</span>
            </CardTitle>
            <CardDescription className="text-base mt-2">
              <span>加入云端网盘</span>
              <span className="ml-1">☁️</span>
              <span className="mx-1">开启云端之旅</span>
              <span>💫</span>
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleRegister} className="space-y-5">
            {/* 用户名输入 */}
            <div className="space-y-2">
              <Label htmlFor="reg-username" className="flex items-center gap-2 text-base font-medium">
                <span>👤</span> 用户名
              </Label>
              <div className="relative">
                <Input
                  id="reg-username"
                  type="text"
                  placeholder="3-20位字母、数字或下划线"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-12 pl-10 text-base"
                  autoComplete="username"
                />
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              </div>
            </div>

            {/* 昵称输入 */}
            <div className="space-y-2">
              <Label htmlFor="reg-name" className="flex items-center gap-2 text-base font-medium">
                <span>😊</span> 昵称
                <span className="text-xs font-normal text-slate-400">(可选)</span>
              </Label>
              <div className="relative">
                <Input
                  id="reg-name"
                  type="text"
                  placeholder="你的显示名称"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-12 pl-10 text-base"
                />
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              </div>
            </div>

            {/* 密码输入 */}
            <div className="space-y-2">
              <Label htmlFor="reg-password" className="flex items-center gap-2 text-base font-medium">
                <span>🔒</span> 密码
              </Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="至少6位密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 pl-10 pr-10 text-base"
                  autoComplete="new-password"
                />
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* 确认密码输入 */}
            <div className="space-y-2">
              <Label htmlFor="reg-confirm" className="flex items-center gap-2 text-base font-medium">
                <span>🔐</span> 确认密码
              </Label>
              <div className="relative">
                <Input
                  id="reg-confirm"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="再次输入密码"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-12 pl-10 pr-10 text-base"
                  autoComplete="new-password"
                />
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* 密码强度提示 */}
            {password && (
              <div className="flex gap-1 px-1">
                {[...Array(4)].map((_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                      password.length >= 6 + i * 2
                        ? i === 0
                          ? 'bg-red-400'
                          : i === 1
                            ? 'bg-orange-400'
                            : i === 2
                              ? 'bg-yellow-400'
                              : 'bg-emerald-400'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                ))}
                <span className="text-xs text-slate-400 ml-2 leading-tight pt-0.5">
                  {password.length < 6
                    ? '太短'
                    : password.length < 8
                      ? '弱'
                      : password.length < 10
                        ? '中等'
                        : password.length < 12
                          ? '强'
                          : '很强'}
                </span>
              </div>
            )}

            {/* 注册按钮 */}
            <Button
              type="submit"
              className="w-full h-12 text-base bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-600 hover:to-cyan-600 shadow-lg shadow-emerald-500/30"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  注册中...
                  <span className="ml-2">⏳</span>
                </>
              ) : (
                <>
                  立即注册
                  <span className="ml-2">🎊</span>
                </>
              )}
            </Button>
          </form>

          {/* 已有账号提示 */}
          <div className="mt-6 p-4 bg-gradient-to-r from-emerald-50 to-cyan-50 dark:from-emerald-950/30 dark:to-cyan-950/30 rounded-xl">
            <p className="text-center text-sm text-slate-600 dark:text-slate-400 flex items-center justify-center gap-2">
              <span>已有账号？</span>
              <a
                href="/login"
                className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline transition-all"
              >
                去登录 →
              </a>
            </p>
          </div>

          {/* 底部表情 */}
          <div className="mt-4 text-center text-2xl space-x-1">
            <span>☁️</span>
            <span>📁</span>
            <span>🎵</span>
            <span>🖼️</span>
            <span>🎬</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Cloud, ArrowRight, Shield, Upload, Download, Trash2, 
  Folder, FileText, Image, Film, Music, Archive, 
  Star, Heart, Sparkles, Rocket, Zap, Lock, Key,
  User, Smile
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // 检查是否已登录
    const token = localStorage.getItem('token');
    if (token) {
      router.push('/admin');
    }
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* 顶部导航 */}
      <header className="h-16 flex items-center justify-between px-8 border-b border-slate-200 dark:border-slate-800 bg-white/80 backdrop-blur-sm dark:bg-slate-900/80">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-500 rounded-xl shadow-lg">
            <Cloud className="w-6 h-6 text-white" />
          </div>
          <span className="font-bold text-xl text-slate-800 dark:text-white">云端网盘 <span className="text-sm text-purple-500">1.0^_^</span></span>
          <span className="text-2xl">🚀</span>
        </div>
        <Button 
          variant="outline" 
          className="gap-2"
          onClick={() => router.push('/login')}
        >
          <Shield className="w-4 h-4" />
          管理员登录
          <span>🔐</span>
        </Button>
      </header>

      {/* 主内容 */}
      <main className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-5xl w-full space-y-12">
          {/* 标题区 */}
          <div className="text-center space-y-6">
            <div className="flex justify-center">
              <div className="flex items-center justify-center w-24 h-24 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-3xl shadow-2xl shadow-purple-500/30 animate-pulse">
                <Cloud className="w-14 h-14 text-white" />
              </div>
            </div>
            <div className="flex justify-center gap-2 text-4xl">
              <span>👋</span>
              <span>👋</span>
              <span>👋</span>
            </div>
            <h1 className="text-5xl font-bold text-slate-800 dark:text-white">
              智能云端文件管理系统
              <span className="inline-block ml-2">✨</span>
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
              安全 🔒 高效 ⚡ 便捷 📱 的文件管理体验。支持拖拽上传、批量操作、文件预览等功能。
            </p>
            <div className="flex justify-center gap-3 text-3xl">
              <span>📁</span>
              <span>📂</span>
              <span>🗂️</span>
              <span>📄</span>
              <span>🖼️</span>
              <span>🎬</span>
              <span>🎵</span>
              <span>📦</span>
            </div>
          </div>

          {/* 功能卡片 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="group hover:shadow-xl hover:border-blue-300 transition-all duration-300 hover:-translate-y-2">
              <CardHeader>
                <div className="w-14 h-14 bg-gradient-to-br from-blue-400 to-blue-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg shadow-blue-500/30">
                  <Upload className="w-7 h-7 text-white" />
                </div>
                <CardTitle className="flex items-center gap-2">
                  拖拽上传
                  <span className="text-xl">📤</span>
                </CardTitle>
                <CardDescription>
                  支持拖拽或点击上传文件，单文件最大10GB，海量文件轻松管理
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <span className="text-2xl">📁</span>
                  <span className="text-2xl">📂</span>
                  <span className="text-2xl">🗂️</span>
                </div>
              </CardContent>
            </Card>

            <Card className="group hover:shadow-xl hover:border-green-300 transition-all duration-300 hover:-translate-y-2">
              <CardHeader>
                <div className="w-14 h-14 bg-gradient-to-br from-green-400 to-green-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg shadow-green-500/30">
                  <Download className="w-7 h-7 text-white" />
                </div>
                <CardTitle className="flex items-center gap-2">
                  快速下载
                  <span className="text-xl">📥</span>
                </CardTitle>
                <CardDescription>
                  一键下载单个或批量文件到本地，高速下载体验
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <span className="text-2xl">⚡</span>
                  <span className="text-2xl">🔥</span>
                  <span className="text-2xl">💯</span>
                </div>
              </CardContent>
            </Card>

            <Card className="group hover:shadow-xl hover:border-pink-300 transition-all duration-300 hover:-translate-y-2">
              <CardHeader>
                <div className="w-14 h-14 bg-gradient-to-br from-pink-400 to-pink-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg shadow-pink-500/30">
                  <Shield className="w-7 h-7 text-white" />
                </div>
                <CardTitle className="flex items-center gap-2">
                  安全管理
                  <span className="text-xl">🔐</span>
                </CardTitle>
                <CardDescription>
                  文件分类管理，批量删除，安全的存储空间保障
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <span className="text-2xl">🛡️</span>
                  <span className="text-2xl">💪</span>
                  <span className="text-2xl">✅</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 文件类型支持 */}
          <Card className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-950/30 dark:to-blue-950/30">
            <CardHeader>
              <CardTitle className="text-center flex items-center justify-center gap-2">
                支持的文件类型
                <span className="text-2xl">📋</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap justify-center gap-4 text-3xl">
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow">
                  <span>📄</span> <span className="text-sm">文档</span>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow">
                  <span>🖼️</span> <span className="text-sm">图片</span>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow">
                  <span>🎬</span> <span className="text-sm">视频</span>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow">
                  <span>🎵</span> <span className="text-sm">音频</span>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow">
                  <span>📦</span> <span className="text-sm">压缩</span>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow">
                  <span>📊</span> <span className="text-sm">表格</span>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow">
                  <span>📑</span> <span className="text-sm">PDF</span>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow">
                  <span>📁</span> <span className="text-sm">其他</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 快速访问按钮 */}
          <div className="flex flex-col items-center gap-4">
            <Button 
              size="lg" 
              className="gap-2 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 px-10 h-14 text-lg shadow-xl shadow-purple-500/30"
              onClick={() => router.push('/admin')}
            >
              进入文件管理
              <ArrowRight className="w-5 h-5" />
              <span className="text-xl">🚀</span>
            </Button>
            <p className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <span>💡</span>
              登录后享受更多高级功能
              <span>✨</span>
            </p>
          </div>
        </div>
      </main>

      {/* 页脚 */}
      <footer className="h-14 flex items-center justify-center border-t border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400 gap-2">
        <span>类百度网盘文件管理系统</span>
        <span>© 2024</span>
        <span>❤️</span>
        <span>Made with</span>
        <span>☁️</span>
      </footer>
    </div>
  );
}

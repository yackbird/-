'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FolderOpen, ArrowRight, Shield, Upload, Download, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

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
          <div className="flex items-center justify-center w-10 h-10 bg-blue-500 rounded-xl">
            <FolderOpen className="w-6 h-6 text-white" />
          </div>
          <span className="font-bold text-xl text-slate-800 dark:text-white">网盘系统</span>
        </div>
        <Button 
          variant="outline" 
          className="gap-2"
          onClick={() => router.push('/login')}
        >
          <Shield className="w-4 h-4" />
          管理员登录
        </Button>
      </header>

      {/* 主内容 */}
      <main className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-4xl w-full space-y-12">
          {/* 标题区 */}
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="flex items-center justify-center w-20 h-20 bg-blue-500 rounded-2xl shadow-xl shadow-blue-500/20">
                <FolderOpen className="w-12 h-12 text-white" />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-slate-800 dark:text-white">
              云端文件管理系统
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
              安全、高效、便捷的文件管理体验。支持拖拽上传、批量操作、文件预览等功能。
            </p>
          </div>

          {/* 功能卡片 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="group hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Upload className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
                <CardTitle>拖拽上传</CardTitle>
                <CardDescription>支持拖拽或点击上传文件，单文件最大100MB</CardDescription>
              </CardHeader>
            </Card>

            <Card className="group hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Download className="w-6 h-6 text-green-600 dark:text-green-400" />
                </div>
                <CardTitle>快速下载</CardTitle>
                <CardDescription>一键下载单个或批量文件到本地</CardDescription>
              </CardHeader>
            </Card>

            <Card className="group hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Trash2 className="w-6 h-6 text-red-600 dark:text-red-400" />
                </div>
                <CardTitle>安全管理</CardTitle>
                <CardDescription>文件分类管理，批量删除，安全的存储空间</CardDescription>
              </CardHeader>
            </Card>
          </div>

          {/* 快速访问按钮 */}
          <div className="flex justify-center">
            <Button 
              size="lg" 
              className="gap-2 bg-blue-500 hover:bg-blue-600 px-8 h-12"
              onClick={() => router.push('/admin')}
            >
              进入文件管理
              <ArrowRight className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </main>

      {/* 页脚 */}
      <footer className="h-12 flex items-center justify-center border-t border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
        类百度网盘文件管理系统
      </footer>
    </div>
  );
}

'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/auth-provider';
import { AuthGuard } from '@/components/auth-guard';
import { 
  Upload, Search, Grid3X3, List, FolderOpen, FileText, ImageIcon, 
  Film, Music, Archive, File, Trash2, Download, FolderPlus, RefreshCw, 
  LogOut, Users, HardDrive, LayoutDashboard, Settings, Bell, Shield
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// 文件类型接口
interface FileItem {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadTime: string;
  url: string;
}

// 用户统计接口
interface FileStats {
  totalFiles: number;
  totalSize: number;
  todayUploads: number;
  storageUsed: number;
}

// 文件图标映射
const getFileIcon = (type: string) => {
  if (type.startsWith('image/')) return ImageIcon;
  if (type.startsWith('video/')) return Film;
  if (type.startsWith('audio/')) return Music;
  if (type.includes('zip') || type.includes('rar') || type.includes('tar')) return Archive;
  if (type.includes('document') || type.includes('text') || type.includes('pdf')) return FileText;
  return File;
};

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// 格式化时间
const formatTime = (dateStr: string): string => {
  const date = new Date(dateStr);
  return date.toLocaleString('zh-CN');
};

function AdminDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'files' | 'dashboard' | 'settings'>('files');
  
  // 文件管理状态
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  
  // 统计数据
  const [stats, setStats] = useState<FileStats>({
    totalFiles: 0,
    totalSize: 0,
    todayUploads: 0,
    storageUsed: 0,
  });

  // 加载文件列表
  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/files');
      const data = await response.json();
      setFiles(data.files || []);
      
      // 计算统计数据
      const today = new Date().toDateString();
      const todayFiles = (data.files || []).filter((f: FileItem) => 
        new Date(f.uploadTime).toDateString() === today
      );
      
      setStats({
        totalFiles: data.files?.length || 0,
        totalSize: (data.files || []).reduce((sum: number, f: FileItem) => sum + f.size, 0),
        todayUploads: todayFiles.length,
        storageUsed: 80, // 模拟存储使用百分比
      });
    } catch (error) {
      console.error('加载文件失败:', error);
      toast.error('加载文件列表失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  // 上传文件
  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setUploadProgress(0);

    const totalFiles = fileList.length;
    let completedFiles = 0;

    for (const file of Array.from(fileList)) {
      const formData = new FormData();
      formData.append('file', file);

      try {
        const response = await fetch('/api/files/upload', {
          method: 'POST',
          body: formData,
        });

        const data = await response.json();
        
        if (!response.ok || !data.success) {
          throw new Error(data.error || '上传失败');
        }
        
        completedFiles++;
      } catch (error) {
        console.error('上传失败:', error);
        toast.error(`${file.name} 上传失败`);
      }
      
      setUploadProgress((completedFiles / totalFiles) * 100);
    }

    if (completedFiles > 0) {
      toast.success(`${completedFiles} 个文件上传成功`);
      await loadFiles();
    }
    
    setUploading(false);
    setUploadProgress(0);
  };

  // 删除文件
  const handleDelete = async (fileId: string) => {
    try {
      const response = await fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('删除失败');

      setFiles(prev => prev.filter(f => f.id !== fileId));
      setSelectedFiles(prev => {
        const newSet = new Set(prev);
        newSet.delete(fileId);
        return newSet;
      });
      toast.success('文件已删除');
      await loadFiles();
    } catch (error) {
      console.error('删除失败:', error);
      toast.error('删除失败');
    }
  };

  // 批量删除
  const handleBatchDelete = async () => {
    if (selectedFiles.size === 0) return;

    const deletePromises = Array.from(selectedFiles).map(id =>
      fetch(`/api/files/${id}`, { method: 'DELETE' })
    );

    try {
      await Promise.all(deletePromises);
      toast.success(`${selectedFiles.size} 个文件已删除`);
      setSelectedFiles(new Set());
      await loadFiles();
    } catch (error) {
      console.error('批量删除失败:', error);
      toast.error('批量删除失败');
    }
  };

  // 下载文件
  const handleDownload = async (file: FileItem) => {
    try {
      const response = await fetch(file.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('下载失败:', error);
      toast.error('下载失败');
    }
  };

  // 全选/取消全选
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedFiles(new Set(filteredFiles.map(f => f.id)));
    } else {
      setSelectedFiles(new Set());
    }
  };

  // 选择单个文件
  const handleSelect = (fileId: string, checked: boolean) => {
    setSelectedFiles(prev => {
      const newSet = new Set(prev);
      if (checked) {
        newSet.add(fileId);
      } else {
        newSet.delete(fileId);
      }
      return newSet;
    });
  };

  // 拖拽上传
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleUpload(e.dataTransfer.files);
  };

  // 过滤文件
  const filteredFiles = files.filter(file =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div 
      className="flex h-screen bg-slate-50 dark:bg-slate-950"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* 侧边栏 */}
      <aside className="w-64 bg-white border-r border-slate-200 dark:bg-slate-900 dark:border-slate-800 flex flex-col">
        {/* Logo */}
        <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-center w-10 h-10 bg-blue-500 rounded-xl">
            <FolderOpen className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-slate-800 dark:text-white">网盘管理</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">管理员控制台</p>
          </div>
        </div>

        {/* 导航菜单 */}
        <nav className="flex-1 p-4 space-y-1">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-left transition-colors",
              activeTab === 'dashboard' 
                ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400" 
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            )}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>仪表盘</span>
          </button>
          <button
            onClick={() => setActiveTab('files')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-left transition-colors",
              activeTab === 'files' 
                ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400" 
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            )}
          >
            <HardDrive className="w-5 h-5" />
            <span>文件管理</span>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-left transition-colors",
              activeTab === 'settings' 
                ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400" 
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            )}
          >
            <Settings className="w-5 h-5" />
            <span>系统设置</span>
          </button>
        </nav>

        {/* 用户信息 */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
              <Users className="w-5 h-5 text-slate-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-800 dark:text-white truncate">
                {user?.name || user?.username}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Shield className="w-3 h-3" />
                {user?.role === 'admin' ? '管理员' : '普通用户'}
              </p>
            </div>
          </div>
          <Button 
            variant="outline" 
            className="w-full gap-2 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
            onClick={logout}
          >
            <LogOut className="w-4 h-4" />
            退出登录
          </Button>
        </div>
      </aside>

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* 顶部导航栏 */}
        <header className="h-16 flex items-center justify-between px-6 bg-white border-b border-slate-200 dark:bg-slate-900 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-white">
              {activeTab === 'dashboard' && '仪表盘'}
              {activeTab === 'files' && '文件管理'}
              {activeTab === 'settings' && '系统设置'}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" className="relative">
              <Bell className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] text-white flex items-center justify-center">
                3
              </span>
            </Button>
          </div>
        </header>

        {/* 内容区域 */}
        <main className="flex-1 overflow-auto p-6">
          {activeTab === 'dashboard' && (
            /* 仪表盘视图 */
            <div className="space-y-6">
              {/* 统计卡片 */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-slate-500">总文件数</CardTitle>
                    <File className="w-5 h-5 text-slate-400" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.totalFiles}</div>
                    <p className="text-xs text-slate-500">个文件</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-slate-500">总存储空间</CardTitle>
                    <HardDrive className="w-5 h-5 text-slate-400" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{formatFileSize(stats.totalSize)}</div>
                    <p className="text-xs text-slate-500">已使用</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-slate-500">今日上传</CardTitle>
                    <Upload className="w-5 h-5 text-slate-400" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.todayUploads}</div>
                    <p className="text-xs text-slate-500">个文件</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-slate-500">存储使用率</CardTitle>
                    <HardDrive className="w-5 h-5 text-slate-400" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.storageUsed}%</div>
                    <Progress value={stats.storageUsed} className="h-2 mt-2" />
                  </CardContent>
                </Card>
              </div>

              {/* 最近文件 */}
              <Card>
                <CardHeader>
                  <CardTitle>最近上传</CardTitle>
                  <CardDescription>显示最近上传的5个文件</CardDescription>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="text-center py-8 text-slate-500">加载中...</div>
                  ) : files.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">暂无文件</div>
                  ) : (
                    <div className="space-y-3">
                      {files.slice(0, 5).map((file) => {
                        const FileIcon = getFileIcon(file.type);
                        return (
                          <div key={file.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                            <div className="flex items-center gap-3">
                              <FileIcon className="w-5 h-5 text-slate-400" />
                              <div>
                                <p className="font-medium text-slate-800 dark:text-slate-200">{file.name}</p>
                                <p className="text-xs text-slate-500">{formatFileSize(file.size)}</p>
                              </div>
                            </div>
                            <p className="text-xs text-slate-500">{formatTime(file.uploadTime)}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'files' && (
            <>
              {/* 工具栏 */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                  {/* 上传按钮 */}
                  <div className="relative">
                    <input
                      type="file"
                      multiple
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      onChange={(e) => handleUpload(e.target.files)}
                      disabled={uploading}
                    />
                    <Button className="gap-2 bg-blue-500 hover:bg-blue-600" disabled={uploading}>
                      <Upload className="w-4 h-4" />
                      上传文件
                    </Button>
                  </div>

                  {/* 新建文件夹 */}
                  <Button variant="outline" size="sm" className="gap-2">
                    <FolderPlus className="w-4 h-4" />
                    新建文件夹
                  </Button>

                  {/* 批量删除 */}
                  {selectedFiles.size > 0 && (
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      className="gap-2"
                      onClick={handleBatchDelete}
                    >
                      <Trash2 className="w-4 h-4" />
                      删除 ({selectedFiles.size})
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {/* 搜索框 */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      type="search"
                      placeholder="搜索文件..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-64 pl-9 bg-slate-100 border-0 dark:bg-slate-800"
                    />
                  </div>

                  {/* 视图切换 */}
                  <div className="flex items-center bg-slate-100 rounded-lg p-0.5 dark:bg-slate-800">
                    <Button
                      variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                      size="sm"
                      className="h-8 px-2"
                      onClick={() => setViewMode('list')}
                    >
                      <List className="w-4 h-4" />
                    </Button>
                    <Button
                      variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                      size="sm"
                      className="h-8 px-2"
                      onClick={() => setViewMode('grid')}
                    >
                      <Grid3X3 className="w-4 h-4" />
                    </Button>
                  </div>

                  <Button variant="outline" size="sm" onClick={loadFiles} className="gap-2">
                    <RefreshCw className="w-4 h-4" />
                    刷新
                  </Button>
                </div>
              </div>

              {/* 上传进度条 */}
              {uploading && (
                <div className="mb-4 px-4 py-2 bg-blue-50 dark:bg-blue-950/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-blue-600 dark:text-blue-400">上传中...</span>
                    <Progress value={uploadProgress} className="flex-1 h-2" />
                    <span className="text-sm text-blue-600 dark:text-blue-400">{Math.round(uploadProgress)}%</span>
                  </div>
                </div>
              )}

              {/* 拖拽提示 */}
              {isDragging && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-blue-500/20 backdrop-blur-sm">
                  <div className="flex flex-col items-center gap-4 p-8 bg-white rounded-2xl shadow-xl dark:bg-slate-800">
                    <Upload className="w-16 h-16 text-blue-500" />
                    <p className="text-lg font-medium text-slate-700 dark:text-slate-200">拖拽文件到此处上传</p>
                  </div>
                </div>
              )}

              {/* 文件列表 */}
              <div className="bg-white rounded-lg border border-slate-200 dark:bg-slate-900 dark:border-slate-800 overflow-hidden">
                {loading ? (
                  <div className="flex items-center justify-center h-64">
                    <div className="text-slate-500">加载中...</div>
                  </div>
                ) : filteredFiles.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                    <FolderOpen className="w-16 h-16 mb-4 text-slate-300" />
                    <p>暂无文件</p>
                    <p className="text-sm">点击&quot;上传文件&quot;添加文件</p>
                  </div>
                ) : viewMode === 'list' ? (
                  <Table>
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                        <th className="w-12 px-4 py-3">
                          <Checkbox
                            checked={selectedFiles.size === filteredFiles.length && filteredFiles.length > 0}
                            onCheckedChange={handleSelectAll}
                          />
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-slate-600 dark:text-slate-400">文件名</th>
                        <th className="w-32 px-4 py-3 text-left text-sm font-medium text-slate-600 dark:text-slate-400">大小</th>
                        <th className="w-40 px-4 py-3 text-left text-sm font-medium text-slate-600 dark:text-slate-400">上传时间</th>
                        <th className="w-24 px-4 py-3 text-center text-sm font-medium text-slate-600 dark:text-slate-400">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFiles.map((file) => {
                        const FileIcon = getFileIcon(file.type);
                        return (
                          <tr 
                            key={file.id}
                            className={cn(
                              "border-b border-slate-100 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors",
                              selectedFiles.has(file.id) && "bg-blue-50 dark:bg-blue-950/30"
                            )}
                          >
                            <td className="px-4 py-3">
                              <Checkbox
                                checked={selectedFiles.has(file.id)}
                                onCheckedChange={(checked) => handleSelect(file.id, checked as boolean)}
                              />
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <FileIcon className="w-5 h-5 text-slate-400 shrink-0" />
                                <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-md">{file.name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                              {formatFileSize(file.size)}
                            </td>
                            <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                              {formatTime(file.uploadTime)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0"
                                  onClick={() => handleDownload(file)}
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-red-500 hover:text-red-600"
                                  onClick={() => handleDelete(file.id)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                ) : (
                  /* 网格视图 */
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 p-4">
                    {filteredFiles.map((file) => {
                      const FileIcon = getFileIcon(file.type);
                      return (
                        <div
                          key={file.id}
                          className={cn(
                            "group relative flex flex-col items-center p-4 bg-slate-50 dark:bg-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-all cursor-pointer",
                            selectedFiles.has(file.id) && "ring-2 ring-blue-500"
                          )}
                          onClick={() => handleSelect(file.id, !selectedFiles.has(file.id))}
                        >
                          <Checkbox
                            checked={selectedFiles.has(file.id)}
                            className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                            onCheckedChange={(checked) => handleSelect(file.id, checked as boolean)}
                          />
                          <FileIcon className="w-12 h-12 text-slate-400 mb-3" />
                          <p className="text-sm text-center text-slate-700 dark:text-slate-300 line-clamp-2 w-full">
                            {file.name}
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            {formatFileSize(file.size)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'settings' && (
            /* 系统设置 */
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>存储设置</CardTitle>
                  <CardDescription>管理文件存储配置</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <div>
                      <p className="font-medium">单文件大小限制</p>
                      <p className="text-sm text-slate-500">当前: 100 MB</p>
                    </div>
                    <Badge>100 MB</Badge>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <div>
                      <p className="font-medium">存储路径</p>
                      <p className="text-sm text-slate-500">/public/uploads</p>
                    </div>
                    <Badge variant="outline">本地存储</Badge>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>用户信息</CardTitle>
                  <CardDescription>当前登录账户信息</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                      <span className="text-slate-500">用户名</span>
                      <span className="font-medium">{user?.username}</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                      <span className="text-slate-500">显示名称</span>
                      <span className="font-medium">{user?.name || '-'}</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                      <span className="text-slate-500">用户角色</span>
                      <Badge variant={user?.role === 'admin' ? 'default' : 'secondary'}>
                        {user?.role === 'admin' ? '管理员' : '普通用户'}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <AuthGuard>
      <AdminDashboard />
    </AuthGuard>
  );
}

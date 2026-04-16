'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/components/auth-provider';
import { AuthGuard } from '@/components/auth-guard';
import JSZip from 'jszip';
import { 
  Upload, Search, Grid3X3, List, FolderOpen, FileText, ImageIcon, 
  Film, Music, Archive, File as FileIcon, Trash2, Download, FolderPlus, RefreshCw, 
  LogOut, Users, HardDrive, LayoutDashboard, Settings, Bell, Shield, Cloud,
  Loader2, Check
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
  ownerId?: string;
  ownerName?: string;
}

// 用户统计接口
interface FileStats {
  totalFiles: number;
  totalSize: number;
  todayUploads: number;
  storageUsed: number;
}

// 存储信息接口
interface StorageInfo {
  total: number;
  used: number;
  quota: string;
}

// 文件图标映射
const getFileIcon = (type: string) => {
  if (type.startsWith('image/')) return ImageIcon;
  if (type.startsWith('video/')) return Film;
  if (type.startsWith('audio/')) return Music;
  if (type.includes('zip') || type.includes('rar') || type.includes('tar')) return Archive;
  if (type.includes('document') || type.includes('text') || type.includes('pdf')) return FileText;
  return FileIcon;
};

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes <= 0) return '0 B';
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

// 头像表情候选列表（精选活泼表情）
const AVATAR_EMOJIS = [
  '😀', '😎', '🤩', '😊', '🥳', '😈', '🤡', '💀',
  '🐱', '🐶', '🐼', '🦊', '🐸', '🐯', '🦁', '🐮',
  '🌟', '⭐', '✨', '💫', '🔥', '❄️', '🌈', '☀️',
  '🎮', '🎨', '🎭', '🎪', '🎵', '🎸', '🏀', '⚽',
  '🍕', '🍔', '🍣', '🍰', '🍩', '🍪', '🌮', '🍉',
  '💖', '💙', '💜', '💛', '💚', '🧡', '❤️', '🖤',
];

function AdminDashboard() {
  const { user, logout, updateProfile } = useAuth();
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
  const [compressing, setCompressing] = useState(false);
  const [compressProgress, setCompressProgress] = useState('');
  const folderInputRef = useRef<HTMLInputElement>(null);

  // 统计数据
  const [stats, setStats] = useState<FileStats>({
    totalFiles: 0,
    totalSize: 0,
    todayUploads: 0,
    storageUsed: 0,
  });

  // 存储信息（真实容量）
  const [storageInfo, setStorageInfo] = useState<StorageInfo>({
    total: 3 * 1024 * 1024 * 1024,
    used: 0,
    quota: '3GB',
  });

  // 个人资料编辑状态
  const [editName, setEditName] = useState<string | null>(null);
  const [editAvatar, setEditAvatar] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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

      const totalSize = (data.files || []).reduce((sum: number, f: FileItem) => sum + (f.size > 0 ? f.size : 0), 0);

      setStats({
        totalFiles: data.files?.length || 0,
        totalSize,
        todayUploads: todayFiles.length,
        storageUsed: data.storage ? Math.round((data.storage.used / data.storage.total) * 100) : 80,
      });

      // 真实存储容量信息
      if (data.storage) {
        setStorageInfo({
          total: data.storage.total,
          used: data.storage.used,
          quota: data.storage.quota,
        });
      }
    } catch (error) {
      console.error('加载文件失败:', error);
      toast.error('加载文件列表失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 保存个人资料
  const handleSaveProfile = async () => {
    const updates: { name?: string; avatar?: string } = {};
    if (editName !== null) updates.name = editName;
    if (editAvatar !== null) updates.avatar = editAvatar;

    if (Object.keys(updates).length === 0) {
      toast.info('没有需要保存的修改');
      return;
    }

    setIsSaving(true);
    try {
      const ok = await updateProfile(updates);
      if (ok) {
        toast.success('个人资料已更新 ✨');
        setEditName(null);
        setEditAvatar(null);
      } else {
        toast.error('保存失败，请重试');
      }
    } catch {
      toast.error('保存失败，请重试');
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  // 将文件夹中的文件压缩为 zip
  const compressFolder = async (files: FileList | File[], folderName: string): Promise<Blob> => {
    const zip = new JSZip();
    const totalFiles = files.length;
    let processed = 0;

    for (const file of Array.from(files)) {
      // webkitRelativePath 包含文件夹名/子路径/文件名，保留完整相对路径
      const relativePath = file.webkitRelativePath || file.name;
      zip.file(relativePath, file);
      processed++;
      setCompressProgress(`${processed}/${totalFiles}`);
    }

    const blob = await zip.generateAsync(
      { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
      (metadata) => {
        setCompressProgress(`${Math.round(metadata.percent)}%`);
      }
    );

    return blob;
  };

  // 文件夹上传处理
  const handleFolderUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    // 获取文件夹名称
    const firstFile = fileList[0];
    const folderName = firstFile.webkitRelativePath
      ? firstFile.webkitRelativePath.split('/')[0]
      : 'folder';

    setCompressing(true);
    setCompressProgress('0%');
    toast.info(`正在压缩文件夹 "${folderName}"...`);

    try {
      const zipBlob = await compressFolder(fileList, folderName);
      const zipFile = new File([zipBlob], `${folderName}.zip`, { type: 'application/zip' });

      setCompressing(false);
      setCompressProgress('');

      // 用现有的分片上传逻辑上传 zip 文件
      await handleUpload({ length: 1, 0: zipFile } as unknown as FileList, `${folderName}.zip`);
    } catch (error) {
      console.error('压缩文件夹失败:', error);
      toast.error('压缩文件夹失败，请重试');
      setCompressing(false);
      setCompressProgress('');
    }
  };

  // 分片大小 (4MB) - 必须小于代理/服务器的请求体限制
  const CHUNK_SIZE = 4 * 1024 * 1024;

  // 分片上传函数
  const uploadChunk = async (
    file: File,
    chunkIndex: number,
    totalChunks: number,
    uploadId: string,
    onProgress: (progress: number) => void
  ): Promise<boolean> => {
    const start = chunkIndex * CHUNK_SIZE;
    const end = Math.min(start + CHUNK_SIZE, file.size);
    const chunk = file.slice(start, end);
    
    const formData = new FormData();
    formData.append('file', chunk);
    formData.append('chunkIndex', chunkIndex.toString());
    formData.append('totalChunks', totalChunks.toString());
    formData.append('uploadId', uploadId);
    formData.append('originalName', file.name);
    
    try {
      const response = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData,
        headers: { 'X-Auth-Token': localStorage.getItem('token') || '' },
      });
      
      if (!response.ok) {
        // 先检查非 JSON 响应
        const text = await response.text();
        let errorMsg = `上传失败 (${response.status})`;
        try {
          const json = JSON.parse(text);
          errorMsg = json.error || errorMsg;
        } catch {
          if (response.status === 413 || text.includes('Too Large') || text.includes('too large')) {
            errorMsg = '文件过大，服务器拒绝接收';
          } else {
            errorMsg = text.substring(0, 100) || errorMsg;
          }
        }
        throw new Error(errorMsg);
      }
      
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || '分片上传失败');
      }
      
      // 更新进度
      onProgress(((chunkIndex + 1) / totalChunks) * 100);
      return true;
    } catch (error) {
      console.error('分片上传失败:', error);
      throw error;
    }
  };

  // 上传文件 - 统一使用分片上传
  const handleUpload = async (fileList: FileList | null, _singleFileName?: string) => {
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setUploadProgress(0);

    const totalFiles = fileList.length;
    let completedFiles = 0;

    for (const file of Array.from(fileList)) {
      try {
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
        const uploadId = `${file.name}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        if (totalChunks <= 1) {
          // 小文件：直接上传（不需要分片）
          const formData = new FormData();
          formData.append('file', file);

          const response = await fetch('/api/files/upload', {
            method: 'POST',
            body: formData,
            headers: { 'X-Auth-Token': localStorage.getItem('token') || '' },
          });

          if (!response.ok) {
            const text = await response.text();
            let errorMsg = `上传失败 (${response.status})`;
            try {
              const json = JSON.parse(text);
              errorMsg = json.error || errorMsg;
            } catch {
              if (response.status === 413 || text.includes('Too Large') || text.includes('too large')) {
                errorMsg = '文件过大，服务器拒绝接收';
              } else {
                errorMsg = text.substring(0, 100) || errorMsg;
              }
            }
            throw new Error(errorMsg);
          }

          const data = await response.json();
          
          if (!data.success) {
            throw new Error(data.error || '上传失败');
          }
        } else {
          // 大文件：逐个上传分片
          for (let i = 0; i < totalChunks; i++) {
            await uploadChunk(file, i, totalChunks, uploadId, (progress) => {
              const fileBaseProgress = completedFiles / totalFiles * 100;
              const fileContribution = (1 / totalFiles) * 100;
              setUploadProgress(fileBaseProgress + (progress / 100) * fileContribution);
            });
          }
        }
        
        completedFiles++;
        setUploadProgress(completedFiles / totalFiles * 100);
      } catch (error) {
        console.error('上传失败:', error);
        toast.error(`${file.name} 上传失败: ${error instanceof Error ? error.message : '未知错误'}`);
      }
    }

    if (completedFiles > 0) {
      toast.success(`${completedFiles} 个文件上传成功`);
      await loadFiles();
    }
    
    setUploading(false);
    setUploadProgress(0);
  };

  // 判断当前用户是否可以删除指定文件
  const canDelete = (file: FileItem): boolean => {
    if (!user) return false;
    // 管理员可以删除任何文件
    if (user.role === 'admin') return true;
    // 普通用户只能删除自己的文件（没有 ownerId 的旧文件也允许删除）
    if (!file.ownerId) return true;
    return user.id === file.ownerId;
  };

  // 获取请求头（带认证信息）
  const getAuthHeaders = (): HeadersInit => {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(token ? { 'X-Auth-Token': token } : {}),
    };
  };

  // 删除文件
  const handleDelete = async (fileId: string) => {
    // 前端预检：如果明显无权限，直接提示
    const file = files.find(f => f.id === fileId);
    if (file && !canDelete(file)) {
      toast.error('你没有权限删除他人的文件 🚫');
      return;
    }

    try {
      const response = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        let errorMsg = `删除失败 (${response.status})`;
        try {
          const text = await response.text();
          const json = JSON.parse(text);
          errorMsg = json.error || errorMsg;
        } catch {
          // 非 JSON 响应
        }
        throw new Error(errorMsg);
      }

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || '删除失败');
      }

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
      toast.error(error instanceof Error ? error.message : '删除失败');
    }
  };

  // 批量删除
  const handleBatchDelete = async () => {
    if (selectedFiles.size === 0) return;

    // 前端预检：过滤掉无权限的文件
    if (user && user.role !== 'admin') {
      const unauthorizedIds = Array.from(selectedFiles).filter(id => {
        const file = files.find(f => f.id === id);
        return file && !canDelete(file);
      });
      if (unauthorizedIds.length > 0) {
        toast.error(`其中 ${unauthorizedIds.length} 个文件你没有权限删除 🚫`);
        return;
      }
    }

    const deletePromises = Array.from(selectedFiles).map(id =>
      fetch(`/api/files/${encodeURIComponent(id)}`, { 
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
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
      const downloadUrl = `/api/files/${encodeURIComponent(file.id)}`;
      const response = await fetch(downloadUrl);
      if (!response.ok) throw new Error('下载失败');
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

  // 批量下载（压缩为 ZIP）
  const handleBatchDownload = async () => {
    if (selectedFiles.size === 0) return;

    // 获取选中的文件对象
    const selectedFileList = files.filter(f => selectedFiles.has(f.id));
    if (selectedFileList.length === 0) return;

    setCompressing(true);
    setCompressProgress('0%');
    toast.info(`正在打包 ${selectedFileList.length} 个文件...`);

    try {
      const zip = new JSZip();
      let completed = 0;
      const total = selectedFileList.length;

      for (const file of selectedFileList) {
        try {
          const downloadUrl = `/api/files/${encodeURIComponent(file.id)}`;
          const response = await fetch(downloadUrl);
          if (!response.ok) throw new Error(`${file.name} 下载失败`);
          const blob = await response.blob();
          zip.file(file.name, blob);
        } catch (err) {
          console.error(`下载 ${file.name} 失败:`, err);
          // 单个文件失败不影响整体，跳过
        }
        completed++;
        setCompressProgress(`${completed}/${total}`);
      }

      setCompressProgress('压缩中...');

      const zipBlob = await zip.generateAsync(
        { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
        (metadata) => {
          setCompressProgress(`压缩 ${Math.round(metadata.percent)}%`);
        }
      );

      setCompressing(false);
      setCompressProgress('');

      // 触发下载
      const url = window.URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `批量下载_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(`${selectedFileList.length} 个文件已打包下载`);
    } catch (error) {
      console.error('批量下载失败:', error);
      toast.error('批量下载失败，请重试');
      setCompressing(false);
      setCompressProgress('');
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

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const items = e.dataTransfer.items;
    if (items && items.length > 0) {
      // 尝试检测是否包含文件夹（通过 webkitGetAsEntry）
      const entries: FileSystemEntry[] = [];
      let hasFolder = false;
      
      for (let i = 0; i < items.length; i++) {
        const entry = items[i].webkitGetAsEntry?.();
        if (entry) {
          entries.push(entry);
          if (entry.isDirectory) hasFolder = true;
        }
      }
      
      if (hasFolder) {
        // 有文件夹：递归读取所有文件，然后压缩
        const allFiles: File[] = [];
        for (const entry of entries) {
          const files = await readEntryFiles(entry);
          allFiles.push(...files);
        }
        if (allFiles.length > 0) {
          // 构造一个类 FileList 对象传给文件夹上传
          handleFolderUploadFromFiles(allFiles);
        }
      } else {
        // 纯文件：直接上传
        handleUpload(e.dataTransfer.files);
      }
    } else {
      handleUpload(e.dataTransfer.files);
    }
  };

  // 递归读取文件夹中的所有文件
  const readEntryFiles = async (entry: FileSystemEntry, path: string = ''): Promise<File[]> => {
    const files: File[] = [];
    
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      const file = await new Promise<File>((resolve, reject) => {
        fileEntry.file(resolve, reject);
      });
      // 为文件添加 webkitRelativePath 兼容属性
      Object.defineProperty(file, 'webkitRelativePath', {
        value: path + file.name,
        writable: false,
      });
      files.push(file);
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();
      const entries = await new Promise<FileSystemEntry[]>((resolve, reject) => {
        const allEntries: FileSystemEntry[] = [];
        const readBatch = () => {
          reader.readEntries((batch) => {
            if (batch.length === 0) {
              resolve(allEntries);
            } else {
              allEntries.push(...batch);
              readBatch();
            }
          }, reject);
        };
        readBatch();
      });
      
      for (const childEntry of entries) {
        const childFiles = await readEntryFiles(childEntry, path + entry.name + '/');
        files.push(...childFiles);
      }
    }
    
    return files;
  };

  // 从 File[] 构造压缩上传
  const handleFolderUploadFromFiles = async (allFiles: File[]) => {
    if (allFiles.length === 0) return;

    const folderName = allFiles[0].webkitRelativePath?.split('/')[0] || 'folder';

    setCompressing(true);
    setCompressProgress('0%');
    toast.info(`正在压缩文件夹 "${folderName}"...`);

    try {
      const zipBlob = await compressFolder(allFiles, folderName);
      const zipFile = new File([zipBlob], `${folderName}.zip`, { type: 'application/zip' });

      setCompressing(false);
      setCompressProgress('');

      await handleUpload({ length: 1, 0: zipFile } as unknown as FileList, `${folderName}.zip`);
    } catch (error) {
      console.error('压缩文件夹失败:', error);
      toast.error('压缩文件夹失败，请重试');
      setCompressing(false);
      setCompressProgress('');
    }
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
          <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-500 rounded-xl">
            <Cloud className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-slate-800 dark:text-white">☁️ 云端网盘 <span className="text-sm text-purple-400">1.0^_^</span></h1>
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
                ? "bg-gradient-to-r from-purple-100 to-blue-100 text-purple-600 dark:from-purple-950 dark:to-blue-950 dark:text-purple-400" 
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            )}
          >
            <span className="text-xl">📊</span>
            <span>仪表盘</span>
          </button>
          <button
            onClick={() => setActiveTab('files')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-left transition-colors",
              activeTab === 'files' 
                ? "bg-gradient-to-r from-purple-100 to-blue-100 text-purple-600 dark:from-purple-950 dark:to-blue-950 dark:text-purple-400" 
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            )}
          >
            <span className="text-xl">📁</span>
            <span>文件管理</span>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-left transition-colors",
              activeTab === 'settings' 
                ? "bg-gradient-to-r from-purple-100 to-blue-100 text-purple-600 dark:from-purple-950 dark:to-blue-950 dark:text-purple-400" 
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            )}
          >
            <span className="text-xl">⚙️</span>
            <span>系统设置</span>
          </button>
        </nav>

        {/* 文件类型快捷入口 */}
        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-400 mb-2">📂 快速访问</p>
          <div className="flex flex-wrap gap-2">
            <span className="text-xl cursor-pointer hover:scale-110 transition-transform" title="文档">📄</span>
            <span className="text-xl cursor-pointer hover:scale-110 transition-transform" title="图片">🖼️</span>
            <span className="text-xl cursor-pointer hover:scale-110 transition-transform" title="视频">🎬</span>
            <span className="text-xl cursor-pointer hover:scale-110 transition-transform" title="音频">🎵</span>
            <span className="text-xl cursor-pointer hover:scale-110 transition-transform" title="压缩包">📦</span>
          </div>
        </div>

        {/* 用户信息 */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center text-xl shadow-md cursor-pointer hover:scale-110 transition-transform" title={user?.name || user?.username || '用户头像'} onClick={() => setActiveTab('settings')}>
              {user?.avatar || '👤'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-800 dark:text-white truncate">
                {user?.name || user?.username}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <span>🔐</span>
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
            <span>👋</span>
          </Button>
        </div>
      </aside>

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* 顶部导航栏 */}
        <header className="h-16 flex items-center justify-between px-6 bg-white border-b border-slate-200 dark:bg-slate-900 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-white">
              {activeTab === 'dashboard' && '📊 仪表盘'}
              {activeTab === 'files' && '📁 文件管理'}
              {activeTab === 'settings' && '⚙️ 系统设置'}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-500">☁️ 云端网盘 <span className="text-xs text-purple-400">1.0^_^</span></span>
            <div
              className="w-8 h-8 rounded-full bg-gradient-to-br from-yellow-300 via-pink-400 to-purple-500 flex items-center justify-center text-lg shadow cursor-pointer hover:scale-110 transition-transform"
              title={user?.name || user?.username}
              onClick={() => setActiveTab('settings')}
            >
              {user?.avatar || '😊'}
            </div>
            <Button variant="ghost" size="sm" className="relative">
              <Bell className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] text-white flex items-center justify-center">
                3
              </span>
              <span className="ml-1">🔔</span>
            </Button>
          </div>
        </header>

        {/* 内容区域 */}
        <main className="flex-1 overflow-auto p-6">
          {activeTab === 'dashboard' && (
            /* 仪表盘视图 */
            <div className="space-y-6">
              {/* 欢迎提示 */}
              <div className="bg-gradient-to-r from-purple-100 to-blue-100 dark:from-purple-950/50 dark:to-blue-950/50 rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-yellow-300 via-pink-400 to-purple-500 flex items-center justify-center text-2xl shadow-md">
                    {user?.avatar || '👋'}
                  </div>
                  <div>
                    <p className="font-medium text-slate-800 dark:text-white">
                      欢迎回来，{user?.name || user?.username}！
                    </p>
                    <p className="text-sm text-slate-500">今天也要好好整理文件哦 ✨</p>
                  </div>
                </div>
                <div className="text-4xl">🚀</div>
              </div>

              {/* 统计卡片 */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-blue-600">📊 总文件数</CardTitle>
                    <span className="text-2xl">📁</span>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-blue-600">{stats.totalFiles}</div>
                    <p className="text-xs text-blue-500 mt-1">个文件</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-green-600">💾 总存储空间</CardTitle>
                    <span className="text-2xl">📦</span>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-green-600">{formatFileSize(stats.totalSize)}</div>
                    <p className="text-xs text-green-500 mt-1">已使用</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950/50 dark:to-orange-900/50">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-orange-600">📈 今日上传</CardTitle>
                    <span className="text-2xl">⬆️</span>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-orange-600">{stats.todayUploads}</div>
                    <p className="text-xs text-orange-500 mt-1">个文件</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-purple-600">📊 存储空间</CardTitle>
                    <span className="text-2xl">💿</span>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-purple-600">
                      {formatFileSize(storageInfo.used)} / {storageInfo.quota}
                    </div>
                    <Progress value={stats.storageUsed} className="h-2 mt-2" />
                    <p className="text-xs text-purple-500 mt-1">已使用 {stats.storageUsed}%</p>
                  </CardContent>
                </Card>
              </div>

              {/* 最近文件 */}
              <Card className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <span>🕐</span> 最近上传
                    </CardTitle>
                    <CardDescription>显示最近上传的5个文件</CardDescription>
                  </div>
                  <span className="text-2xl">📂</span>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="text-center py-8 text-slate-500 flex items-center justify-center gap-2">
                      <span className="text-2xl animate-spin">⏳</span>
                      <span>加载中...</span>
                    </div>
                  ) : files.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <span className="text-5xl block mb-2">📭</span>
                      <p>暂无文件</p>
                      <p className="text-sm mt-1">上传一些文件开始使用吧 ✨</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {files.slice(0, 5).map((file) => {
                        const FileIcon = getFileIcon(file.type);
                        return (
                          <div key={file.id} className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-lg hover:shadow-md transition-shadow cursor-pointer group"
                            onClick={() => handleDownload(file)}
                          >
                            <div className="flex items-center gap-3">
                              <FileIcon className="w-5 h-5 text-slate-400" />
                              <div>
                                <p className="font-medium text-blue-600 group-hover:text-blue-800 dark:text-blue-400 dark:group-hover:text-blue-300">{file.name}</p>
                                <p className="text-xs text-slate-500 flex items-center gap-1">
                                  <span>📦</span> {formatFileSize(file.size)}
                                </p>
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
                  {/* 上传文件 */}
                  <div className="relative">
                    <input
                      type="file"
                      multiple
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      onChange={(e) => handleUpload(e.target.files)}
                      disabled={uploading || compressing}
                    />
                    <Button className="gap-2 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600" disabled={uploading || compressing}>
                      <Upload className="w-4 h-4" />
                      上传文件
                      <span>📤</span>
                    </Button>
                  </div>

                  {/* 上传文件夹（自动压缩） */}
                  <div className="relative">
                    <input
                      ref={folderInputRef}
                      type="file"
                      multiple
                      {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      onChange={(e) => handleFolderUpload(e.target.files)}
                      disabled={uploading || compressing}
                    />
                    <Button
                      variant="outline"
                      className="gap-2 border-blue-300 text-blue-600 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-950"
                      disabled={uploading || compressing}
                      onClick={() => folderInputRef.current?.click()}
                    >
                      <FolderOpen className="w-4 h-4" />
                      上传文件夹
                      <span>📁</span>
                    </Button>
                  </div>

                  {/* 新建文件夹 */}
                  <Button variant="outline" size="sm" className="gap-2">
                    <FolderPlus className="w-4 h-4" />
                    新建文件夹
                    <span>📁</span>
                  </Button>

                  {/* 批量操作 */}
                  {selectedFiles.size > 0 && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 border-green-300 text-green-600 hover:bg-green-50 dark:border-green-800 dark:text-green-400 dark:hover:bg-green-950"
                        onClick={handleBatchDownload}
                        disabled={compressing || uploading}
                      >
                        <Download className="w-4 h-4" />
                        下载 ({selectedFiles.size})
                        <span>📥</span>
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="gap-2"
                        onClick={handleBatchDelete}
                      >
                        <Trash2 className="w-4 h-4" />
                        删除 ({selectedFiles.size})
                        <span>🗑️</span>
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {/* 搜索框 */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      type="search"
                      placeholder="🔍 搜索文件..."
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
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    刷新
                    <span>🔄</span>
                  </Button>
                </div>
              </div>

              {/* 压缩进度条 */}
              {compressing && (
                <div className="mb-4 px-4 py-3 bg-gradient-to-r from-orange-50 to-yellow-50 dark:from-orange-950/50 dark:to-yellow-950/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl animate-pulse">📦</span>
                    <span className="text-sm text-orange-600 dark:text-orange-400 font-medium">
                      正在压缩文件夹... {compressProgress}
                    </span>
                    <div className="flex-1 h-2 bg-orange-200 dark:bg-orange-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-400 to-yellow-400 rounded-full transition-all duration-300"
                        style={{
                          width: compressProgress.includes('%')
                            ? compressProgress
                            : undefined,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 上传进度条 */}
              {uploading && (
                <div className="mb-4 px-4 py-3 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/50 dark:to-purple-950/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl animate-bounce">📤</span>
                    <span className="text-sm text-blue-600 dark:text-blue-400 font-medium">上传中...</span>
                    <Progress value={uploadProgress} className="flex-1 h-2" />
                    <span className="text-sm text-blue-600 dark:text-blue-400 font-bold">{Math.round(uploadProgress)}%</span>
                  </div>
                </div>
              )}

              {/* 拖拽提示 */}
              {isDragging && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-blue-500/30 to-purple-500/30 backdrop-blur-sm">
                  <div className="flex flex-col items-center gap-4 p-12 bg-white rounded-3xl shadow-2xl dark:bg-slate-800 border-4 border-dashed border-blue-400">
                    <span className="text-8xl animate-bounce">📤</span>
                    <p className="text-2xl font-bold text-slate-700 dark:text-slate-200">拖拽文件到此处上传</p>
                    <p className="text-slate-500">支持单文件最大 10GB | 文件夹将自动压缩为 ZIP 📦</p>
                  </div>
                </div>
              )}

              {/* 文件列表 */}
              <div className="bg-white rounded-xl border border-slate-200 dark:bg-slate-900 dark:border-slate-800 overflow-hidden shadow-sm">
                {loading ? (
                  <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                    <span className="text-5xl animate-spin mb-4">⏳</span>
                    <p className="text-lg">加载中...</p>
                  </div>
                ) : filteredFiles.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                    <span className="text-6xl mb-4">📭</span>
                    <p className="text-lg font-medium">暂无文件</p>
                    <p className="text-sm mt-1">点击上方 <span className="text-blue-500">&ldquo;上传文件&rdquo;</span> 添加文件 ✨</p>
                  </div>
                ) : viewMode === 'list' ? (
                  <Table>
                    <thead>
                      <tr className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/50 dark:to-purple-950/50 border-b border-slate-200 dark:border-slate-800">
                        <th className="w-12 px-4 py-3">
                          <Checkbox
                            checked={selectedFiles.size === filteredFiles.length && filteredFiles.length > 0}
                            onCheckedChange={handleSelectAll}
                          />
                        </th>
                        <th className="px-4 py-3 text-left text-sm font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          <span>📄</span> 文件名
                        </th>
                        <th className="w-32 px-4 py-3 text-left text-sm font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          <span>💾</span> 大小
                        </th>
                        <th className="w-40 px-4 py-3 text-left text-sm font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          <span>🕐</span> 上传时间
                        </th>
                        <th className="w-28 px-4 py-3 text-left text-sm font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          <span>👤</span> 所有者
                        </th>
                        <th className="w-24 px-4 py-3 text-center text-sm font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1 justify-center">
                          <span>⚙️</span> 操作
                        </th>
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
                                <button
                                  className="font-medium text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 truncate max-w-md hover:underline cursor-pointer"
                                  onClick={() => handleDownload(file)}
                                  title={`点击下载 ${file.name}`}
                                >
                                  {file.name}
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                              {formatFileSize(file.size)}
                            </td>
                            <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                              {formatTime(file.uploadTime)}
                            </td>
                            <td className="px-4 py-3 text-sm">
                              {file.ownerName ? (
                                <span className={cn(
                                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
                                  user && file.ownerId === user.id
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                )}>
                                  <span>{user && file.ownerId === user.id ? '👤' : '👥'}</span>
                                  {file.ownerName}
                                  {user && file.ownerId === user.id && <span className="text-[10px]">(我)</span>}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">-</span>
                              )}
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
                                {canDelete(file) ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                    onClick={() => handleDelete(file.id)}
                                    title="删除文件"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                ) : (
                                  <span
                                    className="inline-flex items-center justify-center h-8 w-8 text-slate-300 dark:text-slate-700 cursor-not-allowed"
                                    title="你没有权限删除此文件"
                                  >
                                    🔒
                                  </span>
                                )}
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
                          <button
                            className="text-sm text-center text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 line-clamp-2 w-full hover:underline cursor-pointer"
                            onClick={(e) => { e.stopPropagation(); handleDownload(file); }}
                            title={`点击下载 ${file.name}`}
                          >
                            {file.name}
                          </button>
                          <p className="text-xs text-slate-400 mt-1">
                            {formatFileSize(file.size)}
                          </p>
                          {file.ownerName && (
                            <p className={cn(
                              "text-[10px] mt-0.5 px-1.5 py-0.5 rounded-full",
                              user && file.ownerId === user.id
                                ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                            )}>
                              {user && file.ownerId === user.id ? '👤 我' : `👥 ${file.ownerName}`}
                            </p>
                          )}
                          {/* 删除按钮 - 仅对有权限的文件显示 */}
                          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            {canDelete(file) ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-full"
                                onClick={(e) => { e.stopPropagation(); handleDelete(file.id); }}
                                title="删除文件"
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            ) : (
                              <span className="inline-flex items-center justify-center h-6 w-6 text-slate-300 dark:text-slate-700 cursor-not-allowed text-xs" title="无删除权限">
                                🔒
                              </span>
                            )}
                          </div>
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
              <Card className="bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <span>💾</span> 存储设置
                  </CardTitle>
                  <CardDescription>管理文件存储配置</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">☁️</span>
                      <div>
                        <p className="font-medium">存储空间</p>
                        <p className="text-sm text-slate-500">已用 {formatFileSize(storageInfo.used)} / 总容量 {storageInfo.quota}</p>
                      </div>
                    </div>
                    <Badge
                      className={stats.storageUsed > 90 ? 'bg-red-500' : stats.storageUsed > 70 ? 'bg-orange-500' : 'bg-gradient-to-r from-blue-500 to-purple-500'}
                    >
                      {stats.storageUsed}%
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">📦</span>
                      <div>
                        <p className="font-medium">单文件大小限制</p>
                        <p className="text-sm text-slate-500">支持大文件分片上传</p>
                      </div>
                    </div>
                    <Badge className="bg-gradient-to-r from-blue-500 to-purple-500">10 GB</Badge>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">🔐</span>
                      <div>
                        <p className="font-medium">存储模式</p>
                        <p className="text-sm text-slate-500">云端对象存储 (TOS)</p>
                      </div>
                    </div>
                    <Badge variant="outline" className="flex items-center gap-1">
                      <span>✨</span> 安全加密
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              {/* 可编辑个人资料卡片 */}
              <Card className="bg-gradient-to-br from-green-50 to-blue-50 dark:from-green-950/30 dark:to-blue-950/30 overflow-hidden">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <span>🎨</span> 个人资料
                  </CardTitle>
                  <CardDescription>自定义你的昵称和头像表情</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* 头像选择区 */}
                  <div className="flex flex-col items-center gap-4 p-6 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
                    <div className="relative group">
                      <div
                        className="w-20 h-20 rounded-full bg-gradient-to-br from-yellow-300 via-pink-400 to-purple-500 flex items-center justify-center text-4xl shadow-lg cursor-pointer hover:scale-110 transition-transform duration-200 ring-4 ring-white dark:ring-slate-700"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        title="点击更换头像"
                      >
                        {editAvatar || user?.avatar || '😊'}
                      </div>
                      <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-blue-500 rounded-full flex items-center justify-center text-sm shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                        ✏️
                      </div>
                    </div>
                    <p className="text-xs text-slate-400">点击头像更换表情</p>

                    {/* Emoji 选择器 */}
                    {showEmojiPicker && (
                      <div className="w-full max-w-md p-4 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/50 rounded-xl border-2 border-dashed border-orange-200 dark:border-orange-800 animate-in fade-in zoom-in duration-200">
                        <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-3 text-center">✨ 选择你喜欢的表情 ✨</p>
                        <div className="grid grid-cols-8 gap-2">
                          {AVATAR_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                setEditAvatar(emoji);
                                setShowEmojiPicker(false);
                              }}
                              className={`w-10 h-10 text-2xl rounded-lg flex items-center justify-center transition-all duration-150 hover:scale-125 hover:bg-white/80 dark:hover:bg-white/10 ${
                                (editAvatar || user?.avatar || '😊') === emoji
                                  ? 'bg-blue-100 dark:bg-blue-900/50 ring-2 ring-blue-400 scale-110'
                                  : 'hover:ring-2 hover:ring-orange-300'
                              }`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 昵称编辑 */}
                  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm gap-3">
                    <div className="flex items-center gap-2 text-slate-500 min-w-fit">
                      <span>✨</span> 显示名称
                    </div>
                    <div className="flex items-center gap-2 flex-1 max-w-xs justify-end">
                      <input
                        type="text"
                        value={editName ?? (user?.name || '')}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={20}
                        placeholder="输入昵称..."
                        className="px-3 py-1.5 text-right border border-slate-200 dark:border-slate-600 rounded-lg bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm font-medium w-full max-w-[160px]"
                      />
                      <span className="text-xs text-slate-400 whitespace-nowrap">{(editName ?? (user?.name || '')).length}/20</span>
                    </div>
                  </div>

                  {/* 保存按钮 */}
                  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
                    <div className="flex items-center gap-2 text-slate-500">
                      <span>💾</span> 保存修改
                    </div>
                    <Button
                      onClick={handleSaveProfile}
                      disabled={isSaving}
                      className="gap-2 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white border-0"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> 保存中...
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" /> 保存资料
                        </>
                      )}
                    </Button>
                  </div>

                  {/* 只读信息展示 */}
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                    <div className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="text-slate-400 flex items-center gap-1.5"><span>👤</span> 用户名</span>
                      <span className="font-medium flex items-center gap-1"><span>💫</span> {user?.username}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="text-slate-400 flex items-center gap-1.5"><span>🎭</span> 角色</span>
                      <Badge variant={user?.role === 'admin' ? 'default' : 'secondary'} className="flex items-center gap-1">
                        {user?.role === 'admin' ? <><span>👑</span> 管理员</> : <><span>👤</span> 普通用户</>}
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

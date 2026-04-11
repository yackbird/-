import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

// 文件存储目录
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

export async function GET() {
  try {
    // 确保上传目录存在
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    
    // 读取目录中的所有文件
    const files = await fs.readdir(UPLOAD_DIR);
    
    // 获取文件信息
    const fileList = await Promise.all(
      files.map(async (fileName) => {
        const filePath = path.join(UPLOAD_DIR, fileName);
        const stats = await fs.stat(filePath);
        
        // 从文件名中提取原始名称（格式：uuid_originalname）
        const parts = fileName.split('_');
        const originalName = parts.slice(1).join('_');
        
        return {
          id: parts[0],
          name: originalName || fileName,
          size: stats.size,
          type: getMimeType(fileName),
          uploadTime: stats.mtime.toISOString(),
          url: `/uploads/${fileName}`,
        };
      })
    );
    
    // 按上传时间倒序排列
    fileList.sort((a, b) => new Date(b.uploadTime).getTime() - new Date(a.uploadTime).getTime());
    
    return NextResponse.json({ files: fileList });
  } catch (error) {
    console.error('获取文件列表失败:', error);
    return NextResponse.json({ error: '获取文件列表失败' }, { status: 500 });
  }
}

// 根据文件扩展名获取MIME类型
function getMimeType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  const mimeTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.txt': 'text/plain',
    '.zip': 'application/zip',
    '.rar': 'application/x-rar-compressed',
    '.tar': 'application/x-tar',
    '.gz': 'application/gzip',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4',
    '.avi': 'video/x-msvideo',
    '.mov': 'video/quicktime',
    '.7z': 'application/x-7z-compressed',
  };
  
  return mimeTypes[ext] || 'application/octet-stream';
}

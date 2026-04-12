import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';

// 文件存储目录
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

// 增加上传大小限制到 10GB
export const maxDuration = 300; // 5 minutes
export const dynamic = 'force-dynamic';

// 文件大小限制 (10GB)
const MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    
    if (!file) {
      return NextResponse.json({ error: '没有文件' }, { status: 400 });
    }
    
    // 检查文件大小限制
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: '文件大小超过10GB限制' }, { status: 400 });
    }
    
    // 确保上传目录存在
    try {
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
    } catch (mkdirError) {
      console.error('创建上传目录失败:', mkdirError);
      return NextResponse.json({ error: '服务器存储配置错误' }, { status: 500 });
    }
    
    // 生成唯一文件名
    const uuid = randomUUID();
    const originalName = file.name;
    const ext = path.extname(originalName);
    const fileName = `${uuid}${ext}`;
    const filePath = path.join(UPLOAD_DIR, fileName);
    
    // 写入文件
    const buffer = await file.arrayBuffer();
    try {
      await fs.writeFile(filePath, Buffer.from(buffer));
    } catch (writeError) {
      console.error('写入文件失败:', writeError);
      return NextResponse.json({ error: '文件写入失败，存储空间可能已满' }, { status: 500 });
    }
    
    // 返回成功响应
    return NextResponse.json({
      success: true,
      file: {
        id: uuid,
        name: originalName,
        size: file.size,
        type: file.type || 'application/octet-stream',
        url: `/uploads/${fileName}`,
      },
    });
  } catch (error) {
    console.error('上传文件失败:', error);
    return NextResponse.json({ error: '上传文件失败' }, { status: 500 });
  }
}

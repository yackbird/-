import { NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';
import { randomUUID } from 'crypto';
import { writeFileSync, createReadStream, unlinkSync, existsSync, mkdirSync, rmdirSync, statSync, createWriteStream } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';
import { getUserFromRequest } from '@/lib/auth-utils';

// 使用 Node.js runtime
export const runtime = 'nodejs';

// 增加执行时间到 5 分钟
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const BUCKET_NAME = process.env.COZE_BUCKET_NAME || '';
const ENDPOINT_URL = process.env.COZE_BUCKET_ENDPOINT_URL || '';

// 文件大小限制 (10GB)
const MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024;

// 临时文件存储目录
const TEMP_DIR = '/tmp/uploads';
if (!existsSync(TEMP_DIR)) {
  mkdirSync(TEMP_DIR, { recursive: true });
}

// 获取文件扩展名
function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  return lastDot > 0 ? filename.substring(lastDot) : '';
}

// 初始化 S3 存储
function getStorage(): S3Storage {
  return new S3Storage({
    endpointUrl: ENDPOINT_URL,
    bucketName: BUCKET_NAME,
  });
}

// 保存文件元数据到 S3（前缀 meta/，包含文件 key 信息）
async function saveFileMeta(storage: S3Storage, fileKey: string, meta: {
  name: string;
  size: number;
  type: string;
  uploadTime: string;
  ownerId?: string;
  ownerName?: string;
}) {
  // 元数据存到 meta/ 前缀下，文件名为 fileKey 的编码形式
  // 将 fileKey 中的 / 替换为 __ 以避免嵌套路径问题
  const metaFileName = `meta/${fileKey.replace(/\//g, '__')}.meta.json`;
  const metaWithKey = { ...meta, fileKey };
  const metaBuffer = Buffer.from(JSON.stringify(metaWithKey), 'utf-8');
  await storage.uploadFile({
    fileContent: metaBuffer,
    fileName: metaFileName,
    contentType: 'application/json',
  });
}

export async function POST(request: Request) {
  try {
    // 检查存储配置
    if (!BUCKET_NAME || !ENDPOINT_URL) {
      return NextResponse.json({ 
        error: '存储服务未配置，请在生产环境中配置对象存储' 
      }, { status: 500 });
    }

    // 获取当前登录用户（用于记录文件归属）
    const currentUser = getUserFromRequest(request);

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const chunkIndex = formData.get('chunkIndex') as string | null;
    const totalChunks = formData.get('totalChunks') as string | null;
    const uploadId = formData.get('uploadId') as string | null;
    const originalName = formData.get('originalName') as string | null;
    
    if (!file) {
      return NextResponse.json({ error: '没有文件' }, { status: 400 });
    }

    // 检查单个分片大小限制
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: '文件大小超过10GB限制' }, { status: 400 });
    }
    
    // 如果有分片信息，说明是分片上传
    if (chunkIndex !== null && totalChunks !== null && uploadId) {
      return handleChunkUpload(file, parseInt(chunkIndex), parseInt(totalChunks), uploadId, originalName || file.name, currentUser);
    }
    
    // 普通上传（小文件）
    return handleSimpleUpload(file, currentUser);
  } catch (error) {
    console.error('上传文件失败:', error);
    return NextResponse.json({ error: '上传文件失败' }, { status: 500 });
  }
}

// 处理普通上传（小文件）
async function handleSimpleUpload(file: File, currentUser: { id: string; username: string; role: string } | null) {
  const storage = getStorage();
  
  // 生成唯一文件名
  const uuid = randomUUID();
  const originalName = file.name;
  const ext = getFileExtension(originalName);
  const baseName = ext ? originalName.substring(0, originalName.lastIndexOf('.')) : originalName;
  const safeName = `${baseName}_${uuid}${ext}`;
  const key = `uploads/${safeName}`;
  
  // 小文件直接读取上传
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  
  const fileKey = await storage.uploadFile({
    fileContent: buffer,
    fileName: key,
    contentType: file.type || 'application/octet-stream',
  });
  
  // 保存文件元数据（包含文件所有者信息）
  const uploadTime = new Date().toISOString();
  await saveFileMeta(storage, fileKey, {
    name: originalName,
    size: file.size,
    type: file.type || 'application/octet-stream',
    uploadTime,
    ownerId: currentUser?.id,
    ownerName: currentUser?.username,
  });
  
  // 生成下载 URL
  const fileUrl = await storage.generatePresignedUrl({
    key: fileKey,
    expireTime: 86400 * 365,
  });
  
  return NextResponse.json({
    success: true,
    file: {
      id: fileKey,
      name: originalName,
      size: file.size,
      type: file.type || 'application/octet-stream',
      url: fileUrl,
    },
  });
}

// 处理分片上传
async function handleChunkUpload(file: File, chunkIndex: number, totalChunks: number, uploadId: string, originalName: string, currentUser: { id: string; username: string; role: string } | null) {
  // 创建临时目录
  const uploadDir = join(TEMP_DIR, uploadId);
  if (!existsSync(uploadDir)) {
    mkdirSync(uploadDir, { recursive: true });
  }
  
  // 保存分片到临时文件
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const chunkPath = join(uploadDir, `chunk_${chunkIndex}`);
  writeFileSync(chunkPath, buffer);
  
  // 如果是最后一个分片，合并并上传
  if (chunkIndex === totalChunks - 1) {
    return await finalizeChunkedUpload(uploadId, totalChunks, originalName, currentUser);
  }
  
  // 返回分片接收成功
  return NextResponse.json({
    success: true,
    chunkIndex,
    message: `分片 ${chunkIndex + 1}/${totalChunks} 已接收`,
  });
}

// 完成分片上传
async function finalizeChunkedUpload(uploadId: string, totalChunks: number, originalName: string, currentUser: { id: string; username: string; role: string } | null) {
  const uploadDir = join(TEMP_DIR, uploadId);
  
  try {
    const storage = getStorage();
    
    // 生成唯一文件名
    const uuid = randomUUID();
    const ext = getFileExtension(originalName);
    const baseName = ext ? originalName.substring(0, originalName.lastIndexOf('.')) : originalName;
    const safeName = `${baseName}_${uuid}${ext}`;
    const key = `uploads/${safeName}`;
    
    // 计算总大小
    let totalSize = 0;
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = join(uploadDir, `chunk_${i}`);
      if (!existsSync(chunkPath)) {
        throw new Error(`分片 ${i} 缺失`);
      }
      totalSize += statSync(chunkPath).size;
    }

    // 流式合并分片文件 - 使用管道避免内存爆炸
    const mergedPath = join(TEMP_DIR, `${uploadId}_merged`);
    
    // 使用 shell cat 命令高效合并（比 Node.js readFileSync 快且省内存）
    try {
      // 构建分片文件列表并排序
      const chunkFiles: string[] = [];
      for (let i = 0; i < totalChunks; i++) {
        const chunkPath = join(uploadDir, `chunk_${i}`);
        if (!existsSync(chunkPath)) {
          throw new Error(`分片 ${i} 缺失`);
        }
        chunkFiles.push(chunkPath);
      }
      
      // 使用 cat 命令高效合并（零拷贝，不占用额外内存）
      execSync(`cat ${chunkFiles.join('')} > "${mergedPath}"`, { maxBuffer: 1024 * 1024 });
    } catch {
      // fallback: 如果 cat 失败，使用 Node.js 流式方式
      const writeStream = createWriteStream(mergedPath);
      
      for (let i = 0; i < totalChunks; i++) {
        const chunkPath = join(uploadDir, `chunk_${i}`);
        await new Promise<void>((resolve, reject) => {
          const readStream = createReadStream(chunkPath);
          readStream.pipe(writeStream, { end: false });
          readStream.on('end', resolve);
          readStream.on('error', reject);
        });
      }
      
      await new Promise<void>((resolve, reject) => {
        writeStream.end(() => resolve());
        writeStream.on('error', reject);
      });
    }

    // 使用流式上传到 S3
    const fileReadStream = createReadStream(mergedPath);
    const fileKey = await storage.streamUploadFile({
      stream: fileReadStream,
      fileName: key,
      contentType: 'application/octet-stream',
    });
    
    // 清理合并文件
    if (existsSync(mergedPath)) {
      unlinkSync(mergedPath);
    }
    
    // 清理临时分片
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = join(uploadDir, `chunk_${i}`);
      if (existsSync(chunkPath)) {
        unlinkSync(chunkPath);
      }
    }
    if (existsSync(uploadDir)) {
      rmdirSync(uploadDir);
    }
    
    // 保存文件元数据（包含文件所有者信息）
    const uploadTime = new Date().toISOString();
    await saveFileMeta(storage, fileKey, {
      name: originalName,
      size: totalSize,
      type: 'application/octet-stream',
      uploadTime,
      ownerId: currentUser?.id,
    });
    
    // 生成下载 URL
    const fileUrl = await storage.generatePresignedUrl({
      key: fileKey,
      expireTime: 86400 * 365,
    });
    
    return NextResponse.json({
      success: true,
      file: {
        id: fileKey,
        name: originalName,
        size: totalSize,
        type: 'application/octet-stream',
        url: fileUrl,
      },
    });
  } catch (error) {
    console.error('合并分片失败:', error);
    // 清理临时文件
    const mergedPath = join(TEMP_DIR, `${uploadId}_merged`);
    if (existsSync(mergedPath)) {
      unlinkSync(mergedPath);
    }
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = join(uploadDir, `chunk_${i}`);
      if (existsSync(chunkPath)) {
        unlinkSync(chunkPath);
      }
    }
    if (existsSync(uploadDir)) {
      rmdirSync(uploadDir);
    }
    throw error;
  }
}

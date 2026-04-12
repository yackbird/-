import { NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { writeFileSync, appendFileSync, unlinkSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

// 使用 Node.js runtime 以获得更大的请求体限制
export const runtime = 'nodejs';

// 增加执行时间到 5 分钟
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const BUCKET_NAME = process.env.COZE_BUCKET_NAME || '';
const ENDPOINT_URL = process.env.COZE_BUCKET_ENDPOINT_URL || '';

// 文件大小限制 (10GB)
const MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024;
// 分片大小 (50MB)
const CHUNK_SIZE = 50 * 1024 * 1024;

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

// 将 Web ReadableStream 转换为 Node.js Readable stream
function webStreamToNodeStream(webStream: ReadableStream<Uint8Array>): Readable {
  const reader = webStream.getReader();
  const nodeStream = new Readable({
    async read() {
      try {
        const { done, value } = await reader.read();
        if (done) {
          this.push(null);
        } else {
          this.push(Buffer.from(value));
        }
      } catch (error) {
        this.destroy(error as Error);
      }
    },
  });
  return nodeStream;
}

// 初始化分片上传
export async function POST(request: Request) {
  try {
    // 检查存储配置
    if (!BUCKET_NAME || !ENDPOINT_URL) {
      return NextResponse.json({ 
        error: '存储服务未配置，请在生产环境中配置对象存储' 
      }, { status: 500 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const chunkIndex = formData.get('chunkIndex') as string | null;
    const totalChunks = formData.get('totalChunks') as string | null;
    const uploadId = formData.get('uploadId') as string | null;
    const originalName = formData.get('originalName') as string | null;
    
    if (!file) {
      return NextResponse.json({ error: '没有文件' }, { status: 400 });
    }
    
    // 如果有分片信息，说明是分片上传
    if (chunkIndex !== null && totalChunks !== null && uploadId) {
      return handleChunkUpload(file, parseInt(chunkIndex), parseInt(totalChunks), uploadId, originalName || file.name);
    }
    
    // 普通上传（文件小于等于分片大小）
    return handleSimpleUpload(file);
  } catch (error) {
    console.error('上传文件失败:', error);
    return NextResponse.json({ error: '上传文件失败' }, { status: 500 });
  }
}

// 处理普通上传
async function handleSimpleUpload(file: File) {
  const storage = new S3Storage({
    endpointUrl: ENDPOINT_URL,
    bucketName: BUCKET_NAME,
  });
  
  // 检查文件大小限制
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: '文件大小超过10GB限制' }, { status: 400 });
  }
  
  // 生成唯一文件名
  const uuid = randomUUID();
  const originalName = file.name;
  const ext = getFileExtension(originalName);
  const baseName = ext ? originalName.substring(0, originalName.lastIndexOf('.')) : originalName;
  const safeName = `${baseName}_${uuid}${ext}`;
  const key = `uploads/${safeName}`;
  
  let fileKey: string;
  
  if (file.size >= CHUNK_SIZE) {
    // 大文件使用流式上传
    const nodeStream = webStreamToNodeStream(file.stream());
    fileKey = await storage.streamUploadFile({
      stream: nodeStream,
      fileName: key,
      contentType: file.type || 'application/octet-stream',
    });
  } else {
    // 小文件直接上传
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    fileKey = await storage.uploadFile({
      fileContent: buffer,
      fileName: key,
      contentType: file.type || 'application/octet-stream',
    });
  }
  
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
async function handleChunkUpload(file: File, chunkIndex: number, totalChunks: number, uploadId: string, originalName: string) {
  const storage = new S3Storage({
    endpointUrl: ENDPOINT_URL,
    bucketName: BUCKET_NAME,
  });
  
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
    return await finalizeChunkedUpload(uploadId, totalChunks, originalName, storage);
  }
  
  // 返回分片接收成功
  return NextResponse.json({
    success: true,
    chunkIndex,
    message: `分片 ${chunkIndex + 1}/${totalChunks} 已接收`,
  });
}

// 完成分片上传
async function finalizeChunkedUpload(uploadId: string, totalChunks: number, originalName: string, storage: S3Storage) {
  const uploadDir = join(TEMP_DIR, uploadId);
  
  try {
    // 生成唯一文件名
    const uuid = randomUUID();
    const ext = getFileExtension(originalName);
    const baseName = ext ? originalName.substring(0, originalName.lastIndexOf('.')) : originalName;
    const safeName = `${baseName}_${uuid}${ext}`;
    const key = `uploads/${safeName}`;
    
    // 使用流式上传合并后的文件
    const chunks: Buffer[] = [];
    let totalSize = 0;
    
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = join(uploadDir, `chunk_${i}`);
      if (!existsSync(chunkPath)) {
        throw new Error(`分片 ${i} 缺失`);
      }
      const chunkData = require('fs').readFileSync(chunkPath);
      chunks.push(chunkData);
      totalSize += chunkData.length;
    }
    
    // 合并所有分片
    const mergedBuffer = Buffer.concat(chunks, totalSize);
    
    // 上传到 S3
    const fileKey = await storage.uploadFile({
      fileContent: mergedBuffer,
      fileName: key,
      contentType: 'application/octet-stream',
    });
    
    // 清理临时文件
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = join(uploadDir, `chunk_${i}`);
      if (existsSync(chunkPath)) {
        unlinkSync(chunkPath);
      }
    }
    if (existsSync(uploadDir)) {
      require('fs').rmdirSync(uploadDir);
    }
    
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
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = join(uploadDir, `chunk_${i}`);
      if (existsSync(chunkPath)) {
        unlinkSync(chunkPath);
      }
    }
    if (existsSync(uploadDir)) {
      require('fs').rmdirSync(uploadDir);
    }
    throw error;
  }
}

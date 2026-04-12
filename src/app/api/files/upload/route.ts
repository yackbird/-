import { NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';

const BUCKET_NAME = process.env.COZE_BUCKET_NAME || '';
const ENDPOINT_URL = process.env.COZE_BUCKET_ENDPOINT_URL || '';

// 增加执行时间到 5 分钟
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// 文件大小限制 (10GB)
const MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024;
// 单次上传限制 (500MB)
const SINGLE_UPLOAD_LIMIT = 500 * 1024 * 1024;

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

export async function POST(request: Request) {
  try {
    // 检查存储配置
    if (!BUCKET_NAME || !ENDPOINT_URL) {
      return NextResponse.json({ 
        error: '存储服务未配置，请在生产环境中配置对象存储' 
      }, { status: 500 });
    }

    // 解析 FormData 获取文件
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    
    if (!file) {
      return NextResponse.json({ error: '没有文件' }, { status: 400 });
    }
    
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
    
    // 初始化 S3 存储
    const storage = new S3Storage({
      endpointUrl: ENDPOINT_URL,
      bucketName: BUCKET_NAME,
    });
    
    let fileKey: string;
    
    if (file.size >= SINGLE_UPLOAD_LIMIT) {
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
    
    // 生成下载 URL（1年有效期）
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
  } catch (error) {
    console.error('上传文件失败:', error);
    return NextResponse.json({ error: '上传文件失败' }, { status: 500 });
  }
}

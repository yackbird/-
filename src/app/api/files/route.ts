import { NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';

const BUCKET_NAME = process.env.COZE_BUCKET_NAME || '';
const ENDPOINT_URL = process.env.COZE_BUCKET_ENDPOINT_URL || '';

// 根据 MIME 类型推断文件类型
function getMimeType(fileName: string): string {
  const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
  const mimeTypes: Record<string, string> = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf', '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.txt': 'text/plain', '.csv': 'text/csv',
    '.zip': 'application/zip', '.rar': 'application/x-rar-compressed',
    '.7z': 'application/x-7z-compressed', '.tar': 'application/x-tar', '.gz': 'application/gzip',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac',
    '.mp4': 'video/mp4', '.avi': 'video/x-msvideo', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska',
    '.json': 'application/json', '.xml': 'text/xml',
    '.js': 'text/javascript', '.ts': 'text/typescript',
    '.html': 'text/html', '.css': 'text/css',
    '.exe': 'application/x-msdownload', '.dmg': 'application/x-apple-diskimage',
    '.bin': 'application/octet-stream',
  };
  return mimeTypes[ext] || 'application/octet-stream';
}

// 从 S3 key 中尝试还原原始文件名
function guessOriginalName(s3Key: string): string {
  const fileName = s3Key.replace('uploads/', '');
  const lastDot = fileName.lastIndexOf('.');
  const ext = lastDot > 0 ? fileName.substring(lastDot) : '';
  const basePart = lastDot > 0 ? fileName.substring(0, lastDot) : fileName;
  const parts = basePart.split('_');
  if (parts.length >= 3) {
    return parts.slice(0, -2).join('_') + ext;
  }
  if (parts.length === 2) {
    return parts.slice(0, -1).join('_') + ext;
  }
  return fileName;
}

// 后台为孤儿文件补建元数据（读取文件获取真实大小）
async function backfillMeta(storage: S3Storage, fileKey: string): Promise<void> {
  try {
    const name = guessOriginalName(fileKey);
    const mimeType = getMimeType(name);
    
    let size = 0;
    try {
      const buffer = await storage.readFile({ fileKey: fileKey });
      size = buffer.length;
    } catch {
      // 读取失败
    }

    const meta = {
      name,
      size,
      type: mimeType,
      uploadTime: new Date().toISOString(),
      fileKey,
    };

    const metaFileName = `meta/${fileKey.replace(/\//g, '__')}.meta.json`;
    const metaBuffer = Buffer.from(JSON.stringify(meta), 'utf-8');
    await storage.uploadFile({
      fileContent: metaBuffer,
      fileName: metaFileName,
      contentType: 'application/json',
    });
  } catch {
    // 补建失败不影响列表返回
  }
}

export async function GET() {
  try {
    if (!BUCKET_NAME || !ENDPOINT_URL) {
      return NextResponse.json({ files: [] });
    }

    const storage = new S3Storage({
      endpointUrl: ENDPOINT_URL,
      bucketName: BUCKET_NAME,
    });

    // 1. 列出所有 uploads/ 文件
    const uploadsResult = await storage.listFiles({
      prefix: 'uploads/',
      maxKeys: 1000,
    });

    // 2. 列出所有 meta/ 文件并读取内容
    const metaResult = await storage.listFiles({
      prefix: 'meta/',
      maxKeys: 1000,
    });

    const metaMap = new Map<string, { name: string; size: number; type: string; uploadTime: string; ownerId?: string; ownerName?: string }>();
    
    await Promise.all(
      metaResult.keys.map(async (metaKey) => {
        try {
          const metaBuffer = await storage.readFile({ fileKey: metaKey });
          const meta = JSON.parse(metaBuffer.toString('utf-8'));
          if (meta.fileKey) {
            metaMap.set(meta.fileKey, {
              name: meta.name,
              size: meta.size,
              type: meta.type,
              uploadTime: meta.uploadTime,
              ownerId: meta.ownerId,
              ownerName: meta.ownerName,
            });
          }
        } catch {
          // 忽略
        }
      })
    );

    // 3. 构建文件列表
    const fileList = [];
    const orphanKeys: string[] = [];

    for (const key of uploadsResult.keys) {
      const meta = metaMap.get(key);
      
      if (meta) {
        const fileUrl = await storage.generatePresignedUrl({
          key: key,
          expireTime: 86400,
        });
        fileList.push({
          id: key,
          name: meta.name,
          size: meta.size,
          type: meta.type,
          uploadTime: meta.uploadTime,
          url: fileUrl,
          ownerId: meta.ownerId,
          ownerName: meta.ownerName,
        });
      } else {
        orphanKeys.push(key);
        const name = guessOriginalName(key);
        const fileUrl = await storage.generatePresignedUrl({
          key: key,
          expireTime: 86400,
        });
        fileList.push({
          id: key,
          name,
          size: 0,
          type: getMimeType(name),
          uploadTime: new Date().toISOString(),
          url: fileUrl,
        });
      }
    }

    // 按上传时间倒序排列
    fileList.sort((a, b) => new Date(b.uploadTime).getTime() - new Date(a.uploadTime).getTime());

    // 后台逐个为孤儿文件补建 meta（每次只补一个，避免大量并发下载）
    if (orphanKeys.length > 0) {
      const backfillOne = async () => {
        for (const key of orphanKeys) {
          await backfillMeta(storage, key);
        }
      };
      backfillOne().catch(() => {});
    }

    // 存储配额：3GB
    const STORAGE_QUOTA_BYTES = 3 * 1024 * 1024 * 1024; // 3GB
    const usedSize = fileList.reduce((sum, f) => sum + (f.size > 0 ? f.size : 0), 0);

    return NextResponse.json({
      files: fileList,
      storage: {
        total: STORAGE_QUOTA_BYTES,
        used: usedSize,
        quota: '3GB',
      },
    });
  } catch (error) {
    console.error('获取文件列表失败:', error);
    return NextResponse.json({ files: [] });
  }
}

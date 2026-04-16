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
// key 格式: uploads/originalName_uuid_randomHex.ext → originalName.ext
function guessOriginalName(s3Key: string): string {
  const fileName = s3Key.replace('uploads/', '');
  const lastDot = fileName.lastIndexOf('.');
  const ext = lastDot > 0 ? fileName.substring(lastDot) : '';
  const basePart = lastDot > 0 ? fileName.substring(0, lastDot) : fileName;

  // 格式: name_uuid_hex 或 name_hex（SDK 添加的后缀）
  const parts = basePart.split('_');
  if (parts.length >= 3) {
    const originalParts = parts.slice(0, -2);
    return originalParts.join('_') + ext;
  }
  if (parts.length === 2) {
    const originalParts = parts.slice(0, -1);
    return originalParts.join('_') + ext;
  }
  return fileName;
}

// 为孤儿文件补建元数据（不读取文件内容，从文件名推断信息）
async function backfillMeta(storage: S3Storage, fileKey: string): Promise<void> {
  try {
    const name = guessOriginalName(fileKey);
    const mimeType = getMimeType(name);
    
    const meta = {
      name,
      size: -1,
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

    // 2. 列出所有 meta/ 文件，构建 fileKey → metaKey 映射
    const metaResult = await storage.listFiles({
      prefix: 'meta/',
      maxKeys: 1000,
    });

    // 用文件名中包含的 fileKey 编码来快速匹配
    // meta key 格式: meta/uploads_xxx_yyy_zzz.ext.meta_hex.json
    // 需要从 meta key 反推 fileKey，不如直接读取 meta 内容
    // 但为了性能，先只读取 meta 内容来建立映射
    const metaMap = new Map<string, { name: string; size: number; type: string; uploadTime: string }>();
    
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
        // 有 meta 的文件，直接使用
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
        });
      } else {
        // 孤儿文件，先加入列表（用推断信息），稍后异步补建 meta
        orphanKeys.push(key);
        const name = guessOriginalName(key);
        const fileUrl = await storage.generatePresignedUrl({
          key: key,
          expireTime: 86400,
        });
        fileList.push({
          id: key,
          name: name,
          size: -1,
          type: getMimeType(name),
          uploadTime: new Date().toISOString(),
          url: fileUrl,
        });
      }
    }

    // 按上传时间倒序排列
    fileList.sort((a, b) => new Date(b.uploadTime).getTime() - new Date(a.uploadTime).getTime());

    // 异步补建 meta（不阻塞响应）
    if (orphanKeys.length > 0) {
      // 使用 waitUntil 模式：在后台补建 meta，不延迟响应
      const backfillPromise = Promise.all(
        orphanKeys.map(key => backfillMeta(storage, key))
      );
      // 不 await，让它在后台执行
      backfillPromise.catch(() => {});
    }

    return NextResponse.json({ files: fileList });
  } catch (error) {
    console.error('获取文件列表失败:', error);
    return NextResponse.json({ files: [] });
  }
}

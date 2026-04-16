import { NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';
import { getUserFromRequest, canDeleteFile } from '@/lib/auth-utils';

const BUCKET_NAME = process.env.COZE_BUCKET_NAME || '';
const ENDPOINT_URL = process.env.COZE_BUCKET_ENDPOINT_URL || '';

// 下载文件（后端代理，避免 CORS 和跨域 download 属性问题）
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string[] }> }
) {
  try {
    const idParts = (await params).id;
    const id = idParts.join('/');

    if (!BUCKET_NAME || !ENDPOINT_URL) {
      return NextResponse.json({ error: '存储服务未配置' }, { status: 500 });
    }

    const storage = new S3Storage({
      endpointUrl: ENDPOINT_URL,
      bucketName: BUCKET_NAME,
    });

    // 读取元数据获取原始文件名
    let fileName = id.split('/').pop() || 'download';
    try {
      const normalizedId = id.replace(/\//g, '_');
      const metaResult = await storage.listFiles({ prefix: 'meta/', maxKeys: 1000 });
      const candidateMetaKeys = metaResult.keys.filter((k: string) => k.includes(normalizedId));
      for (const metaKey of candidateMetaKeys) {
        try {
          const metaBuffer = await storage.readFile({ fileKey: metaKey });
          const meta = JSON.parse(metaBuffer.toString('utf-8'));
          if (meta.fileKey === id && meta.name) {
            fileName = meta.name;
            break;
          }
        } catch {
          // 忽略
        }
      }
    } catch {
      // 忽略
    }

    // 从 S3 读取文件内容
    const buffer = await storage.readFile({ fileKey: id });

    // 根据扩展名推断 MIME 类型
    const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
      '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
      '.pdf': 'application/pdf', '.zip': 'application/zip',
      '.txt': 'text/plain', '.csv': 'text/csv', '.json': 'application/json',
      '.mp3': 'audio/mpeg', '.mp4': 'video/mp4',
    };
    const contentType = mimeTypes[ext] || 'application/octet-stream';

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        'Content-Length': buffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('下载文件失败:', error);
    return NextResponse.json({ error: '下载文件失败' }, { status: 500 });
  }
}

// 删除文件（带权限控制：管理员可删所有文件，普通用户仅可删自己的文件）
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string[] }> }
) {
  try {
    const idParts = (await params).id;
    const id = idParts.join('/');
    console.log('[DELETE] 收到删除请求, id:', id);

    // 检查存储配置
    if (!BUCKET_NAME || !ENDPOINT_URL) {
      return NextResponse.json({ error: '存储服务未配置' }, { status: 500 });
    }

    // 获取当前用户信息
    const currentUser = getUserFromRequest(request);

    const storage = new S3Storage({
      endpointUrl: ENDPOINT_URL,
      bucketName: BUCKET_NAME,
    });

    // id 就是 S3 的 key（如 uploads/package_uuid_hex.json）
    // 先检查文件是否存在
    let exists = false;
    let fileOwnerId: string | undefined;
    try {
      exists = await storage.fileExists({ fileKey: id });
      console.log('[DELETE] 文件存在检查:', id, '->', exists);
    } catch (checkErr) {
      console.error('[DELETE] 检查文件存在时出错:', checkErr);
    }

    // 如果文件存在，读取元数据获取 ownerId 进行权限校验
    if (exists) {
      try {
        const normalizedId = id.replace(/\//g, '_');
        const metaResult = await storage.listFiles({ prefix: 'meta/', maxKeys: 1000 });
        const candidateMetaKeys = metaResult.keys.filter((k: string) => k.includes(normalizedId));
        for (const metaKey of candidateMetaKeys) {
          try {
            const metaBuffer = await storage.readFile({ fileKey: metaKey });
            const meta = JSON.parse(metaBuffer.toString('utf-8'));
            if (meta.fileKey === id) {
              fileOwnerId = meta.ownerId;
              break;
            }
          } catch {
            // 忽略
          }
        }
      } catch {
        // 忽略元数据读取错误
      }
    }

    // 权限检查
    if (!canDeleteFile(currentUser, fileOwnerId || '')) {
      const reason = !currentUser
        ? '请先登录'
        : currentUser.role !== 'admin'
          ? '你没有权限删除他人的文件'
          : '权限不足';
      console.log(`[DELETE] 权限拒绝: user=${currentUser?.username}, role=${currentUser?.role}, ownerId=${fileOwnerId}`);
      return NextResponse.json({ error: reason }, { status: 403 });
    }
    
    if (!exists) {
      // 文件不存在时也尝试清理元数据，然后返回成功（幂等）
      console.log('[DELETE] 文件不存在，尝试清理元数据');
      try {
        const normalizedId = id.replace(/\//g, '_');
        const metaResult = await storage.listFiles({ prefix: 'meta/', maxKeys: 1000 });
        const candidateMetaKeys = metaResult.keys.filter((k: string) => k.includes(normalizedId));
        for (const metaKey of candidateMetaKeys) {
          try {
            const metaBuffer = await storage.readFile({ fileKey: metaKey });
            const meta = JSON.parse(metaBuffer.toString('utf-8'));
            if (meta.fileKey === id) {
              await storage.deleteFile({ fileKey: metaKey });
              console.log('[DELETE] 清理了孤立元数据:', metaKey);
            }
          } catch {
            // 忽略
          }
        }
      } catch {
        // 忽略
      }
      return NextResponse.json({ success: true, message: '文件已不存在或已删除' });
    }

    // 删除 S3 中的文件
    await storage.deleteFile({ fileKey: id });
    console.log('[DELETE] S3 文件已删除:', id);

    // 同时删除 meta/ 前缀下的元数据文件
    // SDK 会修改 fileName（如 __ → _，后缀变化），需要通过读取内容验证匹配
    try {
      // 将 fileKey 中的 / 替换为 _ 用于初步过滤（SDK 会将 __ 转为 _）
      const normalizedId = id.replace(/\//g, '_');
      const metaResult = await storage.listFiles({ prefix: 'meta/', maxKeys: 1000 });
      const candidateMetaKeys = metaResult.keys.filter(k => k.includes(normalizedId));
      
      for (const metaKey of candidateMetaKeys) {
        try {
          const metaBuffer = await storage.readFile({ fileKey: metaKey });
          const meta = JSON.parse(metaBuffer.toString('utf-8'));
          if (meta.fileKey === id) {
            await storage.deleteFile({ fileKey: metaKey });
          }
        } catch {
          // 忽略读取或解析失败
        }
      }
    } catch {
      // 元数据文件可能不存在，忽略错误
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除文件失败:', error);
    return NextResponse.json({ error: '删除文件失败' }, { status: 500 });
  }
}

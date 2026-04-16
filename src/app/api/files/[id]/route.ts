import { NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';

const BUCKET_NAME = process.env.COZE_BUCKET_NAME || '';
const ENDPOINT_URL = process.env.COZE_BUCKET_ENDPOINT_URL || '';

// 删除文件
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // 检查存储配置
    if (!BUCKET_NAME || !ENDPOINT_URL) {
      return NextResponse.json({ error: '存储服务未配置' }, { status: 500 });
    }

    const storage = new S3Storage({
      endpointUrl: ENDPOINT_URL,
      bucketName: BUCKET_NAME,
    });

    // id 就是 S3 的 key（如 uploads/package_uuid_hex.json）
    // 先检查文件是否存在
    const exists = await storage.fileExists({ fileKey: id });
    
    if (!exists) {
      return NextResponse.json({ error: '文件不存在' }, { status: 404 });
    }

    // 删除 S3 中的文件
    await storage.deleteFile({ fileKey: id });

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

import { NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';

const BUCKET_NAME = process.env.COZE_BUCKET_NAME || '';
const ENDPOINT_URL = process.env.COZE_BUCKET_ENDPOINT_URL || '';

export async function GET() {
  try {
    // 检查存储配置
    if (!BUCKET_NAME || !ENDPOINT_URL) {
      return NextResponse.json({ files: [] });
    }

    const storage = new S3Storage({
      endpointUrl: ENDPOINT_URL,
      bucketName: BUCKET_NAME,
    });

    // 列出 S3 中 meta/ 前缀的所有元数据文件
    const metaResult = await storage.listFiles({
      prefix: 'meta/',
      maxKeys: 1000,
    });

    // 读取所有元数据文件（SDK 可能修改文件名后缀，所以不过滤后缀，直接尝试读取解析）
    const fileList = [];
    
    for (const metaKey of metaResult.keys) {
      try {
        const metaBuffer = await storage.readFile({ fileKey: metaKey });
        const meta = JSON.parse(metaBuffer.toString('utf-8'));
        
        if (!meta.fileKey) continue;
        
        // 生成下载 URL（1天有效期）
        const fileUrl = await storage.generatePresignedUrl({
          key: meta.fileKey,
          expireTime: 86400,
        });

        fileList.push({
          id: meta.fileKey,
          name: meta.name || meta.fileKey.replace('uploads/', ''),
          size: meta.size || 0,
          type: meta.type || 'application/octet-stream',
          uploadTime: meta.uploadTime || new Date().toISOString(),
          url: fileUrl,
        });
      } catch {
        // 忽略非元数据文件或解析失败的文件
      }
    }

    // 同时检查 uploads/ 下没有 meta 的孤儿文件
    const uploadsResult = await storage.listFiles({
      prefix: 'uploads/',
      maxKeys: 1000,
    });
    
    const knownFileKeys = new Set(fileList.map(f => f.id));
    const orphanKeys = uploadsResult.keys.filter(k => !knownFileKeys.has(k));
    
    for (const key of orphanKeys) {
      try {
        const fileName = key.replace('uploads/', '');
        const fileUrl = await storage.generatePresignedUrl({
          key: key,
          expireTime: 86400,
        });
        
        fileList.push({
          id: key,
          name: fileName,
          size: 0,
          type: 'application/octet-stream',
          uploadTime: new Date().toISOString(),
          url: fileUrl,
        });
      } catch {
        // 忽略
      }
    }

    // 按上传时间倒序排列
    fileList.sort((a, b) => new Date(b.uploadTime).getTime() - new Date(a.uploadTime).getTime());

    return NextResponse.json({ files: fileList });
  } catch (error) {
    console.error('获取文件列表失败:', error);
    return NextResponse.json({ files: [] });
  }
}

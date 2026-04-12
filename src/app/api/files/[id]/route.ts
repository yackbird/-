import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

// 删除文件
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // 读取目录中的所有文件
    const files = await fs.readdir(UPLOAD_DIR);
    
    // 查找匹配的文件（支持完整文件名、id_前缀、id.前缀）
    const fileName = files.find(f => f === id || f.startsWith(id + '_') || f.startsWith(id + '.'));
    
    if (!fileName) {
      return NextResponse.json({ error: '文件不存在' }, { status: 404 });
    }
    
    const filePath = path.join(UPLOAD_DIR, fileName);
    
    // 删除文件
    await fs.unlink(filePath);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除文件失败:', error);
    return NextResponse.json({ error: '删除文件失败' }, { status: 500 });
  }
}

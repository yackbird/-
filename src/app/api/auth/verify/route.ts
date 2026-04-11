import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const token = request.headers.get('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    // 解析token（简单实现，实际应使用JWT验证）
    try {
      const payload = JSON.parse(Buffer.from(token, 'base64').toString());
      return NextResponse.json({
        authenticated: true,
        user: {
          id: payload.id,
          username: payload.username,
          role: payload.role,
        },
      });
    } catch {
      return NextResponse.json({ error: '无效的token' }, { status: 401 });
    }
  } catch (error) {
    console.error('验证失败:', error);
    return NextResponse.json({ error: '验证失败' }, { status: 500 });
  }
}

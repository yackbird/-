import { NextResponse } from 'next/server';

// 简单的用户数据（实际项目中应使用数据库）
const USERS = [
  { id: '1', username: 'admin', password: 'admin123', role: 'admin', name: '管理员', avatar: '🎮' },
  { id: '2', username: 'user', password: 'user123', role: 'user', name: '普通用户', avatar: '😊' },
];

// 简单的token生成（实际项目中应使用JWT）
function generateToken(user: typeof USERS[0]): string {
  const payload = JSON.stringify({ id: user.id, username: user.username, role: user.role });
  return Buffer.from(payload).toString('base64');
}

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json({ error: '请输入用户名和密码' }, { status: 400 });
    }

    // 查找用户
    const user = USERS.find(u => u.username === username && u.password === password);

    if (!user) {
      return NextResponse.json({ error: '用户名或密码错误' }, { status: 401 });
    }

    // 生成token
    const token = generateToken(user);

    return NextResponse.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    console.error('登录错误:', error);
    return NextResponse.json({ error: '登录失败' }, { status: 500 });
  }
}

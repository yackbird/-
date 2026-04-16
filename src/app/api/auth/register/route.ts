import { NextResponse } from 'next/server';

// 用户数据存储（内存中，实际项目应使用数据库）
// 预置用户
const USERS = [
  { id: '1', username: 'admin', password: 'admin123', role: 'admin', name: '管理员' },
  { id: '2', username: 'user', password: 'user123', role: 'user', name: '普通用户' },
];

// 注册用户列表（动态新增的用户存这里）
const registeredUsers: Array<{
  id: string;
  username: string;
  password: string;
  role: 'user';
  name: string;
}> = [];

// 简单的token生成（实际项目中应使用JWT）
function generateToken(user: { id: string; username: string; role: string }): string {
  const payload = JSON.stringify({ id: user.id, username: user.username, role: user.role });
  return Buffer.from(payload).toString('base64');
}

// 生成唯一ID
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

export async function POST(request: Request) {
  try {
    const { username, password, confirmPassword, name } = await request.json();

    // 基础校验
    if (!username || !password) {
      return NextResponse.json({ error: '请输入用户名和密码' }, { status: 400 });
    }

    // 用户名格式校验（3-20位，字母数字下划线）
    if (username.length < 3 || username.length > 20) {
      return NextResponse.json({ error: '用户名长度需为3-20位' }, { status: 400 });
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return NextResponse.json({ error: '用户名只能包含字母、数字和下划线' }, { status: 400 });
    }

    // 密码强度校验（6位以上）
    if (password.length < 6) {
      return NextResponse.json({ error: '密码长度至少6位' }, { status: 400 });
    }

    // 确认密码校验
    if (password !== confirmPassword) {
      return NextResponse.json({ error: '两次输入的密码不一致' }, { status: 400 });
    }

    // 检查用户名是否已存在（预置用户 + 已注册用户）
    const allUsers = [...USERS, ...registeredUsers];
    const existingUser = allUsers.find(u => u.username === username);
    if (existingUser) {
      return NextResponse.json({ error: '该用户名已被注册' }, { status: 409 });
    }

    // 创建新用户
    const newUser = {
      id: generateId(),
      username,
      password,
      role: 'user' as const,
      name: name || username,
    };

    // 添加到注册用户列表
    registeredUsers.push(newUser);

    // 生成token并返回登录状态（注册即登录）
    const token = generateToken(newUser);

    console.log(`[注册] 新用户注册成功: ${username} (${newUser.id})`);

    return NextResponse.json({
      success: true,
      message: '注册成功',
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        name: newUser.name,
        role: newUser.role,
      },
    });
  } catch (error) {
    console.error('注册错误:', error);
    return NextResponse.json({ error: '注册失败，请稍后重试' }, { status: 500 });
  }
}

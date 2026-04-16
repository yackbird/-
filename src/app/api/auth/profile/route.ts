import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth-utils';

// 用户数据（与 login 共享，实际应使用数据库）
const USERS = [
  { id: '1', username: 'admin', password: 'admin123', role: 'admin', name: '管理员', avatar: '🎮' },
  { id: '2', username: 'user', password: 'user123', role: 'user', name: '普通用户', avatar: '😊' },
];

export async function PUT(request: Request) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const body = await request.json();
    const { name, avatar } = body as { name?: string; avatar?: string };

    // 至少需要修改一项
    if (!name && !avatar) {
      return NextResponse.json({ error: '请提供要修改的内容' }, { status: 400 });
    }

    // 昵称校验
    if (name !== undefined) {
      if (typeof name !== 'string' || name.length === 0 || name.length > 20) {
        return NextResponse.json({ error: '昵称长度应在 1-20 个字符之间' }, { status: 400 });
      }
    }

    // 头像校验：必须是单个 emoji
    if (avatar !== undefined) {
      if (typeof avatar !== 'string' || !/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})$/u.test(avatar)) {
        return NextResponse.json({ error: '头像必须是有效的表情符号' }, { status: 400 });
      }
    }

    // 查找并更新用户
    const targetUser = USERS.find(u => u.id === user.id);
    if (!targetUser) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    if (name !== undefined) targetUser.name = name;
    if (avatar !== undefined) targetUser.avatar = avatar;

    return NextResponse.json({
      success: true,
      user: {
        id: targetUser.id,
        username: targetUser.username,
        name: targetUser.name,
        role: targetUser.role,
        avatar: targetUser.avatar,
      },
    });
  } catch (error) {
    console.error('更新个人资料错误:', error);
    return NextResponse.json({ error: '更新失败' }, { status: 500 });
  }
}

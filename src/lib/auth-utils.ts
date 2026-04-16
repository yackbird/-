/**
 * 认证工具函数
 * 从请求中提取用户信息（token 解析）
 */

export interface AuthUser {
  id: string;
  username: string;
  role: string;
}

/**
 * 从请求头中解析当前登录用户信息
 * @param request Next.js Request 对象
 * @returns 用户信息，未登录返回 null
 */
export function getUserFromRequest(request: Request): AuthUser | null {
  // 优先从 Authorization header 获取
  const authHeader = request.headers.get('Authorization')?.replace('Bearer ', '');

  // 其次从自定义 header 获取（前端可通过此方式传递）
  const customToken = request.headers.get('X-Auth-Token');

  const token = authHeader || customToken;

  if (!token) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(token, 'base64').toString());
    return {
      id: payload.id,
      username: payload.username,
      role: payload.role || 'user',
    };
  } catch {
    return null;
  }
}

/**
 * 检查用户是否有权限删除指定文件
 * @param user 当前用户
 * @param ownerId 文件所有者 ID
 * @returns 是否有权限
 */
export function canDeleteFile(user: AuthUser | null, ownerId: string): boolean {
  if (!user) return false;

  // 管理员可以删除任何文件
  if (user.role === 'admin') return true;

  // 普通用户只能删除自己的文件
  return user.id === ownerId;
}

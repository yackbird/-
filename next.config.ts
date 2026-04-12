import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // outputFileTracingRoot: path.resolve(__dirname, '../../'),  // Uncomment and add 'import path from "path"' if needed
  /* config options here */
  allowedDevOrigins: ['*.dev.coze.site'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*',
        pathname: '/**',
      },
    ],
  },
  // API 路由配置
  api: {
    // 增加请求体大小限制，支持大文件上传 (10GB)
    bodyParser: {
      sizeLimit: '10gb',
    },
  },
};

export default nextConfig;

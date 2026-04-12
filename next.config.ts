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
  // 支持大文件上传
  serverExternalPackages: ['coze-coding-dev-sdk'],
  // 增加请求体大小限制到 10GB
  experimental: {
    serverActions: {
      bodySizeLimit: '10gb',
    },
  },
};

export default nextConfig;

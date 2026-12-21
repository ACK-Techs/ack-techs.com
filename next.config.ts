import type { NextConfig } from 'next';

const devApi = process.env.NODE_ENV === 'development' && process.env.WORKSHOP_DEV_API_URL;

const nextConfig: NextConfig = {
  output: devApi ? undefined : 'export',
  ...(devApi && {
    async rewrites() {
      return [{
        source: '/atolye/api/:path*',
        destination: new URL('/atolye/api/:path*', devApi).href,
      }];
    },
  }),
  trailingSlash: true,
};

export default nextConfig;

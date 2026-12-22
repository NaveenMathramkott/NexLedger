import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@nexledger/shared'],
  reactStrictMode: true,
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
  },
};

export default nextConfig;

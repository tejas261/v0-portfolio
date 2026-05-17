/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  output: "standalone",
  outputFileTracingIncludes: {
    "/api/**": ["./.agent/**"],
  },
  experimental: {
    webpackMemoryOptimizations: true,
  },
};

export default nextConfig;

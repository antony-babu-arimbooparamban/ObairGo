/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // The browser check runs its own server with a separate build folder and database.
  distDir: process.env.OBAIRGO_DIST_DIR || '.next',
};

export default nextConfig;

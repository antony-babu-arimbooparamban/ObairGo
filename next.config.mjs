/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // The browser check runs its own server with a separate build folder and database.
  distDir: process.env.OBAIRGO_DIST_DIR || '.next',
  // The PDF and DOCX readers and writers load their own files at run time, so Node loads them instead of the bundler.
  serverExternalPackages: ['pdfjs-dist', 'mammoth', 'pdfkit', 'docx'],
};

export default nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingIncludes: {
    '/**': ['./lib/laser/*.svg', './lib/laser/*.json'],
  },
};
export default nextConfig;

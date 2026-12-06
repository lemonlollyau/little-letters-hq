/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingIncludes: {
    '/**': ['./lib/laser/*.svg', './lib/laser/*.json', './AGENTS.md', './README.md', './docs/*.md'],
  },
};
export default nextConfig;

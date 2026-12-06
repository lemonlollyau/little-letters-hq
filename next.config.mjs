/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingIncludes: {
    '/**': ['./lib/laser/*.svg', './lib/laser/*.json', './lib/laser/glyphs/*.json', './public/brand/crest.svg', './AGENTS.md', './README.md', './docs/*.md'],
  },
};
export default nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingIncludes: {
    '/**': ['./lib/laser/*.svg', './lib/laser/*.json', './lib/laser/glyphs/*.json', './public/brand/crest.svg', './public/brand/logo.png', './public/brand/certificate-scene.jpg', './public/fonts/*.ttf', './AGENTS.md', './README.md', './docs/*.md'],
  },
};
export default nextConfig;

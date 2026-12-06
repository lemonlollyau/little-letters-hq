import { readFileSync } from 'node:fs';
import path from 'node:path';
import Link from 'next/link';
import { markdown } from '@/lib/md';

const FILES: Record<string, string> = {
  'AGENTS.md': 'Guide for AI agents (business rules, API, adding a month)',
  'docs/grok-bot.md': 'Pip (Grok bot): how to use HQ',
  'docs/klaviyo-setup.md': 'Klaviyo: “on its way” emails',
  'README.md': 'Setup and monthly routine',
};

export default async function Docs({ searchParams }: { searchParams: Promise<{ file?: string }> }) {
  const sp = await searchParams;
  const file = sp.file && FILES[sp.file] ? sp.file : 'AGENTS.md';
  let text = '';
  try { text = readFileSync(path.join(process.cwd(), file), 'utf8'); } catch { text = `# ${file}\n\nCouldn't read this file on the server.`; }
  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        {Object.entries(FILES).map(([f, label]) => <Link key={f} href={`/docs?file=${encodeURIComponent(f)}`} className={`btn small ${f === file ? '' : 'light'}`}>{label}</Link>)}
        <a className="btn small light" href="/api/v1/openapi.json" target="_blank">API description (OpenAPI)</a>
      </div>
      <div className="panel md" dangerouslySetInnerHTML={{ __html: markdown(text) }} />
    </>
  );
}

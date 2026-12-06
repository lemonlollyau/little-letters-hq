import { headers } from 'next/headers';
import { dbKind } from '@/lib/db';
import { PRODUCT_RULES } from '@/lib/products';
import KlaviyoTest from '@/components/KlaviyoTest';

const has = (k: string) => !!process.env[k];

export default async function Settings() {
  const h = await headers();
  const base = process.env.PUBLIC_BASE_URL || `https://${h.get('host')}`;
  const checks = [
    { k: 'Database', ok: !dbKind().startsWith('Local'), v: dbKind(), fix: 'Vercel › Storage › Create Database › Neon, connected to this project (fills DATABASE_URL).' },
    { k: 'Sign-in password', ok: has('ADMIN_PASSWORD') && has('SESSION_SECRET'), v: has('ADMIN_PASSWORD') ? 'set' : 'missing', fix: 'Set ADMIN_PASSWORD and SESSION_SECRET.' },
    { k: 'Agent API key', ok: has('AGENT_API_KEY'), v: has('AGENT_API_KEY') ? 'set' : 'missing', fix: 'Set AGENT_API_KEY (a long random string) and give it to the Grok bot.' },
    { k: 'Shopify webhook', ok: has('SHOPIFY_WEBHOOK_SECRET'), v: has('SHOPIFY_WEBHOOK_SECRET') ? 'secret set' : 'missing', fix: `Shopify › Settings › Notifications › Webhooks › Create webhook: Event "Order payment", JSON, URL ${base}/api/webhooks/shopify. Copy the signing key into SHOPIFY_WEBHOOK_SECRET.` },
    { k: 'Klaviyo (LLC account)', ok: has('KLAVIYO_PRIVATE_KEY'), v: has('KLAVIYO_PRIVATE_KEY') ? 'key set' : 'missing: posted emails are skipped', fix: 'Klaviyo › Settings › API keys › Create private key (Events: write, Profiles: write) into KLAVIYO_PRIVATE_KEY. Then build the "Pack Posted" flow (docs/klaviyo-setup.md).' },
  ];
  return (
    <>
      <h1>Setup &amp; API</h1>
      <table><thead><tr><th>Piece</th><th>Status</th><th>How to fix</th></tr></thead><tbody>
        {checks.map((c) => <tr key={c.k}><td>{c.k}</td><td>{c.ok ? <span className="pill active">ok</span> : <span className="pill warn">to do</span>} <span className="small muted">{c.v}</span></td><td className="small">{c.ok ? '' : c.fix}</td></tr>)}
      </tbody></table>

      <h2>Klaviyo test</h2>
      <div className="panel"><KlaviyoTest /></div>

      <h2>For AI agents</h2>
      <div className="panel">
        <p>Agents use the same actions as this screen, through the API. Send <code>Authorization: Bearer &lt;AGENT_API_KEY&gt;</code> and <code>X-Actor: grok-bot</code> (or the agent’s name).</p>
        <ul>
          <li>API description (OpenAPI): <a href="/api/v1/openapi.json" target="_blank">{base}/api/v1/openapi.json</a></li>
          <li>Business rules and how-tos: <code>AGENTS.md</code> in the GitHub repo</li>
          <li>Grok bot, after it collects the child’s details: <code>POST {base}/api/v1/orders/&lt;order number&gt;/explorer</code></li>
        </ul>
        <pre className="small" style={{ whiteSpace: 'pre-wrap', background: '#f3ecdf', padding: 12, borderRadius: 8 }}>{`curl -X POST ${base}/api/v1/orders/1042/explorer \\
  -H "Authorization: Bearer $AGENT_API_KEY" -H "X-Actor: grok-bot" -H "content-type: application/json" \\
  -d '{"explorer":{"first_name":"Charlie","age":7},"start_date":"2027-01-01","is_gift":true,"gift_from":"Nana and Pop",
       "ship_to":{"name":"Charlie Smith","address1":"12 Shell St","suburb":"Glenelg","state":"SA","postcode":"5045"}}'`}</pre>
      </div>

      <h2>Shopify products HQ recognises</h2>
      <table><thead><tr><th>Plan</th><th>Matches line items titled</th><th>Series</th><th>Packs</th></tr></thead><tbody>
        {PRODUCT_RULES.map((r) => <tr key={r.key}><td>{r.label}<div className="small muted">{r.key}</div></td><td><code>{String(r.match)}</code></td><td>{r.series}</td><td>{r.packs ?? '—'}{r.renews ? ' (renewals add)' : ''}</td></tr>)}
      </tbody></table>
    </>
  );
}

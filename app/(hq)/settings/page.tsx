import { headers } from 'next/headers';
import { dbKind } from '@/lib/db';
import { PRODUCT_RULES } from '@/lib/products';
import { syncStatus } from '@/lib/crm';
import { getCalendar } from '@/lib/settings';
import { fmtDate } from '@/components/ui';
import KlaviyoTest from '@/components/KlaviyoTest';
import CutoffsEditor from '@/components/CutoffsEditor';
import ApiButton from '@/components/ApiButton';

const has = (k: string) => !!process.env[k];

export default async function Settings() {
  const h = await headers();
  const base = process.env.PUBLIC_BASE_URL || `https://${h.get('host')}`;
  const [sync, cal] = (await Promise.all([syncStatus(), getCalendar()])) as [any, Awaited<ReturnType<typeof getCalendar>>];
  const hookOk = has('SHOPIFY_WEBHOOK_SECRET') && !!sync.last_webhook_ok && (!sync.last_webhook_error || String(sync.last_webhook_ok.received_at) > String(sync.last_webhook_error.received_at));
  const checks = [
    { k: 'Database', ok: !dbKind().startsWith('Local'), v: dbKind(), fix: 'Vercel › Storage › Create Database › Neon, connected to this project (fills DATABASE_URL).' },
    { k: 'Sign-in password', ok: has('ADMIN_PASSWORD') && has('SESSION_SECRET'), v: has('ADMIN_PASSWORD') ? 'set' : 'missing', fix: 'Set ADMIN_PASSWORD and SESSION_SECRET.' },
    { k: 'Agent API key', ok: has('AGENT_API_KEY'), v: has('AGENT_API_KEY') ? 'set' : 'missing', fix: 'Set AGENT_API_KEY (a long random string) and give it to Pip.' },
    { k: 'Shopify webhook', ok: hookOk, v: !has('SHOPIFY_WEBHOOK_SECRET') ? 'secret missing' : sync.last_webhook_ok ? `last OK ${fmtDate(sync.last_webhook_ok.received_at, true)}` : 'secret set, no call received yet', fix: has('SHOPIFY_WEBHOOK_SECRET') ? 'In Shopify › Settings › Notifications › Webhooks, use "Send test" on the Order payment webhook. It flips to ok when HQ receives it.' : `Shopify › Settings › Notifications › Webhooks: copy the signing secret into SHOPIFY_WEBHOOK_SECRET in Vercel and redeploy. Webhook URL: ${base}/api/webhooks/shopify` },
    { k: 'Klaviyo (LLC account)', ok: has('KLAVIYO_PRIVATE_KEY'), v: has('KLAVIYO_PRIVATE_KEY') ? 'key set' : 'missing: posted emails are skipped', fix: 'Klaviyo › Settings › API keys › Create private key (Events: write, Profiles: write) into KLAVIYO_PRIVATE_KEY. Then build the "Pack Posted" flow (Docs › Klaviyo).' },
  ];
  return (
    <>
      <h1>Setup &amp; API</h1>
      <table><thead><tr><th>Piece</th><th>Status</th><th>How to fix</th></tr></thead><tbody>
        {checks.map((c) => <tr key={c.k}><td>{c.k}</td><td>{c.ok ? <span className="pill active">ok</span> : <span className="pill warn">to do</span>} <span className="small muted">{c.v}</span></td><td className="small">{c.ok ? '' : c.fix}</td></tr>)}
      </tbody></table>

      <h2>Shopify sync</h2>
      <div className="panel small">
        <div>{sync.orders} orders in HQ, {sync.with_shopify_id} with a Shopify id. {sync.customers_missing_shopify_id} customer(s) without a Shopify customer id (the webhook fills these).</div>
        {sync.last_webhook_error && <div className="err">Last webhook error {fmtDate(sync.last_webhook_error.received_at, true)} ({sync.last_webhook_error.topic}): {sync.last_webhook_error.message}</div>}
        {sync.orders_missing_shopify_id.length > 0 && <div>Orders without a Shopify id: {sync.orders_missing_shopify_id.map((o: any) => o.order_number).join(', ')}</div>}
        {sync.duplicate_shopify_ids.length > 0 && <div className="err">Duplicate Shopify ids: {sync.duplicate_shopify_ids.map((d: any) => `${d.shopify_order_id} ×${d.n}`).join(', ')}</div>}
        {sync.recent_webhooks.length > 0 && (
          <table style={{ marginTop: 8 }}><thead><tr><th>When</th><th>Topic</th><th>Result</th></tr></thead><tbody>
            {sync.recent_webhooks.map((w: any, i: number) => <tr key={i}><td>{fmtDate(w.received_at, true)}</td><td>{w.topic}</td><td><span className={`pill ${w.status === 'error' ? 'warn' : w.status === 'ok' ? 'active' : ''}`}>{w.status}</span> {w.message}</td></tr>)}
          </tbody></table>
        )}
        <p className="muted">Webhooks HQ understands: Order payment (new orders), Order cancellation, Refund create, Order update. Each goes to <code>{base}/api/webhooks/shopify</code> as JSON.</p>
        <ApiButton url="/api/v1/maintenance/backfill" label="Re-read order answers into plans" className="btn small light" done="Done" confirm="Fill any empty child names, start dates, age bands and gift details from the Shopify order answers? Nothing already filled in is overwritten." />
      </div>

      <h2>Posting calendar (cut-offs)</h2>
      <div className="panel"><p className="small muted">Used for the cut-off flags on Print &amp; post and the banner on Today. Update it each year from Australia Post’s Christmas dates.</p><CutoffsEditor calendar={cal} /></div>

      <h2>Klaviyo test</h2>
      <div className="panel"><KlaviyoTest /></div>

      <h2>For AI agents (Pip)</h2>
      <div className="panel">
        <p>Agents use the same actions as these screens, through the API. Send <code>Authorization: Bearer &lt;AGENT_API_KEY&gt;</code> and <code>X-Actor: grok-bot</code>.</p>
        <ul>
          <li><a href="/docs">Docs</a>: the agent guide, Pip’s routine and the Klaviyo setup, readable here</li>
          <li>API description (OpenAPI): <a href="/api/v1/openapi.json" target="_blank">{base}/api/v1/openapi.json</a></li>
        </ul>
      </div>

      <h2>Backups</h2>
      <div className="panel row">
        {['customers', 'plans', 'shipments', 'communications', 'questions'].map((n) => <a key={n} className="btn small light" href={`/api/v1/exports/${n}.csv`}>{n}.csv</a>)}
      </div>

      <h2>Shopify products HQ recognises</h2>
      <table><thead><tr><th>Plan</th><th>Matches line items titled</th><th>Series</th><th>Packs</th></tr></thead><tbody>
        {PRODUCT_RULES.map((r) => <tr key={r.key}><td>{r.label}<div className="small muted">{r.key}</div></td><td><code>{String(r.match)}</code></td><td>{r.series}</td><td>{r.packs ?? '—'}{r.renews ? ' (renewals add)' : ''}</td></tr>)}
      </tbody></table>
    </>
  );
}

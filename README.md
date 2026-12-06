# Little Letters HQ

The back office for Little Letters Club: Shopify orders in, children's details in, monthly print runs out, purchaser emails when each envelope is posted.

- **HQ screens**: Today · Print & post · Needs details · Orders · Customers · Plans · Pack library · Setup & API
- **For AI agents**: read [`AGENTS.md`](AGENTS.md). The API is described at `/api/v1/openapi.json`.
- **Grok bot**: [`docs/grok-bot.md`](docs/grok-bot.md)
- **Klaviyo emails**: [`docs/klaviyo-setup.md`](docs/klaviyo-setup.md)

## One-time setup (about 20 minutes)

### 1. Vercel project
1. In Vercel, go to **Add New… › Project › Import** and choose `lemonlollyau/little-letters-hq`. Next.js is detected automatically, so leave the build settings as they are.
2. Before the first deploy, open **Environment Variables** and add:
   - `ADMIN_PASSWORD`: the password you'll type to sign in.
   - `SESSION_SECRET`: 40+ random characters.
   - `AGENT_API_KEY`: 40+ random characters. You'll give this to the Grok bot.
   - `PUBLIC_BASE_URL`: the site address, e.g. `https://little-letters-hq.vercel.app` (update it later if you add a domain).
   - Optional: `RETURN_ADDRESS_LINE1` / `RETURN_ADDRESS_LINE2`. They default to PO Box 382, Brighton SA 5048.
3. Click **Deploy**.

### 2. Database
In the Vercel project, go to **Storage › Create Database › Neon (Postgres)**. Pick the free plan and the Sydney region, and connect it to this project. This adds `DATABASE_URL` automatically. Then **Redeploy**. The tables create themselves on the first visit.

### 3. Shopify webhook (Little Letters Club store)
1. In the Shopify admin, go to **Settings › Notifications › Webhooks › Create webhook**:
   - Event: **Order payment**
   - Format: **JSON**
   - URL: `https://<your HQ address>/api/webhooks/shopify`
2. Under the webhooks list, Shopify shows "Your webhooks will be signed with **…**". Copy that value into Vercel as `SHOPIFY_WEBHOOK_SECRET`, then redeploy.
3. Click **Send test notification**. It won't create anything (it's a fake order), but **Today › Recent activity** will show whether it arrived.
4. Orders placed before the webhook existed: go to **Shopify › Orders › Export › Plain CSV**, then **HQ › Orders › Import**.

### 4. Klaviyo
Follow [`docs/klaviyo-setup.md`](docs/klaviyo-setup.md): add a private key to `KLAVIYO_PRIVATE_KEY` and build the **Pack Posted** flow. Until the key is set, posting still works but no emails are sent, and HQ shows "skipped" next to each envelope.

### 5. Grok bot
Give it `AGENT_API_KEY` and the instructions in [`docs/grok-bot.md`](docs/grok-bot.md).

**HQ › Setup & API** shows a tick for each step once it's done.

## Each month

1. **Today** shows what's due and who is still missing details.
2. **Print & post › Create print run** picks up everything due by the date you choose.
3. On the run page, open each print item and print it: 100% scale, no margins, background graphics on. Download the laser files if the pack has any. Pack each envelope using the pick list.
4. Tick the envelopes as posted. Each purchaser gets an "on its way" email from Klaviyo.

## Development

```bash
npm install
cp .env.example .env.local     # set ADMIN_PASSWORD, SESSION_SECRET, AGENT_API_KEY, SHOPIFY_WEBHOOK_SECRET
npm run dev                    # http://localhost:3000. With no DATABASE_URL it uses a local database in ./.data
BASE=http://localhost:3000 AGENT_API_KEY=… SHOPIFY_WEBHOOK_SECRET=… npm run smoke
```

Built with Next.js 15 on Vercel, Postgres on Neon (PGlite locally). No other services.

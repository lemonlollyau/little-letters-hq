# Little Letters HQ: guide for AI agents

This is the back office for **Little Letters Club** (littlelettersclub.com.au), a screen-free story subscription by post for children aged 6–10. Children receive personalised letters from **Pip the Postbunny** and journal pages from **Professor Theodore Finch** as they follow the trail of the **Lost Explorer Society**. Indy Gad runs it from Adelaide and makes every pack in-house (printer, Cricut, xTool M2 laser).

HQ is the CRM. It does seven jobs:

1. **Takes in orders** from Shopify and turns each one into a purchaser, a child and one or more plans. Orders arrive by webhook, by pasting orders.json, or from a CSV export as a backup. Since 10 Dec 2026 the shop sells first: the purchaser gives the child's details after checkout on the explorer form (see below), which writes straight into HQ. Product-page answers (child's name, age band, start date, gift from and gift message), still used by the Reviewer Pack, are read automatically.
2. **Keeps the purchaser email log.** Pip, the Grok bot, logs every email in and out (`communications`) and feeds new facts into the customer and plan.
3. **Holds the drafts queue.** Pip's drafts wait for Indy's yes. HQ records the decision but never sends email.
4. **Keeps the Needs Indy list.** Open questions and blockers live in one place (`questions`).
5. **Schedules envelopes.** Every plan gets a list of envelopes with due dates, worked out from that child's own start date.
6. **Generates print files.** A print run turns everything due into print-ready sheets, a pick list and laser files. The queue is flagged against the posting calendar's cut-offs.
7. **Records posting and certificates.** Marking an envelope posted sends a Klaviyo event that emails the purchaser. Certificate and voice files live on their plan, with a real sent state.

Everything Indy can do in the HQ screens, an agent can do through the API.

## Using the API

- Base URL: the Vercel deployment, `PUBLIC_BASE_URL`.
- Auth: `Authorization: Bearer <AGENT_API_KEY>`. Also send `X-Actor: <your-name>`, e.g. `grok-bot` or `claude`, so the activity log shows who did what.
- Full description: `GET /api/v1/openapi.json`.
- Errors come back as `{ "error": "message" }` with a 4xx status. Read the message: it says what to fix.

### Common jobs

| Job | Call |
|---|---|
| What needs doing today? | `GET /api/v1/summary` |
| Orders still missing child details | `GET /api/v1/plans?status=awaiting_details` (each has `missing`, `email`, `order_number`) |
| Look at an order | `GET /api/v1/orders/1042` (with or without `#`) |
| Add the child's details (Grok bot) | `POST /api/v1/orders/1042/explorer` |
| Fix a plan (address, start date…) | `PATCH /api/v1/plans/{id}` |
| What's due to post? | `GET /api/v1/runs?preview=YYYY-MM-DD` |
| Start a print run | `POST /api/v1/runs { "due_by": "YYYY-MM-DD" }` |
| Print files for a run | `GET /api/v1/runs/{id}`: each print item has a `url` (an HTML page sized for A4) |
| Mark envelopes posted (emails purchasers) | `POST /api/v1/shipments/posted { "shipment_ids": [..] }` |
| Customer history (who got what, when) | `GET /api/v1/customers?q=…`, then `GET /api/v1/customers/{id}` |
| Log a phone call or email | `PATCH /api/v1/customers/{id} { "add_note": "…" }` |
| Add an order that didn't come through Shopify | `POST /api/v1/orders` |
| Log a purchaser email (idempotent on inbox + Gmail message id) | `POST /api/v1/communications` |
| Queue a draft for Indy / record approve or skip | `POST /api/v1/drafts`, `PATCH /api/v1/drafts/{id}` |
| Needs Indy list | `GET /api/v1/questions?open=1`, `POST`, `PATCH /api/v1/questions/{id}` |
| Certificate or voice file | `POST /api/v1/plans/{id}/files` (multipart), then `PATCH /api/v1/plans/{id} {"status":"sent"}` |
| Make (or remake) a gift certificate | `POST /api/v1/plans/{id}/certificate { story? }`; preview with `GET` (PDF) or `GET …?info=1` |
| Make every certificate that's ready | `POST /api/v1/certificates/generate` |
| Pip's voice-message script and private link | `GET /api/v1/plans/{id}/voice` |
| Exact customer lookup by email | `GET /api/v1/customers?email=` |
| Child's age, band, track, spelling | `PATCH /api/v1/explorers/{id}` |
| Posting calendar (cut-offs) | `GET`/`PATCH /api/v1/settings/cutoffs` |
| Shopify sync health | `GET /api/v1/sync/shopify-status` |
| Backups | `GET /api/v1/exports/{customers,plans,shipments,communications,questions}.csv` |

Pip's full routine is in `docs/grok-bot.md`. It's also readable in HQ under **Docs**.

### Personalising an order (Grok bot)

```http
POST /api/v1/orders/1042/explorer
Authorization: Bearer <AGENT_API_KEY>
X-Actor: grok-bot
Content-Type: application/json

{
  "explorer": { "first_name": "Charlie", "age": 7 },
  "start_date": "2027-01-01",
  "is_gift": true,
  "gift_from": "Nana and Pop",
  "ship_to": { "name": "Charlie Smith", "address1": "12 Shell St", "suburb": "Glenelg", "state": "SA", "postcode": "5045" }
}
```

- `first_name` goes on the letters exactly as sent. Check spelling and capitals with the purchaser. Hyphens and accents are fine (`Wilhelmina-Rose`, `Zoë`).
- Without `plan_id`, the details apply to every plan on the order that has no child yet. If one order is for **two children**, `GET` the order, then call once per child with that plan's `plan_id`.
- Leave out `ship_to` to keep the Shopify shipping address. Gift purchasers often want the membership posted to the child and the Christmas Pack posted to themselves (so it can go under the tree). Set each plan separately with `plan_id` when that happens.
- `start_date` is when the first envelope should go out:
  - Monthly and annual plans default to the order date.
  - Gift plans have no default, so ask the purchaser. Christmas gifts usually start on 1 January.
- The response lists each plan's `status` and anything still `missing`. A plan becomes `active` and gets its envelopes scheduled once it has a child, a start date and a full address.

## Explorer form (details after checkout)

The shop sells first and asks for the child's details afterwards. The order confirmation email links to `https://littlelettersclub.com.au/pages/explorer?o=<shopify order id>&e=<purchaser email>` (Shopify page template `page.explorer`, theme section `llc-explorer-form`). That page talks to HQ's public API, which needs no login: the order's Shopify ID plus the purchaser's email are the key (`lib/explorer-form.ts`, `app/api/public/explorer/route.ts`).

- `GET /api/public/explorer?o=&e=` lists the order's items and whether each still needs an explorer. It returns no names, ages or addresses.
- `POST /api/public/explorer { o, e, plans: [{ plan_id, first_name, age_band: '6-7'|'8-10'|'', start: 'asap'|'jan1'|'YYYY-MM-DD', gift_from, gift_message }] }` fills in plans that have no explorer yet, through `personaliseOrder`. It never overwrites details already given; changes after that go to Pip by email. Certificates and voice messages on the order are linked to the first explorer named.
- Gift plans must have a start date; memberships keep the order date unless "Postmarked 1 January" is chosen. The age band is optional.
- Only pages on littlelettersclub.com.au, myshopify.com and shopifypreview.com may call it from a browser (CORS).

## Chat with Pip (the shop's chat bubble)

The shop's "Chat with Pip" bubble (theme section `llc-pip-chat`, in the footer group) posts the conversation to `POST /api/public/chat { messages: [{ role: 'user'|'assistant', content }] }` and gets `{ reply }` back (`lib/pip-chat.ts`, `app/api/public/chat/route.ts`). No login; same CORS rule as the explorer form.

- Pip answers with Claude (`ANTHROPIC_API_KEY`, model `PIP_CHAT_MODEL`, default `claude-haiku-5-5`) from the `FACTS` block in `lib/pip-chat.ts` only. **When prices, dates or policies change on the site, change `FACTS` too.**
- Pip never asks for personal details, can't see or change orders, and sends anything order-specific to pip@littlelettersclub.com.au. No story spoilers.
- Nothing is stored: no transcripts, no IP addresses (the rate limit keeps a short-lived hash in memory: 30 messages per 10 minutes per visitor).
- Without `ANTHROPIC_API_KEY` (or if Claude is unreachable) the reply is a friendly "email Pip" message with `offline: true`.

## Business rules

### Products → plans (`lib/products.ts`)

| Shopify product | Plan | Envelopes |
|---|---|---|
| Annual Explorer ($219 a year) | `annual-explorer`, Season One | 12 main packs + 12 postcards |
| Monthly Explorer ($19.95 a month; the first order also has the $40 Explorer Starter Kit, so month one is $59.95) | `monthly-explorer`, Season One | 1 per paid order. Each renewal order adds one more pack to the same plan. |
| Explorer Starter Kit ($40, unlisted, added once with a new Monthly) | `starter-kit`, no plan of its own (series `included`): its contents go in that Monthly plan's Month 1 pack | none |
| Annual Gift ($219) | `annual-gift`, Season One, gift | 12 + 12 |
| 3-Month Gift ($79) | `three-month-gift`, Season One, gift | 3 + 3 |
| Reviewer Pack: Season One, Month 1 (unlisted, gifted with a GIFT- code) | `reviewer-pack`, Season One | 1 main pack + its postcard |
| Under-the-Tree Christmas Package ($23.95) | `christmas-package`, Christmas 2026 | 1 |
| Personalised Voice Message from Pip ($5) | Attached to the Christmas Pack in the same order (QR on the invitation). Becomes a to-do if there isn't one. | none |
| Christmas Gift Certificate (free) | `certificate`, a to-do for Indy | none |
| The Lost Letter of Lantern Point ($79) | `lantern-point-mini` | 6 letters, every 15 days (content not built yet) |

Products HQ doesn't recognise are saved on the order as `unmapped_items` and flagged on the Today screen. To add a product, add a rule to `PRODUCT_RULES`. More specific rules go first.

### Schedule (`lib/packs/index.ts › scheduleFor`)

- Season One follows the child's own month, not the calendar, and everyone starts at Chapter 1.
  - Main pack N is due `start_date + (N-1) months`.
  - Postcard N is due 14 days after main pack N.
- Christmas: one envelope, due on the order date. Australia Post 2026 Christmas letter cut-offs are **18 Dec** interstate and **21 Dec** within SA. Christmas orders close Fri 11 Dec.
- Envelopes for packs whose content isn't built yet (`ready: false`) stay `scheduled`. They can't go into a print run until the pack is built.

### Christmas letter ending

- **Ending A** ("Your first official letter from the Society arrives in {Start month}") is used when the same child also has a Season One plan, on the same order or any other.
- **Ending B** ("ask a grown-up to visit littlelettersclub.com.au") is used for the Christmas Pack bought on its own.
- `letter_ending: "A" | "B"` on the plan overrides the automatic choice.

### Pip's letter for the grown-ups

Every main pack (Christmas and Season One months 1–12) has an A4 cover letter from Pip to the child's grown-ups: what's in the envelope, a reading tip, three questions to ask, a "Grown-up corner" with that month's supervision notes and what to keep safe, and the line "If anything goes missing along the way, email me at pip@littlelettersclub.com.au and we'll sort out a replacement." It goes on top of everything in the mailer (in the Christmas Pack, on top of the sealed gift packet, not inside it).

- Copy for all 13 letters is in `lib/packs/parent-letters.ts` (master copy for review: project doc `claude/parent-letters.md`). Keep the two in step.
- The reading line follows the child's track: `parent-partnered` (6–7) or `solo-adventurer` (8–10); no track gives a neutral line.
- Month 1 adds "P.S. {Name}'s adventure is a gift from {Gift from}" on gift plans. Month 3 adds an end-of-gift line for 3-Month Gifts. The Christmas letter mentions the voice QR when there is one and the start month for ending A, and adds a "Try this together" decoder activity. Pip's picture sits by the sign-off: Pip in a Santa hat at Christmas; the monthly letters use `EVERYDAY_PIP` once that artwork is added to `public/brand`.
- Preview: `/print/preview/s1-06/parent-letter?names=Charlie&track=parent-partnered` (also `&product=three-month-gift`, `&gift=0`, `&voice=1&ending=B`). The Pack library links the letters for months that aren't built yet.

### Envelope stickers

Every main pack also prints a sheet of decorative envelope stickers (print item `envelope-stickers`, A4 full-sheet sticker paper, 3 envelope sets per sheet, in run order). Front: "By Pip's Post" banner, a round "From {place}" badge and a paw print. Back: a round Top Secret seal with the child's name (and Explorer No. once they have one), a Lost Explorer Society stamp and a "Handle with care" strip. Circles are sized for 1", 1.5" and 2" circle punches, with 1 mm of bleed. The place, the badge centre and the strip's second line come from the pack's `stickers` field (Season One uses `stickersFor(n)` in `season-1.ts`; Christmas says "From Lantern Point · Christmas Eve"). Artwork lives in `lib/print/stickers.ts`.

### Month 1 extras: map, stickers, badge, wooden card and bookmark

Everything that goes in a Month 1 envelope prints from the run page.
- **Explorer Passport** (`passport-pages`, `lib/print/passport.ts`): 24 pages at 3.5 × 4.5 in, each printed as its own page in reading order, one child after another (24 PDF pages per child). Pages: 1 plain kraft front cover with the child's name and Explorer No.; 2 Explorer Information (photo, name, Explorer No., age, birthday, likes, dislikes, signature); 3 What do we know about Professor Finch?; 4 … Pip?; 5 Home (home sticker); 6–17 Stops 1–12 (sticker circle, place, date, skill, discovery; no place names printed so nothing is spoiled); 18 Mission Log (the letters tell children to write each answer "at the back of your Passport"); 19–22 Field Notes; 23 the Explorer's Oath; 24 back cover.
- **Home sticker** (`home-stickers`): 2" circle, "Home · where the adventure starts", the child's street (house and unit numbers left off, St/Rd/Ct… spelled out) and suburb from the envelope's address. If an envelope goes to the gift giver instead of the child, the sticker shows the giver's street.
- **Great Map chart** (`great-map-chart`): A3 landscape, one per child ("Collected by Explorer {Name} · Nº {Explorer No.}"), 12 numbered 98 × 77 mm spaces and Wren's compass at each outer corner (the Month 10 overlay must use the same corner marks).
- **Map pieces** (`map-pieces`): cut from one illustration, `lib/print/greatmap.ts`, 4 per A4 landscape with 1 mm bleed and crop marks. Each month's pieces are in `content.mapPieces` (Month 6 has none, Month 10 has 6 and 10). All 12 dotted routes meet at the sea where pieces 6, 7, 10 and 11 touch; Wren's Isle is never drawn on a piece. Preview the whole map's pieces from each month's `map-pieces` item.
- **Passport stamp + Society sticker** (`month-stickers`): 2" circles, 6 children per A4. The month's stamp (place, skill, icon, ink) is `content.stamp` from `STAMPS` in `season-1.ts`.
- **Founding Explorer badge** (`founding-badge`): 58 mm button-badge face with bleed to a 62 mm cut, 12 per A4, Explorer No. in the middle. `onlyFor: ['annual-explorer', 'annual-gift']`, so the sheet only includes those children (preview shows it as Annual Explorer). 3-Month Gift and Monthly members don't get one for now.
- **Laser** (`/laser/run/<run>?item=membership-card|codebreaker&pack=s1-01&sheet=1` or `&zip=1`, and `/laser/sample?item=…`): wooden membership card (85 × 54 mm, name and Explorer No.) and Codebreaker bookmark (46 × 165 mm, A–Z with 1–26). Black = engrave, red = cut. Text is converted to outlines from `lib/laser/glyphs/*.json`; rebuild those with `python3 scripts/make-glyphs.py` if the fonts change. A name with a character the lettering can't do is listed on the run page and left out of the zip.

### Explorer numbers

Each child gets an Explorer No. the first time a Season One plan becomes active (001, 002…). Numbers 001–100 are the founding members. The number is printed on the Month 1 letter, membership card and passport.

### Gift certificates (`lib/certificates.ts`)

HQ makes the gift certificate itself, as an A4 PDF in Indy's design: cream page, gold double frame, logo, "Official Explorer Certificate", the child's name, Pip's note, the start date, Pip's sign-off and the scene of Pip sending letters along the bottom (`public/brand/certificate-scene.jpg`).

- **When:** a certificate plan (the free Christmas Gift Certificate) is made automatically as soon as it has a child and a start date: after the explorer form, `POST /api/v1/orders/{n}/explorer` or any other personalisation. It's attached to the plan (`plan_files.generated = true`) and the plan moves to `file_ready`. Making it again replaces HQ's earlier file; files Indy uploaded are kept.
- **Story:** `certificate_story` on the plan (`season-1` or `lantern-point`) wins. Left empty, it follows the membership on the order: The Lost Letter of Lantern Point gets the Lantern Point wording, every other membership gets Season One. Indy can change it on the plan page.
- **Words:** Season One follows the story bible (Finch "was following a trail of clues to a hidden island"; he only sails in Month 11). Lantern Point never says who the 1926 letter is for (that's the Letter 6 surprise). The line under the welcome names the plan (12-Month Gift, 3-Month Gift…), plus "With love from {gift_from}" when there is one. Long names and gift lines shrink to fit above the picture.
- **Fonts:** Cormorant 700/600, Lora 400/600/italic, Parisienne, all in `public/fonts`. Cormorant is embedded whole because pdf-lib loses its letters when it subsets it. Ligatures are off so "Official" spaces correctly.
- Preview any plan's certificate at `/api/v1/plans/{id}/certificate` (add `?story=lantern-point` to compare).

### Pip's voice message (`lib/voice.ts`)

The $5 add-on is a personalised message of about 90 seconds in Pip's voice.
- `GET /api/v1/plans/{id}/voice` (and the plan page) gives the script for that child (Season One or Lantern Point, with a Merry Christmas line on Christmas orders) and the Artlist settings that match Pip's voice on the website: voice **Curiosity**, model **Eleven v3**, English, **British** accent; the Phone Call effect is optional.
- Upload the MP3 to the plan (`POST /api/v1/plans/{id}/files`, kind `voice`). HQ gives the plan a private token and sets `voice_url` to `https://<HQ>/pip/<token>`: a small Pip page with the player (no login, only the child's first name shown). If the voice is its own to-do on an order with a Christmas Pack, the pack's `voice_url` points there too, so the invitation QR works. A `voice_url` Indy typed in by hand is never overwritten.
- The audio itself is served from `/api/public/voice/<token>` (Range requests supported, so iPhones play it).

### Statuses

- **Plan:** `awaiting_details` → `active` → `complete`. A plan can also be `paused` or `cancelled`.
- **Digital item (certificate, voice message):** `to_do` → `file_ready` (once a file is uploaded) → `sent` → `done`. `sent` and `done` need a file, a `voice_url` or a `sent_communication_id`.
- **Communication:** `received`, `awaiting_reply`, `drafted`, `pending_approval`, `approved`, `sent` or `skipped`.
- **Question:** `open`, `waiting_on_purchaser`, `waiting_on_indy` or `resolved`.

### History and protection

- Changing a plan's address or start date keeps the old value in `plan_changes`, shown on the plan and customer pages.
- A start date with `start_date_confirmed_at` set can only be changed with `confirm_change: true`.
- `start_date_source` records where the date came from: `shopify`, `purchaser_email`, `purchaser_form` (the explorer form), `indy` or `default`.

### Renewals

- `auto_renew` is `yes`, `no` or `unknown`. Gifts default to `no`, with `renewal_policy` `none`. Annual and Monthly Explorer default to `yes`, with `shopify_subscription`.
- Link a renewal order to its earlier plan with `renewal_of_plan_id`.

### Shopify webhooks

All Shopify webhooks go to `/api/webhooks/shopify`, signed with `SHOPIFY_WEBHOOK_SECRET`.

| Topic | What HQ does |
|---|---|
| `orders/paid` | Creates the order |
| `orders/cancelled` | Pauses the order's plans and opens a question |
| `refunds/create` | Records the refund and opens a question |
| `orders/updated` | Updates payment and fulfilment status. A changed address opens a question. |

- Shopify's "Send test" sample orders are logged and ignored.
- Every call is written to `webhook_log`, which Setup shows.
- HQ never cancels a plan on its own.

### Posting calendar

The cut-off dates live in Settings (`posting_calendar`), not in code. Update them each year from Australia Post's Christmas dates.
- **Envelope (shipment):** `scheduled` → `in_run` → `printed` → `posted`, or `cancelled`.

### Purchaser emails (Klaviyo)

HQ never sends email itself. It sends events to **Little Letters Club's own Klaviyo account** (not Temple Day Spa's), and Klaviyo flows send the emails. Setup and email copy are in `docs/klaviyo-setup.md`.

- `Pack Posted` is sent when a main pack with `notify: true` is marked posted. Postcards are a surprise and send nothing. Each event uses `unique_id = pack-posted-<shipment id>`, so posting an envelope twice never sends a second email.
- `Explorer Details Received` is sent when a plan first becomes active.

## Where things live

```
app/(hq)/            HQ screens (Today, Print & post, Orders, Customers, Plans, Pack library, Setup)
app/api/v1/          The API (same actions as the screens)
app/api/webhooks/    Shopify "Order payment" webhook (HMAC checked)
app/print/           Print-ready HTML pages: /print/run/<run>/<pack>/<item>, /print/preview/<pack>/<item>?names=A,B
app/laser/           xTool files: ornament sheet / zip for a run, single ornament
lib/packs/           CONTENT LIBRARY: one file per series; the text of every letter lives here
lib/print/           Print layouts (render.ts) and print CSS (styles.ts)
lib/laser/           Lantern Point ornament template and lettering outlines
lib/products.ts      Shopify product → plan rules
lib/orders.ts        Order intake and personalisation
lib/plans.ts         Plan updates, activation, scheduling
lib/runs.ts          Print runs, pick lists, posting, Klaviyo "Pack Posted"
lib/schema.ts        Database tables as numbered migrations (run automatically)
public/brand/        Crest, Pip, lighthouse, seals, decoder laser SVG + printable decoder PDF, certificate scene
public/fonts/        Lora, Cormorant, Caveat, Parisienne, Special Elite (all OFL / Apache)
scripts/smoke-test.mjs  End-to-end test: run it after any change
```

## Adding a month (e.g. Season One Month 2)

1. The copy for every month is in the Claude Doc "Season One: The Lost Explorer Society: Letters & Inclusions". The story bible covers the rules (Pip is a girl and uses "she"; letters say "you", never he or she; puzzles must be winnable with the Hint slip).
2. In `lib/packs/season-1.ts`, replace that month's `placeholderMain(...)` with a full `Pack` like `month1`. Paste the letter, chapter and puzzle text into `content`, list its `items` and `pick` list, and set `ready: true`. Keep `PARENT_LETTER` and `STICKERS` first in `items`, `PARENT_PICK` and `STICKER_PICK` in `pick`, and `stickers: stickersFor(n)`: the grown-ups letter for that month is already written in `lib/packs/parent-letters.ts`, so check it still matches what's in the envelope. Do the same for its postcard with `postcards` content, like `postcard1`.
3. If the month needs a new kind of sheet (a Morse code card, a tunnel grid, an invisible-ink page), add a `PrintItemKey` in `lib/packs/types.ts`, a render function in `lib/print/render.ts` and a case in `renderItem`. Re-use the existing classes so it matches the brand.
4. Check every sheet at `/print/preview/s1-02/<item>?names=Charlie,Wilhelmina-Rose` and look for "✓ Everything fits".
5. Run `npm run build`, then the smoke test against a local server, then push. Vercel deploys `main` automatically.

## Changing the database

Add a migration to the end of `MIGRATIONS` in `lib/schema.ts`, with the next `id`. Never edit one that has shipped. Migrations run on the first request after deploy.

## Ground rules

- Never put secrets in the code or in commits. Keys live in Vercel environment variables (see `.env.example`).
- Children's names and addresses are personal information. Don't copy customer data out of HQ except to do the task you were given.
- Don't mark envelopes posted unless they were actually posted: it emails real purchasers.
- Ask Indy before changing story copy. The letters were carefully written and checked against the story bible.
- Run the smoke test against a local or preview database only, never production: it creates sample orders.

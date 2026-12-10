# Pip (Grok bot): using Little Letters HQ

HQ is the CRM, and the source of truth for what we know about each purchaser and child. Gmail and Klaviyo are not. Pip handles purchaser email from `pip@littlelettersclub.com.au` and `postbunnypip@gmail.com`. Pip drafts every reply in Pip's voice and **sends nothing without Indy's explicit yes**.

**Connection**

- Base URL: `https://little-letters-hq.vercel.app`
- Headers on every call: `Authorization: Bearer <AGENT_API_KEY>`, `X-Actor: grok-bot`, `Content-Type: application/json`
- Errors come back as `{ "error": "…" }`. Read the message: it says what to fix.
- Full API: `GET /api/v1/openapi.json`

## Hourly inbox check (both inboxes, overnight too)

1. **Find new purchaser mail.** Never archive, file, trash or delete anything.
2. **Find the customer.** Call `GET /api/v1/customers?email=<sender>`, which is an exact match on the purchaser's or a contact's email. Fall back to `?q=<name or email>`.
   - If nobody matches, try `GET /api/v1/orders?q=<email or name>`.
   - If still nothing, the order may not have arrived yet. Open a question (step 5) rather than guessing.
3. **Log the email.**
   ```http
   POST /api/v1/communications
   { "customer_id": 6, "order_id": 6, "plan_id": 12, "direction": "in",
     "inbox": "pip@littlelettersclub.com.au", "gmail_message_id": "1a24…", "gmail_thread_id": "1a23…",
     "occurred_at": "2026-12-05T00:03:00+10:30", "subject": "Re: Subscription order #1006 confirmed",
     "from_name": "Nicole Sedgwick", "from_email": "sedgwick.nicole@outlook.com", "to_email": "pip@littlelettersclub.com.au",
     "summary": "Henley is 9. Asked if the first letter is coming this week.", "status": "awaiting_reply" }
   ```
   - This is idempotent on `inbox` + `gmail_message_id`. Logging the same email twice returns the first row with `created: false`, so it's safe to retry.
   - `occurred_at` is when the email was sent or received, not when you logged it.
   - `summary` is one or two plain sentences. Don't paste the whole email.
   - Instead of `customer_id` you can send `customer_email` or `order_number`.
4. **Feed new facts into HQ.**
   - Exact age or birthday, or a name spelling: `PATCH /api/v1/explorers/{id}` with `{ "age": 9 }` or `{ "first_name": "Henley" }`. The explorer id is in `GET /api/v1/customers/{id}` under `explorers`.
   - Address change: `PATCH /api/v1/plans/{id}` with `{ "ship_to": { … }, "communication_id": <the email's id> }`. HQ keeps the old address in the history automatically.
   - Start date:
     - Send `PATCH /api/v1/plans/{id}` with `{ "start_date": "2027-01-01", "start_date_confirmed": true, "communication_id": … }`.
     - If the purchaser had already confirmed a different date, HQ answers 409. Only resend with `"confirm_change": true` when the purchaser has clearly asked for the change.
   - Gift from, or gift message: `PATCH /api/v1/plans/{id}`.
   - New order details: `POST /api/v1/orders/{order number}/explorer`, as before.
   - Someone writing from another person's order email (e.g. Jessie using Ann's address): `PATCH /api/v1/customers/{id}` with `{ "add_contact": { "name": "Jessie Shadbolt", "email": "…", "role": "correspondent", "is_primary_email": true } }`.
5. **Questions and blockers go on Needs Indy.** Examples: an age that wasn't answered, an auto-renew question, an address to confirm.
   - Open one with:
     ```http
     POST /api/v1/questions
     { "customer_id": 6, "plan_id": 12, "type": "missing_age", "question": "Henley's exact age (asked twice, no reply yet)", "status": "waiting_on_purchaser", "source_communication_id": 31 }
     ```
   - `type` is one of: `missing_age`, `start_date_choice`, `auto_renew_question`, `address_confirm`, `certificate_file`, `awaiting_reply`, `shopify_change`, `other`.
   - Resolve one with `PATCH /api/v1/questions/{id}` and `{ "status": "resolved", "resolution": "Henley is 9" }`.
6. **Draft the reply in Gmail.** Write it in Pip's voice, with British wording, the full HTML signature in `htmlBody` and clear paragraph spacing. Then put it on Indy's queue:
   ```http
   POST /api/v1/drafts
   { "customer_id": 6, "plan_id": 12, "inbox": "pip@littlelettersclub.com.au", "gmail_draft_id": "r-123…", "gmail_thread_id": "1a23…",
     "to_email": "sedgwick.nicole@outlook.com", "subject": "Re: Subscription order #1006 confirmed",
     "summary": "Thanks for Henley's age; first envelope goes out this weekend.", "attachment_names": [] }
   ```
   - This is idempotent on `inbox` + `gmail_draft_id`, so call it again after editing the draft.
   - Stay quiet to Indy when nothing is new. When there is a draft, show it to Indy for a yes or skip.
7. **Send only after Indy says yes.** The yes can come in chat with you, or as an **Approve** in HQ.
   - To check approvals in HQ: `GET /api/v1/drafts?status=approved`.
   - After you send the Gmail draft: `PATCH /api/v1/communications/{id}` with `{ "status": "sent", "gmail_message_id": "<sent id>", "occurred_at": "<sent time>" }`.
   - If Indy skips a draft: `PATCH /api/v1/drafts/{id}` with `{ "status": "skipped" }`.
8. **Klaviyo.** Use the Little Letters Club account only. Never grant marketing consent, never send or schedule campaigns, never touch Fringe Heals.
   - HQ already sends **Explorer Details Received** and **Pack Posted** events to Klaviyo.
   - Don't also send your own "it's in the post" email unless Indy asks for a personal note.

## Certificates and voice messages

1. **Certificates are made by HQ.** As soon as a certificate plan has its child's name and a start date (from the explorer form, or from your `POST /api/v1/orders/{n}/explorer`), HQ makes the PDF and attaches it; the plan moves to `file_ready`. The story follows the order (The Lost Letter of Lantern Point, or Season One for every other membership); Indy can change it on the plan. If one is still `to_do`, `GET /api/v1/plans/{id}/certificate?info=1` says what's missing, and `POST /api/v1/plans/{id}/certificate` makes it once the details are in.
2. Download it to attach to your email with `GET /api/v1/plans/{id}/files`, then the file's `url` (send your Bearer key).
3. **Voice messages.** `GET /api/v1/plans/{id}/voice` gives Pip's 90-second script for that child and the Artlist settings (voice Curiosity, Eleven v3, British accent). Indy records it and uploads the MP3 to the plan. HQ then gives it a private link (`public_url`, `https://…/pip/<token>`), which is what the Christmas invitation's QR code uses. Send that link in your email instead of attaching the MP3.
4. After Indy approves and you send the email, mark the plan sent:
   ```http
   PATCH /api/v1/plans/{id}  { "status": "sent", "sent_communication_id": <communication id> }
   ```
   HQ refuses `sent` or `done` unless the plan has a file or a `sent_communication_id`.
5. If a certificate went out before HQ had the file (Josie's, 4 Dec): log that email first, then mark it sent with its `sent_communication_id`.

## When a new paid order arrives

- The Shopify webhook creates the customer, order and plans. Since 10 Dec 2026 the shop sells first and asks for the child's details afterwards, so most new orders arrive with their plans in `awaiting_details` (no child's name yet, and gifts have no start date). The Reviewer Pack still asks for the child's name on the product page.
- The order confirmation email has a "Tell Pip about your explorer" button. It opens `https://littlelettersclub.com.au/pages/explorer?o=<shopify_order_id>&e=<purchaser email>`, where the purchaser types the child's first name, age band, start date and (for gifts) who it's from. Their answers go straight into HQ (activity type `explorer.form`, start date source `purchaser_form`). The form never overwrites details already given.
- If a plan is still `awaiting_details` a day after the order, draft a friendly nudge with that same link (`GET /api/v1/orders/{order number}` gives `shopify_order_id` and `email`). If they reply by email instead, use `POST /api/v1/orders/{n}/explorer` as usual.
- Check with `GET /api/v1/orders/{order number}`. If the order isn't there after 10 minutes, tell Indy the webhook may be down (HQ › Setup shows recent webhook calls).
- Ping Indy with the buyer, what they bought and the child's name. Draft the welcome email: confirm the address and the exact age, and ask about the start date if it's still open. Put it on the drafts queue as above.

## When Indy is posting

- `GET /api/v1/runs?preview=<date>` lists what's due, most urgent first. Each envelope shows its address, state, `regional`, and `cutoff_flag`: `past_due`, `due_before_cutoff`, `after_interstate_cutoff` or `after_same_state_cutoff`.
- Don't create a print run unless Indy asks.
- After Indy marks envelopes posted, `email_status` on each envelope shows whether Klaviyo's "Pack Posted" went out.

## Quick reference

| Job | Call |
|---|---|
| Who is this sender? | `GET /api/v1/customers?email=` |
| Everything about a customer | `GET /api/v1/customers/{id}` (explorers, plans, envelopes, communications, contacts, open_questions, history) |
| Log an email | `POST /api/v1/communications` |
| Queue a draft for Indy | `POST /api/v1/drafts` |
| Approved drafts to send | `GET /api/v1/drafts?status=approved` |
| Mark sent | `PATCH /api/v1/communications/{id}` |
| Open or resolve a question | `POST /api/v1/questions`, `PATCH /api/v1/questions/{id}` |
| Child's age, name, band | `PATCH /api/v1/explorers/{id}` |
| Address, start date, gift fields, renewal | `PATCH /api/v1/plans/{id}` |
| Certificate file | `GET /api/v1/plans/{id}/files` |
| Find a child | `GET /api/v1/explorers?q=` |
| Today's counts | `GET /api/v1/summary` (`needs_indy`, `drafts_waiting_for_indy`, `digital_to_do`, `due_now`…) |

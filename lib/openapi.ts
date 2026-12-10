// OpenAPI description of the agent API, served at /api/v1/openapi.json.
// Keep it in step with app/api/v1 when endpoints change.
const shipTo = { type: 'object', properties: { name: { type: 'string' }, address1: { type: 'string' }, address2: { type: 'string' }, suburb: { type: 'string' }, state: { type: 'string', example: 'SA' }, postcode: { type: 'string', example: '5045' }, country: { type: 'string', default: 'AU' } } };
const ok = { 200: { description: 'OK' }, 400: { description: 'Bad request (message in "error")' }, 401: { description: 'Missing or wrong API key' }, 404: { description: 'Not found' } };

export function openapi(base: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Little Letters HQ API',
      version: '1.0.0',
      description: 'Back office for Little Letters Club (Lost Explorer Society story letters by post). Send "Authorization: Bearer <AGENT_API_KEY>" and optionally "X-Actor: <your agent name>" so the activity log shows who made each change. Business rules are in AGENTS.md in the repository.',
    },
    servers: [{ url: base }],
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    security: [{ bearer: [] }],
    paths: {
      '/api/v1/summary': { get: { summary: 'Counts for today: waiting for details, due, posted, etc.', responses: ok } },
      '/api/v1/orders': {
        get: { summary: 'List orders', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'needs_details', in: 'query', schema: { type: 'string', enum: ['1'] }, description: 'Only orders with a plan waiting for child details' }], responses: ok },
        post: { summary: 'Add an order by hand (not from Shopify)', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['order_number', 'email', 'items'], properties: { order_number: { type: 'string' }, email: { type: 'string' }, first_name: { type: 'string' }, last_name: { type: 'string' }, items: { type: 'array', items: { type: 'object', properties: { title: { type: 'string', example: 'Annual Gift' }, quantity: { type: 'integer' } } } }, ship_to: shipTo } } } } }, responses: ok },
      },
      '/api/v1/orders/{ref}': { get: { summary: 'One order with its plans (ref = order number like 1042 or #1042, or Shopify order id)', parameters: [{ name: 'ref', in: 'path', required: true, schema: { type: 'string' } }], responses: ok } },
      '/api/v1/orders/{ref}/explorer': {
        post: {
          summary: "Personalise an order: the child's name, start date and postal address (used by the Grok bot after it emails the purchaser)",
          description: 'Applies to every plan on the order that has no child yet, unless plan_id or product_key narrows it. For two children on one order, call once per child with plan_id. A plan becomes active (and its envelopes are scheduled) once it has a child, a start date and a full address.',
          parameters: [{ name: 'ref', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['explorer'], properties: {
            explorer: { type: 'object', required: ['first_name'], properties: { first_name: { type: 'string', description: 'Exactly as it should appear on letters' }, last_name: { type: 'string' }, age: { type: 'integer' }, birthday: { type: 'string', format: 'date' } } },
            start_date: { type: 'string', format: 'date', description: 'When the first envelope should be posted. Monthly/annual plans default to the order date; gifts need one.' },
            is_gift: { type: 'boolean' }, gift_from: { type: 'string', example: 'Nana and Pop' }, gift_message: { type: 'string' },
            ship_to: shipTo,
            plan_id: { type: 'integer' }, product_key: { type: 'string', enum: ['annual-explorer', 'monthly-explorer', 'annual-gift', 'three-month-gift', 'christmas-package', 'lantern-point-mini'] },
            voice_url: { type: 'string', description: 'Link to the Pip voice recording (Christmas invitation QR)' },
            letter_ending: { type: 'string', enum: ['A', 'B'], description: 'Christmas letter: A = has a gift membership, B = package only. Leave out to decide automatically.' },
            notes: { type: 'string' },
          } } } } },
          responses: ok,
        },
      },
      '/api/v1/plans': { get: { summary: 'List plans', parameters: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['awaiting_details', 'active', 'paused', 'complete', 'cancelled', 'to_do', 'done'] } }, { name: 'product', in: 'query', schema: { type: 'string' } }], responses: ok } },
      '/api/v1/plans/{id}': {
        get: { summary: 'One plan with its envelopes', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok },
        patch: { summary: 'Change a plan: start_date (+ start_date_source, start_date_confirmed; a confirmed date needs confirm_change: true), ship_to (old address kept in history), is_gift, gift_from, gift_message, packs_total, letter_ending, voice_url, voice_message, notes, status (digital: to_do, file_ready, sent, done; sent/done need a file or sent_communication_id), auto_renew (yes/no/unknown), renewal_policy, renews_at, renewal_of_plan_id, shopify_subscription_id, communication_id (the email that prompted the change), explorer', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object' } } } }, responses: ok },
      },
      '/api/v1/customers': { get: { summary: 'List or search customers (purchasers). q matches name, email, child or contact; email is an exact match on purchaser or contact email.', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'email', in: 'query', schema: { type: 'string' } }], responses: ok } },
      '/api/v1/customers/{id}': {
        get: { summary: 'Customer with explorers, orders, plans, every envelope, communications, contacts, open_questions, plan_changes and the timeline', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok },
        patch: { summary: 'Update notes/phone, add_note (non-email contact on the timeline), contacts (replace list) or add_contact', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { notes: { type: 'string' }, phone: { type: 'string' }, add_note: { type: 'string' }, contacts: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string' }, role: { type: 'string', enum: ['purchaser', 'correspondent', 'recipient'] }, is_primary_email: { type: 'boolean' } } } }, add_contact: { type: 'object' } } } } } }, responses: ok },
      },
      '/api/v1/shipments': { get: { summary: 'List envelopes', parameters: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['scheduled', 'in_run', 'printed', 'posted', 'cancelled'] } }, { name: 'due_by', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'pack_key', in: 'query', schema: { type: 'string' } }], responses: ok } },
      '/api/v1/shipments/posted': { post: { summary: 'Mark envelopes posted. Main packs send "Pack Posted" to Klaviyo, which emails the purchaser.', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['shipment_ids'], properties: { shipment_ids: { type: 'array', items: { type: 'integer' } }, posted_at: { type: 'string', format: 'date-time' }, send_email: { type: 'boolean', default: true }, tracking: { type: 'object', additionalProperties: { type: 'string' }, description: 'shipment id -> tracking number' } } } } } }, responses: ok } },
      '/api/v1/runs': {
        get: { summary: 'Recent print runs, or ?preview=YYYY-MM-DD to see what is due by then, with address, state, regional and cutoff_flag (past_due, after_interstate_cutoff, after_same_state_cutoff, due_before_cutoff, ok), most urgent first', parameters: [{ name: 'preview', in: 'query', schema: { type: 'string', format: 'date' } }], responses: ok },
        post: { summary: 'Create a print run from everything due', requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { due_by: { type: 'string', format: 'date' }, pack_keys: { type: 'array', items: { type: 'string' } }, shipment_ids: { type: 'array', items: { type: 'integer' } }, name: { type: 'string' } } } } } }, responses: ok },
      },
      '/api/v1/runs/{id}': { get: { summary: 'A run: print URLs, pick list and envelopes per pack', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok } },
      '/api/v1/runs/{id}/printed': { post: { summary: 'Mark all envelopes in a run printed', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok } },
      '/api/v1/runs/{id}/remove': { post: { summary: 'Take one envelope out of a run (back to the queue)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { shipment_id: { type: 'integer' } } } } } }, responses: ok } },
      '/api/v1/runs/{id}/addresses': { get: { summary: 'CSV of every address in the run', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok } },
      '/api/v1/import/shopify-json': { post: { summary: 'Import the JSON from <store>.myshopify.com/admin/orders.json?status=any&limit=250 (keeps child names and other line item properties). Paid orders only; existing orders skipped.', responses: ok } },
      '/api/v1/import/shopify-csv': { post: { summary: 'Import a Shopify orders export (text/csv body, or multipart "file"). Existing orders are skipped.', responses: ok } },
      '/api/v1/klaviyo/test': { post: { summary: 'Send sample Pack Posted and Explorer Details Received events to an email (is_test: true), for building Klaviyo flows', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string' } } } } } }, responses: ok } },
      '/api/v1/activity': { get: { summary: 'Activity log', parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer' } }, { name: 'customer_id', in: 'query', schema: { type: 'integer' } }, { name: 'type', in: 'query', schema: { type: 'string' }, description: 'e.g. email.in, or email.* for all email' }, { name: 'actor', in: 'query', schema: { type: 'string' } }], responses: ok } },
      '/api/v1/communications': {
        get: { summary: 'Purchaser email log', parameters: ['customer_id', 'email', 'thread_id', 'status', 'direction', 'q', 'limit'].map((n) => ({ name: n, in: 'query', schema: { type: 'string' } })), responses: ok },
        post: {
          summary: 'Log one purchaser email (in or out). Idempotent on (inbox, gmail_message_id): a repeat returns the existing row with created: false. Writes an email.in / email.out activity row.',
          requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['direction'], properties: {
            customer_id: { type: 'integer', description: 'Or give customer_email / order_number and HQ finds the customer' }, customer_email: { type: 'string' }, order_number: { type: 'string' },
            order_id: { type: 'integer' }, plan_id: { type: 'integer' }, direction: { type: 'string', enum: ['in', 'out'] },
            inbox: { type: 'string', enum: ['pip@littlelettersclub.com.au', 'postbunnypip@gmail.com'] }, gmail_message_id: { type: 'string' }, gmail_thread_id: { type: 'string' }, gmail_draft_id: { type: 'string' },
            occurred_at: { type: 'string', format: 'date-time', description: 'When it was sent or received' }, subject: { type: 'string' }, from_name: { type: 'string' }, from_email: { type: 'string' }, to_email: { type: 'string' },
            summary: { type: 'string', description: 'Short plain-language summary, not the full body' }, body_text: { type: 'string' }, body_html: { type: 'string' },
            attachment_names: { type: 'array', items: { type: 'string' } }, status: { type: 'string', enum: ['received', 'awaiting_reply', 'drafted', 'pending_approval', 'approved', 'sent', 'skipped'] },
          } } } } },
          responses: ok,
        },
      },
      '/api/v1/communications/{id}': {
        get: { summary: 'One communication', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok },
        patch: { summary: 'Update status, summary, links, gmail_draft_id or gmail_message_id (e.g. after a draft is sent)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object' } } } }, responses: ok },
      },
      '/api/v1/drafts': {
        get: { summary: "Drafts waiting for Indy (default statuses drafted, pending_approval, approved). Pip sends approved ones from Gmail.", parameters: [{ name: 'status', in: 'query', schema: { type: 'string' } }], responses: ok },
        post: { summary: 'Create or update a draft by (inbox, gmail_draft_id). Default status pending_approval. Same fields as communications.', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['gmail_draft_id'] } } } }, responses: ok },
      },
      '/api/v1/drafts/{id}': { patch: { summary: "Record Indy's decision: { status: 'approved' | 'skipped' }. Never sends email.", parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', enum: ['approved', 'skipped', 'pending_approval', 'sent'] } } } } } }, responses: ok } },
      '/api/v1/questions': {
        get: { summary: 'Needs Indy list', parameters: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['open', 'waiting_on_purchaser', 'waiting_on_indy', 'resolved'] } }, { name: 'open', in: 'query', schema: { type: 'string', enum: ['1'] }, description: 'Everything not resolved' }, { name: 'customer_id', in: 'query', schema: { type: 'integer' } }, { name: 'plan_id', in: 'query', schema: { type: 'integer' } }], responses: ok },
        post: { summary: 'Open a question or blocker (an identical open one is not duplicated)', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['question'], properties: { customer_id: { type: 'integer' }, order_id: { type: 'integer' }, plan_id: { type: 'integer' }, type: { type: 'string', enum: ['missing_age', 'start_date_choice', 'auto_renew_question', 'address_confirm', 'certificate_file', 'awaiting_reply', 'shopify_change', 'other'] }, question: { type: 'string' }, status: { type: 'string' }, due_at: { type: 'string', format: 'date-time' }, source_communication_id: { type: 'integer' } } } } } }, responses: ok },
      },
      '/api/v1/questions/{id}': { patch: { summary: 'Update or resolve: { status: "resolved", resolution: "..." }', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object' } } } }, responses: ok } },
      '/api/v1/plans/{id}/files': {
        get: { summary: 'Files on a plan (certificate PDF, voice audio)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok },
        post: { summary: 'Upload a file (multipart/form-data: file, kind=certificate|voice). Max 4 MB. A digital to-do moves to file_ready.', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' }, kind: { type: 'string', enum: ['certificate', 'voice', 'other'] } } } } } }, responses: ok },
      },
      '/api/v1/plans/{id}/certificate': {
        get: { summary: 'The gift certificate PDF as HQ would make it now (preview, nothing saved). ?story=season-1|lantern-point, ?name=, ?start_date= to try other details; ?info=1 returns the details as JSON; ?download=1', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok },
        post: { summary: 'Make the certificate and attach it to the plan (replaces any certificate HQ made before; uploaded files are kept). A to-do moves to file_ready. Body { story?, name?, start_date? }; story is saved on the plan. 409 if the child or start date is missing.', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { story: { type: 'string', enum: ['season-1', 'lantern-point'] }, name: { type: 'string' }, start_date: { type: 'string', format: 'date' } } } } } }, responses: ok },
      },
      '/api/v1/certificates/generate': { post: { summary: 'Make every certificate still to do that has a child and a start date (or just { plan_ids: [..] }). Returns { generated, skipped }.', requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { plan_ids: { type: 'array', items: { type: 'integer' } } } } } } }, responses: ok } },
      '/api/v1/plans/{id}/voice': { get: { summary: "Pip's 90-second voice-message script for this child, the Artlist settings (voice Curiosity, Eleven v3, British accent), the uploaded file and the private /pip/<token> link once an MP3 is uploaded (upload with POST /api/v1/plans/{id}/files, kind=voice). ?story=, ?festive=1|0 to override.", parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok } },
      '/api/v1/plans/{id}/files/{fileId}': {
        get: { summary: 'Download a file (add ?download=1 for an attachment)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }, { name: 'fileId', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok },
        delete: { summary: 'Remove a file', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }, { name: 'fileId', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok },
      },
      '/api/v1/explorers': { get: { summary: 'Find children by name', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }], responses: ok } },
      '/api/v1/explorers/{id}': { patch: { summary: 'Update a child: age, birthday, age_band (6-7, 8-10), track (solo-adventurer, parent-partnered), first_name (changes every future letter)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object' } } } }, responses: ok } },
      '/api/v1/orders/{ref}/refunds': { post: { summary: 'Record a refund by hand (idempotent on shopify_refund_id)', parameters: [{ name: 'ref', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { amount_cents: { type: 'integer' }, reason: { type: 'string' }, shopify_refund_id: { type: 'string' } } } } } }, responses: ok } },
      '/api/v1/settings/cutoffs': {
        get: { summary: 'Posting calendar: origin state, Christmas order close, letter cut-offs', responses: ok },
        patch: { summary: 'Update the posting calendar', requestBody: { content: { 'application/json': { schema: { type: 'object' } } } }, responses: ok },
      },
      '/api/v1/sync/shopify-status': { get: { summary: 'Order counts, last webhook OK/error, recent webhook calls, orders missing a Shopify id, duplicates', responses: ok } },
      '/api/v1/reports/summary': { get: { summary: 'Orders, revenue, refunds, envelopes posted/due, certificates, questions and emails for a date range', parameters: [{ name: 'from', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } }], responses: ok } },
      '/api/v1/exports/{name}': { get: { summary: 'CSV backup: customers.csv, plans.csv, shipments.csv, communications.csv, questions.csv', parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }], responses: ok } },
      '/api/v1/maintenance/backfill': { post: { summary: 'Fill empty child names, start dates, age bands and gift details from order answers; re-check waiting plans. Safe to repeat.', responses: ok } },
      '/api/webhooks/shopify': { post: { summary: 'Shopify webhooks (HMAC-signed with SHOPIFY_WEBHOOK_SECRET, no API key): orders/paid, orders/cancelled, refunds/create, orders/updated. A repeat order returns { ok: true, duplicate: true, order_id }.', security: [], responses: ok } },
      '/api/v1/packs': { get: { summary: 'Content library: series, packs, print items, product mapping', responses: ok } },
    },
  };
}

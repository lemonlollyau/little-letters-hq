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
        patch: { summary: 'Change a plan (any of: start_date, ship_to, is_gift, gift_from, gift_message, packs_total, letter_ending, voice_url, voice_message, notes, status, explorer)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object' } } } }, responses: ok },
      },
      '/api/v1/customers': { get: { summary: 'List or search customers (purchasers)', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }], responses: ok } },
      '/api/v1/customers/{id}': {
        get: { summary: 'Customer with explorers, orders, plans, every envelope and the timeline', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok },
        patch: { summary: 'Update notes/phone, or add_note to log a contact', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { notes: { type: 'string' }, phone: { type: 'string' }, add_note: { type: 'string' } } } } } }, responses: ok },
      },
      '/api/v1/shipments': { get: { summary: 'List envelopes', parameters: [{ name: 'status', in: 'query', schema: { type: 'string', enum: ['scheduled', 'in_run', 'printed', 'posted', 'cancelled'] } }, { name: 'due_by', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'pack_key', in: 'query', schema: { type: 'string' } }], responses: ok } },
      '/api/v1/shipments/posted': { post: { summary: 'Mark envelopes posted. Main packs send "Pack Posted" to Klaviyo, which emails the purchaser.', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['shipment_ids'], properties: { shipment_ids: { type: 'array', items: { type: 'integer' } }, posted_at: { type: 'string', format: 'date-time' }, send_email: { type: 'boolean', default: true }, tracking: { type: 'object', additionalProperties: { type: 'string' }, description: 'shipment id -> tracking number' } } } } } }, responses: ok } },
      '/api/v1/runs': {
        get: { summary: 'Recent print runs, or ?preview=YYYY-MM-DD to see what is due by then', parameters: [{ name: 'preview', in: 'query', schema: { type: 'string', format: 'date' } }], responses: ok },
        post: { summary: 'Create a print run from everything due', requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { due_by: { type: 'string', format: 'date' }, pack_keys: { type: 'array', items: { type: 'string' } }, shipment_ids: { type: 'array', items: { type: 'integer' } }, name: { type: 'string' } } } } } }, responses: ok },
      },
      '/api/v1/runs/{id}': { get: { summary: 'A run: print URLs, pick list and envelopes per pack', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok } },
      '/api/v1/runs/{id}/printed': { post: { summary: 'Mark all envelopes in a run printed', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok } },
      '/api/v1/runs/{id}/remove': { post: { summary: 'Take one envelope out of a run (back to the queue)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { shipment_id: { type: 'integer' } } } } } }, responses: ok } },
      '/api/v1/runs/{id}/addresses': { get: { summary: 'CSV of every address in the run', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: ok } },
      '/api/v1/import/shopify-json': { post: { summary: 'Import the JSON from <store>.myshopify.com/admin/orders.json?status=any&limit=250 (keeps child names and other line item properties). Paid orders only; existing orders skipped.', responses: ok } },
      '/api/v1/import/shopify-csv': { post: { summary: 'Import a Shopify orders export (text/csv body, or multipart "file"). Existing orders are skipped.', responses: ok } },
      '/api/v1/klaviyo/test': { post: { summary: 'Send sample Pack Posted and Explorer Details Received events to an email (is_test: true), for building Klaviyo flows', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string' } } } } } }, responses: ok } },
      '/api/v1/activity': { get: { summary: 'Recent activity log', parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer' } }], responses: ok } },
      '/api/v1/packs': { get: { summary: 'Content library: series, packs, print items, product mapping', responses: ok } },
    },
  };
}

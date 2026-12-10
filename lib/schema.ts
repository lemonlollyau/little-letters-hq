// Database schema as numbered migrations. They run automatically on the first query after a
// deploy. Never edit a migration that has shipped: add a new one with the next id.
//
// customers  = the purchaser (parent or gift giver). Emails go to them.
// explorers  = the child whose name goes on the letters.
// orders     = a Shopify order, kept with its raw JSON.
// plans      = one thing an order entitles a child to (12-month Season One, 3-month gift,
//              Christmas Pack, monthly subscription…), plus where it ships.
// shipments  = one envelope to post: a main pack or a postcard, with a due date and status.
// runs       = a print run: the shipments printed and packed together.
// activity   = the CRM timeline (order received, details added, printed, posted, emailed…).
//
// Calendar dates (start_date, due_date, birthday) are stored as 'YYYY-MM-DD' text so they never
// shift with time zones; moments in time (posted_at etc.) are timestamptz.

import { backfill } from './backfill';

export type Migration = { id: number; name: string; sql?: string; run?: (run: (text: string, params?: unknown[]) => Promise<Record<string, any>[]>) => Promise<unknown> };

export const MIGRATIONS: Migration[] = [
  {
    id: 1,
    name: 'initial schema',
    sql: `
create table customers (
  id serial primary key,
  shopify_customer_id text unique,
  email text not null unique,
  first_name text,
  last_name text,
  phone text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create sequence explorer_no_seq start 1;
create table explorers (
  id serial primary key,
  customer_id int not null references customers(id),
  first_name text not null,
  last_name text,
  age int,
  birthday text,
  explorer_no int unique,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create table orders (
  id serial primary key,
  shopify_order_id text unique,
  order_number text unique not null,
  customer_id int references customers(id),
  source text not null default 'manual',
  total_cents int,
  currency text,
  note text,
  ordered_at timestamptz not null default now(),
  imported_at timestamptz not null default now(),
  unmapped_items jsonb not null default '[]'::jsonb,
  raw jsonb
);
create table runs (
  id serial primary key,
  name text not null,
  status text not null default 'open',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create table plans (
  id serial primary key,
  order_id int references orders(id),
  customer_id int not null references customers(id),
  explorer_id int references explorers(id),
  product_key text not null,
  series_key text not null,
  line_ref text unique,
  status text not null default 'awaiting_details',
  is_gift boolean not null default false,
  gift_from text,
  gift_message text,
  start_date text,
  packs_total int,
  letter_ending text,
  voice_message boolean not null default false,
  voice_url text,
  ship_to_name text,
  address1 text,
  address2 text,
  suburb text,
  state text,
  postcode text,
  country text not null default 'AU',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table shipments (
  id serial primary key,
  plan_id int not null references plans(id) on delete cascade,
  pack_key text not null,
  seq int not null,
  kind text not null default 'main',
  due_date text not null,
  status text not null default 'scheduled',
  run_id int references runs(id),
  printed_at timestamptz,
  posted_at timestamptz,
  tracking_number text,
  email_status text,
  email_sent_at timestamptz,
  notes text not null default '',
  unique (plan_id, pack_key)
);
create index shipments_due on shipments (status, due_date);
create table activity (
  id serial primary key,
  customer_id int,
  order_id int,
  plan_id int,
  shipment_id int,
  type text not null,
  message text not null,
  data jsonb,
  actor text not null default 'system',
  created_at timestamptz not null default now()
);
create index activity_customer on activity (customer_id, created_at desc)
`,
  },
  {
    id: 2,
    name: 'explorer age band',
    sql: `alter table explorers add column if not exists age_band text`,
  },
  {
    id: 3,
    name: 'communications, drafts, questions, files, contacts, history, renewals, refunds, webhook log, settings',
    sql: `
create table if not exists communications (
  id serial primary key,
  customer_id int not null references customers(id),
  order_id int references orders(id),
  plan_id int references plans(id),
  direction text not null,
  inbox text not null default '',
  gmail_message_id text,
  gmail_thread_id text,
  gmail_draft_id text,
  occurred_at timestamptz,
  subject text,
  from_name text,
  from_email text,
  to_email text,
  summary text,
  body_text text,
  body_html text,
  attachment_names jsonb not null default '[]'::jsonb,
  status text not null default 'received',
  approved_by text,
  approved_at timestamptz,
  actor text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists communications_message on communications (inbox, gmail_message_id) where gmail_message_id is not null;
create unique index if not exists communications_draft on communications (inbox, gmail_draft_id) where gmail_draft_id is not null;
create index if not exists communications_customer on communications (customer_id, occurred_at desc);
create table if not exists questions (
  id serial primary key,
  customer_id int references customers(id),
  order_id int references orders(id),
  plan_id int references plans(id),
  type text not null default 'other',
  question text not null,
  status text not null default 'open',
  due_at timestamptz,
  source_communication_id int references communications(id),
  resolution text,
  actor text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);
create table if not exists plan_files (
  id serial primary key,
  plan_id int not null references plans(id) on delete cascade,
  kind text not null,
  file_name text not null,
  content_type text,
  size_bytes int,
  data_b64 text not null,
  actor text,
  created_at timestamptz not null default now()
);
create table if not exists customer_contacts (
  id serial primary key,
  customer_id int not null references customers(id) on delete cascade,
  name text,
  email text,
  role text not null default 'correspondent',
  is_primary_email boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists customer_contacts_email on customer_contacts (lower(email));
create table if not exists plan_changes (
  id serial primary key,
  plan_id int not null references plans(id) on delete cascade,
  kind text not null,
  old_value jsonb,
  new_value jsonb,
  actor text,
  communication_id int,
  created_at timestamptz not null default now()
);
create table if not exists refunds (
  id serial primary key,
  order_id int not null references orders(id),
  shopify_refund_id text unique,
  amount_cents int,
  reason text,
  refunded_at timestamptz,
  actor text,
  created_at timestamptz not null default now()
);
create table if not exists webhook_log (
  id serial primary key,
  topic text,
  shopify_id text,
  status text not null,
  message text,
  received_at timestamptz not null default now()
);
create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table plans add column if not exists sent_at timestamptz;
alter table plans add column if not exists sent_communication_id int;
alter table plans add column if not exists start_date_source text;
alter table plans add column if not exists start_date_confirmed_at timestamptz;
alter table plans add column if not exists auto_renew text not null default 'unknown';
alter table plans add column if not exists renewal_policy text;
alter table plans add column if not exists shopify_subscription_id text;
alter table plans add column if not exists renews_at text;
alter table plans add column if not exists renewal_of_plan_id int;
alter table orders add column if not exists financial_status text;
alter table orders add column if not exists fulfillment_status text;
alter table orders add column if not exists cancelled_at timestamptz;
alter table orders add column if not exists properties jsonb not null default '[]'::jsonb;
alter table explorers add column if not exists track text
`,
  },
  {
    id: 4,
    name: 'backfill existing records (properties, children on certificates, age bands, renewal defaults)',
    run: backfill,
  },
  {
    id: 5,
    name: 'certificates made in HQ (story choice, generated files) and private voice-message links',
    sql: `
alter table plans add column if not exists certificate_story text;
alter table plans add column if not exists certificate_for_plan_id int;
alter table plans add column if not exists voice_token text;
create unique index if not exists plans_voice_token_key on plans (voice_token) where voice_token is not null;
alter table plan_files add column if not exists generated boolean not null default false
`,
  },
];

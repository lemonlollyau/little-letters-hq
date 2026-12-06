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

export const MIGRATIONS: { id: number; name: string; sql: string }[] = [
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
];

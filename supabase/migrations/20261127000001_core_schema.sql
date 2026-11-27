-- HausPilot AI — core schema
-- Multi-tenant: every organization-owned row carries organization_id.
-- Cross-organization references are prevented with composite foreign keys
-- (child.ref_id, child.organization_id) -> parent(id, organization_id).

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles & organizations
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  locale text not null default 'de' check (locale in ('de', 'en', 'ru')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  country text not null default 'AT' check (country in ('AT', 'DE', 'CH', 'OTHER')),
  sender_email text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members(user_id);

-- Membership checks are SECURITY DEFINER so RLS policies can use them without
-- recursing into organization_members' own policies.
create or replace function public.is_org_member(org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_org_admin(org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = auth.uid() and m.role in ('owner', 'admin')
  );
$$;

-- ---------------------------------------------------------------------------
-- Subscriptions (written only by the Stripe webhook via service role)
-- ---------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'starter', 'pro', 'business')),
  status text not null default 'free' check (status in (
    'free', 'trialing', 'active', 'past_due', 'canceled', 'incomplete',
    'incomplete_expired', 'unpaid', 'paused')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.stripe_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

-- Effective apartment limit. Only a webhook-confirmed active/trialing
-- subscription unlocks a paid plan's limit.
create or replace function public.org_apartment_limit(org uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case
    when s.status in ('active', 'trialing') then
      case s.plan when 'starter' then 3 when 'pro' then 15 when 'business' then 50 else 2 end
    else 2
  end
  from public.subscriptions s where s.organization_id = org
  union all select 2
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Properties & apartments
-- ---------------------------------------------------------------------------
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  address text not null,
  city text not null,
  postal_code text not null,
  country text not null default 'AT' check (country in ('AT', 'DE', 'CH', 'OTHER')),
  property_type text not null default 'multi_family' check (property_type in (
    'multi_family', 'single_family', 'condominium', 'commercial', 'mixed_use', 'other')),
  planned_units integer check (planned_units is null or planned_units between 0 and 10000),
  construction_year integer check (construction_year is null or construction_year between 1000 and 2100),
  notes text,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);
create index properties_org_idx on public.properties(organization_id);

create table public.apartments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null,
  unit_number text not null check (char_length(unit_number) between 1 and 50),
  floor integer check (floor is null or floor between -10 and 200),
  area_sqm numeric(8, 2) check (area_sqm is null or area_sqm > 0),
  rooms numeric(4, 1) check (rooms is null or rooms > 0),
  monthly_rent numeric(10, 2) not null default 0 check (monthly_rent >= 0),
  operating_costs numeric(10, 2) not null default 0 check (operating_costs >= 0),
  status text not null default 'vacant' check (status in ('vacant', 'occupied', 'reserved', 'renovation')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (property_id, unit_number),
  foreign key (property_id, organization_id) references public.properties(id, organization_id) on delete cascade
);
create index apartments_org_idx on public.apartments(organization_id);
create index apartments_property_idx on public.apartments(property_id);

-- ---------------------------------------------------------------------------
-- Tenants & leases
-- ---------------------------------------------------------------------------
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 100),
  last_name text not null check (char_length(last_name) between 1 and 100),
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);
create index tenants_org_idx on public.tenants(organization_id);
create index tenants_name_idx on public.tenants(organization_id, last_name, first_name);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category text not null default 'other' check (category in (
    'rental_agreement', 'invoice', 'maintenance', 'property', 'tenant', 'other')),
  name text not null check (char_length(name) between 1 and 300),
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  property_id uuid,
  apartment_id uuid,
  tenant_id uuid,
  lease_id uuid,
  maintenance_request_id uuid,
  ai_extraction jsonb,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (property_id, organization_id) references public.properties(id, organization_id) on delete set null (property_id),
  foreign key (apartment_id, organization_id) references public.apartments(id, organization_id) on delete set null (apartment_id),
  foreign key (tenant_id, organization_id) references public.tenants(id, organization_id) on delete set null (tenant_id)
);
create index documents_org_idx on public.documents(organization_id, created_at desc);

create table public.leases (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  apartment_id uuid not null,
  tenant_id uuid not null,
  start_date date not null,
  end_date date,
  monthly_rent numeric(10, 2) not null check (monthly_rent >= 0),
  operating_costs numeric(10, 2) not null default 0 check (operating_costs >= 0),
  deposit numeric(10, 2) not null default 0 check (deposit >= 0),
  payment_due_day integer not null default 3 check (payment_due_day between 1 and 28),
  status text not null default 'active' check (status in ('draft', 'active', 'terminated', 'expired')),
  document_id uuid,
  important_clauses jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  check (end_date is null or end_date >= start_date),
  foreign key (apartment_id, organization_id) references public.apartments(id, organization_id) on delete cascade,
  foreign key (tenant_id, organization_id) references public.tenants(id, organization_id) on delete cascade,
  foreign key (document_id, organization_id) references public.documents(id, organization_id) on delete set null (document_id),
  -- An apartment cannot have two overlapping active leases.
  constraint leases_no_overlap exclude using gist (
    apartment_id with =,
    daterange(start_date, coalesce(end_date, 'infinity'::date), '[]') with &&
  ) where (status = 'active')
);
create index leases_org_idx on public.leases(organization_id);
create index leases_tenant_idx on public.leases(tenant_id);
create index leases_apartment_idx on public.leases(apartment_id);
create index leases_end_idx on public.leases(organization_id, end_date) where status = 'active';

alter table public.documents
  add foreign key (lease_id, organization_id) references public.leases(id, organization_id) on delete set null (lease_id);

-- ---------------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lease_id uuid not null,
  tenant_id uuid not null,
  apartment_id uuid not null,
  period_month date not null check (extract(day from period_month) = 1),
  due_date date not null,
  amount_due numeric(10, 2) not null check (amount_due >= 0),
  amount_paid numeric(10, 2) not null default 0 check (amount_paid >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'partially_paid', 'overdue')),
  paid_date date,
  last_reminder_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (lease_id, period_month),
  foreign key (lease_id, organization_id) references public.leases(id, organization_id) on delete cascade,
  foreign key (tenant_id, organization_id) references public.tenants(id, organization_id) on delete cascade,
  foreign key (apartment_id, organization_id) references public.apartments(id, organization_id) on delete cascade
);
create index payments_org_period_idx on public.payments(organization_id, period_month desc);
create index payments_status_idx on public.payments(organization_id, status);

create table public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  import_batch_id uuid not null,
  booking_date date not null,
  amount numeric(12, 2) not null,
  counterparty text,
  reference text,
  iban text,
  dedupe_hash text not null,
  match_status text not null default 'unmatched' check (match_status in ('unmatched', 'suggested', 'matched', 'ignored')),
  suggested_payment_id uuid,
  match_score integer,
  match_reason text,
  created_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, dedupe_hash),
  foreign key (suggested_payment_id, organization_id) references public.payments(id, organization_id) on delete set null (suggested_payment_id)
);
create index bank_transactions_org_idx on public.bank_transactions(organization_id, booking_date desc);

-- Individual receipts against an expected payment (manual or from bank import).
create table public.payment_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  payment_id uuid not null,
  amount numeric(10, 2) not null check (amount > 0),
  paid_on date not null,
  method text not null default 'bank_transfer' check (method in ('bank_transfer', 'cash', 'direct_debit', 'other')),
  bank_transaction_id uuid,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (payment_id, organization_id) references public.payments(id, organization_id) on delete cascade,
  foreign key (bank_transaction_id, organization_id) references public.bank_transactions(id, organization_id) on delete set null (bank_transaction_id)
);
create index payment_records_payment_idx on public.payment_records(payment_id);

-- ---------------------------------------------------------------------------
-- Maintenance
-- ---------------------------------------------------------------------------
create table public.contractors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  company text,
  trade text,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);
create index contractors_org_idx on public.contractors(organization_id);

create table public.maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null,
  apartment_id uuid,
  tenant_id uuid,
  contractor_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  category text not null default 'general' check (category in (
    'plumbing', 'electrical', 'heating', 'appliances', 'structural', 'windows_doors',
    'pest', 'cleaning', 'outdoor', 'general')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'emergency')),
  status text not null default 'new' check (status in (
    'new', 'waiting_review', 'assigned', 'in_progress', 'completed', 'cancelled')),
  reported_at timestamptz not null default now(),
  due_date date,
  completed_at timestamptz,
  estimated_cost numeric(10, 2) check (estimated_cost is null or estimated_cost >= 0),
  actual_cost numeric(10, 2) check (actual_cost is null or actual_cost >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (property_id, organization_id) references public.properties(id, organization_id) on delete cascade,
  foreign key (apartment_id, organization_id) references public.apartments(id, organization_id) on delete set null (apartment_id),
  foreign key (tenant_id, organization_id) references public.tenants(id, organization_id) on delete set null (tenant_id),
  foreign key (contractor_id, organization_id) references public.contractors(id, organization_id) on delete set null (contractor_id)
);
create index maintenance_org_status_idx on public.maintenance_requests(organization_id, status);
create index maintenance_property_idx on public.maintenance_requests(property_id);

alter table public.documents
  add foreign key (maintenance_request_id, organization_id)
  references public.maintenance_requests(id, organization_id) on delete set null (maintenance_request_id);

create table public.maintenance_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  request_id uuid not null,
  author_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  foreign key (request_id, organization_id) references public.maintenance_requests(id, organization_id) on delete cascade
);
create index maintenance_comments_request_idx on public.maintenance_comments(request_id, created_at);

-- ---------------------------------------------------------------------------
-- Tasks & notifications
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  description text,
  due_date date,
  status text not null default 'open' check (status in ('open', 'in_progress', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  source text not null default 'manual' check (source in ('manual', 'ai', 'system')),
  property_id uuid,
  tenant_id uuid,
  maintenance_request_id uuid,
  assigned_to uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (property_id, organization_id) references public.properties(id, organization_id) on delete set null (property_id),
  foreign key (tenant_id, organization_id) references public.tenants(id, organization_id) on delete set null (tenant_id),
  foreign key (maintenance_request_id, organization_id) references public.maintenance_requests(id, organization_id) on delete set null (maintenance_request_id)
);
create index tasks_org_idx on public.tasks(organization_id, status, due_date);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in (
    'lease_expiring', 'rent_overdue', 'maintenance_new', 'maintenance_unassigned', 'task_due', 'system')),
  title text not null,
  body text,
  link text,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Communication
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  tenant_id uuid not null,
  subject text not null check (char_length(subject) between 1 and 300),
  category text not null default 'general' check (category in (
    'general', 'payment', 'maintenance', 'contract', 'complaint', 'move')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (tenant_id, organization_id) references public.tenants(id, organization_id) on delete cascade
);
create index conversations_org_idx on public.conversations(organization_id, last_message_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null,
  direction text not null default 'outbound' check (direction in ('outbound', 'inbound', 'note')),
  -- 'whatsapp' is reserved for the future WhatsApp Business integration; no sender exists yet.
  channel text not null default 'email' check (channel in ('email', 'whatsapp', 'internal')),
  status text not null default 'draft' check (status in ('draft', 'sent', 'failed', 'received')),
  subject text,
  body text not null check (char_length(body) between 1 and 20000),
  to_address text,
  ai_generated boolean not null default false,
  provider_message_id text,
  error text,
  sent_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (conversation_id, organization_id) references public.conversations(id, organization_id) on delete cascade
);
create index messages_conversation_idx on public.messages(conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Activity log
-- ---------------------------------------------------------------------------
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  entity_type text not null,
  entity_id uuid,
  action text not null check (action in ('created', 'updated', 'deleted', 'status_changed')),
  summary text not null,
  created_at timestamptz not null default now()
);
create index activity_log_org_idx on public.activity_log(organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','organizations','subscriptions','properties','apartments','tenants',
    'documents','leases','payments','contractors','maintenance_requests','tasks','conversations','messages']
  loop
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- HausPilot AI — business logic: signup bootstrap, plan limits, occupancy sync,
-- payment status calculation, payment generation, activity log.

-- ---------------------------------------------------------------------------
-- New user bootstrap: profile + organization + owner membership + free plan
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  org_id uuid;
  org_name text;
begin
  insert into public.profiles (id, email, full_name, locale)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'locale', ''), 'de')
  );

  org_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'company_name', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    split_part(new.email, '@', 1)
  );

  insert into public.organizations (name, created_by)
  values (left(org_name, 200), new.id)
  returning id into org_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (org_id, new.id, 'owner');

  insert into public.subscriptions (organization_id) values (org_id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Plan restriction: apartment count limit (enforced in the database)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_apartment_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  current_count integer;
  max_allowed integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.organization_id::text));
  select count(*) into current_count from public.apartments where organization_id = new.organization_id;
  max_allowed := public.org_apartment_limit(new.organization_id);
  if current_count >= max_allowed then
    raise exception 'PLAN_LIMIT_REACHED: % of % apartments used', current_count, max_allowed
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger apartments_plan_limit
  before insert on public.apartments
  for each row execute function public.enforce_apartment_limit();

-- ---------------------------------------------------------------------------
-- Occupancy sync: apartment.status follows its current active lease
-- ---------------------------------------------------------------------------
create or replace function public.sync_apartment_status(apt uuid)
returns void language plpgsql security definer set search_path = public as $$
declare has_active boolean;
begin
  select exists (
    select 1 from public.leases l
    where l.apartment_id = apt and l.status = 'active'
      and l.start_date <= current_date
      and (l.end_date is null or l.end_date >= current_date)
  ) into has_active;

  if has_active then
    update public.apartments set status = 'occupied' where id = apt and status <> 'occupied';
  else
    update public.apartments set status = 'vacant' where id = apt and status = 'occupied';
  end if;
end $$;

create or replace function public.leases_sync_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.sync_apartment_status(old.apartment_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.sync_apartment_status(new.apartment_id);
  end if;
  return null;
end $$;

create trigger leases_sync_apartment
  after insert or update or delete on public.leases
  for each row execute function public.leases_sync_trigger();

-- ---------------------------------------------------------------------------
-- Payment status is derived, never set by the client
-- ---------------------------------------------------------------------------
create or replace function public.compute_payment_status()
returns trigger language plpgsql as $$
begin
  if new.amount_paid >= new.amount_due and new.amount_due > 0 then
    new.status := 'paid';
  elsif new.amount_due = 0 then
    new.status := 'paid';
  elsif new.amount_paid > 0 then
    new.status := 'partially_paid';
  elsif new.due_date < current_date then
    new.status := 'overdue';
  else
    new.status := 'pending';
  end if;
  if new.status <> 'paid' then
    new.paid_date := null;
  end if;
  return new;
end $$;

create trigger payments_status
  before insert or update on public.payments
  for each row execute function public.compute_payment_status();

-- Re-sum receipts into the expected payment.
create or replace function public.payment_records_sync()
returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  pid := coalesce(new.payment_id, old.payment_id);
  update public.payments p set
    amount_paid = coalesce((select sum(r.amount) from public.payment_records r where r.payment_id = pid), 0),
    paid_date = (select max(r.paid_on) from public.payment_records r where r.payment_id = pid)
  where p.id = pid;
  -- compute_payment_status clears paid_date again if not fully paid
  return null;
end $$;

create trigger payment_records_sync
  after insert or update or delete on public.payment_records
  for each row execute function public.payment_records_sync();

-- Daily: flip pending -> overdue once due date has passed.
create or replace function public.refresh_payment_statuses()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.payments set updated_at = now()
  where status = 'pending' and due_date < current_date;
  get diagnostics n = row_count;
  return n;
end $$;

-- Generate expected rent payments for a month from active leases.
-- SECURITY INVOKER: when called by a user, RLS limits it to their own org.
create or replace function public.generate_payments_for_month(p_org uuid, p_month date)
returns integer language plpgsql security invoker set search_path = public as $$
declare
  month_start date := date_trunc('month', p_month)::date;
  month_end date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  n integer;
begin
  insert into public.payments (organization_id, lease_id, tenant_id, apartment_id, period_month, due_date, amount_due)
  select l.organization_id, l.id, l.tenant_id, l.apartment_id, month_start,
         make_date(extract(year from month_start)::int, extract(month from month_start)::int, l.payment_due_day),
         l.monthly_rent + l.operating_costs
  from public.leases l
  where l.organization_id = p_org
    and l.status = 'active'
    and l.start_date <= month_end
    and (l.end_date is null or l.end_date >= month_start)
  on conflict (lease_id, period_month) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Daily apartment status refresh (leases starting/ending today).
create or replace function public.refresh_apartment_statuses()
returns void language plpgsql security definer set search_path = public as $$
declare a record;
begin
  update public.leases set status = 'expired'
  where status = 'active' and end_date is not null and end_date < current_date;
  for a in select id from public.apartments loop
    perform public.sync_apartment_status(a.id);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Activity log
-- ---------------------------------------------------------------------------
create or replace function public.log_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  j jsonb;
  oldj jsonb;
  label text;
  act text;
  org uuid;
begin
  if tg_op = 'DELETE' then j := to_jsonb(old); else j := to_jsonb(new); end if;
  org := (j ->> 'organization_id')::uuid;
  -- Skip when the whole organization is being deleted (cascade).
  if not exists (select 1 from public.organizations o where o.id = org) then
    return null;
  end if;

  act := case tg_op when 'INSERT' then 'created' when 'DELETE' then 'deleted' else 'updated' end;

  label := case tg_table_name
    when 'properties' then j ->> 'name'
    when 'apartments' then 'Whg. ' || (j ->> 'unit_number')
    when 'tenants' then (j ->> 'first_name') || ' ' || (j ->> 'last_name')
    when 'maintenance_requests' then j ->> 'title'
    when 'documents' then j ->> 'name'
    when 'tasks' then j ->> 'title'
    when 'leases' then 'Mietvertrag ab ' || to_char((j ->> 'start_date')::date, 'DD.MM.YYYY')
    when 'payment_records' then to_char((j ->> 'amount')::numeric, 'FM999G999D00') || ' €'
    else tg_table_name
  end;

  if tg_op = 'UPDATE' and tg_table_name in ('maintenance_requests', 'tasks') then
    oldj := to_jsonb(old);
    if (oldj ->> 'status') is distinct from (j ->> 'status') then
      act := 'status_changed';
      label := label || ' → ' || (j ->> 'status');
    end if;
  end if;

  insert into public.activity_log (organization_id, actor_id, entity_type, entity_id, action, summary)
  values (org, auth.uid(), tg_table_name,
          case when tg_op = 'DELETE' then null else (j ->> 'id')::uuid end, act, left(coalesce(label, tg_table_name), 300));
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['properties','apartments','tenants','leases','maintenance_requests','documents','tasks','payment_records']
  loop
    execute format('create trigger %I_activity after insert or update or delete on public.%I for each row execute function public.log_activity()', t, t);
  end loop;
end $$;


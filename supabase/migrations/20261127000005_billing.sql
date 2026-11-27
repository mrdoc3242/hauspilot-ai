-- Guard against out-of-order Stripe webhooks: only newer events may change a subscription.
alter table public.subscriptions add column if not exists last_event_at timestamptz;

-- Co-member directory (profiles are otherwise only readable by their owner).
create or replace function public.org_member_directory(p_org uuid)
returns table (user_id uuid, full_name text, email text, role text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.full_name, p.email, m.role, m.created_at
  from public.organization_members m join public.profiles p on p.id = m.user_id
  where m.organization_id = p_org and public.is_org_member(p_org)
  order by m.created_at;
$$;
revoke execute on function public.org_member_directory(uuid) from public, anon;
grant execute on function public.org_member_directory(uuid) to authenticated;

-- Demo organizations (created only by scripts/seed-demo.ts with the service role).
-- They are clearly flagged in the UI and get the Business limit without any subscription.
alter table public.organizations add column if not exists is_demo boolean not null default false;
revoke update on public.organizations from authenticated, anon;
grant update (name, country, sender_email) on public.organizations to authenticated;

create or replace function public.org_apartment_limit(org uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case
    when o.is_demo then 50
    when s.status in ('active', 'trialing') then
      case s.plan when 'starter' then 3 when 'pro' then 15 when 'business' then 50 else 2 end
    else 2
  end
  from public.organizations o left join public.subscriptions s on s.organization_id = o.id
  where o.id = org
  union all select 2
  limit 1;
$$;

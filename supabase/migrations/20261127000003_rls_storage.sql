-- HausPilot AI — Row Level Security & Storage
-- Every table has RLS enabled. Organization-owned tables are only visible to
-- members of that organization.

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.stripe_events enable row level security;  -- no policies: service role only

-- profiles: own row only
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- organizations
create policy organizations_select on public.organizations for select to authenticated using (public.is_org_member(id));
create policy organizations_update on public.organizations for update to authenticated
  using (public.is_org_admin(id)) with check (public.is_org_admin(id));

-- organization_members: members see co-members; only admins manage
create policy members_select on public.organization_members for select to authenticated using (public.is_org_member(organization_id));
create policy members_insert on public.organization_members for insert to authenticated with check (public.is_org_admin(organization_id));
create policy members_update on public.organization_members for update to authenticated
  using (public.is_org_admin(organization_id)) with check (public.is_org_admin(organization_id));
create policy members_delete on public.organization_members for delete to authenticated
  using (public.is_org_admin(organization_id) and user_id <> auth.uid());

-- subscriptions: readable by members, writable only by service role (webhook)
create policy subscriptions_select on public.subscriptions for select to authenticated using (public.is_org_member(organization_id));

-- Standard org-scoped CRUD policies
do $$
declare t text;
begin
  foreach t in array array[
    'properties','apartments','tenants','documents','leases','payments','bank_transactions','payment_records',
    'contractors','maintenance_requests','maintenance_comments','tasks','conversations','messages']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_org_member(organization_id))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_org_member(organization_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_org_member(organization_id))', t || '_delete', t);
  end loop;
end $$;

-- activity_log: read-only for members (written by triggers)
alter table public.activity_log enable row level security;
create policy activity_log_select on public.activity_log for select to authenticated using (public.is_org_member(organization_id));

-- notifications: personal
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- Clients must not forge derived columns on payments: amount_paid is maintained by
-- payment_records triggers. Revoke direct column updates from API roles.
revoke update on public.payments from authenticated, anon;
grant update (due_date, amount_due, notes, last_reminder_at) on public.payments to authenticated;

-- Lock down helper functions
revoke execute on function public.refresh_payment_statuses() from public, anon, authenticated;
revoke execute on function public.refresh_apartment_statuses() from public, anon, authenticated;
revoke execute on function public.sync_apartment_status(uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.generate_payments_for_month(uuid, date) to authenticated;
grant execute on function public.org_apartment_limit(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private buckets, objects stored under "<organization_id>/..."
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('documents', 'documents', false, 20971520,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('property-images', 'property-images', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.storage_object_org_access(object_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare first_segment text;
begin
  first_segment := split_part(object_name, '/', 1);
  if first_segment !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.is_org_member(first_segment::uuid);
end $$;

create policy "org members read files" on storage.objects for select to authenticated
  using (bucket_id in ('documents', 'property-images') and public.storage_object_org_access(name));
create policy "org members upload files" on storage.objects for insert to authenticated
  with check (bucket_id in ('documents', 'property-images') and public.storage_object_org_access(name));
create policy "org members update files" on storage.objects for update to authenticated
  using (bucket_id in ('documents', 'property-images') and public.storage_object_org_access(name));
create policy "org members delete files" on storage.objects for delete to authenticated
  using (bucket_id in ('documents', 'property-images') and public.storage_object_org_access(name));

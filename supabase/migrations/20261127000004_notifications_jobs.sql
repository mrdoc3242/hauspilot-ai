-- =============================================================================
-- Notifications + scheduled daily jobs
-- =============================================================================

-- Insert one notification per organization member (localized de/en, deduplicated per user).
create or replace function public.notify_org(
  p_org uuid, p_type text, p_title_de text, p_title_en text, p_body_de text, p_body_en text,
  p_link text, p_dedupe text, p_only_user uuid default null, p_exclude_user uuid default null
) returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  insert into public.notifications (organization_id, user_id, type, title, body, link, dedupe_key)
  select p_org, m.user_id, p_type,
         case when coalesce(pr.locale, 'de') = 'de' then p_title_de else p_title_en end,
         case when coalesce(pr.locale, 'de') = 'de' then p_body_de else p_body_en end,
         p_link, p_dedupe
  from public.organization_members m
  left join public.profiles pr on pr.id = m.user_id
  where m.organization_id = p_org
    and (p_only_user is null or m.user_id = p_only_user)
    and (p_exclude_user is null or m.user_id <> p_exclude_user)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- New maintenance request → notify the other members right away.
create or replace function public.notify_maintenance_new()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_org(
    new.organization_id, 'maintenance_new',
    'Neue Reparaturanfrage: ' || new.title, 'New maintenance request: ' || new.title,
    'Priorität: ' || case new.priority when 'low' then 'Niedrig' when 'medium' then 'Mittel' when 'high' then 'Hoch' else 'Notfall' end,
    'Priority: ' || initcap(new.priority),
    '/maintenance?ticket=' || new.id, 'maintenance_new:' || new.id,
    null, coalesce(new.created_by, auth.uid()));
  return new;
end $$;
create trigger maintenance_notify_new after insert on public.maintenance_requests
  for each row execute function public.notify_maintenance_new();

-- Daily job: statuses, rent schedule for the current month, reminders.
create or replace function public.run_daily_jobs()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_generated integer := 0;
  v_notified integer := 0;
  v_tmp integer;
begin
  perform public.refresh_apartment_statuses();

  for r in select id from public.organizations loop
    v_tmp := public.generate_payments_for_month(r.id, current_date);
    v_generated := v_generated + v_tmp;
  end loop;

  perform public.refresh_payment_statuses();

  -- Leases ending within 60 days
  for r in
    select l.id, l.organization_id, l.end_date, t.first_name || ' ' || t.last_name as tenant, a.unit_number
    from public.leases l join public.tenants t on t.id = l.tenant_id join public.apartments a on a.id = l.apartment_id
    where l.status = 'active' and l.end_date between current_date and current_date + 60
  loop
    v_notified := v_notified + public.notify_org(r.organization_id, 'lease_expiring',
      'Mietvertrag endet am ' || to_char(r.end_date, 'DD.MM.YYYY'), 'Lease ends on ' || to_char(r.end_date, 'YYYY-MM-DD'),
      r.tenant || ' · ' || r.unit_number, r.tenant || ' · ' || r.unit_number,
      '/contracts?expiring=90', 'lease_expiring:' || r.id || ':' || r.end_date);
  end loop;

  -- Overdue rent
  for r in
    select p.id, p.organization_id, p.period_month, p.amount_due - p.amount_paid as open_amount, t.first_name || ' ' || t.last_name as tenant
    from public.payments p join public.tenants t on t.id = p.tenant_id
    where p.status = 'overdue' or (p.status = 'partially_paid' and p.due_date < current_date)
  loop
    v_notified := v_notified + public.notify_org(r.organization_id, 'rent_overdue',
      'Miete überfällig: ' || r.tenant, 'Rent overdue: ' || r.tenant,
      to_char(r.period_month, 'MM/YYYY') || ' · offen ' || translate(to_char(r.open_amount, 'FM999G999G990D00'), ',.', '.,') || ' €',
      to_char(r.period_month, 'MM/YYYY') || ' · outstanding EUR ' || to_char(r.open_amount, 'FM999G999G990D00'),
      '/payments?status=overdue', 'rent_overdue:' || r.id);
  end loop;

  -- Unassigned maintenance older than 2 days
  for r in
    select m.id, m.organization_id, m.title from public.maintenance_requests m
    where m.contractor_id is null and m.status in ('new', 'waiting_review') and m.reported_at < now() - interval '2 days'
  loop
    v_notified := v_notified + public.notify_org(r.organization_id, 'maintenance_unassigned',
      'Noch nicht zugewiesen: ' || r.title, 'Still unassigned: ' || r.title,
      'Die Anfrage wartet seit über 2 Tagen auf eine Zuweisung.', 'This request has been waiting for more than 2 days.',
      '/maintenance?ticket=' || r.id, 'maintenance_unassigned:' || r.id);
  end loop;

  -- Tasks due today/tomorrow or overdue
  for r in
    select k.id, k.organization_id, k.title, k.due_date, k.assigned_to from public.tasks k
    where k.status <> 'done' and k.due_date is not null and k.due_date <= current_date + 1
  loop
    v_notified := v_notified + public.notify_org(r.organization_id, 'task_due',
      'Aufgabe fällig: ' || r.title, 'Task due: ' || r.title,
      'Fällig am ' || to_char(r.due_date, 'DD.MM.YYYY'), 'Due ' || to_char(r.due_date, 'YYYY-MM-DD'),
      '/tasks', 'task_due:' || r.id || ':' || r.due_date, r.assigned_to);
  end loop;

  return jsonb_build_object('payments_generated', v_generated, 'notifications_created', v_notified, 'ran_at', now());
end $$;

revoke execute on function public.notify_org(uuid, text, text, text, text, text, text, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.notify_maintenance_new() from public, anon, authenticated;
revoke execute on function public.run_daily_jobs() from public, anon, authenticated;
grant execute on function public.run_daily_jobs() to service_role;

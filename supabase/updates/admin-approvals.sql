-- =====================================================================
-- Update: an admin approves report decisions and bans
--
-- Only for a database created from an earlier supabase/schema.sql, before
-- admins were added. Run it once in Supabase > SQL Editor > New query.
-- A new project doesn't need it: schema.sql already includes all of this.
--
-- What changes: a new 'admin' role and an admin_requests table. A
-- moderator's decision on a report, a ban or a lifted ban now waits for an
-- admin's approval. An admin's own decisions take effect straight away.
-- Nothing else in the database changes, and no data is removed.
-- =====================================================================
begin;

alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('creator','financer','guardian','moderator','admin'));

-- A moderator's decision on a report, a ban or a lifted ban waits here until an admin approves it.
-- An admin's own decisions take effect straight away.
create table public.admin_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('report','ban','unban')),
  report_id uuid references public.reports(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  action text check (action in ('dismiss','warn','ban')),
  note text,
  by_id uuid references public.profiles(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  admin_note text,
  decided_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check ((kind = 'report') = (report_id is not null and action is not null))
);
create unique index admin_requests_one_per_report on public.admin_requests (report_id) where status = 'pending';
create unique index admin_requests_one_per_person on public.admin_requests (target_id, kind) where status = 'pending' and kind <> 'report';

create or replace function public.is_mod() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('moderator','admin') and status = 'active') $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and status = 'active') $$;

create or replace function public.notify_mods(msg text, link text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, text, href)
  select id, msg, link from profiles where role in ('moderator','admin') and status = 'active' $$;

create function public.notify_admins(msg text, link text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, text, href)
  select id, msg, link from profiles where role = 'admin' and status = 'active' $$;

-- These now return 'done' or 'requested' instead of nothing, so they are replaced.
drop function public.ban_user(uuid, text);
drop function public.unban_user(uuid);
drop function public.decide_report(uuid, text, text);

-- Moderators decide; an admin approves. A moderator's decision on a report, a ban or a
-- lifted ban becomes a request in admin_requests and changes nothing until an admin approves it.
-- An admin's own decisions take effect straight away.

-- These three carry out a decision. Only the functions below call them; the browser can't.
create or replace function public.apply_ban(uid uuid, reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from profiles where id = uid and role = 'admin') then raise exception 'Admins can''t be banned'; end if;
  update profiles set status = 'banned', ban_reason = coalesce(nullif(trim(reason), ''), 'Banned by Trust & Safety'), banned_at = now() where id = uid;
  perform notify(uid, 'Your account has been banned', '#safety');
end $$;

create or replace function public.apply_unban(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update profiles set status = 'active', ban_reason = null, banned_at = null where id = uid;
  update private_profiles set flag_cleared = true where id = uid;
  perform notify(uid, 'Your appeal was accepted and your ban was lifted', '#safety');
end $$;

create or replace function public.apply_report(rid uuid, action text, note text) returns void
language plpgsql security definer set search_path = public as $$
declare r reports;
begin
  select * into r from reports where id = rid for update;
  if r.status <> 'open' then raise exception 'This report is already decided'; end if;
  update reports set status = case action when 'dismiss' then 'dismissed' when 'warn' then 'warned' else 'banned' end,
                     decision = nullif(trim(note), ''), decided_at = now() where id = rid;
  if action = 'ban' then
    perform apply_ban(r.target_id, coalesce(nullif(trim(note), ''), 'Banned after a report'));
    if r.idea_id is not null then update ideas set removed = true where id = r.idea_id; end if;
  elsif action = 'warn' then
    update private_profiles set warnings = warnings + 1 where id = r.target_id;
    perform notify(r.target_id, 'Trust & Safety warning: ' || coalesce(nullif(trim(note), ''), 'please review the community rules'), '#safety');
  end if;
  perform notify(r.by_id, format('Your report about %s was %s', name_of(r.target_id),
                 case action when 'dismiss' then 'dismissed' when 'warn' then 'upheld with a warning' else 'upheld with a ban' end), '#safety');
end $$;

-- What a request asks for, in words: "ban Kai Mercer after a report".
create or replace function public.request_text(q public.admin_requests) returns text
language sql stable security definer set search_path = public as $$
  select case q.kind
    when 'ban' then 'ban ' || name_of(q.target_id)
    when 'unban' then 'lift ' || name_of(q.target_id) || '’s ban'
    else case q.action when 'dismiss' then 'dismiss the report about ' || name_of(q.target_id)
                       else q.action || ' ' || name_of(q.target_id) || ' after a report' end end $$;

create or replace function public.ask_admin(k text, rid uuid, uid uuid, act text, why text) returns text
language plpgsql security definer set search_path = public as $$
declare q admin_requests;
begin
  if exists (select 1 from admin_requests where status = 'pending' and (report_id = rid or (k <> 'report' and kind = k and target_id = uid))) then
    raise exception 'This is already waiting for the admin''s approval';
  end if;
  insert into admin_requests (kind, report_id, target_id, action, note, by_id)
  values (k, rid, uid, act, nullif(trim(why), ''), auth.uid()) returning * into q;
  perform notify_admins(format('%s asks to %s', name_of(auth.uid()), request_text(q)), '#safety');
  return 'requested';
end $$;

-- Each returns 'done' when it took effect (an admin) or 'requested' when it waits for one (a moderator).
create or replace function public.ban_user(uid uuid, reason text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() then raise exception 'Only moderators can ban accounts'; end if;
  if uid = auth.uid() then raise exception 'You can''t ban yourself'; end if;
  if exists (select 1 from profiles where id = uid and role = 'admin') then raise exception 'Admins can''t be banned'; end if;
  if not exists (select 1 from profiles where id = uid and status = 'active') then raise exception 'This account is already banned'; end if;
  if is_admin() then perform apply_ban(uid, reason); return 'done'; end if;
  return ask_admin('ban', null, uid, null, coalesce(nullif(trim(reason), ''), 'Banned by Trust & Safety'));
end $$;

create or replace function public.unban_user(uid uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() then raise exception 'Only moderators can lift bans'; end if;
  if not exists (select 1 from profiles where id = uid and status = 'banned') then raise exception 'This account isn''t banned'; end if;
  if is_admin() then perform apply_unban(uid); return 'done'; end if;
  return ask_admin('unban', null, uid, null, null);
end $$;

create or replace function public.clear_flag(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() then raise exception 'Only moderators can do this'; end if;
  update private_profiles set flag_cleared = true, warnings = warnings + 1 where id = uid;
  perform notify(uid, 'Trust & Safety warning: your collaboration feedback is low. Another low rating may lead to a ban.', '#safety');
end $$;

create or replace function public.decide_report(rid uuid, action text, note text) returns text
language plpgsql security definer set search_path = public as $$
declare r reports;
begin
  if not is_mod() then raise exception 'Only moderators can decide reports'; end if;
  select * into r from reports where id = rid;
  if r.id is null then raise exception 'Report not found'; end if;
  if r.status <> 'open' then raise exception 'This report is already decided'; end if;
  if action not in ('dismiss','warn','ban') then raise exception 'Unknown decision'; end if;
  if action = 'ban' and exists (select 1 from profiles where id = r.target_id and role = 'admin') then raise exception 'Admins can''t be banned'; end if;
  if not is_admin() then return ask_admin('report', rid, r.target_id, action, note); end if;
  -- An admin deciding directly closes a moderator's request about the same report.
  perform notify(q.by_id, format('The admin decided the report about %s directly, so your request was closed', name_of(r.target_id)), '#safety')
     from admin_requests q where q.report_id = rid and q.status = 'pending';
  update admin_requests set status = 'declined', admin_note = 'The admin decided this report directly', decided_by = auth.uid(), decided_at = now()
   where report_id = rid and status = 'pending';
  perform apply_report(rid, action, note);
  return 'done';
end $$;

create or replace function public.decide_request(qid uuid, ok boolean, note text) returns void
language plpgsql security definer set search_path = public as $$
declare q admin_requests;
begin
  if not is_admin() then raise exception 'Only an admin can approve this'; end if;
  select * into q from admin_requests where id = qid for update;
  if q.id is null or q.status <> 'pending' then raise exception 'This request is already decided'; end if;
  if ok then
    if q.kind = 'report' then perform apply_report(q.report_id, q.action, q.note);
    elsif q.kind = 'ban' then perform apply_ban(q.target_id, q.note);
    else perform apply_unban(q.target_id);
    end if;
  end if;
  update admin_requests set status = case when ok then 'approved' else 'declined' end, admin_note = nullif(trim(decide_request.note), ''),
                            decided_by = auth.uid(), decided_at = now() where id = qid;
  perform notify(q.by_id, format('The admin %s your request to %s%s', case when ok then 'approved' else 'declined' end,
                 request_text(q), coalesce('. ' || nullif(trim(note), ''), '')), '#safety');
end $$;

alter table public.admin_requests enable row level security;
-- Requests are made and decided only through the functions above.
create policy "moderators and admins" on public.admin_requests for select to authenticated using (is_mod());

-- Privileges, exactly as at the end of schema.sql.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.profile_cards, public.socials, public.connections, public.ideas, public.idea_versions,
  public.contributions, public.comments, public.projects, public.project_members, public.project_posts, public.project_log,
  public.project_files, public.project_tools, public.ratings, public.calls, public.interests to anon, authenticated;
grant select on public.private_profiles, public.shares, public.reports, public.admin_requests, public.guardian_requests, public.pitches, public.notifications to authenticated;
grant insert on public.ideas, public.contributions, public.comments, public.project_posts, public.project_log, public.project_files,
  public.project_tools, public.ratings, public.reports, public.calls, public.interests to authenticated;
grant update (name, bio, location, domains, skills, fin_type) on public.profiles to authenticated;
grant update (title, summary, body, domains, tags, visibility, circle, license, form, last_note) on public.ideas to authenticated;
grant update (read) on public.notifications to authenticated;
grant delete on public.comments, public.project_files, public.project_tools, public.socials, public.calls to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.try_uuid(text), public.is_active(uuid), public.is_mod(), public.is_admin(), public.is_minor(uuid), public.guardian_of(uuid),
  public.is_guardian_of(uuid), public.can_act(), public.crosses_age(uuid, uuid), public.in_network(uuid, uuid),
  public.idea_visible(public.ideas), public.idea_visible_id(uuid), public.contrib_visible(public.contributions),
  public.is_member(uuid, uuid), public.project_visible(uuid), public.project_active(uuid), public.socials_visible(uuid),
  public.can_contribute(uuid), public.handle_available(text)
  to anon, authenticated;
grant execute on function
  public.link_my_minors(), public.accept_contribution(uuid), public.decline_contribution(uuid), public.ask_credit(uuid, uuid),
  public.flag_strong_match(uuid, uuid), public.create_project(uuid, text, text, text), public.complete_project(uuid),
  public.ban_user(uuid, text), public.unban_user(uuid), public.clear_flag(uuid), public.decide_report(uuid, text, text),
  public.decide_request(uuid, boolean, text),
  public.review_idea(uuid, text, text), public.connect_with(uuid), public.share_contact(uuid), public.add_social(text, text),
  public.resolve_guardian(uuid, boolean), public.review_share(uuid, boolean, text), public.respond_interest(uuid, boolean), public.send_pitch(uuid, uuid, uuid, text),
  public.flagged(uuid)
  to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.admin_requests;
  end if;
end $$;

commit;

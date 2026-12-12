-- =====================================================================
-- Storming database for Supabase
-- Run once in Supabase > SQL Editor > New query.
--
-- The browser is never trusted. Every rule the site shows is enforced here:
-- who can see an idea, guardian approval for members aged 14 to 17,
-- moderator powers, the admin's approval of report decisions and bans,
-- and which fields a person may change.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  handle text not null check (handle ~ '^[A-Za-z0-9_.]{2,30}$'),
  -- Moderators and admins are set in the SQL Editor; nobody can sign up as one.
  role text not null default 'creator' check (role in ('creator','financer','guardian','moderator','admin')),
  fin_type text check (fin_type in ('Production house','Agency','NGO','Startup / company','Law firm','Music label','VC fund')),
  bio text not null default '' check (char_length(bio) <= 300),
  location text not null default '' check (char_length(location) <= 60),
  domains text[] not null default '{}',
  skills text[] not null default '{}' check (cardinality(skills) <= 30),
  status text not null default 'active' check (status in ('active','banned')),
  ban_reason text,
  banned_at timestamptz,
  joined_at timestamptz not null default now()
);
create unique index profiles_handle_key on public.profiles (lower(handle));

-- Age, guardian and moderation details: only the person, their guardian and moderators can read these.
create table public.private_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  dob date not null,
  guardian_email text,
  guardian_id uuid references public.profiles(id) on delete set null,
  supervision text check (supervision in ('pending','confirmed','declined')),
  warnings int not null default 0,
  flag_cleared boolean not null default false
);
create index on public.private_profiles (guardian_id);
create index on public.private_profiles (guardian_email);

create table public.socials (
  user_id uuid not null references public.profiles(id) on delete cascade,
  net text not null check (net in ('discord','bluesky','linkedin','youtube','spotify','github','instagram','behance')),
  handle text not null check (char_length(trim(handle)) between 1 and 80),
  primary key (user_id, net)
);

create table public.connections (
  a uuid not null references public.profiles(id) on delete cascade,
  b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);

create table public.shares (
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id)
);

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 90),
  summary text not null check (char_length(trim(summary)) between 1 and 200),
  body text not null check (char_length(trim(body)) between 20 and 5000),
  domains text[] not null check (cardinality(domains) between 1 and 3
    and domains <@ array['music','fashion','movies','shows','plays','script','software','art','research','social','business','law']::text[]),
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  visibility text not null default 'public' check (visibility in ('public','network','circle','private')),
  circle uuid[] not null default '{}',
  license text not null default 'standard' check (license in ('standard','cc-by','cc-by-nc','cc-by-nd','open')),
  form jsonb not null default '{}',
  credits uuid[] not null default '{}',
  status text not null default 'open' check (status in ('open','project')),
  project_id uuid,
  review text check (review in ('pending','approved','rejected')),
  review_note text,
  removed boolean not null default false,
  fp text,
  last_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index on public.ideas (author_id);
create index on public.ideas (created_at desc);

create table public.idea_versions (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  at timestamptz not null default now(),
  note text not null,
  fp text not null
);
create index on public.idea_versions (idea_id, at);

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (char_length(trim(role)) between 1 and 60),
  message text not null check (char_length(trim(message)) between 1 and 1500),
  visibility text not null default 'public' check (visibility in ('public','private')),
  skills text[] not null default '{}',
  hours int not null default 0 check (hours between 0 and 60),
  mode text not null default 'remote' check (mode in ('remote','in-person','hybrid')),
  answers jsonb not null default '{}',
  accepts_ownership boolean not null default true,
  agreed boolean not null check (agreed),
  status text not null default 'pending' check (status in ('pending','awaiting-guardian','accepted','declined','withdrawn')),
  created_at timestamptz not null default now()
);
create unique index contributions_one_live on public.contributions (idea_id, user_id)
  where status in ('pending','awaiting-guardian','accepted');

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(trim(text)) between 1 and 1200),
  created_at timestamptz not null default now()
);
create index on public.comments (idea_id, created_at);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 90),
  description text not null default '' check (char_length(description) <= 600),
  visibility text not null default 'public' check (visibility in ('public','private')),
  status text not null default 'active' check (status in ('active','completed')),
  license text not null,
  ownership text not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
alter table public.ideas add constraint ideas_project_fk foreign key (project_id) references public.projects(id) on delete set null;

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'Contributor',
  share int not null default 0 check (share between 0 and 100),
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index on public.project_members (user_id);

create table public.project_posts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(trim(text)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.project_log (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('update','in-person','milestone')),
  text text not null check (char_length(trim(text)) between 1 and 1500),
  at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  size bigint not null default 0 check (size >= 0),
  type text not null default 'application/octet-stream',
  path text,
  created_at timestamptz not null default now()
);

create table public.project_tools (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  added_by uuid not null references public.profiles(id) on delete cascade,
  tool text not null check (tool in ('github','gitlab','figma','gdrive','notion','discord','youtube','spotify','overleaf','other')),
  url text not null check (url ~ '^https://[^\s]+\.[^\s]+$' and char_length(url) <= 500),
  label text not null default '' check (char_length(label) <= 60),
  created_at timestamptz not null default now()
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  text text not null default '' check (char_length(text) <= 200),
  created_at timestamptz not null default now(),
  unique (from_id, to_id, project_id),
  check (from_id <> to_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  by_id uuid references public.profiles(id) on delete set null,
  target_id uuid not null references public.profiles(id) on delete cascade,
  idea_id uuid references public.ideas(id) on delete set null,
  original_id uuid references public.ideas(id) on delete set null,
  reason text not null check (reason in ('theft','feedback','harassment','minor','spam')),
  details text not null default '' check (char_length(details) <= 1200),
  status text not null default 'open' check (status in ('open','dismissed','warned','banned')),
  decision text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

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

create table public.guardian_requests (
  id uuid primary key default gen_random_uuid(),
  minor_id uuid not null references public.profiles(id) on delete cascade,
  -- Empty until the guardian joins. Requests made before then wait for them.
  guardian_id uuid references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('account','contribute','accept','social','share','connect','pitch')),
  detail text not null,
  ref uuid,
  data jsonb,
  -- 'review': the guardian approved sharing contact details with an adult, and Trust & Safety checks it next.
  status text not null default 'pending' check (status in ('pending','review','approved','denied')),
  review_note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  reviewed_at timestamptz
);
create index on public.guardian_requests (guardian_id, status);

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  financer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 80),
  detail text not null check (char_length(trim(detail)) between 1 and 600),
  budget text not null check (char_length(trim(budget)) between 1 and 60),
  deadline date not null,
  domains text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.interests (
  id uuid primary key default gen_random_uuid(),
  financer_id uuid not null references public.profiles(id) on delete cascade,
  idea_id uuid references public.ideas(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 40),
  amount text not null check (char_length(trim(amount)) between 1 and 80),
  message text not null check (char_length(trim(message)) between 1 and 800),
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  check ((idea_id is null) <> (project_id is null))
);

create table public.pitches (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  idea_id uuid not null references public.ideas(id) on delete cascade,
  call_id uuid references public.calls(id) on delete set null,
  message text not null check (char_length(trim(message)) between 1 and 800),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  href text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- Helpers used by the security rules. They run with the owner's rights so
-- they can look at private details without exposing them.
-- ---------------------------------------------------------------------
create function public.try_uuid(t text) returns uuid language plpgsql immutable as $$
begin return t::uuid; exception when others then return null; end $$;

create function public.is_active(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select status = 'active' from profiles where id = uid), false) $$;

create function public.is_mod() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('moderator','admin') and status = 'active') $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and status = 'active') $$;

create function public.is_minor(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.role = 'creator' and pp.dob > (current_date - interval '18 years')
                   from profiles p join private_profiles pp on pp.id = p.id where p.id = uid), false) $$;

create function public.guardian_of(uid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select guardian_id from private_profiles where id = uid $$;

create function public.is_guardian_of(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from private_profiles where id = uid and guardian_id = auth.uid()) $$;

-- Active, and not turned down by their guardian. Members aged 14 to 17 take part from the start;
-- contact with adults waits for their guardian, and their posts for Trust & Safety.
create function public.can_act() returns boolean
language sql stable security definer set search_path = public as $$
  select is_active(auth.uid())
    and not exists (select 1 from private_profiles where id = auth.uid() and supervision = 'declined') $$;

-- An adult and a supervised member, where the adult is not that member's guardian.
create function public.crosses_age(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (is_minor($1) and not is_minor($2) and guardian_of($1) is distinct from $2)
      or (is_minor($2) and not is_minor($1) and guardian_of($2) is distinct from $1) $$;

create function public.in_network(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select $1 = $2 or exists (select 1 from connections c where c.a = $1 and c.b = $2) $$;

create function public.name_of(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select name from profiles where id = uid), 'Someone') $$;

create function public.idea_visible(i public.ideas) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when is_mod() then true
    when auth.uid() is null then i.visibility = 'public' and not i.removed and is_active(i.author_id)
                                 and i.review is distinct from 'pending' and i.review is distinct from 'rejected'
    when i.author_id = auth.uid() then true
    when is_guardian_of(i.author_id) then true
    when i.removed or not is_active(i.author_id) then false
    when i.review in ('pending','rejected') then false
    when exists (select 1 from contributions c where c.idea_id = i.id and c.user_id = auth.uid() and c.status = 'accepted') then true
    when i.visibility = 'public' then true
    when i.visibility = 'network' then in_network(i.author_id, auth.uid())
    when i.visibility = 'circle' then auth.uid() = any (i.circle)
    else false end $$;

create function public.idea_visible_id(iid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select idea_visible(i) from ideas i where i.id = iid), false) $$;

create function public.contrib_visible(c public.contributions) returns boolean
language sql stable security definer set search_path = public as $$
  select is_mod() or c.user_id = auth.uid() or is_guardian_of(c.user_id)
    or exists (select 1 from ideas i where i.id = c.idea_id and (i.author_id = auth.uid() or is_guardian_of(i.author_id))
               -- a supervised member's message reaches an adult only after their guardian approves it
               and not (c.status = 'awaiting-guardian' and is_minor(c.user_id) and not is_minor(i.author_id)))
    or (c.visibility = 'public' and c.status not in ('awaiting-guardian','withdrawn') and is_active(c.user_id)
        and idea_visible_id(c.idea_id)) $$;

create function public.is_member(pid uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from project_members where project_id = pid and user_id = uid) $$;

create function public.project_visible(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects p where p.id = pid and (p.visibility = 'public' or is_mod()
    or exists (select 1 from project_members m where m.project_id = p.id and (m.user_id = auth.uid() or is_guardian_of(m.user_id))))) $$;

create function public.project_active(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects where id = pid and status = 'active') $$;

create function public.socials_visible(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() = uid or is_mod() or is_guardian_of(uid) then true
    when not is_active(uid) then false
    when not is_minor(uid) then true
    else exists (select 1 from shares s where s.from_id = uid and s.to_id = auth.uid()) end $$;

create function public.flagged(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_active(uid)
    and not coalesce((select flag_cleared from private_profiles where id = uid), false)
    and coalesce((select count(*) >= 3 and avg(stars) < 2.5 from ratings where to_id = uid), false) $$;

create function public.can_contribute(iid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select can_act()
    and exists (select 1 from ideas i join profiles me on me.id = auth.uid()
                where i.id = iid and i.author_id <> auth.uid() and idea_visible(i) and me.role = 'creator'
                  and (not is_minor(auth.uid()) or coalesce((i.form->>'minors')::boolean, false)))
    and not exists (select 1 from contributions c where c.idea_id = iid and c.user_id = auth.uid()
                    and c.status in ('pending','awaiting-guardian','accepted')) $$;

create function public.notify(uid uuid, msg text, link text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, text, href) select uid, msg, link where uid is not null $$;

create function public.notify_mods(msg text, link text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, text, href)
  select id, msg, link from profiles where role in ('moderator','admin') and status = 'active' $$;

create function public.notify_admins(msg text, link text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, text, href)
  select id, msg, link from profiles where role = 'admin' and status = 'active' $$;

create function public.idea_fp(t text, s text, b text, at timestamptz) returns text
language sql immutable as $$
  select encode(sha256(convert_to(t || '|' || s || '|' || b || '|' || at::text, 'UTF8')), 'hex') $$;

-- ---------------------------------------------------------------------
-- Accounts: created from the sign-up form's details, with the age rules.
-- ---------------------------------------------------------------------
create function public.link_guardian(minor uuid, guardian uuid) returns void
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update private_profiles set guardian_id = guardian, supervision = 'pending' where id = minor;
  insert into connections (a, b) values (minor, guardian), (guardian, minor) on conflict do nothing;
  -- requests the member made before their guardian joined
  update guardian_requests set guardian_id = guardian where minor_id = minor and guardian_id is null;
  get diagnostics n = row_count;
  insert into guardian_requests (minor_id, guardian_id, kind, detail)
    values (minor, guardian, 'account', format('Confirm %s’s supervised account', name_of(minor)));
  perform notify(guardian, format('%s joined Storming and named you as their guardian%s', name_of(minor),
                 case when n = 1 then '. 1 more request is waiting for you' when n > 1 then format('. %s more requests are waiting for you', n) else '' end),
                 '#safety');
end $$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role text := coalesce(nullif(m->>'role', ''), 'creator');
  v_dob date;
  v_age int;
  v_gmail text := lower(nullif(trim(m->>'guardian_email'), ''));
  v_guardian uuid;
begin
  if v_role not in ('creator','financer','guardian') then raise exception 'That account type isn''t available'; end if;
  begin v_dob := (m->>'dob')::date; exception when others then v_dob := null; end;
  if v_dob is null then raise exception 'Add your date of birth'; end if;
  v_age := extract(year from age(current_date, v_dob));
  if v_age < 14 then raise exception 'Storming is for people aged 14 and over'; end if;
  if v_role <> 'creator' and v_age < 18 then raise exception 'This account type is for people aged 18 and over'; end if;
  if v_age < 18 and v_gmail is null then raise exception 'Add your parent or guardian''s email'; end if;
  if v_age < 18 and v_gmail = lower(new.email) then raise exception 'Use your parent or guardian''s own email'; end if;

  insert into profiles (id, name, handle, role, fin_type, domains)
  values (new.id, trim(m->>'name'), m->>'handle', v_role,
          case when v_role = 'financer' then m->>'fin_type' end,
          coalesce(array(select jsonb_array_elements_text(m->'domains')), '{}'));
  insert into private_profiles (id, dob, guardian_email, supervision)
  values (new.id, v_dob, case when v_age < 18 then v_gmail end, case when v_age < 18 then 'pending' end);

  if v_age < 18 then
    select p.id into v_guardian from profiles p join auth.users u on u.id = p.id
     where p.role = 'guardian' and p.status = 'active' and lower(u.email) = v_gmail
       and u.email_confirmed_at is not null limit 1;
    if v_guardian is not null then perform link_guardian(new.id, v_guardian); end if;
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- A guardian links the members who named their email at sign-up.
create function public.link_my_minors() returns int
language plpgsql security definer set search_path = public as $$
declare v_email text; n int := 0; r record;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'guardian' and status = 'active') then return 0; end if;
  select lower(email) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then return 0; end if;
  for r in select pp.id from private_profiles pp where pp.guardian_email = v_email and pp.guardian_id is null loop
    perform link_guardian(r.id, auth.uid()); n := n + 1;
  end loop;
  return n;
end $$;

create function public.handle_available(h text) returns boolean
language sql stable security definer set search_path = public as $$
  select h ~ '^[A-Za-z0-9_.]{2,30}$' and not exists (select 1 from profiles where lower(handle) = lower(h)) $$;

-- ---------------------------------------------------------------------
-- Ideas: server time, fingerprint and version record; supervised review.
-- ---------------------------------------------------------------------
create function public.ideas_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.author_id := auth.uid();
  new.created_at := now();
  new.updated_at := null;
  new.status := 'open';
  new.project_id := null;
  new.removed := false;
  new.review_note := null;
  new.last_note := null;
  new.review := case when is_minor(new.author_id) and new.visibility <> 'private' then 'pending' end;
  new.fp := idea_fp(new.title, new.summary, new.body, new.created_at);
  return new;
end $$;

create function public.ideas_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  insert into idea_versions (idea_id, at, note, fp) values (new.id, new.created_at, 'Filed', new.fp);
  if new.review = 'pending' then
    perform notify_mods('A supervised member’s post is waiting for review', '#safety');
    perform notify(guardian_of(new.author_id), format('%s posted “%s”. It’s waiting for review.', name_of(new.author_id), new.title), '#idea-' || new.id);
  end if;
  foreach cid in array new.credits loop
    perform notify((select author_id from ideas where id = cid and author_id <> new.author_id),
                   format('%s credited your idea in “%s”', name_of(new.author_id), new.title), '#idea-' || new.id);
  end loop;
  return null;
end $$;

create function public.ideas_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.title, new.summary, new.body, new.domains, new.tags, new.form, new.license)
     is distinct from (old.title, old.summary, old.body, old.domains, old.tags, old.form, old.license) then
    new.updated_at := now();
  end if;
  if old.visibility = 'private' and new.visibility <> 'private' and old.review is null and is_minor(new.author_id) then
    new.review := 'pending';
  end if;
  return new;
end $$;

create function public.ideas_after_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.updated_at is distinct from old.updated_at then
    insert into idea_versions (idea_id, at, note, fp)
    values (new.id, new.updated_at, coalesce(nullif(trim(new.last_note), ''), 'Edited'),
            idea_fp(new.title, new.summary, new.body, new.updated_at));
  end if;
  if new.review = 'pending' and old.review is distinct from 'pending' and tg_op = 'UPDATE' and old.visibility = 'private' then
    perform notify_mods('A supervised member’s post is waiting for review', '#safety');
  end if;
  return null;
end $$;

create trigger ideas_bi before insert on public.ideas for each row execute function public.ideas_before_insert();
create trigger ideas_ai after insert on public.ideas for each row execute function public.ideas_after_insert();
create trigger ideas_bu before update on public.ideas for each row execute function public.ideas_before_update();
create trigger ideas_au after update on public.ideas for each row execute function public.ideas_after_update();

-- ---------------------------------------------------------------------
-- Contributions and comments
-- ---------------------------------------------------------------------
create function public.contributions_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_author uuid;
begin
  new.user_id := auth.uid();
  new.created_at := now();
  select author_id into v_author from ideas where id = new.idea_id;
  new.status := case when is_minor(new.user_id) and not is_minor(v_author)
                      and guardian_of(new.user_id) is distinct from v_author
                     then 'awaiting-guardian' else 'pending' end;
  return new;
end $$;

create function public.contributions_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare i ideas;
begin
  select * into i from ideas where id = new.idea_id;
  if new.status = 'awaiting-guardian' then
    insert into guardian_requests (minor_id, guardian_id, kind, detail, ref)
    values (new.user_id, guardian_of(new.user_id), 'contribute',
            format('Send a contribution to “%s” by %s (adult)', i.title, name_of(i.author_id)), new.id);
    perform notify(guardian_of(new.user_id), format('%s asked to send a contribution to an adult’s idea', name_of(new.user_id)), '#safety');
  else
    perform notify(i.author_id, format('%s sent a %s contribution to “%s”', name_of(new.user_id), new.visibility, i.title), '#idea-' || i.id);
    perform notify(guardian_of(i.author_id), format('%s sent a contribution to %s’s idea', name_of(new.user_id), name_of(i.author_id)), '#idea-' || i.id);
  end if;
  return null;
end $$;

create trigger contributions_bi before insert on public.contributions for each row execute function public.contributions_before_insert();
create trigger contributions_ai after insert on public.contributions for each row execute function public.contributions_after_insert();

create function public.comments_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.user_id := auth.uid(); new.created_at := now(); return new; end $$;

create function public.comments_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare i ideas;
begin
  select * into i from ideas where id = new.idea_id;
  if i.author_id <> new.user_id then
    perform notify(i.author_id, format('%s commented on “%s”', name_of(new.user_id), i.title), '#idea-' || i.id);
  end if;
  if guardian_of(i.author_id) is not null and guardian_of(i.author_id) <> new.user_id and i.author_id <> new.user_id then
    perform notify(guardian_of(i.author_id), format('%s commented on %s’s idea', name_of(new.user_id), name_of(i.author_id)), '#idea-' || i.id);
  end if;
  return null;
end $$;

create trigger comments_bi before insert on public.comments for each row execute function public.comments_before_insert();
create trigger comments_ai after insert on public.comments for each row execute function public.comments_after_insert();

-- Accepting adds the person to the project too, if one exists.
create function public.join_project_if_any(cid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c contributions; i ideas; p projects;
begin
  select * into c from contributions where id = cid;
  select * into i from ideas where id = c.idea_id;
  if c.status <> 'accepted' or i.project_id is null then return; end if;
  select * into p from projects where id = i.project_id;
  if is_member(p.id, c.user_id) then return; end if;
  insert into project_members (project_id, user_id, role, share)
  values (p.id, c.user_id, c.role, case when p.ownership = 'credit' then 0 else least(coalesce((i.form->>'share')::int, 0), 10) end);
  insert into project_log (project_id, user_id, type, text) values (p.id, p.owner_id, 'milestone', format('%s joined as %s.', name_of(c.user_id), c.role));
  perform notify(c.user_id, format('You’re on the team for “%s”', p.title), '#project-' || p.id);
end $$;

create function public.accept_contribution(cid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c contributions; i ideas; me uuid := auth.uid();
begin
  select * into c from contributions where id = cid for update;
  if not found then raise exception 'Contribution not found'; end if;
  select * into i from ideas where id = c.idea_id;
  if i.author_id is distinct from me or not is_active(me) then raise exception 'Only the idea''s creator can accept contributions'; end if;
  if c.status <> 'pending' then raise exception 'This contribution isn''t waiting for a decision'; end if;
  if is_minor(me) and not is_minor(c.user_id) and guardian_of(me) is distinct from c.user_id then
    update contributions set status = 'awaiting-guardian' where id = cid;
    insert into guardian_requests (minor_id, guardian_id, kind, detail, ref)
    values (me, guardian_of(me), 'accept', format('Accept %s (adult) as %s on “%s”', name_of(c.user_id), c.role, i.title), cid);
    perform notify(guardian_of(me), format('%s needs your approval to accept an adult collaborator', name_of(me)), '#safety');
    return 'guardian';
  end if;
  update contributions set status = 'accepted' where id = cid;
  perform join_project_if_any(cid);
  perform notify(c.user_id, format('%s accepted your contribution to “%s”', name_of(me), i.title), '#idea-' || i.id);
  return 'accepted';
end $$;

create function public.decline_contribution(cid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c contributions; i ideas;
begin
  select * into c from contributions where id = cid for update;
  select * into i from ideas where id = c.idea_id;
  if i.author_id is distinct from auth.uid() then raise exception 'Only the idea''s creator can decline contributions'; end if;
  if c.status <> 'pending' then raise exception 'This contribution isn''t waiting for a decision'; end if;
  update contributions set status = 'declined' where id = cid;
  perform notify(c.user_id, format('Your contribution to “%s” wasn’t accepted this time', i.title), '#idea-' || i.id);
end $$;

create function public.ask_credit(later_id uuid, original_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l ideas; o ideas;
begin
  select * into o from ideas where id = original_id;
  select * into l from ideas where id = later_id;
  if o.author_id is distinct from auth.uid() or not is_active(auth.uid()) then raise exception 'Only the earlier idea''s author can ask for credit'; end if;
  if l.author_id = auth.uid() or not idea_visible(l) then raise exception 'Idea not found'; end if;
  perform notify(l.author_id, format('%s asked you to credit “%s” on “%s”', name_of(auth.uid()), o.title, l.title), '#idea-' || l.id);
end $$;

-- Filing a strong Idea ID match without credit sends the new idea to review.
create function public.flag_strong_match(idea uuid, original uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from ideas where id = idea and author_id = auth.uid()) then raise exception 'Idea not found'; end if;
  insert into reports (by_id, target_id, idea_id, original_id, reason, details)
  values (null, auth.uid(), idea, original, 'theft', 'Automatic: Idea ID found a strong match with an earlier idea and the poster filed without credit.');
end $$;

-- ---------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------
create function public.create_project(idea uuid, title text, description text, visibility text) returns uuid
language plpgsql security definer set search_path = public as $$
declare i ideas; n int; own text; sh int; each_share int := 0; lead int := 100; pid uuid; c record;
begin
  select * into i from ideas where id = idea for update;
  if i.author_id is distinct from auth.uid() or not can_act() then raise exception 'Only the idea''s creator can start its project'; end if;
  if i.status <> 'open' then raise exception 'This idea already has a project'; end if;
  if visibility not in ('public','private') then raise exception 'Choose public or private'; end if;
  select count(*) into n from contributions where idea_id = idea and status = 'accepted';
  if n = 0 then raise exception 'Accept at least one contribution first'; end if;
  own := coalesce(i.form->>'ownership', 'credit');
  sh := coalesce((i.form->>'share')::int, 0);
  if own in ('split','revshare') then each_share := least(sh, 80 / greatest(1, n)); lead := 100 - each_share * n;
  elsif own = 'open' then each_share := 100 / (n + 1); lead := 100 - each_share * n; end if;
  insert into projects (idea_id, owner_id, title, description, visibility, license, ownership)
  values (idea, auth.uid(), trim(title), coalesce(description, ''), visibility, i.license, own) returning id into pid;
  insert into project_members (project_id, user_id, role, share) values (pid, auth.uid(), 'Lead', lead);
  for c in select * from contributions where idea_id = idea and status = 'accepted' loop
    insert into project_members (project_id, user_id, role, share) values (pid, c.user_id, c.role, each_share);
    perform notify(c.user_id, format('You’re on the team for “%s”', trim(title)), '#project-' || pid);
  end loop;
  insert into project_log (project_id, user_id, type, text) values (pid, auth.uid(), 'milestone', 'Project started from the idea.');
  update ideas set status = 'project', project_id = pid where id = idea;
  return pid;
end $$;

create function public.complete_project(pid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p projects; m record;
begin
  select * into p from projects where id = pid for update;
  if p.owner_id is distinct from auth.uid() or not is_active(auth.uid()) then raise exception 'Only the project lead can complete it'; end if;
  if p.status <> 'active' then raise exception 'This project is already complete'; end if;
  update projects set status = 'completed', completed_at = now() where id = pid;
  insert into project_log (project_id, user_id, type, text) values (pid, auth.uid(), 'milestone', 'Project completed.');
  for m in select user_id from project_members where project_id = pid and user_id <> auth.uid() loop
    perform notify(m.user_id, format('“%s” is complete and in your portfolio. Rate your collaborators.', p.title), '#project-' || pid);
  end loop;
end $$;

create function public.posts_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.user_id := auth.uid(); new.created_at := now(); return new; end $$;

create function public.posts_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record; t text;
begin
  select title into t from projects where id = new.project_id;
  for m in select user_id from project_members where project_id = new.project_id and user_id <> new.user_id loop
    perform notify(m.user_id, format('%s posted in “%s”', name_of(new.user_id), t), '#project-' || new.project_id);
  end loop;
  return null;
end $$;

create trigger posts_bi before insert on public.project_posts for each row execute function public.posts_before_insert();
create trigger posts_ai after insert on public.project_posts for each row execute function public.posts_after_insert();

create function public.stamp_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.user_id := auth.uid(); new.created_at := now(); return new; end $$;
create trigger log_bi before insert on public.project_log for each row execute function public.stamp_user();
create trigger files_bi before insert on public.project_files for each row execute function public.stamp_user();

create function public.tools_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.added_by := auth.uid(); new.created_at := now(); return new; end $$;
create trigger tools_bi before insert on public.project_tools for each row execute function public.tools_before_insert();

create function public.ratings_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.from_id := auth.uid(); new.created_at := now(); return new; end $$;

create function public.ratings_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if flagged(new.to_id) then
    perform notify_mods(format('%s dropped below 2.5 average feedback', name_of(new.to_id)), '#safety');
  end if;
  return null;
end $$;
create trigger ratings_bi before insert on public.ratings for each row execute function public.ratings_before_insert();
create trigger ratings_ai after insert on public.ratings for each row execute function public.ratings_after_insert();

-- ---------------------------------------------------------------------
-- Reports and moderation
-- ---------------------------------------------------------------------
create function public.reports_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.status := 'open'; new.decision := null; new.decided_at := null; new.created_at := now();
  return new;
end $$;

create function public.reports_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare labels jsonb := '{"theft":"Copied an idea","feedback":"Bad conduct in a collaboration","harassment":"Harassment","minor":"Unsafe for a supervised member","spam":"Spam or scam"}';
begin
  perform notify_mods(format('New report: %s (%s)', labels->>new.reason, name_of(new.target_id)), '#safety');
  return null;
end $$;
create trigger reports_bi before insert on public.reports for each row execute function public.reports_before_insert();
create trigger reports_ai after insert on public.reports for each row execute function public.reports_after_insert();

-- Moderators decide; an admin approves. A moderator's decision on a report, a ban or a
-- lifted ban becomes a request in admin_requests and changes nothing until an admin approves it.
-- An admin's own decisions take effect straight away.

-- These three carry out a decision. Only the functions below call them; the browser can't.
create function public.apply_ban(uid uuid, reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from profiles where id = uid and role = 'admin') then raise exception 'Admins can''t be banned'; end if;
  update profiles set status = 'banned', ban_reason = coalesce(nullif(trim(reason), ''), 'Banned by Trust & Safety'), banned_at = now() where id = uid;
  perform notify(uid, 'Your account has been banned', '#safety');
end $$;

create function public.apply_unban(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update profiles set status = 'active', ban_reason = null, banned_at = null where id = uid;
  update private_profiles set flag_cleared = true where id = uid;
  perform notify(uid, 'Your appeal was accepted and your ban was lifted', '#safety');
end $$;

create function public.apply_report(rid uuid, action text, note text) returns void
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
create function public.request_text(q public.admin_requests) returns text
language sql stable security definer set search_path = public as $$
  select case q.kind
    when 'ban' then 'ban ' || name_of(q.target_id)
    when 'unban' then 'lift ' || name_of(q.target_id) || '’s ban'
    else case q.action when 'dismiss' then 'dismiss the report about ' || name_of(q.target_id)
                       else q.action || ' ' || name_of(q.target_id) || ' after a report' end end $$;

create function public.ask_admin(k text, rid uuid, uid uuid, act text, why text) returns text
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
create function public.ban_user(uid uuid, reason text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() then raise exception 'Only moderators can ban accounts'; end if;
  if uid = auth.uid() then raise exception 'You can''t ban yourself'; end if;
  if exists (select 1 from profiles where id = uid and role = 'admin') then raise exception 'Admins can''t be banned'; end if;
  if not exists (select 1 from profiles where id = uid and status = 'active') then raise exception 'This account is already banned'; end if;
  if is_admin() then perform apply_ban(uid, reason); return 'done'; end if;
  return ask_admin('ban', null, uid, null, coalesce(nullif(trim(reason), ''), 'Banned by Trust & Safety'));
end $$;

create function public.unban_user(uid uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() then raise exception 'Only moderators can lift bans'; end if;
  if not exists (select 1 from profiles where id = uid and status = 'banned') then raise exception 'This account isn''t banned'; end if;
  if is_admin() then perform apply_unban(uid); return 'done'; end if;
  return ask_admin('unban', null, uid, null, null);
end $$;

create function public.clear_flag(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() then raise exception 'Only moderators can do this'; end if;
  update private_profiles set flag_cleared = true, warnings = warnings + 1 where id = uid;
  perform notify(uid, 'Trust & Safety warning: your collaboration feedback is low. Another low rating may lead to a ban.', '#safety');
end $$;

create function public.decide_report(rid uuid, action text, note text) returns text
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

create function public.decide_request(qid uuid, ok boolean, note text) returns void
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

create function public.review_idea(iid uuid, verdict text, note text) returns void
language plpgsql security definer set search_path = public as $$
declare i ideas;
begin
  if not is_mod() then raise exception 'Only moderators can review posts'; end if;
  if verdict not in ('approved','rejected') then raise exception 'Unknown decision'; end if;
  select * into i from ideas where id = iid for update;
  update ideas set review = verdict, review_note = nullif(trim(note), '') where id = iid;
  perform notify(i.author_id, case when verdict = 'approved' then format('“%s” was approved and is now visible', i.title)
                                   else format('“%s” wasn’t approved. %s', i.title, coalesce(note, '')) end, '#idea-' || iid);
  perform notify(guardian_of(i.author_id), format('Trust & Safety %s %s’s post', case when verdict = 'approved' then 'approved' else 'did not approve' end, name_of(i.author_id)), '#idea-' || iid);
end $$;

-- ---------------------------------------------------------------------
-- People: networks, contact sharing, social accounts, with guardian rules
-- ---------------------------------------------------------------------
create function public.connect_with(target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); minor uuid; other uuid;
begin
  if not can_act() then raise exception 'Your account can''t do this yet'; end if;
  if target = me or not is_active(target) then raise exception 'You can''t connect with this account'; end if;
  if in_network(me, target) then return 'connected'; end if;
  if crosses_age(me, target) then
    minor := case when is_minor(me) then me else target end;
    other := case when minor = me then target else me end;
    if exists (select 1 from guardian_requests where kind = 'connect' and status = 'pending' and minor_id = minor and ref = other) then return 'guardian'; end if;
    insert into guardian_requests (minor_id, guardian_id, kind, detail, ref)
    values (minor, guardian_of(minor), 'connect', format('Connect %s with %s (adult)', name_of(minor), name_of(other)), other);
    perform notify(guardian_of(minor), format('%s needs your approval to connect with an adult', name_of(minor)), '#safety');
    return 'guardian';
  end if;
  insert into connections (a, b) values (me, target), (target, me) on conflict do nothing;
  perform notify(target, format('%s added you to their network', name_of(me)), '#profile-' || me);
  return 'connected';
end $$;

create function public.share_contact(target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not can_act() then raise exception 'Your account can''t do this yet'; end if;
  if target = me or not is_active(target) then raise exception 'You can''t share with this account'; end if;
  if is_minor(target) and not is_minor(me) and guardian_of(target) is distinct from me then return 'blocked'; end if;
  if exists (select 1 from shares where from_id = me and to_id = target) then return 'shared'; end if;
  -- A supervised member and an adult: their guardian approves, then Trust & Safety checks it.
  if is_minor(me) and not is_minor(target) and guardian_of(me) is distinct from target then
    if exists (select 1 from guardian_requests where kind = 'share' and status in ('pending','review') and minor_id = me and ref = target) then
      return 'guardian';
    end if;
    insert into guardian_requests (minor_id, guardian_id, kind, detail, ref)
    values (me, guardian_of(me), 'share', format('Share %s’s contact details with %s (adult)', name_of(me), name_of(target)), target);
    perform notify(guardian_of(me), format('%s asked to share contact details with an adult', name_of(me)), '#safety');
    return 'guardian';
  end if;
  insert into shares (from_id, to_id) values (me, target) on conflict do nothing;
  perform notify(target, format('%s shared their contact details with you', name_of(me)), '#profile-' || me);
  return 'shared';
end $$;

create function public.add_social(net text, handle text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not is_active(me) then raise exception 'Your account can''t do this'; end if;
  if net not in ('discord','bluesky','linkedin','youtube','spotify','github','instagram','behance') then raise exception 'Unknown service'; end if;
  if char_length(trim(handle)) not between 1 and 80 then raise exception 'Add your handle'; end if;
  if is_minor(me) then
    insert into guardian_requests (minor_id, guardian_id, kind, detail, data)
    values (me, guardian_of(me), 'social', format('Connect %s (%s) to %s’s profile', initcap(net), trim(handle), name_of(me)),
            jsonb_build_object('net', net, 'handle', trim(handle)));
    perform notify(guardian_of(me), format('%s asked to connect a social account', name_of(me)), '#safety');
    return 'guardian';
  end if;
  insert into socials (user_id, net, handle) values (me, net, trim(handle))
  on conflict on constraint socials_pkey do update set handle = excluded.handle;
  return 'added';
end $$;

-- ---------------------------------------------------------------------
-- Guardians decide; approving carries out the original request.
-- ---------------------------------------------------------------------
create function public.resolve_guardian(gid uuid, ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare g guardian_requests; c contributions; i ideas; p jsonb;
begin
  select * into g from guardian_requests where id = gid for update;
  if not found or g.guardian_id is distinct from auth.uid() or not is_active(auth.uid()) then raise exception 'Only this member''s guardian can decide'; end if;
  if g.status <> 'pending' then raise exception 'Already decided'; end if;

  -- Sharing contact details with an adult goes on to Trust & Safety.
  if g.kind = 'share' and ok then
    update guardian_requests set status = 'review', decided_at = now() where id = gid;
    perform notify_mods(format('%s’s guardian approved sharing contact details with %s. It needs your check.',
                               name_of(g.minor_id), name_of(g.ref)), '#safety');
    perform notify(g.minor_id, format('Your guardian approved: %s. Trust & Safety checks it next.', g.detail), '#safety');
    return;
  end if;

  update guardian_requests set status = case when ok then 'approved' else 'denied' end, decided_at = now() where id = gid;

  if g.kind = 'account' then
    update private_profiles set supervision = case when ok then 'confirmed' else 'declined' end where id = g.minor_id;
    if not ok then
      perform notify_mods(format('%s’s guardian declined their account. It is limited to private drafts.', name_of(g.minor_id)), '#profile-' || g.minor_id);
    end if;
  elsif g.kind = 'contribute' then
    select * into c from contributions where id = g.ref;
    select * into i from ideas where id = c.idea_id;
    update contributions set status = case when ok then 'pending' else 'withdrawn' end where id = g.ref and status = 'awaiting-guardian';
    if ok then perform notify(i.author_id, format('%s sent a contribution to “%s”', name_of(g.minor_id), i.title), '#idea-' || i.id); end if;
  elsif g.kind = 'accept' then
    select * into c from contributions where id = g.ref;
    update contributions set status = case when ok then 'accepted' else 'pending' end where id = g.ref and status = 'awaiting-guardian';
    if ok then
      perform join_project_if_any(g.ref);
      perform notify(c.user_id, format('Your contribution to “%s” was accepted', (select title from ideas where id = c.idea_id)), '#idea-' || c.idea_id);
    end if;
  elsif g.kind = 'social' and ok then
    insert into socials (user_id, net, handle) values (g.minor_id, g.data->>'net', g.data->>'handle')
    on conflict on constraint socials_pkey do update set handle = excluded.handle;
  elsif g.kind = 'connect' and ok then
    insert into connections (a, b) values (g.minor_id, g.ref), (g.ref, g.minor_id) on conflict do nothing;
    perform notify(g.ref, format('You are now connected with %s', name_of(g.minor_id)), '#profile-' || g.minor_id);
  elsif g.kind = 'pitch' and ok then
    p := g.data;
    insert into pitches (from_id, to_id, idea_id, call_id, message)
    values (g.minor_id, (p->>'to_id')::uuid, (p->>'idea_id')::uuid, try_uuid(p->>'call_id'), p->>'message');
    perform notify((p->>'to_id')::uuid, format('New pitch from %s', name_of(g.minor_id)), '#financers');
  end if;
  perform notify(g.minor_id, format('Your guardian %s: %s', case when ok then 'approved' else 'declined' end, g.detail), '#safety');
end $$;

-- Trust & Safety's check, after the guardian approved a supervised member sharing contact details with an adult.
create function public.review_share(gid uuid, ok boolean, note text) returns void
language plpgsql security definer set search_path = public as $$
declare g guardian_requests; msg text;
begin
  if not is_mod() then raise exception 'Only moderators can check this'; end if;
  select * into g from guardian_requests where id = gid for update;
  if not found or g.kind <> 'share' then raise exception 'Request not found'; end if;
  if g.status <> 'review' then raise exception 'Already decided'; end if;
  if ok and not (is_active(g.minor_id) and is_active(g.ref)) then raise exception 'One of these accounts is no longer active. Decline it instead.'; end if;
  update guardian_requests set status = case when ok then 'approved' else 'denied' end,
         review_note = nullif(trim(note), ''), reviewed_at = now() where id = gid;
  if ok then
    insert into shares (from_id, to_id) values (g.minor_id, g.ref) on conflict do nothing;
    perform notify(g.ref, format('%s shared their contact details with you', name_of(g.minor_id)), '#profile-' || g.minor_id);
  end if;
  msg := format('Trust & Safety %s: %s', case when ok then 'approved' else 'declined' end, g.detail)
         || coalesce('. ' || nullif(trim(note), ''), '');
  perform notify(g.minor_id, msg, '#safety');
  perform notify(g.guardian_id, msg, '#safety');
end $$;

-- ---------------------------------------------------------------------
-- Financers: offers, pitches, open calls
-- ---------------------------------------------------------------------
create function public.interests_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.financer_id := auth.uid(); new.status := 'pending'; new.created_at := now(); return new; end $$;

create function public.interests_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid; t text; link text;
begin
  if new.idea_id is not null then select author_id, title into owner, t from ideas where id = new.idea_id; link := '#idea-' || new.idea_id;
  else select owner_id, title into owner, t from projects where id = new.project_id; link := '#project-' || new.project_id; end if;
  perform notify(owner, format('%s offered %s on “%s”', name_of(new.financer_id), lower(new.kind), t), link);
  perform notify(guardian_of(owner), format('%s made an offer to %s', name_of(new.financer_id), name_of(owner)), link);
  return null;
end $$;
create trigger interests_bi before insert on public.interests for each row execute function public.interests_before_insert();
create trigger interests_ai after insert on public.interests for each row execute function public.interests_after_insert();

create function public.respond_interest(iid uuid, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare x interests; owner uuid;
begin
  select * into x from interests where id = iid for update;
  owner := coalesce((select author_id from ideas where id = x.idea_id), (select owner_id from projects where id = x.project_id));
  if owner is distinct from auth.uid() or not is_active(auth.uid()) then raise exception 'Only the creator can respond to offers'; end if;
  if x.status <> 'pending' then raise exception 'Already decided'; end if;
  update interests set status = case when accept then 'accepted' else 'declined' end where id = iid;
  perform notify(x.financer_id, format('Your %s offer was %s', lower(x.kind), case when accept then 'accepted' else 'declined' end),
                 coalesce('#idea-' || x.idea_id, '#project-' || x.project_id));
end $$;

create function public.send_pitch(financer uuid, call uuid, idea uuid, message text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); i ideas;
begin
  if not can_act() then raise exception 'Your account can''t do this yet'; end if;
  select * into i from ideas where id = idea;
  if i.author_id is distinct from me or i.visibility = 'private' or i.review in ('pending','rejected') or i.removed then
    raise exception 'Pitch one of your public or network ideas'; end if;
  if not exists (select 1 from profiles where id = financer and role = 'financer' and status = 'active') then raise exception 'Financer not found'; end if;
  if char_length(trim(message)) not between 1 and 800 then raise exception 'Say why it fits'; end if;
  if is_minor(me) then
    insert into guardian_requests (minor_id, guardian_id, kind, detail, data)
    values (me, guardian_of(me), 'pitch', format('Pitch “%s” to %s', i.title, name_of(financer)),
            jsonb_build_object('to_id', financer, 'idea_id', idea, 'call_id', call, 'message', trim(message)));
    perform notify(guardian_of(me), format('%s asked to pitch an idea to a financer', name_of(me)), '#safety');
    return 'guardian';
  end if;
  insert into pitches (from_id, to_id, idea_id, call_id, message) values (me, financer, idea, call, trim(message));
  perform notify(financer, format('New pitch from %s: “%s”', name_of(me), i.title), '#financers');
  return 'sent';
end $$;

create function public.calls_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin new.financer_id := auth.uid(); new.created_at := now(); return new; end $$;
create trigger calls_bi before insert on public.calls for each row execute function public.calls_before_insert();

-- ---------------------------------------------------------------------
-- Profile cards with the supervised flag (age itself stays private)
-- ---------------------------------------------------------------------
create view public.profile_cards with (security_invoker = true) as
  select p.*, public.is_minor(p.id) as minor from public.profiles p;

-- ---------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;
alter table public.socials enable row level security;
alter table public.connections enable row level security;
alter table public.shares enable row level security;
alter table public.ideas enable row level security;
alter table public.idea_versions enable row level security;
alter table public.contributions enable row level security;
alter table public.comments enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_posts enable row level security;
alter table public.project_log enable row level security;
alter table public.project_files enable row level security;
alter table public.project_tools enable row level security;
alter table public.ratings enable row level security;
alter table public.reports enable row level security;
alter table public.admin_requests enable row level security;
alter table public.guardian_requests enable row level security;
alter table public.calls enable row level security;
alter table public.interests enable row level security;
alter table public.pitches enable row level security;
alter table public.notifications enable row level security;

create policy "profiles are public" on public.profiles for select to anon, authenticated using (true);
create policy "edit own profile" on public.profiles for update to authenticated using (id = auth.uid() and is_active(id)) with check (id = auth.uid());

create policy "own, ward or moderator" on public.private_profiles for select to authenticated
  using (id = auth.uid() or guardian_id = auth.uid() or is_mod());

create policy "socials by rule" on public.socials for select to anon, authenticated using (socials_visible(user_id));
create policy "remove own socials" on public.socials for delete to authenticated using (user_id = auth.uid());

create policy "networks" on public.connections for select to anon, authenticated
  using (a = auth.uid() or b = auth.uid() or is_mod() or is_guardian_of(a) or is_guardian_of(b)
         or (not is_minor(a) and not is_minor(b)));

create policy "shares" on public.shares for select to authenticated
  using (from_id = auth.uid() or to_id = auth.uid() or is_mod() or is_guardian_of(from_id));

create policy "see ideas" on public.ideas for select to anon, authenticated using (idea_visible(ideas));
create policy "file ideas" on public.ideas for insert to authenticated
  with check (author_id = auth.uid() and is_active(auth.uid())
              and exists (select 1 from profiles where id = auth.uid() and role in ('creator','guardian'))
              and (visibility = 'private' or can_act()));
create policy "edit own ideas" on public.ideas for update to authenticated
  using (author_id = auth.uid() and is_active(auth.uid())) with check (author_id = auth.uid());

create policy "versions follow ideas" on public.idea_versions for select to anon, authenticated using (idea_visible_id(idea_id));

create policy "see contributions" on public.contributions for select to anon, authenticated using (contrib_visible(contributions));
create policy "contribute" on public.contributions for insert to authenticated with check (user_id = auth.uid() and can_contribute(idea_id));

create policy "see comments" on public.comments for select to anon, authenticated using (idea_visible_id(idea_id));
create policy "comment" on public.comments for insert to authenticated with check (user_id = auth.uid() and can_act() and idea_visible_id(idea_id));
create policy "remove comments" on public.comments for delete to authenticated using (user_id = auth.uid() or is_mod());

create policy "see projects" on public.projects for select to anon, authenticated using (project_visible(id));
create policy "see members" on public.project_members for select to anon, authenticated using (project_visible(project_id));
create policy "see posts" on public.project_posts for select to anon, authenticated using (project_visible(project_id));
create policy "members post" on public.project_posts for insert to authenticated
  with check (user_id = auth.uid() and is_member(project_id, auth.uid()) and can_act());
create policy "see log" on public.project_log for select to anon, authenticated using (project_visible(project_id));
create policy "members log" on public.project_log for insert to authenticated
  with check (user_id = auth.uid() and is_member(project_id, auth.uid()) and can_act() and project_active(project_id));
create policy "see files" on public.project_files for select to anon, authenticated using (project_visible(project_id));
create policy "members add files" on public.project_files for insert to authenticated
  with check (user_id = auth.uid() and is_member(project_id, auth.uid()) and can_act() and project_active(project_id));
create policy "remove files" on public.project_files for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from projects p where p.id = project_id and p.owner_id = auth.uid()));
create policy "see tools" on public.project_tools for select to anon, authenticated using (project_visible(project_id));
create policy "members add tools" on public.project_tools for insert to authenticated
  with check (added_by = auth.uid() and is_member(project_id, auth.uid()) and can_act() and project_active(project_id));
create policy "members remove tools" on public.project_tools for delete to authenticated using (is_member(project_id, auth.uid()));

create policy "feedback is public" on public.ratings for select to anon, authenticated using (true);
create policy "rate teammates" on public.ratings for insert to authenticated
  with check (from_id = auth.uid() and is_active(auth.uid()) and to_id <> auth.uid()
              and exists (select 1 from projects p where p.id = project_id and p.status = 'completed')
              and is_member(project_id, auth.uid()) and is_member(project_id, to_id));

create policy "reporter or moderator" on public.reports for select to authenticated using (by_id = auth.uid() or is_mod());
create policy "report" on public.reports for insert to authenticated
  with check (by_id = auth.uid() and is_active(auth.uid()) and target_id <> auth.uid());

-- Requests are made and decided only through the functions above.
create policy "moderators and admins" on public.admin_requests for select to authenticated using (is_mod());

create policy "minor, guardian or moderator" on public.guardian_requests for select to authenticated
  using (minor_id = auth.uid() or guardian_id = auth.uid() or is_mod());

create policy "calls are public" on public.calls for select to anon, authenticated using (is_active(financer_id));
create policy "financers post calls" on public.calls for insert to authenticated
  with check (financer_id = auth.uid() and exists (select 1 from profiles where id = auth.uid() and role = 'financer' and status = 'active'));
create policy "financers remove calls" on public.calls for delete to authenticated using (financer_id = auth.uid());

create policy "see offers" on public.interests for select to anon, authenticated
  using (financer_id = auth.uid() or is_mod()
         or (idea_id is not null and exists (select 1 from ideas i where i.id = idea_id and (i.author_id = auth.uid() or is_guardian_of(i.author_id))))
         or (project_id is not null and (is_member(project_id, auth.uid())
             or exists (select 1 from project_members m where m.project_id = interests.project_id and is_guardian_of(m.user_id))
             or (status = 'accepted' and project_visible(project_id)))));
create policy "financers offer" on public.interests for insert to authenticated
  with check (financer_id = auth.uid()
              and exists (select 1 from profiles where id = auth.uid() and role = 'financer' and status = 'active')
              and ((idea_id is not null and idea_visible_id(idea_id))
                   or (project_id is not null and project_visible(project_id) and project_active(project_id))));

create policy "pitch parties" on public.pitches for select to authenticated using (from_id = auth.uid() or to_id = auth.uid() or is_mod());

create policy "own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "mark own read" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Privileges: start from nothing, then allow exactly what the site needs.
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- Live updates and file storage
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['ideas','contributions','comments','projects','project_members','project_posts','project_log',
                             'project_files','project_tools','ratings','reports','admin_requests','guardian_requests','interests','pitches',
                             'notifications','connections','shares','socials','calls','profiles','private_profiles','idea_versions'] loop
      execute format('alter publication supabase_realtime add table public.%I', t);
    end loop;
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit)
values ('project-files', 'project-files', false, 10485760)
on conflict (id) do nothing;

create policy "project files: read" on storage.objects for select to authenticated
  using (bucket_id = 'project-files' and public.project_visible(public.try_uuid((storage.foldername(name))[1])));
create policy "project files: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-files' and public.is_member(public.try_uuid((storage.foldername(name))[1]), auth.uid())
              and public.can_act() and public.project_active(public.try_uuid((storage.foldername(name))[1])));
create policy "project files: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'project-files' and (
         exists (select 1 from public.project_files f where f.path = objects.name and f.user_id = auth.uid())
         or exists (select 1 from public.projects p where p.id = public.try_uuid((storage.foldername(objects.name))[1]) and p.owner_id = auth.uid())));

-- Storming's database rules, checked as real users would meet them: sign-up ages, who can see
-- which ideas, guardian and Trust & Safety approvals, contributions, projects and files, reports
-- and bans with the admin's approval, financers and notifications. Each t.ok / t.fails line is one check; the first that
-- fails stops the run with FAIL and its description.
--
-- Run against an empty PostgreSQL 16 (it creates and drops a database called storming_test):
--   psql -v ON_ERROR_STOP=1 -q -d postgres -f supabase/tests/supabase-stand-in.sql \
--        -f supabase/schema.sql -f supabase/tests/rules.sql

\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = warning;

create schema t;
grant usage on schema t to anon, authenticated, supabase_auth_admin;
create function t.ok(cond boolean, msg text) returns text language plpgsql as $$
begin if cond is not true then raise exception 'FAIL: %', msg; end if; return 'ok    ' || msg; end $$;
create function t.fails(q text, msg text) returns text language plpgsql as $$
begin
  begin execute q; exception when others then return 'ok    ' || msg || '   [' || sqlerrm || ']'; end;
  raise exception 'FAIL (no error): %', msg;
end $$;
grant execute on all functions in schema t to anon, authenticated, supabase_auth_admin;

\set maya  '''00000000-0000-0000-0000-000000000001'''
\set arjun '''00000000-0000-0000-0000-000000000002'''
\set sam   '''00000000-0000-0000-0000-000000000003'''
\set dana  '''00000000-0000-0000-0000-000000000004'''
\set north '''00000000-0000-0000-0000-000000000005'''
\set modu  '''00000000-0000-0000-0000-000000000006'''
\set kai   '''00000000-0000-0000-0000-000000000007'''
\set lee   '''00000000-0000-0000-0000-000000000008'''
\set pat   '''00000000-0000-0000-0000-000000000009'''
\set boss  '''00000000-0000-0000-0000-000000000010'''

\echo '--- sign-up rules'
set role supabase_auth_admin;
insert into auth.users (id, email, raw_user_meta_data) values
 (:maya,  'maya@example.com',  '{"name":"Maya Okafor","handle":"mayawrites","role":"creator","dob":"1994-06-02","domains":["script","movies"]}'),
 (:arjun, 'arjun@example.com', '{"name":"Arjun Rao","handle":"arjun.dev","role":"creator","dob":"1991-11-20"}'),
 (:dana,  'dana@example.com',  '{"name":"Dana Rivera","handle":"danarivera","role":"guardian","dob":"1979-08-21"}'),
 (:north, 'north@example.com', '{"name":"Northlight Pictures","handle":"northlight","role":"financer","fin_type":"Production house","dob":"1980-01-01"}'),
 (:modu,  'mod@example.com',   '{"name":"Trust and Safety","handle":"safety","role":"creator","dob":"1985-01-01"}'),
 (:boss,  'admin@example.com', '{"name":"Storming Admin","handle":"admin","role":"creator","dob":"1980-01-01"}'),
 (:kai,   'kai@example.com',   '{"name":"Kai Mercer","handle":"kaimercer","role":"creator","dob":"1999-04-11"}');
insert into auth.users (id, email, raw_user_meta_data) values
 (:sam, 'sam@example.com', jsonb_build_object('name','Sam Rivera','handle','samdraws','role','creator','dob',(current_date - interval '15 years')::date,'guardian_email','Dana@Example.com')),
 (:lee, 'lee@example.com', jsonb_build_object('name','Lee Park','handle','leepark','role','creator','dob',(current_date - interval '16 years')::date,'guardian_email','pat@example.com'));
select t.fails($$insert into auth.users (email, raw_user_meta_data) values ('kid@example.com', jsonb_build_object('name','Kid','handle','kid13','role','creator','dob',(current_date - interval '13 years')::date))$$, 'under 14 cannot join');
select t.fails($$insert into auth.users (email, raw_user_meta_data) values ('teenfin@example.com', jsonb_build_object('name','Teen Fund','handle','teenfund','role','financer','dob',(current_date - interval '16 years')::date))$$, 'a 16-year-old cannot open a financer account');
select t.fails($$insert into auth.users (email, raw_user_meta_data) values ('solo@example.com', jsonb_build_object('name','Solo','handle','solo','role','creator','dob',(current_date - interval '15 years')::date))$$, '14-17 needs a guardian email');
select t.fails($$insert into auth.users (email, raw_user_meta_data) values ('self@example.com', jsonb_build_object('name','Self','handle','selfie','role','creator','dob',(current_date - interval '15 years')::date,'guardian_email','self@example.com'))$$, 'a minor cannot name themselves as guardian');
select t.fails($$insert into auth.users (email, raw_user_meta_data) values ('mod2@example.com', '{"name":"Fake mod","handle":"fakemod","role":"moderator","dob":"1990-01-01"}')$$, 'nobody can sign up as a moderator');
select t.fails($$insert into auth.users (email, raw_user_meta_data) values ('admin2@example.com', '{"name":"Fake admin","handle":"fakeadmin","role":"admin","dob":"1990-01-01"}')$$, 'nobody can sign up as an admin');
select t.fails($$insert into auth.users (email, raw_user_meta_data) values ('dup@example.com', '{"name":"Dup","handle":"MayaWrites","role":"creator","dob":"1990-01-01"}')$$, 'handles are unique, ignoring case');
reset role;
update public.profiles set role = 'moderator' where id = :modu;
update public.profiles set role = 'admin' where id = :boss;

select t.ok((select guardian_id from private_profiles where id = :sam) = :dana::uuid, 'Sam is linked to Dana by email at sign-up');
select t.ok((select supervision from private_profiles where id = :sam) = 'pending', 'Sam''s supervision starts pending');
select t.ok((select guardian_id from private_profiles where id = :lee) is null, 'Lee''s guardian has not joined yet');

\echo '--- profiles and private details'
set request.jwt.claim.sub = :arjun;
set role authenticated;
select t.ok((select count(*) from profiles) = 9, 'everyone can see public profiles');
select t.ok((select count(*) from private_profiles) = 1, 'Arjun sees only his own private details');
select t.ok((select minor from profile_cards where id = :sam), 'profile cards mark Sam as supervised');
select t.ok((select minor from profile_cards where id = :maya) = false, 'Maya is not supervised');
select t.fails($$update profiles set role = 'moderator' where id = auth.uid()$$, 'Arjun cannot make himself a moderator');
select t.fails($$update profiles set role = 'admin' where id = auth.uid()$$, 'Arjun cannot make himself an admin');
select t.fails($$update profiles set status = 'active' where id = auth.uid()$$, 'Arjun cannot change his own status');
update profiles set bio = 'Builds reliable software' where id = :arjun;
update profiles set bio = 'hacked' where id = :maya;
select t.ok((select bio from profiles where id = :maya) = '', 'Arjun cannot edit Maya''s profile');
select t.ok((select bio from profiles where id = :arjun) = 'Builds reliable software', 'Arjun edits his own profile');

\echo '--- ideas and visibility'
set request.jwt.claim.sub = :maya;
insert into ideas (id, author_id, title, summary, body, domains, visibility, form, created_at, review)
values ('10000000-0000-0000-0000-000000000001', :arjun, 'The Lighthouse Keeper''s Daughter', 'A girl inherits a lighthouse', 'A long enough body about the lighthouse and its logbooks.', '{movies,script}', 'public',
        '{"skills":["composing"],"hours":6,"mode":"hybrid","ownership":"split","share":10,"minors":true,"questions":[]}', '2001-01-01', 'approved');
select t.ok((select author_id from ideas where id = '10000000-0000-0000-0000-000000000001') = :maya::uuid, 'the server sets the author, ignoring what the browser sent');
select t.ok((select created_at > now() - interval '1 minute' from ideas where id = '10000000-0000-0000-0000-000000000001'), 'the server sets the filing time');
select t.ok((select review is null and fp is not null from ideas where id = '10000000-0000-0000-0000-000000000001'), 'an adult''s post is not held for review, and is fingerprinted');
select t.ok((select count(*) from idea_versions where idea_id = '10000000-0000-0000-0000-000000000001') = 1, 'filing records version 1');
insert into ideas (id, title, summary, body, domains, visibility) values
 ('10000000-0000-0000-0000-000000000002', 'Night shift anthology', 'Six workers, one night', 'A private draft about night-shift workers in one city.', '{shows}', 'private'),
 ('10000000-0000-0000-0000-000000000003', 'Network-only idea', 'For my network', 'Only people in my network should see this one at all.', '{script}', 'network');
insert into ideas (id, title, summary, body, domains, visibility, circle) values
 ('10000000-0000-0000-0000-000000000004', 'Circle idea', 'For Arjun only', 'Only Arjun, who is in the circle, should be able to see this.', '{script}', 'circle', array[:arjun::uuid]);
select t.fails($$update ideas set review = 'approved' where id = '10000000-0000-0000-0000-000000000001'$$, 'authors cannot set their own review state');
select t.fails($$update ideas set fp = 'x' where id = '10000000-0000-0000-0000-000000000001'$$, 'authors cannot rewrite the fingerprint');
select t.fails($$update ideas set created_at = '2001-01-01' where id = '10000000-0000-0000-0000-000000000001'$$, 'authors cannot backdate the filing time');
update ideas set body = 'A long enough body about the lighthouse, its logbooks and the storms.', last_note = 'Added the storms' where id = '10000000-0000-0000-0000-000000000001';
select t.ok((select count(*) from idea_versions where idea_id = '10000000-0000-0000-0000-000000000001') = 2, 'an edit adds version 2');
select t.ok((select note from idea_versions where idea_id = '10000000-0000-0000-0000-000000000001' order by at desc limit 1) = 'Added the storms', 'the version note is kept');

set request.jwt.claim.sub = :arjun;
select t.ok((select count(*) from ideas where author_id = :maya) = 2, 'Arjun sees Maya''s public and circle ideas only');
select t.ok(not exists (select 1 from ideas where id = '10000000-0000-0000-0000-000000000002'), 'Arjun cannot see Maya''s private draft');
select t.ok(not exists (select 1 from ideas where id = '10000000-0000-0000-0000-000000000003'), 'Arjun cannot see network ideas before connecting');
select t.ok((select connect_with(:maya)) = 'connected', 'Arjun connects with Maya');
select t.ok(exists (select 1 from ideas where id = '10000000-0000-0000-0000-000000000003'), 'after connecting, Arjun sees her network idea');
update ideas set title = 'mine now' where id = '10000000-0000-0000-0000-000000000001';
select t.ok((select title from ideas where id = '10000000-0000-0000-0000-000000000001') <> 'mine now', 'Arjun cannot edit Maya''s idea');
set request.jwt.claim.sub = :kai;
select t.ok((select count(*) from ideas where author_id = :maya) = 1, 'Kai sees only the public idea');
reset role; set role anon; set request.jwt.claim.sub = '';
select t.ok((select count(*) from ideas) = 1, 'a signed-out visitor sees only public ideas');
select t.fails($$insert into comments (idea_id, text) values ('10000000-0000-0000-0000-000000000001', 'hi')$$, 'a signed-out visitor cannot comment');
reset role; set role authenticated;
set request.jwt.claim.sub = :modu;
select t.ok((select count(*) from ideas where author_id = :maya) = 4, 'moderators see every idea');

\echo '--- contributions'
set request.jwt.claim.sub = :arjun;
insert into contributions (id, idea_id, user_id, role, message, skills, hours, mode, agreed, status)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', :kai, 'Composer', 'Strings and hydrophones.', '{composing}', 6, 'hybrid', true, 'accepted');
select t.ok((select user_id = :arjun::uuid and status = 'pending' from contributions where id = '20000000-0000-0000-0000-000000000001'), 'the server sets the contributor and starts it pending');
select t.fails($$insert into contributions (idea_id, role, message, agreed) values ('10000000-0000-0000-0000-000000000001', 'Again', 'Twice', true)$$, 'one live contribution per person per idea');
select t.fails($$insert into contributions (idea_id, role, message, agreed) values ('10000000-0000-0000-0000-000000000002', 'Snoop', 'Private', true)$$, 'nobody can contribute to an idea they cannot see');
select t.fails($$select accept_contribution('20000000-0000-0000-0000-000000000001')$$, 'Arjun cannot accept his own contribution');
select t.ok((select count(*) from notifications where user_id <> auth.uid()) = 0, 'Arjun sees only his own notifications');
set request.jwt.claim.sub = :maya;
select t.ok((select count(*) from notifications where text like 'Arjun Rao sent%') = 1, 'Maya is told about the contribution');
select t.ok((select accept_contribution('20000000-0000-0000-0000-000000000001')) = 'accepted', 'Maya accepts Arjun');
select t.fails($$select accept_contribution('20000000-0000-0000-0000-000000000001')$$, 'a contribution cannot be accepted twice');

\echo '--- supervised member (Sam, 15) and guardian (Dana)'
set request.jwt.claim.sub = :sam;
select t.ok((select can_act()), 'Sam can take part before Dana confirms his account');
insert into ideas (id, title, summary, body, domains, visibility, form) values ('10000000-0000-0000-0000-000000000006', 'Upcycled uniforms', 'A capsule', 'Turning outgrown school uniforms into a capsule collection.', '{fashion}', 'public', '{"minors":true}');
select t.ok((select review from ideas where id = '10000000-0000-0000-0000-000000000006') = 'pending', 'Sam posts publicly before Dana confirms, and the post is held for review');
insert into ideas (id, title, summary, body, domains, visibility) values ('10000000-0000-0000-0000-000000000005', 'Zine draft', 'Stickers', 'A sticker zine about climate anxiety, kept private.', '{art}', 'private');
select t.ok((select review from ideas where id = '10000000-0000-0000-0000-000000000005') is null, 'Sam''s private drafts are not held for review');
insert into comments (idea_id, text) values ('10000000-0000-0000-0000-000000000001', 'I love the logbooks');
select t.ok(exists (select 1 from comments where user_id = :sam), 'Sam comments before Dana confirms');
insert into contributions (id, idea_id, role, message, skills, agreed) values ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Icon illustrator', 'Symptom icons', '{illustration}', true);
select t.ok((select status from contributions where id = '20000000-0000-0000-0000-000000000002') = 'awaiting-guardian', 'Sam''s contribution to an adult waits for Dana');
set request.jwt.claim.sub = :maya;
select t.fails($$select resolve_guardian((select id from guardian_requests where minor_id = '00000000-0000-0000-0000-000000000003' limit 1), true)$$, 'Maya cannot answer Sam''s guardian requests');
select t.ok((select count(*) from guardian_requests) = 0, 'Maya cannot see Sam''s guardian requests');
select t.ok(exists (select 1 from comments where user_id = :sam), 'Maya sees Sam''s comment');
set request.jwt.claim.sub = :dana;
select t.ok((select dob from private_profiles where id = :sam) is not null, 'Dana can read Sam''s date of birth');
select resolve_guardian((select id from guardian_requests where minor_id = :sam and kind = 'account'), true) as ignore \gset
select t.ok((select supervision from private_profiles where id = :sam) = 'confirmed', 'Dana confirms Sam''s account');

set request.jwt.claim.sub = :arjun;
select t.ok(not exists (select 1 from ideas where id = '10000000-0000-0000-0000-000000000006'), 'Arjun cannot see Sam''s post during review');
set request.jwt.claim.sub = :maya;
select t.ok(not exists (select 1 from contributions where id = '20000000-0000-0000-0000-000000000002'), 'Maya cannot read Sam''s message before Dana approves');
select t.ok((select connect_with(:sam)) = 'guardian', 'Maya connecting with Sam goes to Dana');
select t.ok((select share_contact(:sam)) = 'blocked', 'Maya cannot share contacts with Sam');
select t.ok(not exists (select 1 from connections where a = :maya and b = :sam), 'no connection until Dana approves');
set request.jwt.claim.sub = :sam;
select t.ok((select add_social('youtube', '@samdraws')) = 'guardian', 'Sam adding YouTube goes to Dana');
select t.ok((select share_contact(:maya)) = 'guardian', 'Sam sharing contacts with Maya goes to Dana');
select t.ok((select share_contact(:maya)) = 'guardian', 'asking again does not add a second request');
select t.ok((select share_contact(:arjun)) = 'guardian', 'Sam sharing contacts with Arjun goes to Dana');
select t.ok(not exists (select 1 from socials where user_id = :sam), 'no social account until Dana approves');

set request.jwt.claim.sub = :dana;
select t.ok(exists (select 1 from ideas where id = '10000000-0000-0000-0000-000000000006'), 'Dana sees Sam''s post during review');
select t.ok((select count(*) from guardian_requests where status = 'pending') = 5, 'Dana has five requests waiting');
do $$ begin perform resolve_guardian(id, true) from guardian_requests where status = 'pending' and kind in ('contribute', 'social', 'share'); end $$;
do $$ begin perform resolve_guardian(id, false) from guardian_requests where status = 'pending' and kind = 'connect'; end $$;
select t.ok((select status from contributions where id = '20000000-0000-0000-0000-000000000002') = 'pending', 'approved: Sam''s contribution is sent');
select t.ok(not exists (select 1 from connections where a = :maya and b = :sam), 'declined: Maya and Sam stay unconnected');
select t.ok((select count(*) from guardian_requests where kind = 'share' and status = 'review') = 2, 'shares Dana approves go on to Trust & Safety');
select t.ok(not exists (select 1 from shares where from_id = :sam), 'nothing is shared before Trust & Safety checks it');
select t.fails($$select review_share((select id from guardian_requests where kind = 'share' limit 1), true, '')$$, 'Dana cannot do Trust & Safety''s check');
set request.jwt.claim.sub = :maya;
select t.ok(exists (select 1 from contributions where id = '20000000-0000-0000-0000-000000000002'), 'Maya now sees Sam''s contribution');
select t.ok(not exists (select 1 from socials where user_id = :sam), 'Maya cannot see Sam''s YouTube before Trust & Safety approves');
set request.jwt.claim.sub = :sam;
select t.fails($$select review_share((select id from guardian_requests where kind = 'share' limit 1), true, '')$$, 'Sam cannot approve his own share');
select t.ok((select count(*) from notifications where text like 'Your guardian approved: Share%Trust & Safety checks it next.') = 2, 'Sam is told Trust & Safety checks it next');

set request.jwt.claim.sub = :modu;
select t.ok((select count(*) from notifications where text like '%It needs your check.') = 2, 'moderators are told a share needs checking');
select review_share((select id from guardian_requests where kind = 'share' and ref = :maya), true, '') as ignore \gset
select review_share((select id from guardian_requests where kind = 'share' and ref = :arjun), false, 'Please keep this on Storming for now') as ignore \gset
select t.fails(format($$select review_share((select id from guardian_requests where kind = 'share' and ref = %L), false, '')$$, :maya), 'a share is checked only once');
select t.fails($$select resolve_guardian((select id from guardian_requests where kind = 'connect' limit 1), true)$$, 'moderators cannot answer for a guardian');
set request.jwt.claim.sub = :maya;
select t.ok((select handle from socials where user_id = :sam) = '@samdraws', 'after Dana and Trust & Safety approve, Maya sees Sam''s YouTube');
set request.jwt.claim.sub = :arjun;
select t.ok(not exists (select 1 from socials where user_id = :sam), 'Trust & Safety declined, so Arjun cannot see Sam''s socials');
select t.fails($$insert into contributions (idea_id, role, message, agreed) values ('10000000-0000-0000-0000-000000000006', 'Helper', 'Hi', true)$$, 'nobody can contribute to a post still in review');
set request.jwt.claim.sub = :sam;
select t.ok((select count(*) from notifications where text like 'Trust & Safety declined: Share%. Please keep this on Storming for now') = 1, 'Sam is told why, with the moderator''s note');
set request.jwt.claim.sub = :dana;
select t.ok((select count(*) from notifications where text like 'Trust & Safety %: Share%') = 2, 'Dana is told both outcomes');

set request.jwt.claim.sub = :modu;
select review_idea('10000000-0000-0000-0000-000000000006', 'approved', '') as ignore \gset
set request.jwt.claim.sub = :arjun;
select t.ok(exists (select 1 from ideas where id = '10000000-0000-0000-0000-000000000006'), 'after approval Arjun sees Sam''s post');
select t.fails($$select review_idea('10000000-0000-0000-0000-000000000006', 'rejected', '')$$, 'only moderators review posts');

\echo '--- a guardian who joins later'
set request.jwt.claim.sub = :lee;
insert into ideas (id, title, summary, body, domains, visibility) values ('10000000-0000-0000-0000-00000000000a', 'Bedroom pop EP', 'Five songs', 'Five bedroom pop songs recorded on a phone and a borrowed keyboard.', '{music}', 'public');
select t.ok((select review from ideas where id = '10000000-0000-0000-0000-00000000000a') = 'pending', 'Lee posts before Pat joins, and the post is held for review');
insert into comments (idea_id, text) values ('10000000-0000-0000-0000-000000000001', 'Following this');
select t.ok(exists (select 1 from comments where user_id = :lee), 'Lee comments before Pat joins');
insert into contributions (id, idea_id, role, message, agreed) values ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', 'Sound design', 'Field recordings of the sea', true);
select t.ok((select status from contributions where id = '20000000-0000-0000-0000-000000000004') = 'awaiting-guardian', 'Lee''s contribution to an adult waits for a guardian');
select t.ok((select add_social('instagram', '@leepark')) = 'guardian', 'Lee''s social account waits for a guardian');
select t.ok((select connect_with(:maya)) = 'guardian', 'Lee connecting with Maya waits for a guardian');
select t.ok((select count(*) from guardian_requests where guardian_id is null) = 3, 'Lee sees three requests waiting for a guardian to join');
reset role; set role supabase_auth_admin;
insert into auth.users (id, email, raw_user_meta_data) values (:pat, 'pat@example.com', '{"name":"Pat Park","handle":"patpark","role":"guardian","dob":"1975-05-05"}');
reset role; set role authenticated;
set request.jwt.claim.sub = :pat;
select t.ok((select link_my_minors()) = 1, 'Pat links Lee on first sign-in');
select t.ok((select guardian_id from private_profiles where id = :lee) = :pat::uuid, 'Lee is now supervised by Pat');
select t.ok((select count(*) from guardian_requests where minor_id = :lee and status = 'pending') = 4, 'Pat receives Lee''s three earlier requests and the account check');
select t.ok((select count(*) from notifications where text = 'Lee Park joined Storming and named you as their guardian. 3 more requests are waiting for you') = 1, 'Pat is told about the waiting requests');
select t.ok(exists (select 1 from ideas where id = '10000000-0000-0000-0000-00000000000a'), 'Pat sees Lee''s post during review');
select resolve_guardian((select id from guardian_requests where minor_id = :lee and kind = 'contribute'), true) as ignore \gset
select t.ok((select status from contributions where id = '20000000-0000-0000-0000-000000000004') = 'pending', 'Pat approves, and Lee''s contribution is sent');
select resolve_guardian((select id from guardian_requests where minor_id = :lee and kind = 'account'), false) as ignore \gset
set request.jwt.claim.sub = :lee;
select t.ok(not (select can_act()), 'Pat declines Lee''s account');
select t.fails($$insert into ideas (title, summary, body, domains, visibility) values ('Another', 'More', 'Trying to post publicly after the guardian declined.', '{music}', 'public')$$, 'after Pat declines, Lee cannot post publicly');
select t.fails($$insert into comments (idea_id, text) values ('10000000-0000-0000-0000-000000000001', 'hi')$$, 'after Pat declines, Lee cannot comment');
insert into ideas (title, summary, body, domains, visibility) values ('Notes', 'Private', 'Lee can still keep private drafts after the decline.', '{music}', 'private');
select t.ok(exists (select 1 from ideas where author_id = :lee and visibility = 'private'), 'Lee can still keep private drafts');
set request.jwt.claim.sub = :modu;
select t.ok((select count(*) from notifications where text like 'Lee Park’s guardian declined their account%') = 1, 'moderators are told when a guardian declines an account');
set request.jwt.claim.sub = :arjun;
select t.ok((select link_my_minors()) = 0, 'a creator cannot claim minors');

\echo '--- projects, files and feedback'
set request.jwt.claim.sub = :arjun;
select t.fails($$select create_project('10000000-0000-0000-0000-000000000001', 'Mine', '', 'public')$$, 'only the idea''s creator starts its project');
set request.jwt.claim.sub = :maya;
select create_project('10000000-0000-0000-0000-000000000001', 'The Lighthouse', 'Feature script', 'private') as p1 \gset
select t.ok((select count(*) from project_members where project_id = :'p1') = 2, 'accepted contributors join the project');
select t.ok((select share from project_members where project_id = :'p1' and user_id = :maya) = 90, 'ownership shares come from the form');
set request.jwt.claim.sub = :arjun;
insert into project_posts (project_id, text) values (:'p1', 'Hello team');
insert into project_log (project_id, type, text, at) values (:'p1', 'in-person', 'Met at the studio', now() - interval '2 days');
insert into project_files (id, project_id, name, size, type, path) values ('30000000-0000-0000-0000-000000000001', :'p1', 'notes.txt', 10, 'text/plain', :'p1' || '/notes.txt');
insert into storage.objects (bucket_id, name, owner) values ('project-files', :'p1' || '/notes.txt', :arjun);
insert into project_tools (project_id, tool, url, label) values (:'p1', 'github', 'https://github.com/example/repo', 'Repo');
select t.fails($$insert into project_tools (project_id, tool, url) values ((select id from projects limit 1), 'github', 'javascript:alert(1)')$$, 'tool links must be https');
select t.ok((select count(*) from storage.objects) = 1, 'members can read project files');
set request.jwt.claim.sub = :kai;
select t.ok(not exists (select 1 from projects), 'Kai cannot see the private project');
select t.ok(not exists (select 1 from project_posts), 'Kai cannot read its discussion');
select t.ok((select count(*) from storage.objects) = 0, 'Kai cannot read its files');
select t.fails(format($$insert into project_posts (project_id, text) values (%L, 'let me in')$$, :'p1'), 'Kai cannot post in it');
select t.fails(format($$insert into storage.objects (bucket_id, name) values ('project-files', %L)$$, :'p1' || '/evil.exe'), 'Kai cannot upload to it');
set request.jwt.claim.sub = :maya;
select t.ok((select count(*) from notifications where text like 'Arjun Rao posted%') = 1, 'Maya is told about the team post');
select t.fails(format($$insert into ratings (to_id, project_id, stars) values (%L, %L, 5)$$, :arjun, :'p1'), 'no ratings before the project is complete');
set request.jwt.claim.sub = :arjun;
select t.fails(format($$select complete_project(%L)$$, :'p1'), 'only the lead completes the project');
set request.jwt.claim.sub = :maya;
select complete_project(:'p1') as ignore \gset
insert into ratings (to_id, project_id, stars, text) values (:arjun, :'p1', 5, 'Great');
select t.fails(format($$insert into ratings (to_id, project_id, stars) values (%L, %L, 4)$$, :arjun, :'p1'), 'one rating per person per project');
select t.fails(format($$insert into project_files (project_id, name, path) values (%L, 'late.txt', 'x')$$, :'p1'), 'no new files after completion');
set request.jwt.claim.sub = :kai;
select t.fails(format($$insert into ratings (to_id, project_id, stars) values (%L, %L, 1)$$, :maya, :'p1'), 'outsiders cannot rate members');

\echo '--- reports, bans and moderation'
set request.jwt.claim.sub = :kai;
insert into ideas (id, title, summary, body, domains) values ('10000000-0000-0000-0000-000000000007', 'The Lightkeeper''s Girl', 'A girl inherits a lighthouse', 'A girl inherits a lighthouse and finds logbooks that predict storms.', '{movies}');
select flag_strong_match('10000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000001') as ignore \gset
select t.ok(not exists (select 1 from reports), 'Kai cannot see the automatic report about him');
set request.jwt.claim.sub = :maya;
insert into reports (by_id, target_id, idea_id, original_id, reason, details, status) values (:maya, :kai, '10000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000001', 'theft', 'Copied my idea', 'banned');
select t.ok((select status from reports where by_id = :maya) = 'open', 'reports always start open');
select t.fails(format($$insert into reports (by_id, target_id, reason) values (%L, %L, 'spam')$$, :arjun, :kai), 'nobody can report in someone else''s name');
select t.fails(format($$select ban_user(%L, 'because')$$, :kai), 'only moderators can ban');
set request.jwt.claim.sub = :modu;
select t.ok((select count(*) from reports) = 2, 'moderators see every report');
select t.ok((select decide_report((select id from reports where by_id = :maya), 'ban', 'Same premise, filed later')) = 'requested', 'a moderator''s ban after a report goes to the admin');
select t.ok((select status from profiles where id = :kai) = 'active', 'Kai stays active until the admin approves');
select t.ok((select status from reports where by_id = :maya) = 'open', 'the report stays open while it waits');
select t.fails(format($$select decide_report((select id from reports where by_id = %L), 'warn', '')$$, :maya), 'only one decision per report waits at a time');
select t.ok((select decide_report((select id from reports where by_id is null), 'dismiss', '')) = 'requested', 'dismissing a report also goes to the admin');
select t.ok((select ban_user(:arjun, 'Low feedback')) = 'requested', 'a ban from the low-feedback list goes to the admin');
select t.fails(format($$select ban_user(%L, 'again')$$, :arjun), 'the same ban cannot be asked for twice');
select t.fails(format($$select ban_user(%L, 'x')$$, :boss), 'nobody can ban the admin');
select t.fails($$select decide_request((select id from admin_requests limit 1), true, '')$$, 'moderators cannot approve requests');
select t.fails(format($$select apply_ban(%L, 'skip the admin')$$, :arjun), 'nobody can skip the admin by calling the ban step directly');
reset role;
select id as q_kai from admin_requests where kind = 'report' and action = 'ban' \gset
select id as q_auto from admin_requests where kind = 'report' and action = 'dismiss' \gset
select id as q_arjun from admin_requests where kind = 'ban' \gset
set role authenticated;
set request.jwt.claim.sub = :maya;
select t.ok(not exists (select 1 from admin_requests), 'members cannot see admin requests');
select t.fails(format($$select decide_request(%L, true, '')$$, :'q_kai'), 'members cannot approve requests');
set request.jwt.claim.sub = :boss;
select t.ok((select count(*) from notifications where text = 'Trust and Safety asks to ban Kai Mercer after a report') = 1, 'the admin is told what is waiting');
select t.ok((select count(*) from admin_requests where status = 'pending') = 3, 'the admin sees every request');
select t.ok((select count(*) from reports) = 2, 'the admin sees every report');
select decide_request(:'q_kai', true, 'Agreed') as ignore \gset
select t.ok((select status from profiles where id = :kai) = 'banned', 'after the admin approves, Kai is banned');
select t.ok((select removed from ideas where id = '10000000-0000-0000-0000-000000000007'), 'the copy is removed');
select t.fails(format($$select decide_request(%L, false, '')$$, :'q_kai'), 'a request is decided only once');
select decide_request(:'q_arjun', false, 'One more chance') as ignore \gset
select t.ok((select status from profiles where id = :arjun) = 'active', 'a declined ban changes nothing');
select t.ok((select decide_report((select id from reports where by_id is null), 'dismiss', 'Covered by Maya''s report')) = 'done', 'the admin''s own decision takes effect straight away');
select t.ok((select status from admin_requests where id = :'q_auto') = 'declined', 'it closes the moderator''s request on the same report');
set request.jwt.claim.sub = :modu;
select t.ok((select count(*) from notifications where text = 'The admin approved your request to ban Kai Mercer after a report. Agreed') = 1, 'the moderator is told the admin approved');
select t.ok((select count(*) from notifications where text = 'The admin declined your request to ban Arjun Rao. One more chance') = 1, 'the moderator is told why the admin declined');
select t.ok((select count(*) from notifications where text like 'The admin decided the report about Kai Mercer directly%') = 1, 'the moderator is told the admin decided directly');
set request.jwt.claim.sub = :arjun;
select t.ok(not exists (select 1 from ideas where author_id = :kai), 'others no longer see Kai''s ideas');
set request.jwt.claim.sub = :kai;
select t.fails($$insert into comments (idea_id, text) values ('10000000-0000-0000-0000-000000000001', 'still here')$$, 'Kai cannot comment while banned');
select t.fails($$insert into ideas (title, summary, body, domains) values ('Again', 'Again', 'Trying to post again while banned.', '{movies}')$$, 'Kai cannot post while banned');
select t.fails(format($$select connect_with(%L)$$, :maya), 'Kai cannot connect while banned');
set request.jwt.claim.sub = :maya;
select t.ok((select count(*) from notifications where text like 'Your report about Kai Mercer was upheld%') = 1, 'Maya is told her report was upheld');

\echo '--- financers'
set request.jwt.claim.sub = :north;
insert into calls (title, detail, budget, deadline, domains) values ('Short films', 'Under 20 minutes', 'Up to $50,000', current_date + 40, '{movies}');
insert into interests (idea_id, kind, amount, message) values ('10000000-0000-0000-0000-000000000001', 'Development deal', '$15,000', 'We would like to option it.');
select t.fails($$insert into ideas (title, summary, body, domains) values ('Fund idea', 'x', 'Financers back ideas, they do not post them.', '{movies}')$$, 'financers do not post ideas');
set request.jwt.claim.sub = :arjun;
select t.fails($$insert into calls (title, detail, budget, deadline) values ('Fake call', 'x', 'x', current_date)$$, 'creators cannot post calls');
select t.fails($$insert into interests (idea_id, kind, amount, message) values ('10000000-0000-0000-0000-000000000001', 'Grant', '$1', 'x')$$, 'creators cannot make offers');
select t.fails($$select respond_interest((select id from interests limit 1), true)$$, 'only the idea''s creator answers offers');
select t.fails(format($$select send_pitch(%L, null, '10000000-0000-0000-0000-000000000001', 'Not my idea')$$, :north), 'you can only pitch your own ideas');
set request.jwt.claim.sub = :maya;
select respond_interest((select id from interests limit 1), true) as ignore \gset
select t.ok((select send_pitch(:north, (select id from calls limit 1), '10000000-0000-0000-0000-000000000001', 'It fits')) = 'sent', 'Maya pitches her idea');
set request.jwt.claim.sub = :sam;
select t.ok((select send_pitch(:north, null, '10000000-0000-0000-0000-000000000006', 'Mine')) = 'guardian', 'Sam''s pitch goes to Dana');
set request.jwt.claim.sub = :north;
select t.ok((select count(*) from pitches) = 1, 'North sees one pitch until Dana approves Sam''s');
select t.ok((select status from interests limit 1) = 'accepted', 'North sees the offer was accepted');

\echo '--- notifications and the rest'
set request.jwt.claim.sub = :maya;
update notifications set read = true;
select t.ok(not exists (select 1 from notifications where not read), 'Maya marks her notifications read');
select t.fails($$update notifications set text = 'x'$$, 'notification text cannot be changed');
set request.jwt.claim.sub = :arjun;
select t.ok(exists (select 1 from notifications where not read), 'Arjun''s notifications are untouched');
select t.fails($$delete from ideas$$, 'nobody deletes ideas from the browser');
select t.fails($$insert into notifications (user_id, text) values ('00000000-0000-0000-0000-000000000001', 'fake')$$, 'nobody can send fake notifications');
select t.fails($$insert into project_members (project_id, user_id) select id, auth.uid() from projects limit 1$$, 'nobody adds themselves to a project');
\echo '--- remaining functions'
set request.jwt.claim.sub = :arjun;
select t.ok((select add_social('github', 'arjunrao')) = 'added', 'an adult adds a social account directly');
select t.ok((select add_social('github', 'arjun-rao')) = 'added', 'adding it again updates the handle');
select t.ok((select handle from socials where user_id = :arjun and net = 'github') = 'arjun-rao', 'the new handle is kept');
delete from socials where net = 'github';
select t.ok(not exists (select 1 from socials where user_id = :arjun), 'Arjun removes his own social account');
select t.ok((select share_contact(:maya)) = 'shared', 'adults share contact details directly');
insert into ideas (id, title, summary, body, domains) values ('10000000-0000-0000-0000-000000000008', 'Lighthouse logbooks', 'Logbooks predict storms', 'A girl inherits a lighthouse and finds logbooks that predict storms.', '{movies}');
set request.jwt.claim.sub = :maya;
select ask_credit('10000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000001') as ignore \gset
select t.fails($$select ask_credit('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000008')$$, 'only the earlier idea''s author asks for credit');
insert into ideas (id, title, summary, body, domains, form) values ('10000000-0000-0000-0000-000000000009', 'Second idea', 'More', 'Another idea that Arjun will contribute to and be declined.', '{script}', '{}');
set request.jwt.claim.sub = :arjun;
select t.ok((select count(*) from notifications where text like 'Maya Okafor asked you to credit%') = 1, 'Arjun is asked for credit');
insert into contributions (id, idea_id, role, message, agreed) values ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000009', 'Editor', 'Notes', true);
set request.jwt.claim.sub = :maya;
select decline_contribution('20000000-0000-0000-0000-000000000003') as ignore \gset
select t.ok((select status from contributions where id = '20000000-0000-0000-0000-000000000003') = 'declined', 'Maya declines a contribution');
insert into comments (id, idea_id, text) values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'A comment to remove');
set request.jwt.claim.sub = :arjun;
delete from comments where id = '40000000-0000-0000-0000-000000000001';
select t.ok(exists (select 1 from comments where id = '40000000-0000-0000-0000-000000000001'), 'Arjun cannot remove Maya''s comment');
delete from project_tools;
select t.ok(not exists (select 1 from project_tools), 'project members remove tools');
set request.jwt.claim.sub = :modu;
delete from comments where id = '40000000-0000-0000-0000-000000000001';
select t.ok(not exists (select 1 from comments where id = '40000000-0000-0000-0000-000000000001'), 'moderators remove comments');
select clear_flag(:arjun) as ignore \gset
select t.ok((select warnings from private_profiles where id = :arjun) = 1, 'keeping a low-feedback account adds a warning');
select t.ok((select unban_user(:kai)) = 'requested', 'lifting a ban after appeal goes to the admin');
select t.ok((select status from profiles where id = :kai) = 'banned', 'Kai stays banned until the admin approves');
set request.jwt.claim.sub = :boss;
select t.ok((select count(*) from notifications where text = 'Trust and Safety asks to lift Kai Mercer’s ban') = 1, 'the admin is asked to lift the ban');
select decide_request((select id from admin_requests where kind = 'unban'), true, '') as ignore \gset
select t.ok((select status from profiles where id = :kai) = 'active', 'a ban is lifted after appeal and the admin''s approval');
select t.ok((select ban_user(:kai, 'Second offence')) = 'done', 'the admin bans directly');
select t.ok((select unban_user(:kai)) = 'done', 'and lifts a ban directly');
set request.jwt.claim.sub = :maya;
select t.ok((select count(*) from notifications where user_id = auth.uid()) > 0 and not exists (select 1 from notifications where user_id <> auth.uid()), 'notifications stay private');
set request.jwt.claim.sub = :arjun;
delete from storage.objects where name like '%notes.txt';
select t.ok((select count(*) from storage.objects) = 0, 'the uploader removes their file from storage');
set request.jwt.claim.sub = :sam;
select t.fails(format($$select send_pitch(%L, null, '10000000-0000-0000-0000-000000000005', 'Private draft')$$, :north), 'private drafts cannot be pitched');
\echo 'ALL TESTS PASSED'

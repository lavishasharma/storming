/* storming: live mode. Accounts, the shared database, files and live updates through Supabase.
   The database decides who can see and change what (see supabase/schema.sql); this file only
   asks for things and copies what comes back into S.db in the shape the views expect. */
const Cloud = {};
{
const cfg = window.STORMING_CONFIG || {};
Cloud.configured = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
Cloud.ready = false;
Cloud.failed = '';
Cloud.email = '';
let sb = null, chan = null, timer = null, uid = null;

const loadLib = () => new Promise((ok, no) => {
  if (window.supabase) return ok();
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  s.onload = ok; s.onerror = () => no(new Error('Couldn’t fetch the Supabase library'));
  document.head.appendChild(s);
});
const must = r => { if (r.error) throw r.error; return r.data; };
const q = p => p.then(must);
const rpc = (fn, args) => sb.rpc(fn, args).then(must);
const ms = t => t ? Date.parse(t) : null;
const group = (xs, k) => xs.reduce((m, x) => ((m[x[k]] = m[x[k]] || []).push(x), m), {});

/* ---------- start, sign-in state, live updates ---------- */
Cloud.init = async () => {
  await loadLib();
  sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const {data:{session}} = await sb.auth.getSession();
  uid = session?.user?.id || null; Cloud.email = session?.user?.email || '';
  sb.auth.onAuthStateChange((ev, s) => {
    // Supabase asks that no other calls run inside this callback, so defer the work.
    if (ev === 'PASSWORD_RECOVERY') setTimeout(() => typeof newPasswordModal === 'function' && newPasswordModal(), 0);
    const next = s?.user?.id || null; Cloud.email = s?.user?.email || Cloud.email;
    if (next !== uid) { uid = next; setTimeout(() => Cloud.start().catch(fail), 0); }
  });
  await Cloud.start();
};
const fail = e => { Cloud.failed = S.errText(e); Cloud.ready = true; render(); };

Cloud.start = async () => {
  if (chan) { sb.removeChannel(chan); chan = null; }
  S.db = S.empty(); S.db.meId = uid;
  if (uid) {
    await Cloud.refresh();
    if (S.me()?.role === 'guardian' && await rpc('link_my_minors', {}).catch(() => 0)) await Cloud.refresh();
    chan = sb.channel('storming-' + uid)
      .on('postgres_changes', {event:'*', schema:'public'}, () => { clearTimeout(timer); timer = setTimeout(() => Cloud.refresh().then(softRender).catch(() => {}), 350); })
      .subscribe();
  }
  Cloud.ready = true; Cloud.failed = '';
  render();
};

/* ---------- everything this person may see, in the views' shape ---------- */
const all = (t, f, n = 5000) => { let x = sb.from(t).select('*'); if (f) x = f(x); return q(x.limit(n)); };
Cloud.refresh = async () => {
  if (!uid) return;
  const [profiles, priv, socials, conns, shares, ideas, versions, contribs, comments, projects, members, posts, logs, files, tools,
    ratings, reports, approvals, guardian, calls, interests, pitches, notes] = await Promise.all([
    all('profile_cards'), all('private_profiles'), all('socials'), all('connections'), all('shares'),
    all('ideas', x => x.order('created_at', {ascending:false})), all('idea_versions', x => x.order('at')),
    all('contributions'), all('comments', x => x.order('created_at')), all('projects', x => x.order('created_at', {ascending:false})),
    all('project_members'), all('project_posts', x => x.order('created_at')), all('project_log'), all('project_files'),
    all('project_tools', x => x.order('created_at')), all('ratings'), all('reports', x => x.order('created_at', {ascending:false})),
    // Empty rather than an error on a database that hasn't run supabase/updates/admin-approvals.sql yet.
    all('admin_requests', x => x.order('created_at', {ascending:false})).catch(() => []),
    all('guardian_requests', x => x.order('created_at', {ascending:false})), all('calls', x => x.order('deadline')),
    all('interests', x => x.order('created_at', {ascending:false})), all('pitches', x => x.order('created_at', {ascending:false})),
    all('notifications', x => x.order('created_at', {ascending:false}), 100)
  ]);
  const P = Object.fromEntries(priv.map(x => [x.id, x]));
  const soc = group(socials, 'user_id'), net = group(conns, 'a'), cl = group(calls, 'financer_id');
  const users = profiles.map(p => {
    const x = P[p.id] || {};
    return {id:p.id, name:p.name, handle:p.handle, role:p.role, finType:p.fin_type || undefined, bio:p.bio || '', location:p.location || '',
      domains:p.domains || [], skills:p.skills || [], status:p.status, banReason:p.ban_reason || '', bannedAt:ms(p.banned_at), joinedAt:ms(p.joined_at),
      minor:!!p.minor, dob:x.dob || undefined, guardianId:x.guardian_id || undefined, guardianEmail:x.guardian_email || undefined, supervision:x.supervision || undefined,
      warnings:x.warnings || 0, flagCleared:!!x.flag_cleared, email:p.id === uid ? Cloud.email : undefined,
      connections:Object.fromEntries((soc[p.id] || []).map(s => [s.net, s.handle])),
      network:(net[p.id] || []).map(c => c.b),
      calls:(cl[p.id] || []).map(c => ({id:c.id, title:c.title, detail:c.detail, budget:c.budget, deadline:c.deadline, domains:c.domains || []}))};
  });
  const vs = group(versions, 'idea_id');
  const mem = group(members, 'project_id'), po = group(posts, 'project_id'), lg = group(logs, 'project_id'), fl = group(files, 'project_id'), tl = group(tools, 'project_id');
  S.db = {v:2, live:true, meId:uid, users,
    ideas:ideas.map(i => ({id:i.id, authorId:i.author_id, title:i.title, summary:i.summary, body:i.body, domains:i.domains || [], tags:i.tags || [],
      visibility:i.visibility, circle:i.circle || [], license:i.license, form:Object.assign(S.blankForm(), i.form || {}), credits:i.credits || [],
      status:i.status, projectId:i.project_id || undefined, review:i.review, reviewNote:i.review_note || '', removed:i.removed, fp:i.fp || '',
      createdAt:ms(i.created_at), versions:(vs[i.id] || [{at:i.created_at, note:'Filed', fp:i.fp}]).map(v => ({at:ms(v.at), note:v.note, fp:v.fp}))})),
    contributions:contribs.map(c => ({id:c.id, ideaId:c.idea_id, userId:c.user_id, role:c.role, message:c.message, visibility:c.visibility,
      skills:c.skills || [], hours:c.hours, mode:c.mode, answers:c.answers || {}, acceptsOwnership:c.accepts_ownership, agreed:c.agreed, status:c.status, at:ms(c.created_at)})),
    comments:comments.map(c => ({id:c.id, ideaId:c.idea_id, userId:c.user_id, text:c.text, at:ms(c.created_at)})),
    projects:projects.map(p => ({id:p.id, ideaId:p.idea_id, ownerId:p.owner_id, title:p.title, desc:p.description, visibility:p.visibility, status:p.status,
      license:p.license, ownership:p.ownership, createdAt:ms(p.created_at), completedAt:ms(p.completed_at),
      members:(mem[p.id] || []).sort((a, b) => (b.user_id === p.owner_id) - (a.user_id === p.owner_id)).map(m => ({userId:m.user_id, role:m.role, share:m.share})),
      discussion:(po[p.id] || []).map(d => ({id:d.id, userId:d.user_id, text:d.text, at:ms(d.created_at)})),
      files:(fl[p.id] || []).map(f => ({id:f.id, name:f.name, size:+f.size, type:f.type, by:f.user_id, at:ms(f.created_at), path:f.path})),
      log:(lg[p.id] || []).map(l => ({id:l.id, type:l.type, by:l.user_id, text:l.text, at:ms(l.at)})),
      tools:(tl[p.id] || []).map(t => ({id:t.tool, key:t.id, url:t.url, label:t.label}))})),
    ratings:ratings.map(r => ({id:r.id, from:r.from_id, to:r.to_id, projectId:r.project_id, stars:r.stars, text:r.text, at:ms(r.created_at)})),
    reports:reports.map(r => ({id:r.id, by:r.by_id, target:r.target_id, ideaId:r.idea_id, originalId:r.original_id, reason:r.reason, details:r.details,
      status:r.status, decision:r.decision || '', at:ms(r.created_at), decidedAt:ms(r.decided_at)})),
    approvals:approvals.map(q => ({id:q.id, kind:q.kind, reportId:q.report_id, target:q.target_id, action:q.action, note:q.note || '', by:q.by_id,
      status:q.status, adminNote:q.admin_note || '', at:ms(q.created_at), decidedAt:ms(q.decided_at), decidedBy:q.decided_by})),
    guardian:guardian.map(g => ({id:g.id, minorId:g.minor_id, guardianId:g.guardian_id, kind:g.kind, detail:g.detail, ref:g.ref, data:g.data,
      status:g.status, reviewNote:g.review_note || '', at:ms(g.created_at), decidedAt:ms(g.decided_at), reviewedAt:ms(g.reviewed_at)})),
    interests:interests.map(x => ({id:x.id, financerId:x.financer_id, ideaId:x.idea_id, projectId:x.project_id, kind:x.kind, amount:x.amount,
      message:x.message, status:x.status, at:ms(x.created_at)})),
    notes:notes.map(n => ({id:n.id, to:n.user_id, text:n.text, href:n.href, at:ms(n.created_at), read:n.read})),
    pitches:pitches.map(p => ({id:p.id, from:p.from_id, to:p.to_id, ideaId:p.idea_id, callId:p.call_id, message:p.message, at:ms(p.created_at)})),
    shares:shares.map(s => ({from:s.from_id, to:s.to_id, at:ms(s.created_at)}))};
};

/* ---------- accounts ---------- */
const back = () => location.origin + location.pathname;
Cloud.signUp = async (email, password, meta) => !!must(await sb.auth.signUp({email, password, options:{data:meta, emailRedirectTo:back()}})).session;
Cloud.signIn = async (email, password) => { must(await sb.auth.signInWithPassword({email, password})); };
Cloud.signOut = async () => { must(await sb.auth.signOut()); };
Cloud.resetPassword = async email => { must(await sb.auth.resetPasswordForEmail(email, {redirectTo:back()})); };
Cloud.setPassword = async password => { must(await sb.auth.updateUser({password})); };
Cloud.handleFree = h => rpc('handle_available', {h});

/* ---------- the same operations as data.js ---------- */
const ideaRow = d => ({title:d.title, summary:d.summary, body:d.body, domains:d.domains, tags:d.tags, visibility:d.visibility,
  circle:d.visibility === 'circle' ? d.circle : [], license:d.license, form:d.form});
Cloud.addIdea = async (d, strongId) => {
  const row = await q(sb.from('ideas').insert({...ideaRow(d), credits:d.credits || []}).select('id, review, fp').single());
  if (strongId) await rpc('flag_strong_match', {idea:row.id, original:strongId});
  return row;
};
Cloud.editIdea = async (id, d, note) => {
  const r = await q(sb.from('ideas').update({...ideaRow(d), last_note:note}).eq('id', id).select('id'));
  if (!r.length) throw new Error('You can’t edit this idea.');
};
Cloud.contribute = async (ideaId, o) => {
  const r = await q(sb.from('contributions').insert({idea_id:ideaId, role:o.role, message:o.message, visibility:o.visibility, skills:o.skills,
    hours:o.hours, mode:o.mode, answers:o.answers, accepts_ownership:o.acceptsOwnership, agreed:true}).select('status').single());
  return r.status === 'awaiting-guardian' ? 'guardian' : 'sent';
};
Cloud.accept = async cid => (await rpc('accept_contribution', {cid})) === 'guardian' ? 'guardian' : 'ok';
Cloud.decline = cid => rpc('decline_contribution', {cid});
Cloud.createProject = (ideaId, o) => rpc('create_project', {idea:ideaId, title:o.title, description:o.desc, visibility:o.visibility});
Cloud.askCredit = (laterId, origId) => rpc('ask_credit', {later_id:laterId, original_id:origId});
Cloud.delComment = id => q(sb.from('comments').delete().eq('id', id));
Cloud.comment = (ideaId, text) => q(sb.from('comments').insert({idea_id:ideaId, text}));

Cloud.report = o => q(sb.from('reports').insert({by_id:uid, target_id:o.target, idea_id:o.ideaId || null, original_id:o.originalId || null, reason:o.reason, details:o.details}));
Cloud.decide = (rid, action, note) => rpc('decide_report', {rid, action, note});
Cloud.review = (ideaId, verdict, note) => rpc('review_idea', {iid:ideaId, verdict, note});
Cloud.ban = (id, reason) => rpc('ban_user', {uid:id, reason});
Cloud.clearFlag = id => rpc('clear_flag', {uid:id});
Cloud.unban = id => rpc('unban_user', {uid:id});
Cloud.approve = (qid, ok, note) => rpc('decide_request', {qid, ok, note:note || ''});
Cloud.resolveGuardian = (gid, ok) => rpc('resolve_guardian', {gid, ok});
Cloud.reviewShare = (gid, ok, note) => rpc('review_share', {gid, ok, note:note || ''});

Cloud.interest = o => q(sb.from('interests').insert({idea_id:o.ideaId || null, project_id:o.projectId || null, kind:o.kind, amount:o.amount, message:o.message}));
Cloud.respondInterest = (id, ok) => rpc('respond_interest', {iid:id, accept:ok});
Cloud.pitch = async o => (await rpc('send_pitch', {financer:o.to, call:o.callId || null, idea:o.ideaId, message:o.message})) === 'guardian' ? 'guardian' : 'sent';
Cloud.postCall = o => q(sb.from('calls').insert({title:o.title, detail:o.detail, budget:o.budget, deadline:o.deadline, domains:o.domains}));

Cloud.discuss = (pid, text) => q(sb.from('project_posts').insert({project_id:pid, text}));
Cloud.log = (pid, o) => q(sb.from('project_log').insert({project_id:pid, type:o.type, text:o.text, at:new Date(o.at).toISOString()}));
Cloud.MAX_FILE = 10 * 1024 * 1024;
Cloud.addFiles = async (pid, files) => {
  const big = [...files].find(f => f.size > Cloud.MAX_FILE);
  if (big) throw new Error(`“${big.name}” is over 10 MB. Keep big files in a connected tool and link it.`);
  let n = 0;
  for (const f of files) {
    const path = `${pid}/${crypto.randomUUID()}-${f.name.replace(/[^\w.\-]+/g, '_').slice(-100)}`;
    must(await sb.storage.from('project-files').upload(path, f, {contentType:f.type || 'application/octet-stream'}));
    await q(sb.from('project_files').insert({project_id:pid, name:f.name, size:f.size, type:f.type || 'application/octet-stream', path}));
    n++;
  }
  return n;
};
Cloud.fileSrc = async (pid, fid) => {
  const f = S.project(pid).files.find(x => x.id === fid);
  return must(await sb.storage.from('project-files').createSignedUrl(f.path, 3600)).signedUrl;
};
Cloud.delFile = async (pid, fid) => {
  const f = S.project(pid).files.find(x => x.id === fid);
  if (f.path) must(await sb.storage.from('project-files').remove([f.path]));
  if (!(await q(sb.from('project_files').delete().eq('id', fid).select('id'))).length) throw new Error('You can’t remove this file.');
};
Cloud.addTool = (pid, t) => q(sb.from('project_tools').insert({project_id:pid, tool:t.id, url:t.url, label:t.label}));
Cloud.delTool = (pid, k) => q(sb.from('project_tools').delete().eq('id', S.project(pid).tools[k].key));
const rateAll = (pid, rs) => rs.length ? q(sb.from('ratings').insert(rs.map(r => ({project_id:pid, to_id:r.to, stars:r.stars, text:r.text})))) : null;
Cloud.complete = async (pid, ratings) => { await rpc('complete_project', {pid}); await rateAll(pid, ratings); };
Cloud.rate = (pid, ratings) => rateAll(pid, ratings);

Cloud.connect = async id => (await rpc('connect_with', {target:id})) === 'guardian' ? 'guardian' : 'connected';
Cloud.share = id => rpc('share_contact', {target:id});
Cloud.addSocial = (net, handle) => rpc('add_social', {net, handle});
Cloud.delSocial = net => q(sb.from('socials').delete().eq('user_id', uid).eq('net', net));
Cloud.saveProfile = o => q(sb.from('profiles').update(o).eq('id', uid));
Cloud.markRead = id => q(sb.from('notifications').update({read:true}).eq('id', id));
Cloud.readAll = () => q(sb.from('notifications').update({read:true}).eq('user_id', uid).eq('read', false));
}

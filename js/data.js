/* storming: demo versions of every change. They work on the sample data in this browser.
   cloud.js has the same operations for the live database; S.act picks one. */
const Demo = {};
{
const me = () => S.me();
const joinIfProject = c => {
  const i = S.idea(c.ideaId), p = i && i.projectId && S.project(i.projectId);
  if (!p || c.status !== 'accepted' || S.isMember(p, c.userId)) return;
  p.members.push({userId:c.userId, role:c.role || 'Contributor', share:p.ownership === 'credit' ? 0 : Math.min(+i.form.share || 0, 10)});
  p.log.push({id:S.uid('l'), type:'milestone', by:p.ownerId, text:`${S.user(c.userId).name} joined as ${c.role}.`, at:Date.now()});
  S.notify(c.userId, `You’re on the team for “${p.title}”`, '#project-' + p.id);
};

const DECLINED = 'Your guardian declined your account, so for now you can keep private drafts only.';
const notDeclined = () => { if (S.declined(me())) throw new Error(DECLINED); };

/* ideas */
Demo.addIdea = (data, strongId) => {
  if (data.visibility !== 'private') notDeclined();
  const m = me(), ni = S.addIdea(m, data);
  (data.credits || []).forEach(cid => S.notify(S.idea(cid).authorId, `${m.name} credited your idea in “${ni.title}”`, '#idea-' + ni.id));
  if (strongId) S.report('u11', {target:m.id, ideaId:ni.id, originalId:strongId, reason:'theft', details:'Automatic: Idea ID found a strong match with an earlier idea and the poster filed without credit.'});
  return {id:ni.id, review:ni.review, fp:ni.fp};
};
Demo.editIdea = (id, data, note) => { const i = S.idea(id); S.editIdea(i, data, note); i.versions[i.versions.length - 1].fp = S.fingerprint(data, Date.now()); };
Demo.contribute = (ideaId, o) => {
  notDeclined();
  const m = me(), i = S.idea(ideaId), a = S.user(i.authorId), needG = S.isMinor(m) && !S.isMinor(a);
  const c = {id:S.uid('c'), ideaId, userId:m.id, agreed:true, at:Date.now(), ...o, status:needG ? 'awaiting-guardian' : 'pending'};
  S.db.contributions.push(c);
  if (needG) S.askGuardian(m, 'contribute', `Send a contribution to “${i.title}” by ${a.name} (adult)`, {ref:c.id});
  else { S.notify(a.id, `${m.name} sent a ${c.visibility} contribution to “${i.title}”`, '#idea-' + i.id); if (a.guardianId) S.notify(a.guardianId, `${m.name} sent a contribution to ${a.name}’s idea`, '#idea-' + i.id); }
  return needG ? 'guardian' : 'sent';
};
Demo.accept = cid => { const c = S.contrib(cid), r = S.accept(c, me()); joinIfProject(c); return r; };
Demo.decline = cid => { const c = S.contrib(cid); c.status = 'declined'; S.notify(c.userId, `Your contribution to “${S.idea(c.ideaId).title}” wasn’t accepted this time`, '#idea-' + c.ideaId); };
Demo.createProject = (ideaId, o) => S.createProject(S.idea(ideaId), o).id;
Demo.askCredit = (laterId, origId) => {
  const later = S.idea(laterId), orig = S.idea(origId), m = me();
  S.notify(later.authorId, `${m.name} asked you to credit “${orig.title}” on “${later.title}”`, '#idea-' + later.id);
  later.creditAsks = [...(later.creditAsks || []), {by:m.id, orig:orig.id, at:Date.now()}];
};
Demo.delComment = id => { S.db.comments = S.db.comments.filter(c => c.id !== id); };
Demo.comment = (ideaId, text) => {
  notDeclined();
  const m = me(), i = S.idea(ideaId);
  S.db.comments.push({id:S.uid('m'), ideaId, userId:m.id, text, at:Date.now()});
  if (i.authorId !== m.id) S.notify(i.authorId, `${m.name} commented on “${i.title}”`, '#idea-' + i.id);
  const a = S.user(i.authorId); if (a.guardianId && a.guardianId !== m.id && m.id !== a.id) S.notify(a.guardianId, `${m.name} commented on ${a.name}’s idea`, '#idea-' + i.id);
};

/* moderation: a moderator's decision on a report, a ban or a lifted ban waits for the admin
   ('requested'); an admin's own decision takes effect straight away ('done') */
const staff = () => { const m = me(); if (!S.isMod(m) || m.status !== 'active') throw new Error('Only moderators can do this.'); return m; };
const noAdminBan = uid => { if (S.isAdmin(S.user(uid))) throw new Error('Admins can’t be banned.'); };
Demo.report = o => { S.report(me().id, o); };
Demo.decide = (rid, action, note) => {
  const m = staff(), r = S.db.reports.find(x => x.id === rid);
  if (!r || r.status !== 'open') throw new Error('This report is already decided.');
  if (action === 'ban') noAdminBan(r.target);
  if (!S.isAdmin(m)) return S.askAdmin(m, {kind:'report', reportId:rid, target:r.target, action, note});
  const q = S.pendingApproval('report', 'reportId', rid);
  if (q) {
    Object.assign(q, {status:'declined', adminNote:'The admin decided this report directly', decidedAt:Date.now(), decidedBy:m.id});
    S.notify(q.by, `The admin decided the report about ${S.user(r.target).name} directly, so your request was closed`, '#safety');
  }
  S.applyReport(r, action, note);
  return 'done';
};
Demo.review = (ideaId, v, note) => {
  const i = S.idea(ideaId), a = S.user(i.authorId);
  i.review = v; i.reviewNote = note;
  S.notify(a.id, v === 'approved' ? `“${i.title}” was approved and is now visible` : `“${i.title}” wasn’t approved. ${note}`, '#idea-' + i.id);
  if (a.guardianId) S.notify(a.guardianId, `Trust & Safety ${v === 'approved' ? 'approved' : 'did not approve'} ${a.name}’s post`, '#idea-' + i.id);
};
Demo.ban = (uid, reason) => {
  const m = staff();
  if (uid === m.id) throw new Error('You can’t ban yourself.');
  noAdminBan(uid);
  if (S.user(uid).status !== 'active') throw new Error('This account is already banned.');
  if (!S.isAdmin(m)) return S.askAdmin(m, {kind:'ban', target:uid, note:reason});
  S.ban(uid, reason); return 'done';
};
Demo.clearFlag = uid => { const u = S.user(uid); u.flagCleared = true; u.warnings = (u.warnings || 0) + 1; S.notify(u.id, 'Trust & Safety warning: your collaboration feedback is low. Another low rating may lead to a ban.', '#safety'); };
Demo.unban = uid => {
  const m = staff();
  if (S.user(uid).status !== 'banned') throw new Error('This account isn’t banned.');
  if (!S.isAdmin(m)) return S.askAdmin(m, {kind:'unban', target:uid});
  S.unban(uid); return 'done';
};
/* the admin approves or declines a moderator's request */
Demo.approve = (qid, ok, note) => {
  const m = me(), q = S.db.approvals.find(x => x.id === qid);
  if (!S.isAdmin(m)) throw new Error('Only an admin can approve this.');
  if (!q || q.status !== 'pending') throw new Error('This request is already decided.');
  if (ok) {
    if (q.kind === 'report') S.applyReport(S.db.reports.find(r => r.id === q.reportId), q.action, q.note);
    else if (q.kind === 'ban') { noAdminBan(q.target); S.ban(q.target, q.note || 'Banned by Trust & Safety'); }
    else S.unban(q.target);
  }
  Object.assign(q, {status:ok ? 'approved' : 'declined', adminNote:note, decidedAt:Date.now(), decidedBy:m.id});
  S.notify(q.by, `The admin ${ok ? 'approved' : 'declined'} your request to ${S.approvalText(q)}${note ? '. ' + note : ''}`, '#safety');
};
Demo.resolveGuardian = (gid, ok) => { const g = S.db.guardian.find(x => x.id === gid); S.resolveGuardian(gid, ok); if (ok && g.kind === 'accept') joinIfProject(S.contrib(g.ref)); };
Demo.reviewShare = (gid, ok, note) => S.reviewShare(gid, ok, note);

/* financers */
Demo.interest = o => {
  const m = me(), target = o.ideaId ? S.idea(o.ideaId) : S.project(o.projectId), owner = S.user(o.ideaId ? target.authorId : target.ownerId);
  S.db.interests.unshift({id:S.uid('f'), financerId:m.id, ideaId:o.ideaId || null, projectId:o.projectId || null, kind:o.kind, amount:o.amount, message:o.message, status:'pending', at:Date.now()});
  const href = o.ideaId ? '#idea-' + o.ideaId : '#project-' + o.projectId;
  S.notify(owner.id, `${m.name} offered ${o.kind.toLowerCase()} on “${target.title}”`, href); if (owner.guardianId) S.notify(owner.guardianId, `${m.name} made an offer to ${owner.name}`, href);
};
Demo.respondInterest = (id, ok) => {
  const x = S.db.interests.find(y => y.id === id); x.status = ok ? 'accepted' : 'declined';
  S.notify(x.financerId, `Your ${x.kind.toLowerCase()} offer was ${x.status}`, ok ? (x.ideaId ? '#idea-' + x.ideaId : '#project-' + x.projectId) : '#financers');
};
Demo.pitch = o => {
  notDeclined();
  const m = me(), fin = S.user(o.to), p = {id:S.uid('t'), from:m.id, at:Date.now(), ...o};
  if (S.isMinor(m)) { S.askGuardian(m, 'pitch', `Pitch “${S.idea(p.ideaId).title}” to ${fin.name}`, {data:p}); return 'guardian'; }
  S.db.pitches.unshift(p); S.notify(fin.id, `New pitch from ${m.name}: “${S.idea(p.ideaId).title}”`, '#financers');
  return 'sent';
};
Demo.postCall = o => { me().calls.unshift({id:S.uid('k'), ...o}); };

/* projects */
Demo.discuss = (pid, text) => {
  const m = me(), p = S.project(pid);
  p.discussion.push({id:S.uid('d'), userId:m.id, text, at:Date.now()});
  p.members.filter(x => x.userId !== m.id).forEach(x => S.notify(x.userId, `${m.name} posted in “${p.title}”`, '#project-' + p.id));
};
Demo.log = (pid, o) => { S.project(pid).log.push({id:S.uid('l'), by:me().id, ...o}); };
Demo.addFiles = (pid, files) => Promise.all([...files].map(file => new Promise(done => {
  const p = S.project(pid), rec = {id:S.uid('f'), name:file.name, size:file.size, type:file.type || 'application/octet-stream', by:me().id, at:Date.now()};
  if (file.size > 400000) { p.files.push(rec); return done(); }
  const r = new FileReader(); r.onload = () => { rec.data = r.result; p.files.push(rec); done(); }; r.onerror = () => { p.files.push(rec); done(); }; r.readAsDataURL(file);
}))).then(xs => xs.length);
Demo.fileSrc = (pid, fid) => S.project(pid).files.find(x => x.id === fid)?.data;
Demo.delFile = (pid, fid) => { const p = S.project(pid); p.files = p.files.filter(x => x.id !== fid); };
Demo.addTool = (pid, t) => { S.project(pid).tools.push(t); };
Demo.delTool = (pid, k) => { S.project(pid).tools.splice(k, 1); };
const rateAll = (p, rs) => rs.forEach(r => S.rate(me().id, r.to, p.id, r.stars, r.text));
Demo.complete = (pid, ratings) => {
  const p = S.project(pid), m = me();
  p.status = 'completed'; p.completedAt = Date.now();
  p.log.push({id:S.uid('l'), type:'milestone', by:m.id, text:'Project completed.', at:Date.now()});
  rateAll(p, ratings);
  p.members.filter(x => x.userId !== m.id).forEach(x => S.notify(x.userId, `“${p.title}” is complete and in your portfolio. Rate your collaborators.`, '#project-' + p.id));
};
Demo.rate = (pid, ratings) => rateAll(S.project(pid), ratings);

/* people */
Demo.connect = uid => {
  notDeclined();
  const m = me(), u = S.user(uid);
  if (S.inNetwork(m.id, u.id)) return 'connected';
  if (S.crossesAge(m, u)) {
    const minor = S.isMinor(m) ? m : u, other = minor === m ? u : m;
    S.askGuardian(minor, 'connect', `Connect ${minor.name} with ${other.name} (adult)`, {ref:other.id});
    return 'guardian';
  }
  S.connect(m.id, u.id); S.notify(u.id, `${m.name} added you to their network`, '#profile-' + m.id);
  return 'connected';
};
Demo.share = uid => {
  notDeclined();
  const m = me(), u = S.user(uid);
  if (S.isMinor(u) && !S.isMinor(m) && !S.isGuardianOf(m, u.id)) return 'blocked';
  if (S.db.shares.some(s => s.from === m.id && s.to === u.id)) return 'shared';
  /* a supervised member and an adult: their guardian approves, then Trust & Safety checks it */
  if (S.isMinor(m) && !S.isMinor(u) && !S.isGuardianOf(u, m.id)) {
    if (!S.db.guardian.some(x => x.kind === 'share' && x.minorId === m.id && x.ref === u.id && ['pending', 'review'].includes(x.status)))
      S.askGuardian(m, 'share', `Share ${m.name}’s contact details with ${u.name} (adult)`, {ref:u.id});
    return 'guardian';
  }
  S.db.shares.push({from:m.id, to:u.id, at:Date.now()});
  S.notify(u.id, `${m.name} shared their contact details with you`, '#profile-' + m.id);
  return 'shared';
};
Demo.addSocial = (net, handle) => {
  const m = me(), name = S.SOCIALS.find(s => s.id === net).name;
  if (S.isMinor(m)) { S.askGuardian(m, 'social', `Connect ${name} (${handle}) to ${m.name}’s profile`, {data:{net, handle}}); return 'guardian'; }
  m.connections[net] = handle;
  return 'added';
};
Demo.delSocial = net => { delete me().connections[net]; };
Demo.saveProfile = o => { Object.assign(me(), o); };
Demo.markRead = id => { const n = S.db.notes.find(x => x.id === id); if (n) n.read = true; };
Demo.readAll = () => { S.db.notes.filter(n => n.to === S.db.meId).forEach(n => n.read = true); };
}

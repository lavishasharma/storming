/* storming: click actions, form handlers and modals */
const A = {}, F = {};
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const busy = (form, on) => form && $$('button', form).forEach(b => { b.disabled = on; });
/* Run one change (demo or live), then save or reload, redraw and say what happened.
   o.form: disable its buttons while waiting. o.err: show errors there instead of a toast.
   o.close: close the modal on success. o.then(result): e.g. go to the new page. */
async function run(op, args, msg, o = {}) {
  busy(o.form, true);
  let r;
  try { r = await S.act(op, ...args); }
  catch (e) {
    busy(o.form, false);
    const t = S.errText(e);
    if (o.err) { o.err.textContent = t; o.err.hidden = false; } else toast(t);
    return;
  }
  if (o.close) closeModal();
  let saved = true;
  if (S.live) await Cloud.refresh().catch(() => {}); else saved = S.save();
  if (o.then) o.then(r);
  render();
  const m = typeof msg === 'function' ? msg(r) : msg;
  if (m) toast(saved === false ? m + ' (couldn’t save in this browser)' : m);
}

/* ---------- shell ---------- */
A.close = () => closeModal();
A.pop = el => { ui.pop = ui.pop === el.dataset.p ? null : el.dataset.p; renderTop(route()); const p = $('.pop'); p && p.querySelector('button,a')?.focus(); };
A['close-pop'] = () => { ui.pop = null; };
A.note = el => {
  const n = S.db.notes.find(x => x.id === el.dataset.id); ui.pop = null;
  if (n && !n.read) { n.read = true; S.act('markRead', n.id).then(() => S.live || S.save()).catch(() => {}); }
  if (!n || location.hash === n.href) render();
};
A['read-all'] = () => S.act('readAll').then(() => { S.db.notes.filter(n => n.to === S.db.meId).forEach(n => n.read = true); if (!S.live) S.save(); renderTop(route()); }).catch(e => toast(S.errText(e)));
A.persona = el => { S.db.meId = el.dataset.id; ui.pop = null; ui.scope = 'all'; S.save(); render(); toast(`Now viewing as ${S.me().name}`); };
A.reset = () => { ui.pop = null; renderTop(route()); confirmBox('Reset sample data?', 'Every account, idea and project goes back to the starting sample. Anything you added is removed.', 'Reset', () => { S.reset(); Object.assign(ui, {dom:'all', q:'', scope:'all', sort:'new'}); go('#feed'); toast('Sample data reset'); }, true); };
A.dom = el => { ui.dom = el.dataset.id; render(); };
A.scope = el => { ui.scope = el.dataset.id; render(); };
A.pscope = el => { ui.pscope = el.dataset.id; render(); };
A.ftype = el => { ui.ftype = el.dataset.id; render(); };
A.ptab = el => { ui.ptab = el.dataset.id; render(); $(`.tabs [data-id="${el.dataset.id}"]`)?.focus(); };
A['clear-filters'] = () => { Object.assign(ui, {dom:'all', q:'', scope:'all', sort:'new'}); render(); };

/* ---------- ideas ---------- */
A['new-idea'] = () => { const me = S.me(); if (S.isFin(me)) return callModal(); if (S.isMod(me)) return toast(`${S.isAdmin(me) ? 'Admin' : 'Moderator'} accounts don’t post ideas.`); ideaModal(); };
A['edit-idea'] = el => ideaModal(S.idea(el.dataset.id));

function ideaModal(i) {
  const me = S.me(), ed = !!i;
  const f = i ? i.form : {skills:[], hours:3, mode:'remote', location:'', ownership:'credit', share:10, nda:false, minors:S.isMinor(me), terms:'', questions:[]};
  const qs = f.questions.map(q => ({...q}));
  const pick = [...me.network.map(S.user), ...S.db.users.filter(u => !me.network.includes(u.id))]
    .filter(u => u && u.id !== me.id && u.status === 'active' && !S.isMod(u) && !S.crossesAge(me, u));
  const m = openModal(`${mhead(ed ? 'Edit idea' : 'Share an idea', ed ? 'Changes are saved as a new version. The original filing time and fingerprint stay on the record.' : 'It’s timestamped and fingerprinted the moment you file it.')}
    <form id="ideaf" novalidate>
      ${S.isMinor(me) ? `<div class="note warn">${ic('shield')}<span>Posts from supervised members are reviewed by Trust & Safety before anyone else sees them, unless you keep them private. Your guardian is told when you post.</span></div>` : ''}
      <label>Title<input name="title" id="it" required maxlength="90" value="${esc(i?.title || '')}" placeholder="A short, specific name"></label>
      <div class="lbl">Fields <span class="hint">pick up to three</span><div class="pills">${S.DOMAINS.map(d => `<label class="pill"><input type="checkbox" name="domains" value="${d.id}" ${(i?.domains || me.domains.slice(0, 1)).includes(d.id) ? 'checked' : ''}>${esc(d.name)}</label>`).join('')}</div></div>
      <label>One-line summary<input name="summary" required maxlength="200" value="${esc(i?.summary || '')}" placeholder="What it is in one sentence"></label>
      <label>The idea<textarea name="body" required maxlength="5000" style="min-height:150px" placeholder="What it is, why it matters, what you have so far, and who you need.">${esc(i?.body || '')}</textarea></label>
      <label>Tags <span class="hint">comma separated</span><input name="tags" id="tags" value="${esc((i?.tags || []).join(', '))}" placeholder="coming of age, climate"></label>
      <div class="row small" style="gap:6px"><span class="muted">Key concepts in your text:</span><span id="sugg" class="row" style="gap:6px"></span></div>
      <fieldset><legend>Who can see it</legend><div class="opts">${Object.entries(S.VIS).map(([k, v]) => `<label class="opt"><input type="radio" name="visibility" value="${k}" ${(i?.visibility || 'public') === k ? 'checked' : ''}><span><b>${v.name}</b><span class="hint">${v.desc}</span></span></label>`).join('')}</div>
        <div id="circle" class="lbl" hidden>Pick collaborators<div class="pills">${pick.map(u => `<label class="pill"><input type="checkbox" name="circle" value="${u.id}" ${(i?.circle || []).includes(u.id) ? 'checked' : ''}>${esc(u.name)}</label>`).join('') || '<span class="muted small">No one to pick yet.</span>'}</div></div></fieldset>
      <label>License<select name="license" id="lic">${Object.entries(S.LICENSES).map(([k, l]) => `<option value="${k}" ${(i?.license || 'standard') === k ? 'selected' : ''}>${l.name}: ${l.short}</option>`).join('')}</select><span class="hint" id="licd"></span></label>
      <fieldset><legend>Compatibility form</legend><p class="small muted">What a contributor needs to bring and agree to. Each contribution gets a score out of 100 against this form.</p>
        <label>Skills you need <span class="hint">comma separated</span><input name="skills" value="${esc(f.skills.join(', '))}" placeholder="composing, cinematography"></label>
        <div class="grid2"><label>Hours a week<input type="number" name="hours" min="1" max="60" value="${f.hours}"></label>
          <label>Working mode<select name="mode">${Object.entries(S.MODES).map(([k, v]) => `<option value="${k}" ${f.mode === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label>Location <span class="hint">optional</span><input name="location" value="${esc(f.location)}"></label></div>
        <div class="grid2"><label>Ownership<select name="ownership" id="own">${Object.entries(S.OWNERSHIP).map(([k, v]) => `<option value="${k}" ${f.ownership === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
          <label id="sharel">Share for each contributor (%)<input type="number" name="share" min="1" max="50" value="${f.share}"></label></div>
        <label>Terms and conditions<textarea name="terms" placeholder="Credit, confidentiality, what happens if someone leaves…">${esc(f.terms)}</textarea></label>
        <label class="check"><input type="checkbox" name="nda" ${f.nda ? 'checked' : ''}> Contributors keep unreleased material confidential</label>
        <label class="check"><input type="checkbox" name="minors" ${f.minors ? 'checked' : ''}> Open to supervised members aged 14–17, with their guardian’s approval</label>
        <div class="lbl">Yes-or-no questions <span class="hint">weight 1 to 3</span></div><div id="qs" class="stack" style="gap:10px"></div>
        <div><button type="button" class="btn sm" id="addq">${ic('plus', 16)} Add a question</button></div></fieldset>
      ${ed ? '<label>What changed <span class="hint">goes on the version record</span><input name="note" maxlength="140" placeholder="Rewrote the ending"></label>' : ''}
      <p class="err" id="ierr" hidden></p><div id="match"></div>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri" id="isub">${ed ? 'Save new version' : 'File this idea'}</button></div>
    </form>`);
  const form = $('#ideaf', m);
  const drawQs = () => {
    $('#qs', m).innerHTML = qs.map((q, k) => `<div class="qrow"><label>Question<input data-k="${k}" data-q="q" value="${esc(q.q)}" placeholder="Can you work weekends?"></label>
      <label>Hoped answer<select data-k="${k}" data-q="ideal"><option value="yes" ${q.ideal === 'yes' ? 'selected' : ''}>Yes</option><option value="no" ${q.ideal === 'no' ? 'selected' : ''}>No</option></select></label>
      <label>Weight<select data-k="${k}" data-q="w">${[1, 2, 3].map(w => `<option ${+q.w === w ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
      <button type="button" class="btn ghost" data-rmq="${k}" aria-label="Remove question">${ic('x', 16)}</button></div>`).join('') || '<p class="small muted">No questions yet.</p>';
  };
  const sync = () => {
    const v = form.visibility.value; $('#circle', m).hidden = v !== 'circle';
    $('#licd', m).textContent = S.LICENSES[$('#lic', m).value].desc;
    $('#sharel', m).hidden = !['split', 'revshare'].includes($('#own', m).value);
    const have = new Set(csv(form.tags.value).map(S.norm));
    $('#sugg', m).innerHTML = S.terms(`${form.title.value} ${form.summary.value} ${form.body.value}`, 8).filter(t => !have.has(t)).map(t => `<button type="button" class="tag on" style="border:0;cursor:pointer" data-addtag="${esc(t)}">+ ${esc(t)}</button>`).join('') || '<span class="muted">write a little more</span>';
    $('#match', m).innerHTML = ''; form.dataset.ok = '';
  };
  drawQs(); sync();
  form.addEventListener('input', e => {
    const q = e.target.dataset.q; if (q) { qs[+e.target.dataset.k][q] = e.target.value; return; }
    if (e.target.name === 'domains') { const on = $$('input[name=domains]:checked', m); if (on.length > 3) e.target.checked = false; }
    sync();
  });
  form.addEventListener('click', e => {
    const t = e.target.closest('[data-addtag]'); if (t) { form.tags.value = [...csv(form.tags.value), t.dataset.addtag].join(', '); sync(); }
    const r = e.target.closest('[data-rmq]'); if (r) { qs.splice(+r.dataset.rmq, 1); drawQs(); }
    if (e.target.closest('#addq')) { qs.push({q:'', ideal:'yes', w:1}); drawQs(); $$('#qs input', m).pop()?.focus(); }
    const ch = e.target.closest('[data-choice]'); if (ch) { form.dataset.ok = ch.dataset.choice; form.requestSubmit(); }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form), err = $('#ierr', m);
    const data = {title:fd.get('title').trim(), summary:fd.get('summary').trim(), body:fd.get('body').trim(), domains:fd.getAll('domains'), tags:csv(fd.get('tags')),
      visibility:fd.get('visibility'), circle:fd.getAll('circle'), license:fd.get('license'),
      form:{skills:csv(fd.get('skills')), hours:Math.max(1, +fd.get('hours') || 1), mode:fd.get('mode'), location:fd.get('location').trim(), ownership:fd.get('ownership'), share:Math.min(50, Math.max(1, +fd.get('share') || 10)),
        nda:!!fd.get('nda'), minors:!!fd.get('minors'), terms:fd.get('terms').trim(), questions:qs.filter(q => q.q.trim()).map(q => ({q:q.q.trim(), ideal:q.ideal, w:+q.w}))}};
    const miss = !data.title ? 'Give it a title.' : !data.domains.length ? 'Pick at least one field.' : !data.summary ? 'Add a one-line summary.' : data.body.length < 20 ? 'Describe the idea in a few sentences.' : data.visibility === 'circle' && !data.circle.length ? 'Pick at least one collaborator, or choose another audience.' : '';
    if (miss) { err.textContent = miss; err.hidden = false; return; }
    err.hidden = true;
    if (ed) {
      const note = (fd.get('note') || '').trim() || 'Edited';
      run('editIdea', [i.id, data, note], () => 'Saved as version ' + (S.idea(i.id)?.versions.length || ''), {form, err, close:true}); return;
    }
    const matches = S.earlierMatches({...data, createdAt:Date.now()});
    if (matches.length && !form.dataset.ok) {
      $('#match', m).innerHTML = `<div class="note warn" style="display:grid;gap:10px"><b>${ic('fp')} Idea ID found ${plural(matches.length, 'earlier idea')} like this</b>
        <ul class="list">${matches.slice(0, 3).map(x => { const vis = S.canSeeIdea(x.idea, me); return `<li><span>${vis ? `<a href="#idea-${x.idea.id}" data-act="close">“${esc(x.idea.title)}”</a> by ${esc(S.user(x.idea.authorId).name)}` : 'A private idea'}, filed ${esc(fmtDate(x.idea.createdAt))}</span><span class="small">${Math.round(x.sim * 100)}% concept overlap${x.sim >= S.STRONG ? ' · strong match' : ''}</span></li>`; }).join('')}</ul>
        <p class="small">If you’re building on it, credit it, or contribute to it instead. Publishing a strong match without credit sends your idea to Trust & Safety.</p>
        <div class="row"><button type="button" class="btn sm pri" data-choice="credit">Credit it and file</button><button type="button" class="btn sm" data-choice="anyway">It’s different, file anyway</button></div></div>`;
      $('#match', m).scrollIntoView({block:'nearest'}); return;
    }
    data.credits = form.dataset.ok === 'credit' ? matches.filter(x => S.canSeeIdea(x.idea, me)).map(x => x.idea.id) : [];
    const strong = form.dataset.ok === 'anyway' && matches.find(x => x.sim >= S.STRONG);
    run('addIdea', [data, strong ? strong.idea.id : null], r => r.review === 'pending' ? 'Filed and sent for review' : `Filed. Fingerprint ${String(r.fp).slice(0, 8)}`,
      {form, err, close:true, then:r => go('#idea-' + r.id)});
  });
}

/* where a supervised member's request went: their guardian, or a queue until the guardian joins */
const toGuardian = (then = '') => { const me = S.me(), g = me.guardianId && S.user(me.guardianId);
  return (g ? `Sent to ${g.name} for approval` : 'Saved for your guardian. They’ll see it when they join') + then; };

A.contribute = el => contributeModal(S.idea(el.dataset.id));
function contributeModal(i) {
  const me = S.me(), f = i.form, a = S.user(i.authorId), needG = S.isMinor(me) && !S.isMinor(a);
  const skillset = [...new Set([...f.skills, ...me.skills])];
  const m = openModal(`${mhead(`Contribute to “${esc(i.title)}”`, `Answer ${esc(a.name)}’s compatibility form. They see your score next to your message.`)}
    <form id="cf" novalidate>
      <div class="live" aria-live="polite"><div class="row between"><span class="score" id="sc">0<small>/100</small></span><b id="sl"></b></div><div id="sm"></div></div>
      ${needG ? `<div class="note warn">${ic('shield')}<span>${esc(a.name)} is an adult, so your guardian approves this before it’s sent.</span></div>` : ''}
      ${S.isMinor(a) && !S.isMinor(me) ? `<div class="note warn">${ic('shield')}<span>${esc(a.name)} has a supervised account. If they accept, their guardian approves it, and you’ll work together only in the project space.</span></div>` : ''}
      <label>What you’d bring<textarea name="message" required maxlength="1500" placeholder="Your experience, what you’d do first, links to past work"></textarea></label>
      <label>Your role<input name="role" required maxlength="60" placeholder="Composer, pattern cutter, backend developer…"></label>
      <div class="lbl">Skills you have <span class="hint">the form asks for: ${esc(f.skills.join(', ') || 'anything')}</span><div class="pills">${skillset.map(s => `<label class="pill"><input type="checkbox" name="skills" value="${esc(s)}" ${me.skills.includes(s) ? 'checked' : ''}>${esc(s)}</label>`).join('')}</div></div>
      <div class="grid2"><label>Hours a week you can give<input type="number" name="hours" min="0" max="60" value="${Math.min(f.hours, 4)}"></label>
        <label>How you’d work<select name="mode">${Object.entries(S.MODES).map(([k, v]) => `<option value="${k}" ${k === f.mode ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
      ${f.questions.map((q, k) => `<fieldset><legend>${esc(q.q)}</legend><div class="row"><label class="check"><input type="radio" name="q${k}" value="yes"> Yes</label><label class="check"><input type="radio" name="q${k}" value="no"> No</label></div></fieldset>`).join('')}
      <fieldset><legend>Agreement</legend>
        <p class="small"><b>Ownership:</b> ${esc(S.OWNERSHIP[f.ownership].name)}${['split', 'revshare'].includes(f.ownership) ? `, ${f.share}% for each contributor` : ''}. <b>License:</b> ${esc(S.LICENSES[i.license].name)}.</p>
        ${f.terms ? `<p class="small" style="background:var(--panel);padding:10px 12px;border-radius:8px">${esc(f.terms)}</p>` : ''}
        <label class="check"><input type="checkbox" name="own" checked> I accept the ownership terms</label>
        <label class="check"><input type="checkbox" name="agree" required> I agree to the terms and conditions</label>
        ${f.nda ? '<label class="check"><input type="checkbox" name="nda" required> I’ll keep unreleased material confidential</label>' : ''}</fieldset>
      <fieldset><legend>Who sees this contribution</legend><div class="opts">
        <label class="opt"><input type="radio" name="vis" value="public" checked><span><b>Public</b><span class="hint">Anyone who can see the idea</span></span></label>
        <label class="opt"><input type="radio" name="vis" value="private"><span><b>Private</b><span class="hint">Only ${esc(a.name)}${S.isMinor(a) ? ' and their guardian' : ''}</span></span></label></div></fieldset>
      <p class="err" id="cerr" hidden></p>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn bolt">${needG ? 'Send to my guardian' : 'Send contribution'}</button></div></form>`);
  const form = $('#cf', m);
  const ans = () => { const fd = new FormData(form); const o = {skills:fd.getAll('skills'), hours:+fd.get('hours') || 0, mode:fd.get('mode'), acceptsOwnership:!!fd.get('own'), answers:{}}; f.questions.forEach((q, k) => { if (fd.get('q' + k)) o.answers[k] = fd.get('q' + k); }); return o; };
  const live = () => { const s = S.compat(f, ans(), me); $('#sc', m).innerHTML = `${s.total}<small>/100</small>`; $('#sl', m).textContent = s.label;
    $('#sm', m).innerHTML = meter(s.total) + `<div class="brk" style="margin-top:6px">${s.parts.map(p => `<div><span>${esc(p.k)} <span class="muted">(${esc(p.note)})</span></span><b>${p.got}/${p.max}</b></div>`).join('')}</div>`; };
  live(); form.addEventListener('input', live); form.addEventListener('change', live);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form), err = $('#cerr', m), o = ans();
    const miss = !fd.get('message').trim() ? 'Say what you’d bring.' : !fd.get('role').trim() ? 'Name your role.' : !fd.get('agree') ? 'Agree to the terms to send a contribution.' : (f.nda && !fd.get('nda')) ? 'Confirm you’ll keep unreleased material confidential.' : '';
    if (miss) { err.textContent = miss; err.hidden = false; return; }
    run('contribute', [i.id, {role:fd.get('role').trim(), message:fd.get('message').trim(), visibility:fd.get('vis'), ...o}],
      r => r === 'guardian' ? toGuardian() : 'Contribution sent', {form, err, close:true});
  });
}
A.accept = el => { const who = S.user(S.contrib(el.dataset.id).userId); run('accept', [el.dataset.id], r => r === 'guardian' ? toGuardian() : `${who.name} accepted`); };
A.decline = el => run('decline', [el.dataset.id], 'Declined');

A['start-project'] = el => {
  const i = S.idea(el.dataset.id), acc = S.db.contributions.filter(c => c.ideaId === i.id && c.status === 'accepted');
  const m = openModal(`${mhead('Start a project', 'Accepted contributors join as members. You’ll get discussions, files, a work log, connected tools and funding.')}
    <form id="pf"><label>Project name<input name="title" required maxlength="90" value="${esc(i.title)}"></label>
      <label>What you’re making<textarea name="desc" required maxlength="600">${esc(i.summary)}</textarea></label>
      <fieldset><legend>Who can see it</legend><div class="opts"><label class="opt"><input type="radio" name="vis" value="public" checked><span><b>Public project</b><span class="hint">Anyone can read it. Only members post.</span></span></label>
        <label class="opt"><input type="radio" name="vis" value="private"><span><b>Private project</b><span class="hint">Members${acc.some(c => S.isMinor(S.user(c.userId))) || S.isMinor(S.user(i.authorId)) ? ', their guardians' : ''} and moderators only</span></span></label></div></fieldset>
      <div class="panel tint"><b>Team</b><div class="stack" style="gap:8px">${[S.user(i.authorId), ...acc.map(c => S.user(c.userId))].map((u, k) => `<div class="row between">${ulink(u)}<span class="small muted">${k ? esc(acc[k - 1].role) : 'Lead'}</span></div>`).join('')}</div>
        <span class="small muted">Ownership: ${esc(S.OWNERSHIP[i.form.ownership].name)}</span></div>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Start project</button></div></form>`);
  $('#pf', m).onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target);
    run('createProject', [i.id, {title:fd.get('title').trim(), desc:fd.get('desc').trim(), visibility:fd.get('vis')}], 'Project started',
      {form:e.target, close:true, then:pid => { ui.ptab = 'discussion'; go('#project-' + pid); }}); };
};

A['claim-credit'] = el => { const who = S.user(S.idea(el.dataset.id).authorId); run('askCredit', [el.dataset.id, el.dataset.orig], `Asked ${who.name} for credit`); };
A['del-comment'] = el => confirmBox('Remove this comment?', 'It will be hidden from everyone.', 'Remove', () => run('delComment', [el.dataset.id], 'Comment removed'), true);

F.comment = form => { const text = form.text.value.trim(); if (text) run('comment', [form.dataset.id, text], 'Comment posted', {form}); };

/* ---------- reports and moderation ---------- */
A.report = el => {
  const me = S.me(), t = S.user(el.dataset.user), ideaId = el.dataset.idea || '', orig = el.dataset.orig || '', reason = el.dataset.reason || (ideaId ? 'theft' : 'feedback');
  const mine = S.db.ideas.filter(i => i.authorId === me.id);
  const m = openModal(`${mhead(`Report ${esc(t.name)}`, 'Reports are private. Trust & Safety reviews each one and tells you the outcome.')}
    <form id="rf"><fieldset><legend>What happened</legend><div class="opts">${Object.entries(S.REPORT_REASONS).map(([k, v]) => `<label class="opt"><input type="radio" name="reason" value="${k}" ${k === reason ? 'checked' : ''}><span><b>${v}</b></span></label>`).join('')}</div></fieldset>
      <label id="origl">Which of your ideas was copied?<select name="orig"><option value="">Not one of mine</option>${mine.map(i => `<option value="${i.id}" ${i.id === orig ? 'selected' : ''}>${esc(i.title)} (filed ${esc(fmtDate(i.createdAt))})</option>`).join('')}</select><span class="hint">Your filing record is compared with theirs.</span></label>
      <label>Details<textarea name="details" required maxlength="1200" placeholder="What you saw, and when"></textarea></label>
      <p class="small muted">Reports made in bad faith count against your own account.</p>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn bad">Send report</button></div></form>`);
  const form = $('#rf', m), sync = () => { $('#origl', m).hidden = form.reason.value !== 'theft'; };
  sync(); form.addEventListener('change', sync);
  form.onsubmit = e => { e.preventDefault(); const fd = new FormData(form);
    run('report', [{target:t.id, ideaId:ideaId || null, originalId:fd.get('reason') === 'theft' ? (fd.get('orig') || null) : null, reason:fd.get('reason'), details:fd.get('details').trim()}],
      'Report sent to Trust & Safety', {form, close:true}); };
};
/* A moderator's decision on a report, a ban or a lifted ban goes to the admin ('requested');
   an admin's own decision takes effect straight away. */
const BAN_EFFECT = 'Their ideas and profile are hidden and they can’t post. They can appeal once within 30 days.';
const ADMIN_NEXT = 'The admin approves it before anything changes.';
const toAdmin = done => r => r === 'requested' ? 'Sent to the admin for approval' : done;
const banBox = (u, why, doIt) => S.isAdmin(S.me())
  ? confirmBox(`Ban ${u.name}?`, why, 'Ban', doIt, true)
  : confirmBox(`Ask the admin to ban ${u.name}?`, `${why} ${ADMIN_NEXT}`, 'Send to the admin', doIt, true);
F.decide = (form, sub) => {
  const a = sub?.value || 'dismiss', r = S.db.reports.find(x => x.id === form.dataset.id), note = form.note.value.trim(), t = S.user(r.target);
  const doIt = () => run('decide', [r.id, a, note], toAdmin(a === 'ban' ? `${t.name} banned` : a === 'warn' ? 'Warning sent' : 'Report dismissed'), {form});
  a === 'ban' ? banBox(t, BAN_EFFECT, doIt) : doIt();
};
F.review = (form, sub) => { const v = sub?.value || 'approved'; run('review', [form.dataset.id, v, form.note.value.trim()], v === 'approved' ? 'Post approved' : 'Post not approved', {form}); };
A['ban-user'] = el => { const u = S.user(el.dataset.id), why = 'Average feedback below 2.5 across three or more collaborations.';
  banBox(u, 'Their average feedback is below 2.5 across three or more collaborations.', () => run('ban', [u.id, why], toAdmin(`${u.name} banned`))); };
A['clear-flag'] = el => run('clearFlag', [el.dataset.id], 'Warning sent');
A.unban = el => { const u = S.user(el.dataset.id), doIt = () => run('unban', [u.id], toAdmin('Ban lifted'));
  S.isAdmin(S.me()) ? confirmBox(`Lift ${u.name}’s ban?`, 'Only after a successful appeal. Their content becomes visible again.', 'Lift ban', doIt)
    : confirmBox(`Ask the admin to lift ${u.name}’s ban?`, `Only after a successful appeal. ${ADMIN_NEXT}`, 'Send to the admin', doIt); };
/* the admin approves or declines a moderator's request */
F.approval = (form, sub) => {
  const ok = (sub?.value || 'yes') === 'yes', q = S.db.approvals.find(x => x.id === form.dataset.id), note = form.note.value.trim();
  const doIt = () => run('approve', [q.id, ok, note], ok ? `Approved: ${S.approvalText(q)}` : `Declined. ${S.user(q.by)?.name || 'The moderator'} is told`, {form});
  ok && (q.kind === 'ban' || q.action === 'ban') ? confirmBox(`Ban ${S.user(q.target).name}?`, BAN_EFFECT, 'Approve the ban', doIt, true) : doIt();
};

/* ---------- guardians ---------- */
A['g-yes'] = el => { const g = S.db.guardian.find(x => x.id === el.dataset.id);
  run('resolveGuardian', [el.dataset.id, true], g?.kind === 'share' ? 'Approved. Trust & Safety checks it next' : 'Approved'); };
A['g-no'] = el => run('resolveGuardian', [el.dataset.id, false], 'Declined');
F['share-review'] = (form, sub) => { const ok = (sub?.value || 'yes') === 'yes';
  run('reviewShare', [form.dataset.id, ok, form.note.value.trim()], ok ? 'Approved. Contact details shared' : 'Declined', {form}); };

/* ---------- financers ---------- */
A.interest = el => {
  const me = S.me(), ideaId = el.dataset.id || null, projectId = el.dataset.project || null;
  const target = ideaId ? S.idea(ideaId) : S.project(projectId), owner = S.user(ideaId ? target.authorId : target.ownerId);
  const m = openModal(`${mhead(`Back “${esc(target.title)}”`, `${esc(owner.name)} sees your offer and can accept or decline it. Any deal follows the ownership terms they set.`)}
    <form id="xf">${S.isMinor(owner) ? `<div class="note warn">${ic('shield')}<span>${esc(owner.name)} has a supervised account. Their guardian sees this offer too, and must agree before anything is signed.</span></div>` : ''}
      <div class="grid2"><label>Kind of backing<select name="kind">${S.INTEREST_KINDS.map(k => `<option>${k}</option>`).join('')}</select></label><label>Amount or terms<input name="amount" required maxlength="80" placeholder="$10,000 or “studio time”"></label></div>
      <label>Message<textarea name="message" required maxlength="800" placeholder="What you’d offer, what you’d expect back"></textarea></label>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn bolt">Send offer</button></div></form>`);
  $('#xf', m).onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target);
    run('interest', [{ideaId, projectId, kind:fd.get('kind'), amount:fd.get('amount').trim(), message:fd.get('message').trim()}], 'Offer sent', {form:e.target, close:true}); };
};
A['interest-yes'] = el => run('respondInterest', [el.dataset.id, true], 'Offer accepted');
A['interest-no'] = el => run('respondInterest', [el.dataset.id, false], 'Offer declined');
A.pitch = el => {
  const me = S.me(), fin = S.user(el.dataset.fin), call = fin.calls.find(c => c.id === el.dataset.call);
  const mine = S.db.ideas.filter(i => i.authorId === me.id && i.visibility !== 'private' && !i.review?.match(/pending|rejected/));
  if (!mine.length) return toast('File a public or network idea first, then pitch it.');
  const m = openModal(`${mhead(`Pitch to ${esc(fin.name)}`, esc(call.title))}
    <form id="pt">${S.isMinor(me) ? `<div class="note warn">${ic('shield')}<span>Your guardian approves pitches before they’re sent.</span></div>` : ''}
      <label>Idea<select name="idea">${mine.map(i => `<option value="${i.id}">${esc(i.title)}</option>`).join('')}</select></label>
      <label>Why it fits<textarea name="message" required maxlength="800"></textarea></label>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Send pitch</button></div></form>`);
  $('#pt', m).onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target);
    run('pitch', [{to:fin.id, ideaId:fd.get('idea'), callId:call.id, message:fd.get('message').trim()}], r => r === 'guardian' ? toGuardian() : 'Pitch sent', {form:e.target, close:true}); };
};
A['new-call'] = () => callModal();
function callModal() {
  const me = S.me();
  const m = openModal(`${mhead('Post an open call', 'Creators see it on the Ideas and Financers pages and can pitch their ideas to it.')}
    <form id="kf"><label>Title<input name="title" required maxlength="80" placeholder="Documentaries about water"></label>
      <label>What you’re looking for<textarea name="detail" required maxlength="600"></textarea></label>
      <div class="grid2"><label>Budget or offer<input name="budget" required maxlength="60" placeholder="Grants up to $20,000"></label><label>Closes<input type="date" name="deadline" required></label></div>
      <div class="lbl">Fields<div class="pills">${S.DOMAINS.map(d => `<label class="pill"><input type="checkbox" name="domains" value="${d.id}" ${me.domains.includes(d.id) ? 'checked' : ''}>${esc(d.name)}</label>`).join('')}</div></div>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Post call</button></div></form>`);
  $('#kf', m).onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target);
    run('postCall', [{title:fd.get('title').trim(), detail:fd.get('detail').trim(), budget:fd.get('budget').trim(), deadline:fd.get('deadline'), domains:fd.getAll('domains')}], 'Call posted',
      {form:e.target, close:true, then:() => go('#financers')}); };
}

/* ---------- projects ---------- */
F.discuss = form => { const text = form.text.value.trim(); if (text) run('discuss', [form.dataset.id, text], null, {form}); };
F.log = form => {
  const d = form.date.value, today = new Date().toLocaleDateString('en-CA');
  run('log', [form.dataset.id, {type:form.type.value, text:form.text.value.trim(), at:!d || d === today ? Date.now() : new Date(d + 'T12:00:00').getTime()}], 'Added to the work log', {form});
};
const addFiles = (p, files) => { files = [...files]; if (S.live) toast(`Uploading ${plural(files.length, 'file')}…`); run('addFiles', [p.id, files], n => plural(n, 'file') + ' added'); };
const fileText = async src => {
  if (!src.startsWith('data:')) return (await fetch(src)).text();
  const raw = src.split(',')[1] || '';
  return src.includes(';base64,') ? new TextDecoder().decode(Uint8Array.from(atob(raw), c => c.charCodeAt(0))) : decodeURIComponent(raw);
};
A['file-open'] = async el => {
  const p = S.project(el.dataset.p), f = p.files.find(x => x.id === el.dataset.id);
  let src; try { src = await S.act('fileSrc', p.id, f.id); } catch (e) { return toast(S.errText(e)); }
  if (!src) return;
  let view = `<p class="muted">No preview for this type of file.</p>`;
  if (f.type.startsWith('image/')) view = `<img src="${esc(src)}" alt="${esc(f.name)}" style="border-radius:8px">`;
  else if (f.type.startsWith('audio/')) view = `<audio controls src="${esc(src)}" style="width:100%"></audio>`;
  else if (f.type.startsWith('video/')) view = `<video controls src="${esc(src)}" style="width:100%"></video>`;
  else if (f.type.startsWith('text/') || /\.(md|txt|csv|json)$/i.test(f.name)) {
    let txt; try { txt = await fileText(src); } catch (e) { txt = ''; }
    view = `<pre style="background:var(--panel);padding:14px;border-radius:8px;white-space:pre-wrap;max-height:60vh;overflow:auto">${esc(txt)}</pre>`;
  }
  openModal(`${mhead(esc(f.name), `${esc(fsize(f.size))} · ${esc(S.user(f.by).name)} · ${esc(fmtDate(f.at))}`)}${view}
    <div class="mfoot"><a class="btn pri" href="${esc(src)}" download="${esc(f.name)}" target="_blank" rel="noopener">Download</a></div>`);
};
A['file-del'] = el => { const p = S.project(el.dataset.p), f = p.files.find(x => x.id === el.dataset.id); confirmBox('Remove file?', `“${esc(f.name)}” will be removed for everyone.`, 'Remove', () => run('delFile', [p.id, f.id], 'File removed'), true); };
A['tool-add'] = el => {
  const p = S.project(el.dataset.id), doms = S.idea(p.ideaId)?.domains || [];
  const pref = doms.includes('software') || doms.includes('research') ? ['github', 'gitlab', 'overleaf'] : doms.includes('music') ? ['spotify', 'youtube', 'gdrive'] : ['gdrive', 'figma', 'notion'];
  const tools = [...S.TOOLS.filter(t => pref.includes(t.id)), ...S.TOOLS.filter(t => !pref.includes(t.id))];
  const m = openModal(`${mhead('Connect a tool', 'Link where the real work happens. Members see it on the Tools tab.')}
    <form id="tf"><label>Tool<select name="tool" id="tt">${tools.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}</select></label>
      <label>Link<input name="url" id="tu" type="url" required placeholder="${esc(tools[0].ph)}"></label>
      <label>Label <span class="hint">optional</span><input name="label" maxlength="60" placeholder="Main repository"></label>
      ${S.live ? '' : '<p class="small muted">The live product would connect through each service’s own sign-in and show activity here.</p>'}
      <p class="err" id="terr" hidden></p>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Connect</button></div></form>`);
  $('#tt', m).onchange = e => { $('#tu', m).placeholder = S.TOOLS.find(t => t.id === e.target.value).ph; };
  $('#tf', m).onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target), url = fd.get('url').trim();
    if (!/^https:\/\/[^\s]+\.[^\s]+/.test(url)) { $('#terr', m).textContent = 'Use a full https:// link.'; $('#terr', m).hidden = false; return; }
    run('addTool', [p.id, {id:fd.get('tool'), url, label:fd.get('label').trim()}], 'Tool connected', {form:e.target, err:$('#terr', m), close:true}); };
};
A['tool-del'] = el => confirmBox('Disconnect this tool?', 'The link is removed from the project. Nothing changes in the tool itself.', 'Disconnect', () => run('delTool', [el.dataset.p, +el.dataset.k], 'Tool disconnected'));

const rateForm = (p, others) => others.map(u => `<fieldset><legend>${esc(u.name)}</legend>
  <div class="starpick" role="radiogroup" aria-label="Stars for ${esc(u.name)}">${[1, 2, 3, 4, 5].map(k => `<label class="${k <= 4 ? 'on' : ''}"><input type="radio" name="s_${u.id}" value="${k}" ${k === 4 ? 'checked' : ''} aria-label="${k} stars">${ic('star', 30)}</label>`).join('')}</div>
  <label>A sentence about working with them<input name="t_${u.id}" maxlength="200" placeholder="Reliable, generous with ideas…"></label></fieldset>`).join('');
const bindStars = m => m.addEventListener('change', e => { const g = e.target.closest('.starpick'); if (!g) return; $$('label', g).forEach((l, k) => l.classList.toggle('on', k < +e.target.value)); });
const ratingsFrom = (others, fd) => others.map(u => ({to:u.id, stars:+fd.get('s_' + u.id) || 4, text:(fd.get('t_' + u.id) || '').trim()}));
A.complete = el => {
  const p = S.project(el.dataset.id), me = S.me(), others = p.members.map(x => S.user(x.userId)).filter(u => u.id !== me.id);
  const m = openModal(`${mhead('Mark the project complete', 'It goes into every member’s portfolio. Then rate the people you worked with; they’ll be asked to rate you too.')}
    <form id="cpf">${rateForm(p, others)}<div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn bolt">Complete and send feedback</button></div></form>`, {onMount:bindStars});
  $('#cpf', m).onsubmit = e => { e.preventDefault(); run('complete', [p.id, ratingsFrom(others, new FormData(e.target))], 'Completed and added to portfolios', {form:e.target, close:true}); };
};
A.rate = el => {
  const p = S.project(el.dataset.id), me = S.me(), done = S.db.ratings.filter(r => r.from === me.id && r.projectId === p.id).map(r => r.to);
  const others = p.members.map(x => S.user(x.userId)).filter(u => u.id !== me.id && !done.includes(u.id));
  const m = openModal(`${mhead('Rate your collaborators', 'Feedback is shown on their profile.')}<form id="rtf">${rateForm(p, others)}<div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn bolt">Send feedback</button></div></form>`, {onMount:bindStars});
  $('#rtf', m).onsubmit = e => { e.preventDefault(); run('rate', [p.id, ratingsFrom(others, new FormData(e.target))], 'Feedback sent', {form:e.target, close:true}); };
};

/* ---------- people ---------- */
A.connect = el => {
  const me = S.me(), u = S.user(el.dataset.id), g = S.user((S.isMinor(me) ? me : u).guardianId);
  run('connect', [u.id], r => r !== 'guardian' ? `${u.name} is in your network` : S.isMinor(me) ? toGuardian() : `Sent to ${g ? g.name : 'their guardian'} for approval`);
};
const privateContact = u => openModal(`${mhead('Contact details stay private')}<p>Adults can’t exchange contact details with supervised members. Work together in a project space, where ${esc(u.name)}’s guardian can read along.</p><div class="mfoot"><button class="btn pri" data-act="close">OK</button></div>`, {size:'sm'});
A.share = el => {
  const me = S.me(), u = S.user(el.dataset.id);
  if (S.isMinor(u) && !S.isMinor(me) && !S.isGuardianOf(me, u.id)) return privateContact(u);
  run('share', [u.id], r => r === 'blocked' ? (privateContact(u), '') : r === 'guardian' ? toGuardian('. Then Trust & Safety checks it') : `Shared with ${u.name}`);
};
A['social-add'] = () => {
  const me = S.me();
  const m = openModal(`${mhead('Connect an account', S.isMinor(me) ? 'Your guardian approves each account. Adults see it only if you share your contact with them, which your guardian and then Trust & Safety approve.' : 'It shows on your profile.' + (S.live ? '' : ' The live product verifies it through the service’s own sign-in.'))}
    <form id="sf"><label>Service<select name="net" id="sn">${S.SOCIALS.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select></label>
      <label>Your handle<input name="handle" id="sh" required maxlength="80" placeholder="${esc(S.SOCIALS[0].ph)}"></label>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">${S.isMinor(me) ? 'Ask my guardian' : 'Connect'}</button></div></form>`, {size:'sm'});
  $('#sn', m).onchange = e => { $('#sh', m).placeholder = S.SOCIALS.find(s => s.id === e.target.value).ph; };
  $('#sf', m).onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target), net = fd.get('net'), handle = fd.get('handle').trim(), name = S.SOCIALS.find(s => s.id === net).name;
    if (handle) run('addSocial', [net, handle], r => r === 'guardian' ? toGuardian() : `${name} connected`, {form:e.target, close:true}); };
};
A['social-del'] = el => run('delSocial', [el.dataset.id], 'Disconnected');
A['edit-profile'] = () => {
  const me = S.me();
  const m = openModal(`${mhead('Edit profile')}<form id="ef"><label>Name<input name="name" required maxlength="60" value="${esc(me.name)}"></label>
    <label>About you<textarea name="bio" maxlength="300">${esc(me.bio || '')}</textarea></label><label>Location<input name="location" maxlength="60" value="${esc(me.location || '')}"></label>
    ${me.role === 'creator' || me.role === 'financer' ? `<label>Skills <span class="hint">comma separated</span><input name="skills" value="${esc(me.skills.join(', '))}"></label>
    <div class="lbl">Fields<div class="pills">${S.DOMAINS.map(d => `<label class="pill"><input type="checkbox" name="domains" value="${d.id}" ${me.domains.includes(d.id) ? 'checked' : ''}>${esc(d.name)}</label>`).join('')}</div></div>` : ''}
    <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Save</button></div></form>`);
  $('#ef', m).onsubmit = e => { e.preventDefault(); const fd = new FormData(e.target);
    const o = {name:fd.get('name').trim() || me.name, bio:fd.get('bio').trim(), location:fd.get('location').trim()};
    if (fd.has('skills')) Object.assign(o, {skills:csv(fd.get('skills')), domains:fd.getAll('domains')});
    run('saveProfile', [o], 'Profile saved', {form:e.target, close:true}); };
};

/* ---------- accounts ---------- */
A.signup = () => {
  ui.pop = null; renderTop(route());
  const live = S.live;
  const m = openModal(`${mhead('Join storming', 'You must be 14 or older. Members aged 14 to 17 join with a parent or guardian.')}
    <form id="jf" novalidate>
      ${live ? `<div class="grid2"><label>Email<input type="email" name="email" required autocomplete="email"></label><label>Password <span class="hint">8 or more characters</span><input type="password" name="password" required minlength="8" autocomplete="new-password"></label></div>` : ''}
      <div class="grid2"><label>Name<input name="name" required maxlength="60" autocomplete="name"></label><label>Handle<input name="handle" required maxlength="30" placeholder="no spaces"></label></div>
      <label>Date of birth<input type="date" name="dob" id="dob" required max="${new Date().toLocaleDateString('en-CA')}"></label>
      <fieldset><legend>Account type</legend><div class="opts">
        <label class="opt"><input type="radio" name="role" value="creator" checked><span><b>Creator or collaborator</b><span class="hint">Share ideas, contribute, build projects</span></span></label>
        <label class="opt"><input type="radio" name="role" value="financer"><span><b>Financer</b><span class="hint">Production house, agency, NGO, company, law firm, label or fund. Run by someone 18 or older.</span></span></label>
        <label class="opt"><input type="radio" name="role" value="guardian"><span><b>Parent or guardian</b><span class="hint">Supervise a member aged 14 to 17${live ? '. Use the email they gave when they joined.' : ''}</span></span></label></div></fieldset>
      <label id="fint" hidden>Organisation type<select name="finType">${S.FIN_TYPES.map(t => `<option>${t}</option>`).join('')}</select></label>
      <div id="minor" hidden class="stack" style="gap:10px"><div class="note warn">${ic('shield')}<span>You’ll have a supervised account. You can start right away. Your guardian confirms it and approves contact with adults, Trust & Safety checks before you share contact details with an adult, and your public posts are reviewed first.</span></div>
        <label>Parent or guardian’s email<input type="email" name="gmail" placeholder="${live ? 'parent@example.com' : 'dana@example.com'}"><span class="hint">${live ? 'Ask them to join storming as a parent or guardian with this email. Anything that needs their approval waits until they join.' : 'In this prototype, dana@example.com links to the sample guardian.'}</span></label></div>
      <div class="lbl">Fields you work in<div class="pills">${S.DOMAINS.map(d => `<label class="pill"><input type="checkbox" name="domains" value="${d.id}">${esc(d.name)}</label>`).join('')}</div></div>
      <label class="check"><input type="checkbox" name="rules" required> I agree to the <a href="#safety" data-act="close">community rules</a>, including the ban on copying ideas</label>
      <p class="err" id="jerr" hidden></p>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Create account</button></div></form>`);
  const form = $('#jf', m);
  const age = () => { const v = form.dob.value; return v ? S.age({dob:v}) : null; };
  const sync = () => { const a = age(), r = form.role.value; $('#fint', m).hidden = r !== 'financer'; $('#minor', m).hidden = !(r === 'creator' && a !== null && a >= 14 && a < 18); };
  form.addEventListener('input', sync); form.addEventListener('change', sync);
  form.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(form), err = $('#jerr', m), a = age(), role = fd.get('role');
    const fail = t => { err.textContent = t; err.hidden = false; };
    const name = fd.get('name').trim(), handle = fd.get('handle').trim().replace(/\s+/g, '');
    const minor = role === 'creator' && a !== null && a < 18, mail = (fd.get('gmail') || '').trim().toLowerCase();
    if (live && !/^\S+@\S+\.\S+$/.test(fd.get('email').trim())) return fail('Add your email.');
    if (live && fd.get('password').length < 8) return fail('Use a password of 8 or more characters.');
    if (!name || !handle) return fail('Add your name and a handle.');
    if (live && !/^[A-Za-z0-9_.]{2,30}$/.test(handle)) return fail('Handles use 2 to 30 letters, numbers, dots or underscores.');
    if (a === null) return fail('Add your date of birth.');
    if (a < 14) return fail('Storming is for people aged 14 and over.');
    if (role !== 'creator' && a < 18) return fail(role === 'financer' ? 'Financer accounts must be run by someone 18 or older.' : 'Guardians must be 18 or older.');
    if (minor && !/^\S+@\S+\.\S+$/.test(mail)) return fail('Add your parent or guardian’s email.');
    if (live && minor && mail === fd.get('email').trim().toLowerCase()) return fail('Use your parent or guardian’s own email, not yours.');
    if (!fd.get('rules')) return fail('Please agree to the community rules.');

    if (live) {
      const email = fd.get('email').trim();
      busy(form, true);
      try {
        if (!await Cloud.handleFree(handle)) { busy(form, false); return fail('That handle is taken. Try another.'); }
        const inNow = await Cloud.signUp(email, fd.get('password'), {name, handle, role, dob:fd.get('dob'), domains:fd.getAll('domains'),
          fin_type:role === 'financer' ? fd.get('finType') : null, guardian_email:minor ? mail : null});
        closeModal();
        if (inNow) { go('#feed'); toast(`Welcome, ${name.split(' ')[0]}`); }
        else openModal(`${mhead('Check your email')}<p>We sent a link to <b>${esc(email)}</b>. Open it to finish joining.</p>
          ${minor ? `<p>Then ask your parent or guardian to join storming as a guardian with <b>${esc(mail)}</b>. You can start before they do; anything that needs their approval waits for them.</p>` : ''}
          <div class="mfoot"><button class="btn pri" data-act="close">OK</button></div>`, {size:'sm'});
      } catch (x) { busy(form, false); fail(S.errText(x)); }
      return;
    }

    const u = {id:S.uid('u'), name, handle, role, dob:fd.get('dob'), domains:fd.getAll('domains'), skills:[], bio:'', location:'', connections:{}, network:[], status:'active', calls:[], warnings:0, joinedAt:Date.now()};
    if (role === 'financer') u.finType = fd.get('finType');
    if (minor) {
      let g = S.db.users.find(x => x.role === 'guardian' && (x.email || '').toLowerCase() === mail);
      if (!g) { g = {id:S.uid('u'), name:'Guardian of ' + u.name, handle:'guardian' + Math.random().toString(36).slice(2, 6), role:'guardian', email:mail, domains:[], skills:[], connections:{}, network:[], status:'active', calls:[], warnings:0, joinedAt:Date.now(), bio:'Invited by email.'}; S.db.users.push(g); }
      u.guardianId = g.id; u.supervision = 'pending'; S.db.users.push(u); g.network.push(u.id); u.network.push(g.id);
      S.askGuardian(u, 'account', `Confirm ${u.name}’s supervised account`);
    } else S.db.users.push(u);
    S.db.meId = u.id; closeModal(); S.save(); go('#profile-' + u.id); toast(`Welcome, ${u.name.split(' ')[0]}`);
  };
};

A.signin = () => {
  ui.pop = null; renderTop(route());
  const m = openModal(`${mhead('Sign in')}
    <form id="sif" novalidate><label>Email<input type="email" name="email" required autocomplete="email"></label>
      <label>Password<input type="password" name="password" required autocomplete="current-password"></label>
      <p class="err" id="sierr" hidden></p>
      <div class="row between small"><button type="button" class="linkbtn" id="forgot">Forgot your password?</button><span>New here? <button type="button" class="linkbtn" data-act="signup">Join storming</button></span></div>
      <div class="mfoot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">Sign in</button></div></form>`, {size:'sm'});
  const form = $('#sif', m), err = $('#sierr', m), fail = t => { err.textContent = t; err.hidden = false; };
  form.onsubmit = async e => {
    e.preventDefault();
    const email = form.email.value.trim(), pw = form.password.value;
    if (!email || !pw) return fail('Add your email and password.');
    busy(form, true);
    try { await Cloud.signIn(email, pw); closeModal(); toast('Signed in'); }
    catch (x) { busy(form, false); fail(S.errText(x)); }
  };
  $('#forgot', m).onclick = async () => {
    const email = form.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Type your email above first.');
    try { await Cloud.resetPassword(email); closeModal(); toast('If that email has an account, a reset link is on its way.'); }
    catch (x) { fail(S.errText(x)); }
  };
};
A.signout = () => { ui.pop = null; Cloud.signOut().then(() => { go('#feed'); toast('Signed out'); }).catch(e => toast(S.errText(e))); };

/* opened by cloud.js when someone arrives from a password-reset email */
function newPasswordModal() {
  const m = openModal(`${mhead('Choose a new password')}
    <form id="npf" novalidate><label>New password <span class="hint">8 or more characters</span><input type="password" name="password" required minlength="8" autocomplete="new-password"></label>
      <p class="err" id="nperr" hidden></p>
      <div class="mfoot"><button class="btn pri">Save password</button></div></form>`, {size:'sm'});
  const form = $('#npf', m), err = $('#nperr', m);
  form.onsubmit = async e => {
    e.preventDefault();
    if (form.password.value.length < 8) { err.textContent = 'Use 8 or more characters.'; err.hidden = false; return; }
    busy(form, true);
    try { await Cloud.setPassword(form.password.value); closeModal(); toast('Password saved'); }
    catch (x) { busy(form, false); err.textContent = S.errText(x); err.hidden = false; }
  };
}

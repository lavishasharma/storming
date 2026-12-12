/* storming: page views. Each returns HTML for #main. */
const ui = {dom:'all', q:'', sort:'new', scope:'all', ptab:'discussion', pscope:'all', ftype:'all', pop:null};

const NAV = [['feed', 'Ideas'], ['projects', 'Projects'], ['financers', 'Financers'], ['licensing', 'Licensing'], ['safety', 'Trust & safety']];
const HINTS = {u1:'Creator with an active project', u2:'Creator who reported a copied idea', u3:'Composer with a label interested', u5:'15, supervised account', u10:'Guardian who approves Sam’s requests',
  u6:'Production house', u7:'NGO', u11:'Moderator with a review queue', u18:'Admin who approves bans and report decisions', u12:'Reported for copying an idea', u9:'Banned account', u13:'Costume designer', u4:'IP lawyer', u14:'Theatre director'};
const ORDER = ['u1', 'u2', 'u3', 'u5', 'u10', 'u6', 'u7', 'u11', 'u18', 'u12', 'u9'];

const roleLine = u => (!S.live && HINTS[u.id]) || (u.role === 'financer' ? u.finType : u.role === 'guardian' ? 'Guardian' : u.role === 'moderator' ? 'Moderator' : u.role === 'admin' ? 'Admin'
  : S.isMinor(u) ? (S.age(u) !== null ? `${S.age(u)}, supervised account` : 'Supervised account') : 'Creator');
const gone = msg => `<div class="wrap"><div class="empty" style="margin-top:24px"><b style="color:var(--ink)">${esc(msg)}</b><a class="btn" href="#feed">Back to ideas</a></div></div>`;

function renderTop(route) {
  const me = S.me();
  const cur = route.startsWith('idea-') ? 'feed' : route.startsWith('project') ? 'projects' : route;
  const head = `<a class="logo" href="#feed" aria-label="storming home">${ic('bolt', 24)}Storming</a>`;
  if (!me) {
    $('#top').innerHTML = `<div class="top-in">${head}<span></span>
      ${S.live && Cloud.ready ? `<div class="tools"><button class="btn sm" data-act="signin">Sign in</button><button class="btn sm bolt" data-act="signup">Join</button></div>` : ''}</div>`;
    return;
  }
  const unread = S.db.notes.filter(n => n.to === me.id && !n.read).length;
  const people = [...ORDER.map(S.user), ...S.db.users.filter(u => !ORDER.includes(u.id))].filter(Boolean);
  $('#top').innerHTML = `<div class="top-in">
    ${head}
    <nav class="nav" aria-label="Main">${NAV.map(([h, l]) => `<a href="#${h}" ${cur === h ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
    <div class="tools">
      <div class="anchor"><button class="ibtn" data-act="pop" data-p="bell" aria-label="Notifications, ${unread} unread" aria-expanded="${ui.pop === 'bell'}">${ic('bell')}${unread ? `<span class="dot">${unread}</span>` : ''}</button>
      ${ui.pop === 'bell' ? `<div class="pop" role="menu"><div class="row between" style="padding:4px 6px"><h4 style="margin:4px">Notifications</h4>${unread ? '<button class="btn ghost sm" data-act="read-all">Mark all read</button>' : ''}</div>
        ${S.db.notes.filter(n => n.to === me.id).slice(0, 25).map(n => `<a class="pitem ${n.read ? '' : 'unread'}" href="${esc(n.href || '#feed')}" data-act="note" data-id="${esc(n.id)}"><span>${esc(n.text)}<small>${esc(rel(n.at))}</small></span></a>`).join('') || '<p class="muted" style="padding:10px">Nothing yet.</p>'}</div>` : ''}</div>
      <div class="anchor"><button class="who" data-act="pop" data-p="who" aria-expanded="${ui.pop === 'who'}" aria-label="${S.live ? 'Account menu' : 'Switch account'}, ${S.live ? 'signed in' : 'viewing'} as ${esc(me.name)}">${av(me, 'sm')}<span class="n">${esc(me.name)}</span>${ic('chev', 16)}</button>
      ${ui.pop === 'who' && S.live ? `<div class="pop" role="menu"><h4>${esc(me.name)}<small class="muted" style="display:block;font-weight:400;text-transform:none;letter-spacing:0">${esc(Cloud.email)}</small></h4>
        <a class="pitem" href="#profile-${me.id}" data-act="close-pop">${ic('users')}<span>My profile</span></a>
        <a class="pitem" href="#safety" data-act="close-pop">${ic('shield')}<span>Trust & safety</span></a>
        <hr><button class="pitem" data-act="signout">${ic('out')}<span>Sign out</span></button></div>` : ''}
      ${ui.pop === 'who' && !S.live ? `<div class="pop" role="menu"><h4>Try storming as</h4>
        ${people.map(u => `<button class="pitem" data-act="persona" data-id="${u.id}" ${u.id === me.id ? 'aria-current="true"' : ''}>${av(u, 'sm')}<span>${esc(u.name)}<small>${esc(roleLine(u))}</small></span></button>`).join('')}
        <hr><button class="pitem" data-act="signup">${ic('plus')}<span>Join storming<small>Create a new account</small></span></button>
        <a class="pitem" href="#profile-${me.id}" data-act="close-pop">${ic('users')}<span>My profile</span></a>
        <button class="pitem" data-act="reset">${ic('clock')}<span>Reset sample data<small>Puts every account back to the start</small></span></button></div>` : ''}</div>
    </div></div>`;
}

/* ---------- feed ---------- */
function feedItems() {
  const me = S.me();
  let xs = S.db.ideas.filter(i => S.canSeeIdea(i, me));
  if (ui.scope === 'network') xs = xs.filter(i => i.authorId !== me.id && S.inNetwork(me.id, i.authorId));
  if (ui.scope === 'mine') xs = xs.filter(i => i.authorId === me.id);
  if (ui.dom !== 'all') xs = xs.filter(i => i.domains.includes(ui.dom));
  if (ui.q.trim()) {
    const q = ui.q.trim().toLowerCase(), qt = S.terms(q, 10);
    xs = xs.filter(i => (i.title + ' ' + i.summary + ' ' + i.body + ' ' + i.tags.join(' ')).toLowerCase().includes(q) || (qt.length && qt.some(t => S.ideaTerms(i).has(t))));
  }
  const act = i => S.db.comments.filter(c => c.ideaId === i.id).length + 2 * S.db.contributions.filter(c => c.ideaId === i.id).length;
  if (ui.sort === 'active') xs.sort((a, b) => act(b) - act(a));
  else xs.sort((a, b) => b.createdAt - a.createdAt);
  if (ui.sort === 'open') xs = xs.filter(i => i.status === 'open');
  return xs;
}
function feedList() {
  const xs = feedItems();
  return xs.length ? xs.map(slip).join('') : `<div class="empty"><span>No ideas match${ui.q ? ` “${esc(ui.q)}”` : ''} here.</span><button class="btn" data-act="clear-filters">Clear filters</button></div>`;
}
function feedView() {
  const me = S.me(), fin = S.isFin(me), mod = S.isMod(me);
  const mine = S.db.ideas.filter(i => i.authorId === me.id);
  const toReview = S.db.contributions.filter(c => c.status === 'pending' && mine.some(i => i.id === c.ideaId));
  const myProjects = S.db.projects.filter(p => S.isMember(p, me.id));
  const calls = S.db.users.filter(u => u.role === 'financer' && u.status === 'active').flatMap(u => u.calls.map(c => ({...c, fin:u})))
    .sort((a, b) => (b.domains.some(d => me.domains.includes(d)) ? 1 : 0) - (a.domains.some(d => me.domains.includes(d)) ? 1 : 0)).slice(0, 3);
  const g = me.guardianId ? S.user(me.guardianId) : null;
  return `<section class="band"><div class="band-in">
      <h1>Ideas open for collaboration</h1>
      <p class="lead">Share an idea with everyone, your network or a few people. Take contributions, then turn the best ones into a project.</p>
      ${mod ? '' : `<button class="compose" data-act="${fin ? 'new-call' : 'new-idea'}">${av(me, 'sm')}<span class="ph">${fin ? 'Post an open call for ideas…' : `What’s the idea, ${esc(me.name.split(' ')[0])}?`}</span><span class="btn pri sm">${fin ? 'Post a call' : 'Share an idea'}</span></button>`}
      <div class="chips" role="group" aria-label="Filter by domain">
        <button class="chip" data-act="dom" data-id="all" aria-pressed="${ui.dom === 'all'}">All fields</button>
        ${S.DOMAINS.map(d => `<button class="chip" data-act="dom" data-id="${d.id}" aria-pressed="${ui.dom === d.id}">${esc(d.name)}</button>`).join('')}
      </div></div></section>
    <div class="wrap"><div class="cols">
      <div class="stack">
        <div class="bar">
          <div class="seg" role="group" aria-label="Show">${[['all', 'Everything'], ['network', 'My network'], ['mine', 'Mine']].map(([k, l]) => `<button data-act="scope" data-id="${k}" aria-pressed="${ui.scope === k}">${l}</button>`).join('')}</div>
          <label class="search"><span class="sr">Search ideas</span>${ic('search')}<input id="q" type="search" placeholder="Search ideas, tags, concepts" value="${esc(ui.q)}" autocomplete="off"></label>
          <label><span class="sr">Sort</span><select id="sort"><option value="new" ${ui.sort === 'new' ? 'selected' : ''}>Newest</option><option value="active" ${ui.sort === 'active' ? 'selected' : ''}>Most active</option><option value="open" ${ui.sort === 'open' ? 'selected' : ''}>Still looking for people</option></select></label>
        </div>
        <div class="stack" id="feed-list">${feedList()}</div>
      </div>
      <aside class="stack">
        <div class="panel">
          <div class="row">${av(me)}<div><b>${esc(me.name)}</b><div class="small muted">${esc(roleLine(me))}</div></div></div>
          ${S.declined(me) ? `<div class="note bad">${ic('shield')}<span>${g ? esc(g.name) : 'Your guardian'} declined your account, so for now you can keep private drafts only.</span></div>`
            : S.isMinor(me) && !g ? `<div class="note warn">${ic('clock')}<span>Your guardian hasn’t joined yet. Ask them to join storming as a parent or guardian${me.guardianEmail ? ` with ${esc(me.guardianEmail)}` : ''}. You can post, comment and contribute now. Contact with adults waits until they join and approve it.</span></div>`
            : g ? `<div class="note warn">${ic('shield')}<span>Your account is supervised by <a href="#profile-${g.id}">${esc(g.name)}</a>. Contributions to adults’ ideas, new connections and sharing contacts go to them first. Trust & Safety also checks before your contact details go to an adult.</span></div>` : ''}
          ${fin ? `<p class="small">Back ideas and projects with grants, deals or pro bono help. Creators see your offers on their idea or project.</p>` : ''}
          ${me.role === 'guardian' ? `<a class="btn wide" href="#safety">Review requests (${S.db.guardian.filter(x => x.guardianId === me.id && x.status === 'pending').length})</a>` : ''}
          ${S.isAdmin(me) ? `<p class="small">Moderators’ decisions on reports, bans and lifted bans wait for your approval.</p><a class="btn pri wide" href="#safety">Approvals waiting (${S.db.approvals.filter(q => q.status === 'pending').length})</a>`
            : mod ? `<a class="btn pri wide" href="#safety">Open the review queue</a>` : ''}
          ${me.role === 'creator' ? `<dl class="kv"><dt>Your ideas</dt><dd>${mine.length}</dd><dt>Contributions to review</dt><dd>${toReview.length}</dd><dt>Projects</dt><dd>${myProjects.length}</dd><dt>Feedback</dt><dd>${stars(S.rep(me.id).avg, S.rep(me.id).n)}</dd></dl>` : ''}
          ${toReview.length ? `<a class="btn wide" href="#idea-${toReview[0].ideaId}">Review contributions</a>` : ''}
        </div>
        <div class="panel"><h3>Open calls from financers</h3>
          <ul class="list">${calls.map(c => `<li><span class="row" style="gap:8px">${ulink(c.fin)}</span><b>${esc(c.title)}</b><span class="small muted">${esc(c.budget)} · closes ${esc(fmtDate(c.deadline + 'T12:00:00'))}</span></li>`).join('')}</ul>
          <a class="btn wide" href="#financers">All calls and financers</a></div>
        <div class="panel tint"><h3>${ic('fp')} Every idea is fingerprinted</h3>
          <p class="small">Ideas get a timestamp and a fingerprint when they’re filed. Idea ID compares new posts with earlier ones, and confirmed copying means a permanent ban.</p>
          <a href="#licensing" class="small">How licensing and Idea ID work</a></div>
      </aside></div></div>`;
}

/* ---------- idea ---------- */
function contribState(i, me) {
  if (me.id === i.authorId || S.isMod(me)) return null;
  if (S.isFin(me)) return {act:'interest', label:'Offer backing'};
  if (me.role === 'guardian') return {disabled:'Guardian accounts supervise and don’t contribute.'};
  const mine = S.db.contributions.find(c => c.ideaId === i.id && c.userId === me.id && c.status !== 'withdrawn' && c.status !== 'declined');
  if (mine) return {disabled:mine.status === 'awaiting-guardian' ? 'Your contribution is waiting for your guardian.' : 'You’ve already contributed.'};
  if (S.isMinor(me) && !i.form.minors) return {disabled:'This idea isn’t open to supervised members (14–17).'};
  return {act:'contribute', label:'Contribute'};
}
function contribCard(c, i, me) {
  const u = S.user(c.userId), own = me.id === i.authorId, sc = S.compat(i.form, c, u);
  return `<li><div class="row between"><span class="row" style="gap:8px">${ulink(u)} ${S.isMinor(u) ? '<span class="badge minor">14–17</span>' : ''}</span>${statusBadge(c.status)}</div>
    <div class="small muted">${esc(c.role)} · ${c.visibility === 'private' ? `${ic('lock', 13)} Private` : 'Public'} · ${esc(rel(c.at))}</div>
    <p class="small">${esc(c.message)}</p>
    <details><summary class="small"><b>${sc.total}</b>/100 · ${sc.label}</summary><div class="brk" style="margin-top:8px">${sc.parts.map(p => `<div><span>${esc(p.k)} <span class="muted">(${esc(p.note)})</span></span><b>${p.got}/${p.max}</b>${meter(p.got, p.max)}</div>`).join('')}</div></details>
    ${meter(sc.total)}
    ${own && c.status === 'pending' ? `<div class="row"><button class="btn pri sm" data-act="accept" data-id="${c.id}">Accept</button><button class="btn sm" data-act="decline" data-id="${c.id}">Decline</button></div>
      ${S.isMinor(me) && !S.isMinor(u) ? '<p class="small muted">Accepting an adult goes to your guardian first.</p>' : ''}` : ''}</li>`;
}
function ideaView(id) {
  const me = S.me(), i = S.idea(id);
  if (!i || !S.canSeeIdea(i, me)) return gone('This idea is private, under review, or no longer available.');
  const a = S.user(i.authorId), own = me.id === i.authorId, mod = S.isMod(me), isG = S.isGuardianOf(me, a.id);
  const contribs = S.db.contributions.filter(c => c.ideaId === i.id && S.canSeeContrib(c, me)).sort((x, y) => y.at - x.at);
  const accepted = S.db.contributions.filter(c => c.ideaId === i.id && c.status === 'accepted');
  const comments = S.db.comments.filter(c => c.ideaId === i.id).sort((x, y) => x.at - y.at);
  const terms = S.terms(`${i.title} ${i.summary} ${i.body}`, 8);
  const st = contribState(i, me), f = i.form;
  const later = (own || mod) ? S.laterMatches(i) : [];
  const earlier = S.earlierMatches(i).filter(m => mod || m.idea.authorId === me.id || (m.sim >= S.STRONG && S.canSeeIdea(m.idea, me)));
  const interests = S.db.interests.filter(x => x.ideaId === i.id && (own || mod || x.financerId === me.id));
  const related = S.related(i, me);
  const proj = i.projectId && S.project(i.projectId);
  const g = a.guardianId && S.user(a.guardianId);
  const banners = [
    a.status === 'banned' ? `<div class="note bad">${ic('shield')}<span>The author is banned. Only moderators can see this idea.</span></div>` : '',
    i.review === 'pending' ? `<div class="note warn">${ic('clock')}<span>Waiting for Trust & Safety review. Posts by supervised members are checked before anyone else sees them. For now only ${esc(a.name)}, ${g ? esc(g.name) : 'their guardian'} and moderators can see it.</span></div>` : '',
    i.review === 'rejected' ? `<div class="note bad">${ic('x')}<span>Trust & Safety didn’t approve this post. ${esc(i.reviewNote || '')}</span></div>` : '',
    i.visibility === 'private' && own ? `<div class="note">${ic('lock')}<span>Only you can see this draft. It’s still timestamped and fingerprinted, so you can show when you had it.</span></div>` : '',
    isG ? `<div class="note warn">${ic('eye')}<span>You can see this because you are ${esc(a.name)}’s guardian.</span></div>` : ''
  ].join('');
  const cta = st ? (st.disabled ? `<button class="btn bolt" disabled title="${esc(st.disabled)}">Contribute</button>` : `<button class="btn bolt" data-act="${st.act}" data-id="${i.id}">${ic(st.act === 'interest' ? 'coin' : 'hand')} ${st.label}</button>`) : '';
  return `<section class="band pad"><div class="band-in">
      <div class="meta">${i.domains.map(domPill).join('')} ${visTag(i.visibility)} <span>· ${esc(S.LICENSES[i.license].name)}</span></div>
      <h1>${esc(i.title)}</h1>
      <p class="lead">${esc(i.summary)}</p>
      <div class="row between" style="margin-top:6px"><div class="row" style="gap:12px">${ulink(a, 'sm', true)}
        <span class="stamp">Filed ${esc(fmtTime(i.createdAt))} <code>${esc(i.fp.slice(0, 8))}</code></span>
        <span class="small">${plural(i.versions.length, 'version')} · updated ${esc(rel(i.versions[i.versions.length - 1].at))}</span></div>
        <div class="row">${cta}
          ${own ? `<button class="btn" data-act="edit-idea" data-id="${i.id}">Edit</button>` : ''}
          ${own && i.status === 'open' && accepted.length ? `<button class="btn pri" data-act="start-project" data-id="${i.id}">Start project</button>` : ''}
          ${proj && S.canSeeProject(proj, me) ? `<a class="btn" href="#project-${proj.id}">Open project</a>` : ''}
          ${!own && !mod ? `<button class="btn ghost" data-act="report" data-user="${a.id}" data-idea="${i.id}" aria-label="Report">${ic('flag')}</button>` : ''}</div></div>
    </div></section>
    <div class="wrap"><div class="cols">
      <div class="stack">
        ${banners}
        ${st && st.disabled ? `<p class="small muted">${esc(st.disabled)}</p>` : ''}
        <div class="prose">${paras(i.body)}</div>
        ${i.credits && i.credits.length ? `<div class="note">${ic('link')}<span>Builds on ${i.credits.map(cid => { const o = S.idea(cid); return o ? `<a href="#idea-${o.id}">${esc(o.title)}</a> by ${esc(S.user(o.authorId).name)}` : ''; }).join(', ')}.</span></div>` : ''}
        ${(later.length || earlier.length) ? `<div class="panel" style="border-color:var(--bolt)"><h3>${ic('fp')} Idea ID</h3>
          ${later.map(m => `<div class="stack" style="gap:6px"><p><b>${esc(S.user(m.idea.authorId).name)}</b> filed <a href="#idea-${m.idea.id}">“${esc(m.idea.title)}”</a> ${esc(rel(m.idea.createdAt))}, after you. ${Math.round(m.sim * 100)}% concept overlap.</p>
            ${own ? `<div class="row"><button class="btn sm" data-act="claim-credit" data-id="${m.idea.id}" data-orig="${i.id}">Ask for credit</button><button class="btn sm bad" data-act="report" data-user="${m.idea.authorId}" data-idea="${m.idea.id}" data-orig="${i.id}" data-reason="theft">Report as copied</button></div>` : ''}</div>`).join('')}
          ${earlier.map(m => `<p>Similar to <a href="#idea-${m.idea.id}">“${esc(m.idea.title)}”</a> by ${esc(S.user(m.idea.authorId).name)}, filed ${esc(fmtDate(m.idea.createdAt))}, earlier than this one. ${Math.round(m.sim * 100)}% concept overlap.</p>
            ${m.idea.authorId === me.id ? `<div class="row"><button class="btn sm" data-act="claim-credit" data-id="${i.id}" data-orig="${m.idea.id}">Ask for credit</button><button class="btn sm bad" data-act="report" data-user="${i.authorId}" data-idea="${i.id}" data-orig="${m.idea.id}" data-reason="theft">Report as copied</button></div>` : ''}`).join('')}
          </div>` : ''}
        <div class="panel"><h3>Semantic fingerprint and filing record</h3>
          <div class="grid2">
            <div class="stack" style="gap:10px"><span class="lbl">Key concepts <span class="hint">found in the text</span></span><div class="tags">${terms.map(t => `<span class="tag on">${esc(t)}</span>`).join('')}</div>
              <span class="lbl">Tags</span><div class="tags">${i.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('') || '<span class="muted small">None</span>'}</div></div>
            <dl class="kv"><dt>Filed</dt><dd>${esc(fmtTime(i.createdAt))}</dd><dt>Fingerprint</dt><dd class="fp">${esc(i.fp)}</dd><dt>License</dt><dd>${esc(S.LICENSES[i.license].name)}</dd><dt>Visibility</dt><dd>${esc(S.VIS[i.visibility].name)}</dd></dl>
          </div>
          <ol class="tl">${i.versions.map((v, k) => `<li><time>${esc(fmtTime(v.at))}</time>v${k + 1} · ${esc(v.note)}</li>`).join('')}</ol>
        </div>
        <section class="sec" aria-label="Comments"><h2>Comments <span class="muted" style="font-weight:600">${comments.length}</span></h2>
          ${comments.map(c => { const u = S.user(c.userId); return `<div class="msg ${c.userId === me.id ? 'mine' : ''}">${av(u, 'sm')}<div class="b"><div class="row between">${nlink(u)}<span class="muted">${esc(rel(c.at))}${mod ? ` <button class="linkbtn" data-act="del-comment" data-id="${c.id}">Remove</button>` : ''}</span></div><p>${esc(c.text)}</p></div></div>`; }).join('') || '<p class="muted">No comments yet. Ask a question or say what you like.</p>'}
          ${mod ? '' : `<form data-form="comment" data-id="${i.id}" style="gap:10px"><label><span class="sr">Comment</span><textarea name="text" required maxlength="1200" placeholder="Add a comment" style="min-height:76px"></textarea></label><div><button class="btn pri">Post comment</button></div></form>`}
        </section>
      </div>
      <aside class="stack">
        <div class="panel"><h3>Compatibility form</h3><p class="small muted">Set by ${esc(a.name)}. Every contribution is scored against it.</p>
          <dl class="kv"><dt>Skills</dt><dd>${f.skills.map(esc).join(', ') || 'Any'}</dd><dt>Time</dt><dd>${f.hours} h a week</dd><dt>Mode</dt><dd>${esc(S.MODES[f.mode])}${f.location ? ', ' + esc(f.location) : ''}</dd>
            <dt>Ownership</dt><dd>${esc(S.OWNERSHIP[f.ownership].name)}${f.ownership === 'split' || f.ownership === 'revshare' ? ` (${f.share}% each)` : ''}</dd><dt>NDA</dt><dd>${f.nda ? 'Required' : 'No'}</dd><dt>Ages 14–17</dt><dd>${f.minors ? 'Welcome, with guardian' : 'Adults only'}</dd></dl>
          ${f.questions.length ? `<div class="small"><b>Questions</b><ul style="margin:6px 0 0;padding-left:18px">${f.questions.map(q => `<li>${esc(q.q)}</li>`).join('')}</ul></div>` : ''}
          ${f.terms ? `<details><summary class="small"><b>Terms and conditions</b></summary><p class="small" style="margin-top:8px">${esc(f.terms)}</p></details>` : ''}
          ${st && !st.disabled ? `<button class="btn bolt wide" data-act="${st.act}" data-id="${i.id}">${st.label}</button>` : ''}
        </div>
        <div class="panel"><div class="row between"><h3>Contributions</h3><span class="muted small">${contribs.length}</span></div>
          ${contribs.length ? `<ul class="list">${contribs.map(c => contribCard(c, i, me)).join('')}</ul>` : '<p class="small muted">No contributions yet.</p>'}
          ${own && i.status === 'open' && accepted.length ? `<button class="btn pri wide" data-act="start-project" data-id="${i.id}">Start a project with ${plural(accepted.length, 'collaborator')}</button>` : ''}
          ${own && i.status === 'open' && !accepted.length ? '<p class="small muted">Accept at least one contribution to start a project.</p>' : ''}
        </div>
        ${interests.length ? `<div class="panel"><h3>Financer interest</h3><ul class="list">${interests.map(x => interestItem(x, own)).join('')}</ul></div>` : ''}
        ${related.length ? `<div class="panel tint"><h3>Related ideas</h3><ul class="list">${related.map(m => `<li><a href="#idea-${m.idea.id}"><b>${esc(m.idea.title)}</b></a><span class="small muted">${esc(S.user(m.idea.authorId).name)} · ${m.idea.domains.map(d => S.dom(d).name).join(', ')}</span></li>`).join('')}</ul></div>` : ''}
      </aside></div></div>`;
}
const interestItem = (x, canDecide) => {
  const fu = S.user(x.financerId);
  return `<li><div class="row between">${ulink(fu)}<span class="badge ${x.status === 'accepted' ? 'ok' : x.status === 'declined' ? '' : 'warn'}">${x.status === 'pending' ? 'Offered' : x.status === 'accepted' ? 'Accepted' : 'Declined'}</span></div>
    <b>${esc(x.kind)}: ${esc(x.amount)}</b><p class="small">${esc(x.message)}</p><span class="small muted">${esc(rel(x.at))}</span>
    ${canDecide && x.status === 'pending' ? `<div class="row"><button class="btn pri sm" data-act="interest-yes" data-id="${x.id}">Accept</button><button class="btn sm" data-act="interest-no" data-id="${x.id}">Decline</button></div>` : ''}</li>`;
};

/* ---------- projects ---------- */
function projCard(p) {
  const members = p.members.map(m => S.user(m.userId));
  const funded = S.db.interests.some(x => x.projectId === p.id && x.status === 'accepted');
  const last = Math.max(p.createdAt, ...p.discussion.map(d => d.at), ...p.log.map(l => l.at), ...p.files.map(f => f.at));
  return `<article class="slip"><div class="meta">${p.status === 'completed' ? '<span class="badge ok">Completed</span>' : '<span class="badge fin">Active</span>'} ${visTag(p.visibility)} ${funded ? '<span class="badge">Funded</span>' : ''}</div>
    <h3><a href="#project-${p.id}">${esc(p.title)}</a></h3><p class="small">${esc(p.desc)}</p>
    <div class="slip-f"><span class="row" style="gap:8px"><span class="avs">${members.map(u => av(u, 'sm')).join('')}</span>${plural(members.length, 'member')}</span>
      <span class="row" style="gap:12px"><span class="count">${ic('file', 15)} ${p.files.length}</span><span class="count">${ic('link', 15)} ${p.tools.length}</span><span>${esc(rel(last))}</span></span></div></article>`;
}
function projectsView() {
  const me = S.me();
  let xs = S.db.projects.filter(p => S.canSeeProject(p, me));
  if (ui.pscope === 'mine') xs = xs.filter(p => S.isMember(p, me.id) || p.members.some(m => S.isGuardianOf(me, m.userId)));
  if (ui.pscope === 'completed') xs = xs.filter(p => p.status === 'completed');
  return `<section class="band pad"><div class="band-in"><h1>Projects</h1>
      <p class="lead">Ideas that found their team. Members share discussions, files, a work log, connected tools and funding. Finished projects go into every member’s portfolio.</p></div></section>
    <div class="wrap stack"><div class="seg" role="group" aria-label="Show" style="justify-self:start">${[['all', 'All I can see'], ['mine', 'Mine'], ['completed', 'Completed']].map(([k, l]) => `<button data-act="pscope" data-id="${k}" aria-pressed="${ui.pscope === k}">${l}</button>`).join('')}</div>
      ${xs.length ? `<div class="grid3">${xs.map(projCard).join('')}</div>` : `<div class="empty">No projects here yet. Accept a contribution on one of your ideas, then start a project from it.<a class="btn" href="#feed">Browse ideas</a></div>`}</div>`;
}
function projectView(id) {
  const me = S.me(), p = S.project(id);
  if (!p || !S.canSeeProject(p, me)) return gone('This project is private or no longer exists.');
  const member = S.isMember(p, me.id), owner = p.ownerId === me.id, idea = S.idea(p.ideaId), active = p.status === 'active';
  const hasMinor = p.members.some(m => S.isMinor(S.user(m.userId)));
  const interests = S.db.interests.filter(x => x.projectId === p.id);
  const rated = S.db.ratings.filter(r => r.from === me.id && r.projectId === p.id).length;
  const canPost = member && S.me().status === 'active';
  const tabs = [['discussion', `Discussion (${p.discussion.length})`], ['files', `Files (${p.files.length})`], ['log', `Work log (${p.log.length})`], ['team', 'Team and rights'], ['tools', `Tools (${p.tools.length})`], ['funding', `Funding (${interests.length})`]];
  if (!tabs.some(t => t[0] === ui.ptab)) ui.ptab = 'discussion';
  let body = '';
  if (ui.ptab === 'discussion') body = `${p.discussion.map(d => { const u = S.user(d.userId); return `<div class="msg ${d.userId === me.id ? 'mine' : ''}">${av(u, 'sm')}<div class="b"><div class="row between">${nlink(u)}<span class="muted">${esc(rel(d.at))}</span></div><p>${esc(d.text)}</p></div></div>`; }).join('') || '<p class="muted">No messages yet.</p>'}
    ${canPost ? `<form data-form="discuss" data-id="${p.id}" style="gap:10px"><label><span class="sr">Message</span><textarea name="text" required maxlength="2000" placeholder="Write to the team" style="min-height:76px"></textarea></label><div><button class="btn pri">Send to team</button></div></form>` : `<p class="small muted">Only members can post. ${p.visibility === 'public' ? 'Anyone can read a public project.' : ''}</p>`}`;
  if (ui.ptab === 'files') body = `${canPost && active ? `<label class="drop" id="drop">${ic('file', 26)}<b style="color:var(--ink)">Drop files or choose them</b><span class="small">${S.live ? 'Files up to 10 MB each. Only people who can see this project can open them. Keep bigger files in a connected tool.' : 'Files up to 400 KB are stored here. Bigger files are logged by name and size; keep the file itself in a connected tool.'}</span><input type="file" id="fileup" multiple class="sr"></label>` : ''}
    ${p.files.length ? `<ul class="list">${p.files.slice().sort((a, b) => b.at - a.at).map(f => `<li><div class="prow"><span class="ficon">${esc((f.name.split('.').pop() || 'file').slice(0, 4).toUpperCase())}</span><div><b style="overflow-wrap:anywhere">${esc(f.name)}</b><div class="small muted">${esc(fsize(f.size))} · ${esc(S.user(f.by).name)} · ${esc(rel(f.at))}${f.data || f.path ? '' : ' · record only'}</div></div>
      <div class="row">${f.data || f.path ? `<button class="btn sm" data-act="file-open" data-p="${p.id}" data-id="${f.id}">Open</button>` : ''}${(f.by === me.id || owner) && active ? `<button class="btn sm ghost" data-act="file-del" data-p="${p.id}" data-id="${f.id}" aria-label="Remove ${esc(f.name)}">${ic('x', 16)}</button>` : ''}</div></div></li>`).join('')}</ul>` : '<p class="muted">No files yet.</p>'}`;
  if (ui.ptab === 'log') body = `${canPost && active ? `<form data-form="log" data-id="${p.id}" style="gap:10px"><div class="grid2"><label>Type<select name="type"><option value="update">Progress update</option><option value="in-person">In-person session</option><option value="milestone">Milestone</option></select></label><label>When<input type="date" name="date" value="${new Date().toLocaleDateString('en-CA')}"></label></div>
      <label>What happened<textarea name="text" required maxlength="1500" placeholder="Met at the studio, recorded three takes of the motif…" style="min-height:76px"></textarea></label><div><button class="btn pri">Add to log</button></div></form>` : ''}
    <ol class="tl">${p.log.slice().sort((a, b) => b.at - a.at).map(l => `<li class="${l.type === 'in-person' ? 'ip' : ''}"><time>${esc(fmtDate(l.at))} · ${l.type === 'in-person' ? 'In person' : l.type === 'milestone' ? 'Milestone' : 'Update'} · ${esc(S.user(l.by).name)}</time>${esc(l.text)}</li>`).join('')}</ol>`;
  if (ui.ptab === 'team') body = `<div class="scroll"><table class="stk"><thead><tr><th>Member</th><th>Role</th><th>${p.ownership === 'credit' ? 'Credit' : 'Share'}</th><th>Feedback</th></tr></thead>
      <tbody>${p.members.map(m => { const u = S.user(m.userId), r = S.rep(u.id); return `<tr><td data-l="Member">${ulink(u, 'sm', true)}</td><td data-l="Role">${esc(m.role)}</td><td data-l="${p.ownership === 'credit' ? 'Credit' : 'Share'}">${p.ownership === 'credit' ? (m.userId === p.ownerId ? 'Owner' : 'Credited') : m.share + '%'}</td><td data-l="Feedback">${r.n ? r.avg.toFixed(1) + ' / 5' : '–'}</td></tr>`; }).join('')}</tbody></table></div>
    <dl class="kv"><dt>Ownership</dt><dd>${esc(S.OWNERSHIP[p.ownership].name)}</dd><dt>License</dt><dd>${esc(S.LICENSES[p.license].name)}</dd><dt>Started</dt><dd>${esc(fmtDate(p.createdAt))}</dd>${p.completedAt ? `<dt>Completed</dt><dd>${esc(fmtDate(p.completedAt))}</dd>` : ''}</dl>
    ${idea && idea.form.terms ? `<div class="panel tint"><b>Terms everyone agreed to</b><p class="small">${esc(idea.form.terms)}</p></div>` : ''}`;
  if (ui.ptab === 'tools') body = `${p.tools.length ? `<ul class="list">${p.tools.map((t, k) => { const d = S.TOOLS.find(x => x.id === t.id) || S.TOOLS[S.TOOLS.length - 1]; return `<li><div class="prow"><span class="ficon">${ic('link')}</span><div><b>${esc(t.label || d.name)}</b><div class="small muted">${esc(d.name)} · <a href="${esc(t.url)}" target="_blank" rel="noopener noreferrer" style="overflow-wrap:anywhere">${esc(t.url)}</a></div></div>${member && active ? `<button class="btn sm ghost" data-act="tool-del" data-p="${p.id}" data-k="${k}" aria-label="Disconnect">${ic('x', 16)}</button>` : '<span></span>'}</div></li>`; }).join('')}</ul>` : '<p class="muted">No tools connected yet.</p>'}
    ${member && active ? `<div><button class="btn" data-act="tool-add" data-id="${p.id}">${ic('plus', 16)} Connect a tool</button></div><p class="small muted">Link the place the real work happens: a repository, a Figma file, a shared drive, a Discord server.${S.live ? '' : ' This prototype stores links; the live product would connect over each service’s sign-in.'}</p>` : ''}`;
  if (ui.ptab === 'funding') body = `${interests.length ? `<ul class="list">${interests.map(x => interestItem(x, owner)).join('')}</ul>` : '<p class="muted">No offers yet.</p>'}
    ${S.isFin(me) && active ? `<div><button class="btn bolt" data-act="interest" data-project="${p.id}">${ic('coin', 16)} Offer backing</button></div>` : ''}`;
  return `<section class="band pad"><div class="band-in">
      <div class="meta">${p.status === 'completed' ? '<span class="badge ok">Completed</span>' : '<span class="badge">Active</span>'} ${visTag(p.visibility)} <span>· ${esc(S.LICENSES[p.license].name)}</span>${idea ? ` <span>· From <a href="#idea-${idea.id}">${esc(idea.title)}</a></span>` : ''}</div>
      <h1>${esc(p.title)}</h1><p class="lead">${esc(p.desc)}</p>
      <div class="row between"><div class="row" style="gap:14px">${p.members.map(m => ulink(S.user(m.userId))).join('')}</div>
      <div class="row">${owner && active ? `<button class="btn bolt" data-act="complete" data-id="${p.id}">${ic('check', 16)} Mark complete</button>` : ''}
        ${member && !active && rated < p.members.length - 1 ? `<button class="btn bolt" data-act="rate" data-id="${p.id}">${ic('star', 16)} Rate collaborators</button>` : ''}
        ${S.isFin(me) && active ? `<button class="btn bolt" data-act="interest" data-project="${p.id}">Offer backing</button>` : ''}</div></div>
    </div></section>
    <div class="wrap stack">
      ${hasMinor ? `<div class="note warn">${ic('shield')}<span>This project includes a supervised member (14–17). Their guardian can read everything here, private messages are off, and contact details stay hidden unless the guardian approves.</span></div>` : ''}
      ${!active ? `<div class="note ok">${ic('check')}<span>Completed ${esc(fmtDate(p.completedAt))}. It’s in every member’s portfolio.</span></div>` : ''}
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-act="ptab" data-id="${k}" aria-selected="${ui.ptab === k}">${l}</button>`).join('')}</div>
      <div class="stack" style="max-width:820px">${body}</div></div>`;
}

/* ---------- profile ---------- */
function profileView(id) {
  const me = S.me(), u = S.user(id);
  if (!u) return gone('This person isn’t on storming.');
  const own = me.id === u.id, mod = S.isMod(me), r = S.rep(u.id);
  if (u.status === 'banned' && !own && !mod) return `<section class="band pad"><div class="band-in"><h1>${esc(u.name)}</h1><p class="lead">This account is banned. Its ideas and projects are hidden.</p></div></section>`;
  const portfolio = S.db.projects.filter(p => p.status === 'completed' && S.isMember(p, u.id) && S.canSeeProject(p, me));
  const active = S.db.projects.filter(p => p.status === 'active' && S.isMember(p, u.id) && S.canSeeProject(p, me));
  const ideas = S.db.ideas.filter(i => i.authorId === u.id && S.canSeeIdea(i, me));
  const feedback = S.db.ratings.filter(x => x.to === u.id).sort((a, b) => b.at - a.at);
  const socials = Object.entries(u.connections || {});
  const showSocial = S.socialsVisible(u, me);
  const g = u.guardianId && S.user(u.guardianId);
  const connected = S.inNetwork(me.id, u.id);
  const shared = S.db.shares.some(s => s.from === me.id && s.to === u.id);
  const pendingShare = !shared && S.db.guardian.some(x => x.kind === 'share' && x.minorId === me.id && x.ref === u.id && ['pending', 'review'].includes(x.status));
  const pendingConnect = S.db.guardian.some(x => x.kind === 'connect' && x.status === 'pending' && ((x.minorId === me.id && x.ref === u.id) || (x.minorId === u.id && x.ref === me.id)));
  const cross = S.crossesAge(me, u);
  const canAct = !own && !mod && !S.isMod(u) && me.status === 'active';
  return `<section class="band pad"><div class="band-in"><div class="phead">${av(u, 'lg')}
      <div class="stack" style="gap:6px"><h1>${esc(u.name)}</h1><div class="meta">@${esc(u.handle)}${u.location ? ` · ${esc(u.location)}` : ''} ${badges(u)}</div>${u.bio ? `<p class="lead">${esc(u.bio)}</p>` : ''}</div>
      <div class="row">${own ? `<button class="btn" data-act="edit-profile">Edit profile</button>` : ''}
        ${canAct ? `${connected ? '<span class="badge ok">In your network</span>' : pendingConnect ? '<span class="badge minor">Waiting for guardian</span>' : `<button class="btn bolt" data-act="connect" data-id="${u.id}">${ic('plus', 16)} Add to network</button>`}
        ${shared ? '<span class="badge ok">Contact shared</span>' : pendingShare ? '<span class="badge minor">Contact waiting for approval</span>' : `<button class="btn" data-act="share" data-id="${u.id}">Share my contact</button>`}
        <button class="btn ghost" data-act="report" data-user="${u.id}" aria-label="Report ${esc(u.name)}">${ic('flag')}</button>` : ''}</div></div></div></section>
    <div class="wrap"><div class="cols"><div class="stack">
      ${u.status === 'banned' ? `<div class="note bad">${ic('shield')}<span><b>Banned ${u.bannedAt ? esc(fmtDate(u.bannedAt)) : ''}.</b> ${esc(u.banReason || '')}</span></div>` : ''}
      ${cross && canAct ? `<div class="note warn">${ic('shield')}<span>${S.isMinor(u) ? `${esc(u.name)} has a supervised account. Connecting and sharing contacts go through their guardian, and the best place to talk is a project space.` : `You have a supervised account. Connecting with ${esc(u.name)} goes to your guardian first. Sharing your contact goes to your guardian, then Trust & Safety.`}</span></div>` : ''}
      <section class="sec"><h2>Portfolio</h2>${portfolio.length ? `<div class="grid2">${portfolio.map(p => { const m = p.members.find(x => x.userId === u.id); return `<article class="panel"><span class="badge ok" style="justify-self:start">Completed ${esc(fmtDate(p.completedAt))}</span><h3><a href="#project-${p.id}">${esc(p.title)}</a></h3><p class="small">${esc(p.desc)}</p><span class="small muted">${esc(m.role)} with ${p.members.filter(x => x.userId !== u.id).map(x => esc(S.user(x.userId).name)).join(', ')}</span>${p.tools.length ? `<div class="row small">${p.tools.map(t => `<a href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">${esc(t.label || t.id)}</a>`).join(' · ')}</div>` : ''}</article>`; }).join('')}</div>` : `<p class="muted">Finished projects appear here automatically.</p>`}</section>
      ${active.length ? `<section class="sec"><h2>Active projects</h2><div class="grid2">${active.map(projCard).join('')}</div></section>` : ''}
      ${u.role === 'financer' ? `<section class="sec"><h2>Open calls</h2>${u.calls.map(c => callRow(c, u)).join('') || '<p class="muted">No open calls.</p>'}</section>` : ''}
      ${own && u.role === 'financer' ? `<section class="sec"><h2>Pitches to you</h2>${pitchList(u)}</section>` : ''}
      <section class="sec"><h2>Ideas</h2>${ideas.length ? ideas.map(slip).join('') : '<p class="muted">No ideas you can see.</p>'}</section>
    </div><aside class="stack">
      ${u.role === 'creator' ? `<div class="panel"><h3>Feedback</h3><div>${stars(r.avg, r.n)}</div>
        ${feedback.slice(0, 3).map(x => `<div class="small"><b>${esc(S.user(x.from).name)}:</b> ${esc(x.text)}</div>`).join('')}
        <p class="small muted">Collaborators rate each other when a project ends. An average under 2.5 across three or more ratings sends the account to review.</p></div>` : ''}
      ${u.skills.length || u.domains.length ? `<div class="panel"><h3>Fields and skills</h3><div class="tags">${u.domains.map(domPill).join('')}</div><div class="tags">${u.skills.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div></div>` : ''}
      ${!S.isMod(u) ? `<div class="panel"><h3>Connected accounts</h3>
        ${showSocial ? (socials.length ? `<ul class="list">${socials.map(([k, v]) => `<li class="row between"><b>${esc((S.SOCIALS.find(s => s.id === k) || {name:k}).name)}</b><span class="row small">${esc(v)}${own ? ` <button class="btn sm ghost" data-act="social-del" data-id="${esc(k)}" aria-label="Disconnect">${ic('x', 14)}</button>` : ''}</span></li>`).join('')}</ul>` : '<p class="small muted">None connected.</p>')
          : `<p class="small muted">${S.isMinor(u) ? 'Hidden. Supervised members’ accounts are only shown to people they share them with, with their guardian’s approval.' : 'Hidden.'}</p>`}
        ${own ? `<button class="btn" data-act="social-add">${ic('plus', 16)} Connect an account</button>${S.isMinor(u) ? '<p class="small muted">Each new account needs your guardian’s approval.</p>' : ''}` : ''}</div>` : ''}
      ${g && (own || mod || S.isGuardianOf(me, u.id)) ? `<div class="panel tint"><h3>Supervision</h3><p class="small">Guardian: ${ulink(g)}</p><p class="small muted">Age ${S.age(u)}. Supervision ends on their 18th birthday.</p></div>` : ''}
      ${u.network.length ? `<div class="panel"><h3>Network <span class="muted small">${u.network.length}</span></h3><div class="stack" style="gap:8px">${u.network.map(S.user).filter(Boolean).filter(x => x.status === 'active' || mod).map(x => ulink(x)).join('')}</div></div>` : ''}
    </aside></div></div>`;
}

/* ---------- financers ---------- */
const callRow = (c, f) => `<article class="panel"><div class="row between"><span class="row" style="gap:8px">${ulink(f)} ${badges(f)}</span><span class="small muted">Closes ${esc(fmtDate(c.deadline + 'T12:00:00'))}</span></div>
  <h3>${esc(c.title)}</h3><p class="small">${esc(c.detail)}</p>
  <div class="row between"><div class="row" style="gap:8px"><span class="stamp">${esc(c.budget)}</span>${c.domains.map(domPill).join('')}</div>
  ${S.me().role === 'creator' && S.me().id !== f.id ? `<button class="btn pri sm" data-act="pitch" data-fin="${f.id}" data-call="${c.id}">Pitch an idea</button>` : ''}</div></article>`;
const pitchList = f => {
  const ps = S.db.pitches.filter(p => p.to === f.id);
  return ps.length ? `<ul class="list">${ps.map(p => { const i = S.idea(p.ideaId), c = f.calls.find(k => k.id === p.callId); return `<li><div class="row between">${ulink(S.user(p.from))}<span class="small muted">${esc(rel(p.at))}</span></div><b>${i ? `<a href="#idea-${i.id}">${esc(i.title)}</a>` : 'An idea shared with their network only'}</b>${c ? `<span class="small muted">For “${esc(c.title)}”</span>` : ''}<p class="small">${esc(p.message)}</p></li>`; }).join('')}</ul>` : '<p class="muted">No pitches yet.</p>';
};
function financersView() {
  const me = S.me();
  let fins = S.db.users.filter(u => u.role === 'financer' && u.status === 'active');
  if (ui.ftype !== 'all') fins = fins.filter(f => f.finType === ui.ftype);
  const calls = fins.flatMap(f => f.calls.map(c => ({c, f}))).sort((a, b) => a.c.deadline.localeCompare(b.c.deadline));
  return `<section class="band"><div class="band-in"><h1>Financers</h1>
      <p class="lead">Production houses, agencies, NGOs, companies, law firms, music labels and VC funds. They post open calls, back ideas and fund projects. Creators keep the rights their compatibility form sets.</p>
      <div class="chips" role="group" aria-label="Filter by type"><button class="chip" data-act="ftype" data-id="all" aria-pressed="${ui.ftype === 'all'}">All types</button>${S.FIN_TYPES.map(t => `<button class="chip" data-act="ftype" data-id="${esc(t)}" aria-pressed="${ui.ftype === t}">${esc(t)}</button>`).join('')}</div></div></section>
    <div class="wrap"><div class="cols"><div class="stack">
      ${S.isFin(me) ? `<div class="panel bolt"><div class="row between"><h3>Your calls and pitches</h3><button class="btn pri sm" data-act="new-call">${ic('plus', 16)} Post a call</button></div>${pitchList(me)}</div>` : ''}
      <h2>Open calls <span class="muted" style="font-weight:600">${calls.length}</span></h2>
      ${calls.map(x => callRow(x.c, x.f)).join('') || '<div class="empty">No open calls of this type right now.</div>'}
    </div><aside class="stack"><h2>Directory</h2>
      ${fins.map(f => `<div class="panel"><div class="row">${av(f)}<div><a href="#profile-${f.id}"><b>${esc(f.name)}</b></a><div class="small muted">${esc(f.finType)} · ${esc(f.location || '')}</div></div></div><p class="small">${esc(f.bio)}</p><div class="tags">${f.domains.map(domPill).join('')}</div></div>`).join('') || '<p class="muted">None of this type yet.</p>'}
      <div class="panel tint"><h3>Not freelancing</h3><p class="small">Financers back collaborations; they don’t hire. Offers show on the idea or project, and the creator accepts or declines. Every deal still follows the ownership terms in the compatibility form.</p></div>
    </aside></div></div>`;
}

/* ---------- licensing ---------- */
function licensingView() {
  const L = Object.entries(S.LICENSES);
  const yn = v => /^No/.test(v) ? 'n' : /^Yes/.test(v) ? 'y' : '';
  const steps = [['file', 'File', 'Posting an idea stamps it with the exact time. Every edit adds a version; old versions stay on the record.'],
    ['fp', 'Fingerprint', 'The text is reduced to its key concepts and a fingerprint code, so the record can’t be quietly changed.'],
    ['search', 'Match', 'New ideas are compared with earlier ones. 22% concept overlap shows a match; 30% or more sends an uncredited post to review.'],
    ['hand', 'Claim', 'The earlier author can ask for credit, ask for a share, or report the idea as copied.'],
    ['shield', 'Review', 'Trust & Safety compares both records side by side. Confirmed copying is a permanent ban.']];
  return `<section class="band pad"><div class="band-in"><h1>Licensing and idea protection</h1>
      <p class="lead">Like a video platform, every idea carries a license you choose, and Idea ID checks new posts against earlier filings.</p>
      <div class="flow">${steps.map(([i, t, d]) => `<div><span class="ico">${ic(i, 26)}</span><b>${t}</b><p class="small" style="opacity:.92">${d}</p></div>`).join('')}</div></div></section>
    <div class="wrap stack" style="gap:36px">
      <section class="sec"><h2>Choose a license for each idea</h2><p class="muted" style="max-width:70ch">Storming Standard is the default, like the standard license on a video platform. The Creative Commons options are the same public licenses used across the web.</p>
        <div class="scroll"><table class="stk"><thead><tr><th>License</th><th>What it means</th><th>Reuse</th><th>Commercial</th><th>Adaptations</th><th>Good for</th></tr></thead>
        <tbody>${L.map(([k, l]) => `<tr><td data-l="License"><b>${esc(l.name)}</b></td><td data-l="Meaning">${esc(l.desc)}</td><td data-l="Reuse" class="${yn(l.reuse)}">${esc(l.reuse)}</td><td data-l="Commercial" class="${yn(l.commercial)}">${esc(l.commercial)}</td><td data-l="Adaptations" class="${yn(l.adapt)}">${esc(l.adapt)}</td><td data-l="Good for">${esc(l.best)}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="sec"><h2>When Idea ID finds a match</h2>
        <div class="grid3">
          <div class="panel"><h3>${ic('link')} Ask for credit</h3><p class="small">The other author is asked to add “builds on” with a link to your idea. Most matches are honest overlap and end here.</p></div>
          <div class="panel"><h3>${ic('coin')} Ask for a share</h3><p class="small">If they go on to earn from it, you can ask to be added to their project under the split in your compatibility form.</p></div>
          <div class="panel"><h3>${ic('flag')} Report as copied</h3><p class="small">Trust & Safety compares the two filing records, fingerprints and timestamps. Confirmed theft is a permanent ban, and the copy is removed.</p></div>
        </div>
        <p class="small muted">If your idea is the one matched, you can reply on the report with your own drafts and dates. Reviewers look at both records before deciding.</p></section>
      <section class="sec"><h2>Ownership in compatibility forms</h2>
        <div class="scroll"><table class="stk"><thead><tr><th>Model</th><th>Who owns the result</th><th>Used when</th></tr></thead><tbody>
          <tr><td data-l="Model"><b>Credit</b></td><td data-l="Who owns">The creator. Contributors are credited on the work.</td><td data-l="Used when">One person’s vision, helpers giving notes or small pieces</td></tr>
          <tr><td data-l="Model"><b>Split</b></td><td data-l="Who owns">Everyone, by the percentages in the form.</td><td data-l="Used when">Co-writing, bands, co-founded projects</td></tr>
          <tr><td data-l="Model"><b>Revenue share</b></td><td data-l="Who owns">The creator. Contributors get a share of income.</td><td data-l="Used when">Live shows, releases, products with a clear owner</td></tr>
          <tr><td data-l="Model"><b>Equal</b></td><td data-l="Who owns">The team, equally, under the idea’s open license.</td><td data-l="Used when">Open source, research, community projects</td></tr></tbody></table></div></section>
      <section class="sec"><h2>What a timestamp can and can’t do</h2>
        <div class="prose"><p>In most countries copyright protects how an idea is expressed (a script, a song, code), not the bare idea. Your filing record shows what you posted and when. That counts here, and it helps in a dispute elsewhere, but it isn’t a registered copyright, patent or trademark.</p>
        <p>For anything you plan to sell, put the agreement in writing. The terms in your compatibility form are a start, and law-firm financers on storming offer free reviews. This page is general information, not legal advice.</p></div></section>
    </div>`;
}

/* ---------- trust & safety ---------- */
const RULES = `<section class="sec"><h2>Community rules</h2><div class="grid3">
  <div class="panel"><h3>14 and over</h3><p class="small">You must be 14 to join. Members aged 14 to 17 have supervised accounts linked to a parent or guardian, and their public posts are reviewed before anyone sees them.</p></div>
  <div class="panel"><h3>Contact with supervised members</h3><p class="small">A supervised member connects with an adult only with their guardian’s approval. Sharing social accounts or contact details with an adult needs their guardian’s approval and then a Trust & Safety check. Adults talk to them in project spaces, which guardians can read.</p></div>
  <div class="panel"><h3>Copying ideas</h3><p class="small">Reposting someone else’s idea as your own is theft. Confirmed cases get a permanent ban and the copy is removed.</p></div>
  <div class="panel"><h3>Bad feedback</h3><p class="small">Collaborators rate each other at the end of a project. An average below 2.5 across three or more ratings sends the account to review, which can end in a ban.</p></div>
  <div class="panel"><h3>Reporting</h3><p class="small">Use the flag on any idea or profile. Reports are private. A moderator decides each one, and an admin approves every decision and ban before it takes effect. You’ll get a notification when it’s final.</p></div>
  <div class="panel"><h3>Appeals</h3><p class="small">Banned members can appeal once, within 30 days, with evidence such as their own dated drafts.</p></div></div></section>`;
/* what was reported: shown on a report card and on the admin's approval card */
function reportInfo(r) {
  const t = S.user(r.target), by = S.user(r.by), i = r.ideaId && S.idea(r.ideaId), o = r.originalId && S.idea(r.originalId);
  const sim = i && o ? S.similarity(i, o) : null, rep = S.rep(t.id);
  const side = (x, label) => x ? `<div><span class="small muted">${label}</span><b><a href="#idea-${x.id}">${esc(x.title)}</a></b><span class="small">${esc(S.user(x.authorId).name)} · filed ${esc(fmtTime(x.createdAt))}</span><span class="fp small">${esc(x.fp)}</span><p class="small">${esc(x.summary)}</p></div>` : '';
  return `<div class="row between"><b>${esc(S.REPORT_REASONS[r.reason])}</b><span class="small muted">${esc(rel(r.at))}</span></div>
    <p class="small">${by ? ulink(by) : 'Idea ID (automatic)'} reported ${ulink(t, 'sm', true)}${rep.n ? ` · feedback ${rep.avg.toFixed(1)} from ${rep.n}` : ''}</p>
    ${r.details ? `<p>“${esc(r.details)}”</p>` : ''}
    ${o || i ? `<div class="cmp">${side(o, 'Original')}${side(i, 'Reported')}</div>` : ''}
    ${sim != null ? `<div class="simbar"><span class="small">Concept overlap</span>${meter(sim * 100)}<span>${Math.round(sim * 100)}%</span></div>${o && i ? `<p class="small muted">The original was filed ${esc(String(Math.round((i.createdAt - o.createdAt) / 864e5)))} days before the reported idea.</p>` : ''}` : ''}`;
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const askedBy = q => esc(S.user(q.by)?.name || 'A moderator');
/* open: show the decision form. q: a decision already waiting for the admin. */
function reportCard(r, open, q) {
  const t = S.user(r.target), admin = S.isAdmin(S.me());
  const foot = q ? `<div class="note warn">${ic('clock')}<span><b>Waiting for the admin.</b> ${askedBy(q)} asked to ${esc(S.approvalText(q))}${q.note ? `: “${esc(q.note)}”` : '.'}</span></div>`
    : open ? `<form data-form="decide" data-id="${r.id}" style="gap:10px"><label>Decision note <span class="hint">shown to both people</span><input name="note" maxlength="300" placeholder="What you checked and why"></label>
      <div class="row"><button class="btn bad" name="a" value="ban">Ban ${esc(t.name.split(' ')[0])}</button><button class="btn" name="a" value="warn">Warn</button><button class="btn ghost" name="a" value="dismiss">Dismiss</button></div>
      ${admin ? '' : '<p class="small muted">Your decision goes to the admin, and takes effect once they approve it.</p>'}</form>`
    : `<div class="note ${r.status === 'banned' ? 'bad' : r.status === 'warned' ? 'warn' : ''}"><span><b>${r.status === 'open' ? 'Open' : cap(r.status)}</b>${r.decidedAt ? ` ${esc(fmtDate(r.decidedAt))}` : ''}${r.decision ? ': ' + esc(r.decision) : ''}</span></div>`;
  return `<article class="panel">${reportInfo(r)}${foot}</article>`;
}
/* a moderator's decision, waiting for the admin to approve or decline it */
function approvalCard(q) {
  const t = S.user(q.target), by = S.user(q.by), r = q.reportId && S.db.reports.find(x => x.id === q.reportId), bans = q.kind === 'ban' || q.action === 'ban';
  const ctx = r ? reportInfo(r)
    : q.kind === 'ban' ? `<div class="row between">${ulink(t, 'sm', true)}${stars(S.rep(t.id).avg, S.rep(t.id).n)}</div><ul class="list">${S.db.ratings.filter(x => x.to === t.id).map(x => `<li class="small"><b>${x.stars}/5 from ${esc(S.user(x.from).name)}:</b> ${esc(x.text)}</li>`).join('')}</ul>`
    : `<p class="small">${ulink(t, 'sm', true)} was banned${t.bannedAt ? ' ' + esc(fmtDate(t.bannedAt)) : ''}. ${esc(t.banReason || '')}</p>`;
  return `<article class="panel">
    <div class="row between"><h3 style="margin:0">${esc(cap(S.approvalText(q)))}</h3><span class="small muted">${esc(rel(q.at))}</span></div>
    <p class="small">Asked by ${by ? ulink(by) : 'a moderator'}${q.note ? `: “${esc(q.note)}”` : ''}</p>
    <div class="ctx">${ctx}</div>
    <form data-form="approval" data-id="${q.id}" style="gap:10px"><label>Note to ${esc(by ? by.name : 'the moderator')} <span class="hint">optional</span><input name="note" maxlength="200"></label>
      <div class="row"><button class="btn ${bans ? 'bad' : 'pri'}" name="a" value="yes">Approve${bans ? ' the ban' : ''}</button><button class="btn" name="a" value="no">Decline</button></div></form></article>`;
}
const approvalRow = q => `<li><div class="row between"><span class="small">${esc(cap(S.approvalText(q)))}</span>${q.status === 'pending' ? '<span class="badge minor">Waiting</span>' : `<span class="badge ${q.status === 'approved' ? 'ok' : ''}">${q.status === 'approved' ? 'Approved' : 'Declined'}</span>`}</div>
  <span class="small muted">Asked by ${askedBy(q)} · ${esc(rel(q.decidedAt || q.at))}${q.adminNote ? ` · “${esc(q.adminNote)}”` : ''}</span></li>`;
const gStatus = (x, forMinor) => {
  const when = t => t ? ' ' + esc(fmtDate(t)) : '';
  if (x.status === 'pending') return `<span class="badge minor">${forMinor ? (x.guardianId ? 'Waiting for guardian' : 'Waiting for your guardian to join') : 'Waiting'}</span>`;
  if (x.status === 'review') return `<span class="badge minor">${forMinor ? 'Guardian approved · waiting for Trust & Safety' : `You approved${when(x.decidedAt)} · Trust & Safety is checking`}</span>`;
  if (x.status === 'approved') return `<span class="badge ok">${x.reviewedAt ? 'Approved by Trust & Safety' : 'Approved'}${when(x.reviewedAt || x.decidedAt)}</span>`;
  return `<span class="badge">${x.reviewedAt ? 'Declined by Trust & Safety' : 'Declined'}${when(x.reviewedAt || x.decidedAt)}</span>`;
};
const gNote = x => x.reviewNote ? `<p class="small muted">Trust & Safety: “${esc(x.reviewNote)}”</p>` : '';
function guardRow(g) {
  return `<li><div class="row between"><b>${esc(g.detail)}</b><span class="small muted">${esc(rel(g.at))}</span></div>
    ${g.kind === 'contribute' && S.contrib(g.ref) ? `<p class="small">“${esc(S.contrib(g.ref).message)}” · <a href="#idea-${S.contrib(g.ref).ideaId}">See the idea</a></p>` : ''}
    ${g.kind === 'share' || g.kind === 'connect' ? `<p class="small">With ${ulink(S.user(g.ref))}</p>` : ''}
    ${g.kind === 'share' && g.status === 'pending' ? `<p class="small muted">If you approve, Trust & Safety checks it before anything is shared.</p>` : ''}
    ${g.status === 'pending' ? `<div class="row"><button class="btn pri sm" data-act="g-yes" data-id="${g.id}">Approve</button><button class="btn sm" data-act="g-no" data-id="${g.id}">Decline</button></div>` : `<div style="justify-self:start">${gStatus(g, false)}</div>${gNote(g)}`}</li>`;
}
function safetyView() {
  const me = S.me();
  let top = '', lead = 'How storming keeps collaborators, and especially members aged 14 to 17, safe.';
  if (S.isMod(me)) {
    const admin = S.isAdmin(me), pend = S.db.approvals.filter(q => q.status === 'pending');
    const waits = r => S.pendingApproval('report', 'reportId', r.id);
    lead = admin ? 'You have the final say. Moderators’ decisions on reports, bans and lifted bans wait here for your approval, and your own decisions take effect straight away.'
      : 'Reports, supervised members’ posts and contact sharing, and low-feedback accounts waiting for a decision. Decisions on reports, bans and lifted bans go to the admin for approval.';
    /* the admin sees reports that wait for them in the approval list instead */
    const open = S.db.reports.filter(r => r.status === 'open' && !(admin && waits(r))), done = S.db.reports.filter(r => r.status !== 'open');
    const posts = S.db.ideas.filter(i => i.review === 'pending');
    const shares = S.db.guardian.filter(x => x.kind === 'share' && x.status === 'review');
    const flagged = S.db.users.filter(u => S.flagged(u.id));
    const banned = S.db.users.filter(u => u.status === 'banned');
    top = `<div class="cols"><div class="stack">
      ${admin ? `<h2>Waiting for your approval <span class="muted" style="font-weight:600">${pend.length}</span></h2>${pend.map(approvalCard).join('') || '<div class="empty">Nothing waiting for you.</div>'}` : ''}
      <h2>Reports <span class="muted" style="font-weight:600">${open.length} open</span></h2>${open.map(r => reportCard(r, true, waits(r))).join('') || '<div class="empty">No open reports.</div>'}
      <h2>Supervised posts to review <span class="muted" style="font-weight:600">${posts.length}</span></h2>
      ${posts.map(i => `<article class="panel"><div class="row between">${ulink(S.user(i.authorId), 'sm', true)}<span class="small muted">${esc(rel(i.createdAt))}</span></div><h3><a href="#idea-${i.id}">${esc(i.title)}</a></h3><p class="small">${esc(i.summary)}</p><p class="small">${esc(i.body)}</p>
        <form data-form="review" data-id="${i.id}" style="gap:10px"><label>Note to the member <span class="hint">optional</span><input name="note" maxlength="200"></label><div class="row"><button class="btn pri" name="a" value="approved">Approve</button><button class="btn bad" name="a" value="rejected">Don’t approve</button></div></form></article>`).join('') || '<div class="empty">Nothing waiting.</div>'}
      <h2>Contact sharing to check <span class="muted" style="font-weight:600">${shares.length}</span></h2>
      ${shares.map(x => { const k = S.user(x.minorId), a = S.user(x.ref), gd = S.user(x.guardianId);
        return `<article class="panel"><div class="row between"><b>${esc(x.detail)}</b><span class="small muted">${esc(rel(x.decidedAt || x.at))}</span></div>
          <p class="small">${ulink(k, 'sm', true)} wants to share their social accounts and contact details with ${ulink(a, 'sm', true)}.${gd ? ` Their guardian ${ulink(gd)} approved it.` : ''}</p>
          <p class="small muted">Check that ${esc(a.name)} is collaborating with ${esc(k.name)} on storming and has a reason to talk outside it. On approval, ${esc(a.name)} can see ${esc(k.name)}’s connected accounts.</p>
          <form data-form="share-review" data-id="${x.id}" style="gap:10px"><label>Note to the member and guardian <span class="hint">optional</span><input name="note" maxlength="200"></label>
            <div class="row"><button class="btn pri" name="a" value="yes">Approve</button><button class="btn bad" name="a" value="no">Decline</button></div></form></article>`; }).join('') || '<div class="empty">Nothing waiting.</div>'}
      <h2>Low-feedback accounts <span class="muted" style="font-weight:600">${flagged.length}</span></h2>
      ${flagged.map(u => { const r = S.rep(u.id); return `<article class="panel"><div class="row between">${ulink(u, 'sm', true)}${stars(r.avg, r.n)}</div><ul class="list">${S.db.ratings.filter(x => x.to === u.id).map(x => `<li class="small"><b>${x.stars}/5 from ${esc(S.user(x.from).name)}:</b> ${esc(x.text)}</li>`).join('')}</ul>${S.pendingApproval('ban', 'target', u.id) ? `<div class="note warn">${ic('clock')}<span><b>Waiting for the admin.</b> ${askedBy(S.pendingApproval('ban', 'target', u.id))} asked to ban ${esc(u.name)}.</span></div>` : `<div class="row"><button class="btn bad" data-act="ban-user" data-id="${u.id}">Ban</button><button class="btn" data-act="clear-flag" data-id="${u.id}">Keep, with a warning</button></div>`}</article>`; }).join('') || '<div class="empty">No accounts below the line.</div>'}
      </div><aside class="stack">${admin ? '' : `<div class="panel"><h3>Waiting for the admin <span class="muted small">${pend.length}</span></h3><ul class="list">${pend.map(approvalRow).join('') || '<li class="muted">Nothing waiting</li>'}</ul></div>`}
        <div class="panel"><h3>Banned accounts</h3><ul class="list">${banned.map(u => `<li>${ulink(u)}<span class="small muted">${esc(u.banReason || '')}</span>${S.pendingApproval('unban', 'target', u.id) ? '<span class="badge minor" style="justify-self:start">Lifting it waits for the admin</span>' : `<button class="btn sm" data-act="unban" data-id="${u.id}" style="justify-self:start">Lift ban after appeal</button>`}</li>`).join('') || '<li class="muted">None</li>'}</ul></div>
        <div class="panel"><h3>Admin decisions</h3><ul class="list">${S.db.approvals.filter(q => q.status !== 'pending').slice(0, 8).map(approvalRow).join('') || '<li class="muted">None yet</li>'}</ul></div>
        <div class="panel"><h3>Decided reports</h3>${done.map(r => reportCard(r, false)).join('') || '<p class="muted">None yet.</p>'}</div></aside></div>`;
  } else if (me.role === 'guardian') {
    const kids = S.minorsOf(me);
    lead = `You supervise ${kids.map(k => esc(k.name)).join(', ') || 'no one yet'}. Requests that need you are below.`;
    top = kids.map(k => {
      const rq = S.db.guardian.filter(g => g.minorId === k.id);
      const pend = rq.filter(g => g.status === 'pending'), hist = rq.filter(g => g.status !== 'pending');
      const ideas = S.db.ideas.filter(i => i.authorId === k.id), cons = S.db.contributions.filter(c => c.userId === k.id), projs = S.db.projects.filter(p => S.isMember(p, k.id));
      return `<div class="cols"><div class="stack"><div class="row">${av(k)}<div><h2>${esc(k.name)}</h2><span class="small muted">Age ${S.age(k)} · supervised until ${esc(fmtDate(new Date(k.dob + 'T12:00:00').setFullYear(new Date(k.dob + 'T12:00:00').getFullYear() + 18)))}</span></div></div>
        <div class="panel"><h3>Waiting for you <span class="muted small">${pend.length}</span></h3>${pend.length ? `<ul class="list">${pend.map(guardRow).join('')}</ul>` : '<p class="muted">Nothing to approve.</p>'}</div>
        <div class="panel"><h3>Earlier decisions</h3>${hist.length ? `<ul class="list">${hist.map(guardRow).join('')}</ul>` : '<p class="muted">None yet.</p>'}</div></div>
        <aside class="stack"><div class="panel"><h3>${esc(k.name.split(' ')[0])}’s activity</h3><dl class="kv"><dt>Ideas</dt><dd>${ideas.length}</dd><dt>Contributions</dt><dd>${cons.length}</dd><dt>Projects</dt><dd>${projs.length}</dd></dl>
          <ul class="list">${ideas.map(i => `<li><a href="#idea-${i.id}">${esc(i.title)}</a>${i.review === 'pending' ? '<span class="badge minor" style="justify-self:start">In review</span>' : ''}</li>`).join('')}${projs.map(p => `<li><a href="#project-${p.id}">${esc(p.title)}</a><span class="small muted">Project</span></li>`).join('')}</ul></div>
          <div class="panel tint"><h3>What needs you</h3><ul class="small" style="margin:0;padding-left:18px"><li>Contributing to an adult’s idea</li><li>Accepting an adult onto their idea</li><li>Connecting with an adult</li><li>Sharing contacts with an adult (Trust & Safety checks it after you)</li><li>Connecting a social account</li><li>Pitching to a financer</li></ul></div></aside></div>`;
    }).join('');
  } else {
    const mine = S.db.reports.filter(r => r.by === me.id);
    const rq = S.isMinor(me) ? S.db.guardian.filter(g => g.minorId === me.id) : [];
    const g = me.guardianId && S.user(me.guardianId);
    top = `<div class="cols"><div class="stack">
      ${S.isMinor(me) ? `<div class="panel"><h3>Your supervised account</h3><p class="small">${g ? `Your guardian is ${ulink(g)}. They see your requests and can read your projects.` : `Your guardian hasn’t joined yet${me.guardianEmail ? ` (${esc(me.guardianEmail)})` : ''}. Requests that need them wait here until they join.`} Sharing your contact with an adult is also checked by Trust & Safety. Supervision ends on your 18th birthday.</p>
        ${rq.length ? `<ul class="list">${rq.map(x => `<li><div class="row between"><span>${esc(x.detail)}</span>${gStatus(x, true)}</div>${gNote(x)}</li>`).join('')}</ul>` : ''}</div>` : ''}
      <h2>Your reports</h2>${mine.length ? mine.map(r => reportCard(r, false)).join('') : '<div class="empty">You haven’t reported anything.</div>'}
      </div><aside class="stack"><div class="panel tint"><h3>${ic('flag')} See something wrong?</h3><p class="small">Use the flag on any idea or profile. If an idea looks like yours, open your own idea first: Idea ID shows later matches with a one-click report.</p></div></aside></div>`;
  }
  return `<section class="band pad"><div class="band-in"><h1>Trust & safety</h1><p class="lead">${lead}</p></div></section><div class="wrap stack" style="gap:36px">${top}${RULES}</div>`;
}

function bannedView(me) {
  return `<section class="band pad"><div class="band-in"><span class="badge ban" style="justify-self:start">Banned</span><h1>This account is banned</h1>
    <p class="lead">${esc(me.banReason || '')}</p><p>Banned ${me.bannedAt ? esc(fmtDate(me.bannedAt)) : ''}. You can appeal once, within 30 days, with evidence such as your own dated drafts.</p>
    <div>${S.live ? '<button class="btn" data-act="signout">Sign out</button>' : '<button class="btn" data-act="pop" data-p="who">Switch account</button>'}</div></div></section>`;
}

/* ---------- live mode: before sign-in ---------- */
function welcomeView() {
  if (!Cloud.ready) return `<div class="wrap"><p class="muted" style="margin-top:24px">Connecting to storming&hellip;</p></div>`;
  if (Cloud.failed) return `<div class="wrap"><div class="empty" style="margin-top:24px"><b style="color:var(--ink)">${esc(Cloud.failed)}</b><button class="btn" onclick="location.reload()">Try again</button></div></div>`;
  return `<section class="band"><div class="band-in"><h1>Storm ideas together</h1>
      <p class="lead">Share an idea with everyone, your network or a few people. Collaborators answer your compatibility form, you accept the best, and the idea becomes a project with discussions, files and funding. For music, film, shows, plays, scripts, fashion, art, software, research, social work, business and law.</p>
      <div class="row"><button class="btn bolt" data-act="signup">Join storming</button><button class="btn" data-act="signin">Sign in</button></div></div></section>
    <div class="wrap stack" style="gap:28px"><div class="grid3">
      <div class="panel"><h3>${ic('fp')} Filed and fingerprinted</h3><p class="small">Every idea gets a server timestamp and a fingerprint. Idea ID flags later look-alikes, and confirmed copying is a permanent ban.</p></div>
      <div class="panel"><h3>${ic('hand')} Collaboration, not freelancing</h3><p class="small">People contribute to ideas on terms the creator sets: credit, a split, revenue share or equal ownership. Financers back projects; they don’t hire.</p></div>
      <div class="panel"><h3>${ic('shield')} Safe from age 14</h3><p class="small">Members aged 14 to 17 join with a parent or guardian, who approves contact with adults. Their public posts are reviewed first.</p></div></div>
      <p class="small muted">Want to look around first? <a href="./#feed">Try the demo with sample people</a>. Nothing you do there is shared. <a href="#licensing">How licensing works</a>.</p></div>`;
}

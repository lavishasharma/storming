/* storming: shared helpers and small components */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const fmtDate = t => new Date(t).toLocaleDateString(undefined, {day:'numeric', month:'short', year:'numeric'});
const fmtTime = t => new Date(t).toLocaleString(undefined, {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'});
const rel = t => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  const d = Math.floor(s / 86400);
  return d < 30 ? d + (d === 1 ? ' day ago' : ' days ago') : fmtDate(t);
};
const fsize = b => b < 1e3 ? b + ' B' : b < 1e6 ? Math.round(b / 1e3) + ' KB' : (b / 1e6).toFixed(1) + ' MB';
const plural = (n, w, p) => `${n} ${n === 1 ? w : (p || w + 's')}`;
const paras = t => esc(t).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
const hue = id => parseInt(S.hash(String(id)).slice(0, 4), 16) % 360;
const csv = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

const ICONS = {
  bolt:'<path d="M13.5 2 4 14h7l-1.5 8L20 10h-7z" fill="currentColor" stroke="none"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
  circle:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  file:'<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  flag:'<path d="M5 21V4h11l-2 4 2 4H5"/>',
  shield:'<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/>',
  star:'<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.7l6.2-.9z" fill="currentColor"/>',
  chev:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  msg:'<path d="M4 5h16v11H9l-5 4z"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  hand:'<path d="M7 11V5.5a1.5 1.5 0 0 1 3 0V11M10 10V4a1.5 1.5 0 0 1 3 0v6M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.5 14a1.6 1.6 0 0 1 2.6-1.8L7 13.5"/>',
  fp:'<path d="M12 11v3a8 8 0 0 1-1 4M8 13a4 4 0 0 1 8 0c0 2-.3 3.5-1 5M5 14a7 7 0 0 1 14-2M6.5 7.5A8 8 0 0 1 19 9M4 10.5a10 10 0 0 1 1-2"/>',
  scale:'<path d="M12 4v16M7 20h10M5 8h14M5 8l-3 6a3 3 0 0 0 6 0zM19 8l-3 6a3 3 0 0 0 6 0z"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  out:'<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'
};
const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const initials = n => n.split(/\s+/).filter(w => /^[A-Za-zÀ-ɏ]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const av = (u, cls = '') => `<span class="av ${cls} ${u.role === 'financer' || S.isMod(u) ? 'org' : ''}" style="--h:${hue(u.id)}" aria-hidden="true">${esc(initials(u.name))}</span>`;
const badges = u => {
  const b = [];
  if (u.status === 'banned') b.push('<span class="badge ban">Banned</span>');
  if (S.isMinor(u)) b.push('<span class="badge minor">Supervised 14–17</span>');
  if (u.role === 'financer') b.push(`<span class="badge fin">${esc(u.finType)}</span>`);
  if (u.role === 'guardian') b.push('<span class="badge">Guardian</span>');
  if (u.role === 'moderator') b.push('<span class="badge fin">Moderator</span>');
  if (u.role === 'admin') b.push('<span class="badge fin">Admin</span>');
  return b.join('');
};
const ulink = (u, size = 'sm', withBadges = false) => u ? `<a class="ulink" href="#profile-${esc(u.id)}">${av(u, size)}<span>${esc(u.name)}</span></a>${withBadges ? ' ' + badges(u) : ''}` : '';
const domPill = id => { const d = S.dom(id); return `<span class="dom" style="--h:${d.h}">${esc(d.name)}</span>`; };
const visTag = v => `<span class="vis" title="${esc(S.VIS[v].desc)}">${ic(S.VIS[v].icon, 15)}${esc(S.VIS[v].name)}</span>`;
const stars = (avg, n) => {
  if (avg == null) return '<span class="muted small">No feedback yet</span>';
  const full = Math.round(avg);
  return `<span class="stars" aria-label="${avg.toFixed(1)} out of 5">${[1,2,3,4,5].map(k => `<span class="${k <= full ? '' : 'off'}">${ic('star', 16)}</span>`).join('')}</span> <b>${avg.toFixed(1)}</b> <span class="muted small">(${n})</span>`;
};
const meter = (v, max = 100) => `<div class="meter" role="presentation"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i></div>`;
const statusBadge = s => ({
  pending:'<span class="badge warn">Waiting for creator</span>',
  'awaiting-guardian':'<span class="badge minor">Waiting for guardian</span>',
  accepted:'<span class="badge ok">Accepted</span>',
  declined:'<span class="badge">Declined</span>',
  withdrawn:'<span class="badge">Not sent</span>'
}[s] || '');

/* toast and modal */
let toastT;
const toast = msg => {
  $('.toast')?.remove(); clearTimeout(toastT);
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); toastT = setTimeout(() => t.remove(), 3600);
};
let lastFocus = null;
const openModal = (html, {size = '', onMount} = {}) => {
  closeModal(); lastFocus = document.activeElement;
  const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'ov';
  ov.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true">${html}</div>`;
  ov.addEventListener('mousedown', e => { if (e.target === ov) closeModal(); });
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  onMount && onMount(ov.firstElementChild);
  const f = ov.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea,select,button.pri'); f && f.focus();
  return ov.firstElementChild;
};
const closeModal = () => { const o = $('#ov'); if (o) { o.remove(); document.body.style.overflow = ''; lastFocus && lastFocus.focus && lastFocus.focus(); } };
const mhead = (title, sub = '') => `<div class="mhead"><div class="stack" style="gap:6px"><h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div><button class="ibtn" style="background:var(--panel);color:var(--ink)" data-act="close" aria-label="Close">${ic('x')}</button></div>`;
const confirmBox = (title, text, yes, onYes, danger = false) => {
  openModal(`${mhead(esc(title))}<p>${text}</p><div class="mfoot"><button class="btn" data-act="close">Cancel</button><button class="btn ${danger ? 'bad' : 'pri'}" id="yes">${esc(yes)}</button></div>`, {size:'sm', onMount:m => $('#yes', m).onclick = () => { closeModal(); onYes(); }});
};

/* idea slip used in feeds and lists */
const slip = i => {
  const a = S.user(i.authorId), me = S.me();
  const nc = S.db.comments.filter(c => c.ideaId === i.id).length;
  const nk = S.db.contributions.filter(c => c.ideaId === i.id && S.canSeeContrib(c, me)).length;
  return `<article class="slip">
    <div class="meta">${i.domains.map(domPill).join('')} ${visTag(i.visibility)} <span>· ${esc(S.LICENSES[i.license].name)}</span>
      ${i.status === 'project' ? '<span class="badge ok">Project started</span>' : ''}
      ${i.review === 'pending' ? '<span class="badge minor">Waiting for review</span>' : ''}${a.status === 'banned' ? '<span class="badge ban">Author banned</span>' : ''}</div>
    <h3><a href="#idea-${esc(i.id)}">${esc(i.title)}</a></h3>
    <p>${esc(i.summary)}</p>
    ${i.tags.length ? `<div class="tags">${i.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="slip-f"><span class="row" style="gap:8px">${ulink(a)} ${S.isMinor(a) ? '<span class="badge minor">14–17</span>' : ''}</span>
      <span class="row" style="gap:12px"><span class="count" title="Comments">${ic('msg', 15)} ${nc}</span><span class="count" title="Contributions">${ic('hand', 15)} ${nk}</span>
      <span class="stamp" title="Filed ${esc(fmtTime(i.createdAt))}">Filed ${esc(rel(i.createdAt))} <code>${esc(i.fp.slice(0, 6))}</code></span></span></div>
  </article>`;
};
const nlink = u => `<a class="ulink" href="#profile-${esc(u.id)}"><span>${esc(u.name)}</span></a>`;

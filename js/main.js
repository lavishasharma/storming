/* storming: router, event wiring, boot */
const route = () => location.hash.slice(1) || 'feed';
let lastRoute = null;

function render() {
  const r = route(), me = S.me();
  if (r !== lastRoute && r.startsWith('project-')) ui.ptab = 'discussion';
  renderTop(r);
  let html;
  if (!me) html = r === 'licensing' && Cloud.ready ? licensingView() : welcomeView();
  else if (me.status === 'banned') html = bannedView(me);
  else if (r.startsWith('idea-')) html = ideaView(r.slice(5));
  else if (r === 'projects') html = projectsView();
  else if (r.startsWith('project-')) html = projectView(r.slice(8));
  else if (r.startsWith('profile-')) html = profileView(r.slice(8));
  else if (r === 'financers') html = financersView();
  else if (r === 'licensing') html = licensingView();
  else if (r === 'safety') html = safetyView();
  else html = feedView();
  const main = $('#main');
  main.innerHTML = html;
  if (r !== lastRoute) { window.scrollTo(0, 0); if (lastRoute !== null) main.focus({preventScroll:true}); lastRoute = r; }
  bindView();
}

/* Redraw after a live update without losing what someone is typing on the page. */
function softRender() {
  const act = document.activeElement, actId = act && act.id;
  const keep = $$('#main form[data-form] [name]').map(el => ({form:el.form.dataset.form, id:el.form.dataset.id || '', name:el.name, value:el.value,
    focus:el === act, a:el.selectionStart, b:el.selectionEnd}));
  render();
  keep.forEach(k => {
    const el = $(`#main form[data-form="${k.form}"]${k.id ? `[data-id="${k.id}"]` : ''} [name="${k.name}"]`);
    if (!el || el.type === 'radio' || el.type === 'checkbox') return;
    el.value = k.value;
    if (k.focus) { el.focus({preventScroll:true}); try { el.setSelectionRange(k.a, k.b); } catch (e) {} }
  });
  if (actId && !keep.some(k => k.focus)) { const el = document.getElementById(actId); if (el && el !== document.activeElement && !$('#ov')) el.focus({preventScroll:true}); }
}

function bindView() {
  const q = $('#q');
  if (q) q.addEventListener('input', () => { ui.q = q.value; $('#feed-list').innerHTML = feedList(); });
  const sort = $('#sort');
  if (sort) sort.addEventListener('change', () => { ui.sort = sort.value; $('#feed-list').innerHTML = feedList(); });
  const up = $('#fileup'), drop = $('#drop'), pid = route().slice(8);
  if (up) up.addEventListener('change', () => up.files.length && addFiles(S.project(pid), up.files));
  if (drop) {
    ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('on'); }));
    ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('on'); }));
    drop.addEventListener('drop', e => e.dataTransfer.files.length && addFiles(S.project(pid), e.dataTransfer.files));
  }
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (ui.pop && !e.target.closest('.pop') && !(el && el.dataset.act === 'pop')) { ui.pop = null; renderTop(route()); }
  if (!el) return;
  const fn = A[el.dataset.act];
  if (!fn) return;
  if (el.tagName !== 'A') e.preventDefault();
  fn(el, e);
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  F[f.dataset.form] && F[f.dataset.form](f, e.submitter, e);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('#ov')) closeModal();
  else if (ui.pop) { ui.pop = null; renderTop(route()); }
});
window.addEventListener('hashchange', () => { ui.pop = null; closeModal(); render(); });

/* The site opens as a demo with sample people. ?live opens the real database named in config.js.
   Links in sign-up and password emails come back with sign-in details in the address, so they open live too. */
const qs = new URLSearchParams(location.search);
const authReturn = /(^|[#&])(access_token|error_description)=/.test(location.hash) || qs.has('code');
S.live = Cloud.configured && (qs.has('live') || authReturn);
if (S.live && !qs.has('live')) history.replaceState(null, '', location.pathname + (location.search ? location.search + '&live' : '?live') + location.hash);
const foot = $('#foot-note');
if (S.live) {
  foot.innerHTML = 'Storming, live: real accounts and shared data. <a href="./">Back to the demo</a>';
  S.db = S.empty(); render();
  Cloud.init().catch(e => { Cloud.failed = S.errText(e); Cloud.ready = true; render(); });
} else {
  foot.textContent = 'Demo with sample people. Everything you add stays in this browser.';
  S.load(); render();
}

/* storming: router, event wiring, boot */
const route = () => location.hash.slice(1) || 'feed';
let lastRoute = null;

function render() {
  const r = route(), me = S.me();
  if (r !== lastRoute && r.startsWith('project-')) ui.ptab = 'discussion';
  renderTop(r);
  let html;
  if (me.status === 'banned') html = bannedView(me);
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

S.load();
render();

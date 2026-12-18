import * as S from './store.js';
import { views } from './views.js';
import { renderAI, mountDock } from './ai.js';
import { renderReports } from './reports.js';

window.agroCtx = { view: 'dashboard', selected: null };
views.ai = renderAI;
views.reports = renderReports;
S.load();
const el = document.getElementById('view');

function route() {
  const name = (location.hash || '#dashboard').slice(1);
  window.agroCtx.view = name;
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.hash === '#' + name));
  (views[name] || views.dashboard)(el);
}
window.addEventListener('hashchange', route);
S.onChange(() => { const n = (location.hash || '#dashboard').slice(1); if (n !== 'map' && n !== 'ai') route(); });
route();
mountDock();

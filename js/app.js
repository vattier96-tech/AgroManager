import * as S from './store.js';
import { views } from './views.js';
import { renderAI } from './ai.js';

views.ai = renderAI;
S.load();
const el = document.getElementById('view');

function route() {
  const name = (location.hash || '#dashboard').slice(1);
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.hash === '#' + name));
  (views[name] || views.dashboard)(el);
}
window.addEventListener('hashchange', route);
S.onChange(() => { const n = (location.hash || '#dashboard').slice(1); if (n !== 'map' && n !== 'ai') route(); });
route();

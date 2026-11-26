import './styles.css';
import { rpc, session } from './api.js';
import { loading } from './ui.js';
import * as entrar from './pages/entrar.js';
import * as inicio from './pages/inicio.js';
import * as quiz from './pages/quiz.js';
import * as resultado from './pages/resultado.js';
import * as ranking from './pages/ranking.js';
import * as versiculos from './pages/versiculos.js';
import * as adminPainel from './pages/admin-painel.js';
import * as adminAulas from './pages/admin-aulas.js';
import * as adminEditor from './pages/admin-editor.js';
import * as adminAlunos from './pages/admin-alunos.js';
import * as adminPontos from './pages/admin-pontos.js';

const app = document.getElementById('app');
let cleanup = null;

const routes = [
  [/^\/entrar$/, entrar, false],
  [/^\/inicio$/, inicio, true],
  [/^\/quiz\/(\d+)\/(pre|pos)$/, quiz, true],
  [/^\/resultado\/(\d+)$/, resultado, true],
  [/^\/ranking$/, ranking, true],
  [/^\/versiculos$/, versiculos, true],
  [/^\/admin$/, adminPainel, 'admin'],
  [/^\/admin\/aulas$/, adminAulas, 'admin'],
  [/^\/admin\/aula\/(novo|\d+)$/, adminEditor, 'admin'],
  [/^\/admin\/cadastrados$/, adminAlunos, 'admin'],
  [/^\/admin\/pontuacao$/, adminPontos, 'admin'],
];

async function ensureUser() {
  if (session.user) return session.user;
  if (!session.token) return null;
  try { session.user = await rpc('app_me'); } catch { session.user = null; }
  return session.user;
}

async function router() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  app.onclick = null; app.onsubmit = null; app.oninput = null; app.onchange = null;
  const path = (location.hash || '#/inicio').slice(1);
  const found = routes.find(([re]) => re.test(path));
  if (!found) { location.hash = session.token ? '#/inicio' : '#/entrar'; return; }
  const [re, page, needs] = found;
  const params = path.match(re).slice(1);
  if (needs) {
    app.innerHTML = loading();
    const u = await ensureUser();
    if (!u) { location.hash = '#/entrar'; return; }
    if (u.must_change_pin) { location.hash = '#/entrar'; return; }
    if (needs === 'admin' && !u.is_admin) { location.hash = '#/inicio'; return; }
  }
  window.scrollTo(0, 0);
  try {
    cleanup = (await page.render(app, params)) || null;
  } catch (e) {
    app.innerHTML = `<div class="wrap page"><div class="card error-card"><b>Ops!</b><p>${e.message}</p><a class="btn" href="#/inicio">Voltar ao início</a></div></div>`;
  }
}

// Sair (funciona em qualquer tela)
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-action="logout"]');
  if (!b) return;
  ev.preventDefault();
  try { await rpc('app_logout'); } catch {}
  session.set(null); session.user = null;
  location.hash = '#/entrar';
});

window.addEventListener('hashchange', router);
if (!location.hash) location.hash = session.token ? '#/inicio' : '#/entrar';
else router();

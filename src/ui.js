import { session } from './api.js';
import { avatar } from './avatars.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const STAR = (size = 24, fill = '#e0b04a', cls = '') =>
  `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.2 8.8L23 12l-8.8 2.2L12 23l-2.2-8.8L1 12l8.8-2.2z" fill="${fill}"/></svg>`;
export const ICON = {
  out: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
  lock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  play: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  flame: '<svg width="20" height="22" viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-3 1-7 1-10z" fill="#f3a23a"/></svg>',
  crown: '<svg width="38" height="30" viewBox="0 0 24 18" aria-hidden="true"><path d="M1 4l5 5 6-8 6 8 5-5-2 13H3z" fill="#e0b04a"/></svg>',
};

export function toast(msg, kind = 'ok') {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'show ' + kind;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.className = ''; }, 3200);
}

export const fmtDate = (iso, opts = { day: '2-digit', month: 'short' }) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza', ...opts }).replace('.', '').toUpperCase() : '';
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace('.', '') : '';

export function studentShell(active, inner) {
  const u = session.user;
  const link = (h, label, key) => `<a href="${h}" class="navlink${active === key ? ' on' : ''}">${label}</a>`;
  return `
  <header class="topbar"><div class="wrap topbar-in">
    <a href="#/inicio" class="brand">${STAR(26)}<span><b>ADVENTO</b><small>ESCOLA BÍBLICA DE JOVENS</small></span></a>
    <nav class="nav">
      ${link('#/inicio', 'Início', 'inicio')}${link('#/ranking', 'Ranking', 'ranking')}${link('#/versiculos', 'Versículos', 'versiculos')}
      ${u && u.is_admin ? `<a href="#/admin" class="navlink gold">Painel</a>` : ''}
      <button class="navlink out" data-action="logout" aria-label="Sair da conta">${ICON.out}Sair</button>
    </nav>
  </div></header>
  <main class="wrap page">${inner}</main>`;
}

export function adminShell(active, inner) {
  const link = (h, label, key) => `<a href="${h}" class="side-link${active === key ? ' on' : ''}">${label}</a>`;
  return `<div class="admin">
    <aside class="side">
      <div class="brand">${STAR(26)}<span><b>ADVENTO</b><small>PAINEL DO LÍDER</small></span></div>
      <nav class="side-nav">
        ${link('#/admin', 'Visão geral', 'painel')}${link('#/admin/aulas', 'Aulas e perguntas', 'aulas')}
        ${link('#/admin/cadastrados', 'Cadastrados', 'alunos')}${link('#/admin/pontuacao', 'Pontuação', 'pontos')}
        ${link('#/ranking', 'Ranking', 'ranking')}
      </nav>
      <a href="#/inicio" class="side-play">Participar como aluno</a>
      <button class="side-out" data-action="logout">${ICON.out}Sair</button>
    </aside>
    <main class="admin-main">${inner}</main>
  </div>`;
}

export { avatar };

export const loading = () => `<div class="loading">${STAR(40, '#e0b04a', 'spin')}</div>`;

// Cronômetro em anel. Retorna um objeto com stop().
export function startTimer(el, total, remaining, onEnd) {
  const C = 2 * Math.PI * 24;
  let left = remaining;
  const draw = () => {
    const low = left <= 5;
    el.innerHTML = `<div class="timer${low && left > 0 ? ' pulse' : ''}" role="timer" aria-label="${left} segundos restantes">
      <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true" style="transform:rotate(-90deg)">
        <circle cx="29" cy="29" r="24" fill="none" stroke="rgba(0,0,0,.12)" stroke-width="6"/>
        <circle cx="29" cy="29" r="24" fill="none" stroke="${low ? '#c0392b' : '#e0b04a'}" stroke-width="6" stroke-linecap="round"
          stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - left / total)}" style="transition:stroke-dashoffset 1s linear"/>
      </svg><span style="color:${low ? '#c0392b' : 'inherit'}">${left}</span></div>`;
    const bar = document.getElementById('timebar');
    if (bar) { bar.style.width = Math.max(0, 100 * left / total) + '%'; bar.style.background = low ? '#c0392b' : '#e0b04a'; }
  };
  draw();
  const iv = setInterval(() => {
    left -= 1; draw();
    if (left <= 0) { clearInterval(iv); onEnd && onEnd(); }
  }, 1000);
  return { stop: () => clearInterval(iv), get left() { return left; } };
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

import { rpc, session } from '../api.js';
import { studentShell, esc, avatar, ICON, loading } from '../ui.js';

export async function render(app) {
  let scope = 'all';
  async function draw() {
    const list = await rpc('app_ranking', { p_scope: scope });
    const podium = [list[1], list[0], list[2]];
    const hts = [130, 170, 100];
    const pod = podium.map((p, k) => {
      if (!p) return '<div></div>';
      const first = p.pos === 1;
      return `<div class="pod">
        ${first ? `<span class="crown">${ICON.crown}</span>` : ''}
        <span class="pod-av ${first ? 'gold' : ''}">${avatar(p.avatar, first ? 68 : 56)}</span>
        <b>${esc(p.name.split(' ')[0])}</b>
        <div class="bar rise b${p.pos}" style="height:${hts[k]}px;animation-delay:${k * 0.15}s"><span class="num">${p.pos}º</span><small>${p.xp} XP</small></div>
      </div>`;
    }).join('');
    const rest = list.slice(3).map((r, i) => `<div class="rk-row slide${r.me ? ' me' : ''}" style="animation-delay:${0.3 + i * 0.06}s">
      <span class="rk-pos">${r.pos}º</span>${avatar(r.avatar, 40)}
      <span class="grow stack-xs"><b>${esc(r.name)}${r.me ? ' (você)' : ''}</b><small class="brown">Nível ${esc(r.level)}</small></span>
      <b class="red">${r.xp} XP</b></div>`).join('');
    const me = list.find((r) => r.me);
    const rules = session.user ? '' : '';
    app.innerHTML = studentShell('ranking', `<div class="rank-page">
      <section class="dark-panel">
        <div><div class="kicker gold-t">SÉRIE ADVENTO</div><h1 class="h1 light">Ranking</h1></div>
        <div class="seg dark"><button data-scope="week" class="${scope === 'week' ? 'on' : ''}">Esta semana</button><button data-scope="all" class="${scope === 'all' ? 'on' : ''}">Geral da série</button></div>
        <div class="podium">${list.length ? pod : '<span class="small">Ainda sem pontos.</span>'}</div>
        ${me && me.pos > 3 ? `<div class="small center">Você está em ${me.pos}º com ${me.xp} XP</div>` : ''}
      </section>
      <section class="card stack-s">${rest || '<span class="small brown">O ranking aparece aqui conforme a turma for pontuando.</span>'}${rules}</section>
    </div>`);
  }
  app.onclick = async (ev) => {
    const b = ev.target.closest('[data-scope]');
    if (!b) return;
    scope = b.dataset.scope; app.querySelector('.podium').innerHTML = loading(); await draw();
  };
  await draw();
}

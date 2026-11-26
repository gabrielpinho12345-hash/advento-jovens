import { rpc, session } from '../api.js';
import { studentShell, esc, avatar, ICON, STAR, fmtDate } from '../ui.js';

const BADGE_ICON = {
  star: 'M12 1l2.2 8.8L23 12l-8.8 2.2L12 23l-2.2-8.8L1 12l8.8-2.2z',
  flame: 'M12 1c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-3 1-7 1-10z',
  sun: 'M12 6a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM11 0h2v4h-2zM11 20h2v4h-2zM0 11h4v2H0zM20 11h4v2h-4z',
  crown: 'M2 7l5 5 5-8 5 8 5-5-2 13H4z',
  book: 'M3 4c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1z',
  shield: 'M12 1l9 4v6c0 6-4 10-9 12-5-2-9-6-9-12V5z',
};

export async function render(app) {
  const d = await rpc('app_home');
  session.user = d.user;
  const u = d.user, lv = u.level;
  const pct = lv.next_xp ? Math.min(100, Math.round(100 * (u.xp - lv.base) / (lv.next_xp - lv.base))) : 100;
  const L = d.lessons;
  const doneLesson = (l) => l.pre_total > 0 && l.pos_total > 0 && l.pre_done >= l.pre_total && l.pos_done >= l.pos_total;
  const cur = L.find((l) => (l.pre_open && l.pre_done < l.pre_total) || (l.pos_open && l.pos_done < l.pos_total))
    || [...L].reverse().find((l) => l.pre_open || l.pos_open) || L[L.length - 1];

  let mission = '<div class="card">Nenhuma aula publicada ainda. Volte em breve!</div>';
  if (cur) {
    const preDone = cur.pre_total > 0 && cur.pre_done >= cur.pre_total;
    const posDone = cur.pos_total > 0 && cur.pos_done >= cur.pos_total;
    const preXp = Math.round(cur.pre_total * d.rules.pre * cur.bonus);
    const posXp = Math.round((cur.pos_total * d.rules.pos + d.rules.sem) * cur.bonus);
    const quest = (state, title, sub, xp, href) => {
      if (state === 'go') return `<a class="quest go" href="${href}"><span class="qi red">${ICON.play}</span><span class="qt"><b>${title}</b><small>${sub}</small></span><span class="chip gold">${xp}</span></a>`;
      if (state === 'done') return `<a class="quest done" href="${href || '#/inicio'}"><span class="qi green">${ICON.check}</span><span class="qt"><b>${title}</b><small>${sub}</small></span></a>`;
      return `<div class="quest locked"><span class="qi">${ICON.lock}</span><span class="qt"><b>${title}</b><small>${sub}</small></span><span class="muted small">${xp}</span></div>`;
    };
    const pre = cur.pre_total === 0 ? quest('lock', 'Pré-aula', 'Perguntas em breve', '')
      : preDone ? quest('done', 'Pré-aula concluído', `${cur.pre_done} respostas`, '')
      : cur.pre_open ? quest('go', `Pré-aula · ${cur.pre_total} perguntas`, 'Responda antes da aula', `+${preXp} XP`, `#/quiz/${cur.id}/pre`)
      : quest('lock', 'Pré-aula', 'Fechado', '');
    const pos = cur.pos_total === 0 ? quest('lock', 'Pós-aula', 'Perguntas em breve', '')
      : posDone ? quest('done', 'Pós-aula concluído', `${cur.pos_correct} de ${cur.pos_total} acertos · ver gabarito`, '', `#/resultado/${cur.id}`)
      : cur.pos_open ? quest('go', `Pós-aula · ${cur.pos_total} perguntas`, 'Revisão do que foi ensinado', `até +${posXp} XP`, `#/quiz/${cur.id}/pos`)
      : quest('lock', 'Pós-aula · revisão', 'Libera depois da aula', `até +${posXp} XP`);
    mission = `<section class="card mission">
      ${cur.cover ? `<img src="${esc(cur.cover)}" alt="">` : ''}
      <div class="mission-in">
        <div class="between"><span class="tag">MISSÃO DA SEMANA · AULA ${String(cur.number).padStart(2, '0')}</span><span class="date">${fmtDate(cur.lesson_at)}</span></div>
        <h2 class="h2">${esc(cur.title)}</h2>
        ${cur.texts ? `<div class="refs">${esc(cur.texts).toUpperCase()}</div>` : ''}
        ${cur.bonus > 1 ? `<span class="chip gold">Aula especial: XP ${String(cur.bonus).replace('.', ',')}×</span>` : ''}
        ${pre}${pos}
      </div></section>`;
  }

  const tiles = L.map((l) => {
    const done = doneLesson(l);
    const isCur = cur && l.id === cur.id;
    const href = l.pos_done >= l.pos_total && l.pos_total > 0 ? `#/resultado/${l.id}`
      : l.pos_open && l.pos_total > 0 ? `#/quiz/${l.id}/pos` : l.pre_open && l.pre_total > 0 && l.pre_done < l.pre_total ? `#/quiz/${l.id}/pre` : null;
    const label = `${String(l.number).padStart(2, '0')} · ${esc(l.title)}${l.xp ? ` · +${l.xp}` : ''}`;
    const cls = `tile${done ? ' done' : ''}${isCur ? ' glow' : ''}${!href && !done ? ' locked' : ''}`;
    const img = l.cover ? `<img src="${esc(l.cover)}" alt="">` : '';
    return href ? `<a class="${cls}" href="${href}">${img}<span>${label}</span></a>` : `<div class="${cls}">${img}<span>${label}</span></div>`;
  }).join('');

  const pub = L.filter((l) => l.pre_total + l.pos_total > 0);
  const badges = [
    ['Primeiros passos', 'shield', true],
    ['Estrela de Belém', 'star', d.weeks >= 1],
    ['Chama acesa', 'flame', d.weeks >= 3],
    ['Luz do mundo', 'sun', L.some((l) => l.pos_total > 0 && l.pos_correct === l.pos_total)],
    ['Sábio', 'crown', lv.idx >= 3],
    ['Fiel até o fim', 'book', pub.length > 0 && pub.every(doneLesson)],
  ];
  const medal = ['#f3cf73', '#d9d4cc', '#d49a6a'];

  app.innerHTML = studentShell('inicio', `
    <div class="grid2">
      <div class="col">
        <section class="player">
          <span class="glow-ring">${avatar(u.avatar, 76)}</span>
          <div class="player-xp">
            <div class="row-b"><span class="name">${esc(u.name)}</span><span class="lvl">NÍVEL ${lv.idx} · ${esc(lv.name).toUpperCase()}</span></div>
            <div class="xpbar"><div class="shine" style="width:${pct}%"></div></div>
            <div class="small">${u.xp}${lv.next_xp ? ` / ${lv.next_xp} XP · faltam ${lv.next_xp - u.xp} para <b class="gold-t">${esc(lv.next_name)}</b>` : ' XP · nível máximo!'}</div>
          </div>
          <div class="stats">
            <div class="stat">${ICON.flame}<span><b>${d.weeks}</b><small>${d.weeks === 1 ? 'semana' : 'semanas'}</small></span></div>
            <div class="stat"><span><b>${d.rank ? d.rank + 'º' : '—'}</b><small>no ranking</small></span></div>
            ${d.accuracy != null ? `<div class="stat"><span><b>${d.accuracy}%</b><small>acertos</small></span></div>` : ''}
          </div>
        </section>
        ${mission}
        <section class="stack-s"><div class="kicker">SUA JORNADA NA SÉRIE</div><div class="tiles">${tiles}</div></section>
      </div>
      <aside class="col side-col">
        <section class="card stack-s"><div class="between"><span class="kicker">CONQUISTAS</span><b class="brown">${badges.filter((b) => b[2]).length} de ${badges.length}</b></div>
          <div class="badges">${badges.map(([n, ic, on]) => `<div class="badge${on ? ' on pop' : ''}"><span class="badge-ring"><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="${BADGE_ICON[ic]}"/></svg></span><small>${n}</small></div>`).join('')}</div>
        </section>
        <section class="dark-card stack-s"><span class="kicker gold-t">TOP 3 DA SEMANA</span>
          ${d.top_week.length ? d.top_week.map((t, i) => `<div class="top-row"><span class="medal" style="background:${medal[i]}">${i + 1}</span>${avatar(t.avatar, 30)}<span class="grow">${esc(t.name)}</span><b class="gold-t">${t.xp} XP</b></div>`).join('') : '<span class="small">Ninguém pontuou esta semana ainda. Seja o primeiro!</span>'}
          <a href="#/ranking" class="link gold-t center">Ver ranking completo</a>
        </section>
        ${d.verse ? `<section class="card stack-s"><span class="kicker">VERSÍCULO DA SEMANA</span><span class="verse">“${esc(d.verse.text)}”</span><b class="refs">${esc(d.verse.ref).toUpperCase()}</b><a href="#/versiculos" class="link">Treinar versículos</a></section>` : ''}
      </aside>
    </div>`);
}

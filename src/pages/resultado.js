import { rpc } from '../api.js';
import { studentShell, esc, STAR, ICON } from '../ui.js';

export async function render(app, [lessonId]) {
  const d = await rpc('app_results', { p_lesson: Number(lessonId) });
  const l = d.lesson, total = d.pos_total;
  const stars = Array.from({ length: total }, (_, i) =>
    `<span class="pop" style="animation-delay:${0.1 + i * 0.2}s">${STAR(40, i < d.pos_correct ? '#e0b04a' : '#5a1a12')}</span>`).join('');
  const msg = d.pos_correct === total ? 'Perfeito!' : d.pos_correct >= total / 2 ? 'Missão cumprida!' : 'Bora revisar!';
  const items = d.items.map((q) => {
    const wrong = !q.is_correct;
    const mine = q.chosen === null || q.chosen === undefined ? 'Tempo esgotado' : q.options[q.chosen];
    return `<div class="answer${wrong ? ' wrong' : ''}">
      <span class="dot">${wrong ? ICON.x : ICON.check}</span>
      <div class="stack-xs"><b>${esc(q.text)}</b>
        ${wrong ? `<span class="bad">Você marcou: ${esc(mine)}</span>` : ''}
        <span class="good">Resposta: ${esc(q.options[q.correct])}</span>
        ${q.explanation ? `<span class="small brown">${esc(q.explanation)}</span>` : ''}</div></div>`;
  }).join('');
  app.innerHTML = studentShell('inicio', `
    <section class="result-hero" style="background-image:linear-gradient(180deg,rgba(43,7,5,.6),#2b0705),url(${esc(l.cover || '/img/hero.jpg')})">
      <div class="kicker gold-t">PÓS-AULA · AULA ${String(l.number).padStart(2, '0')}</div>
      <div class="script gold-t">${msg}</div>
      <div class="h3">${esc(l.title)}</div>
      <div class="stars">${stars}</div>
      <div class="small">${d.pos_correct} de ${total} acertos · no pré-aula você acertou ${d.pre_correct}</div>
    </section>
    <div class="grid2">
      <div class="col side-col">
        <section class="red-card stack-s"><span class="kicker gold-t">XP NESTA AULA</span>
          ${d.xp_sem ? `<div class="between"><span>Semana completa (pré + pós)</span><b>+${d.xp_sem}</b></div>` : ''}
          <div class="between big-xp"><span>Total</span><b>+${d.xp} XP</b></div>
        </section>
        ${d.verses.length ? `<section class="card stack-s"><span class="kicker">VERSÍCULOS PARA GUARDAR</span>
          ${d.verses.map((v) => `<div class="verse-box"><b class="refs">${esc(v.ref).toUpperCase()}</b><span class="verse">${esc(v.text)}</span></div>`).join('')}
          <a href="#/versiculos" class="btn">Treinar no baú de versículos</a></section>` : ''}
      </div>
      <div class="col"><span class="kicker">GABARITO</span>${items}
        <a href="#/ranking" class="btn big">Ver minha posição no ranking</a></div>
    </div>`);
}

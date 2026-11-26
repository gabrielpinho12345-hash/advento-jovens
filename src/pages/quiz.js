import { rpc } from '../api.js';
import { esc, STAR, ICON, startTimer, shuffle, loading, toast } from '../ui.js';

export async function render(app, [lessonId, kind]) {
  let timer = null, picked = null, data = null, sending = false, gained = 0, order = [];
  const isPre = kind === 'pre';

  async function next() {
    timer && timer.stop(); picked = null; sending = false;
    app.innerHTML = loading();
    data = await rpc('app_next_question', { p_lesson: Number(lessonId), p_kind: kind });
    if (data.done) return finish();
    order = shuffle(data.question.options.map((t, i) => ({ t, i })));
    draw();
    timer = startTimer(document.getElementById('tm'), data.question.time, data.question.remaining, () => send(true));
  }

  function draw() {
    const q = data.question, l = data.lesson;
    const stars = Array.from({ length: data.total }, (_, i) =>
      STAR(24, i < data.index - 1 ? '#e0b04a' : i === data.index - 1 ? '#f3cf73' : '#5a1a12', i === data.index - 1 ? 'twinkle' : '')).join('');
    app.innerHTML = `<div class="quiz">
      <div class="quiz-top" style="background-image:linear-gradient(180deg,rgba(43,7,5,.55),#2b0705),url(${esc(l.cover || '/img/hero.jpg')})">
        <div class="quiz-top-in">
          <div class="between">
            <a href="#/inicio" class="icon-btn" aria-label="Sair do quiz">${ICON.x}</a>
            <div class="center"><div class="kicker gold-t">${isPre ? 'PRÉ-AULA' : 'PÓS-AULA'} · AULA ${String(l.number).padStart(2, '0')}</div><div class="quiz-title">${esc(l.title)}</div></div>
            <span class="chip gold">+${gained} XP</span>
          </div>
          <div class="stars" aria-label="Pergunta ${data.index} de ${data.total}">${stars}</div>
        </div>
      </div>
      <div class="quiz-body"><div class="quiz-card">
        ${isPre ? '<div class="note">Aqui não tem erro: você ganha XP por responder. Mas seja rápido, cada pergunta tem tempo para ler e responder.</div>' : ''}
        <div class="between"><div class="grow stack-s"><span class="kicker">PERGUNTA ${data.index} DE ${data.total}</span>
          <div class="tbar"><div id="timebar"></div></div></div><div id="tm"></div></div>
        <div class="question">${esc(q.text)}</div>
        <div class="opts">${order.map((o, k) => `<button class="opt${picked === o.i ? ' on pop' : ''}" data-pick="${o.i}"><span class="letter">${'ABCDEF'[k]}</span><span>${esc(o.t)}</span></button>`).join('')}</div>
        ${isPre ? `<button class="dunno${picked === -1 ? ' on' : ''}" data-pick="-1">Ainda não sei</button>` : ''}
        <button class="btn big" data-confirm="1" ${picked === null ? 'disabled' : ''}>Confirmar resposta</button>
      </div></div></div>`;
  }

  async function send(isTimeout) {
    if (sending) return; sending = true;
    timer && timer.stop();
    try {
      const r = await rpc('app_answer', { p_question: data.question.id, p_choice: isTimeout ? null : picked });
      gained += r.xp || 0;
      if (r.timeout) {
        app.querySelector('.quiz-card').insertAdjacentHTML('beforeend', `<div class="dark-card center pop stack-s"><b class="gold-t">TEMPO ESGOTADO</b><span>Essa pergunta ficou sem resposta e não vale XP.</span><button class="btn" data-next="1">Próxima</button></div>`);
        app.querySelectorAll('.opt,.dunno,[data-confirm]').forEach((b) => { b.disabled = true; });
        return;
      }
      if (r.xp) toast(`+${r.xp} XP`);
      next();
    } catch (e) { toast(e.message, 'err'); sending = false; }
  }

  function finish() {
    if (!isPre) { location.hash = `#/resultado/${lessonId}`; return; }
    app.innerHTML = `<div class="quiz"><div class="quiz-body"><div class="quiz-card center stack">
      ${STAR(64, '#e0b04a', 'glow pop')}
      <div class="script red">Pré-aula concluído!</div>
      <p>${gained ? `Você ganhou <b>+${gained} XP</b>. ` : ''}Agora é com a aula: depois dela, o pós-aula libera aqui no app.</p>
      <a class="btn big" href="#/inicio">Voltar ao início</a></div></div></div>`;
  }

  app.onclick = (ev) => {
    const p = ev.target.closest('[data-pick]');
    if (p && !sending) { picked = Number(p.dataset.pick); const left = timer ? timer.left : 0; redraw(left); return; }
    if (ev.target.closest('[data-confirm]') && picked !== null) send(false);
    if (ev.target.closest('[data-next]')) next();
  };
  function redraw() {
    app.querySelectorAll('[data-pick]').forEach((b) => b.classList.toggle('on', Number(b.dataset.pick) === picked));
    const c = app.querySelector('[data-confirm]'); if (c) c.disabled = picked === null;
  }

  await next();
  return () => timer && timer.stop();
}

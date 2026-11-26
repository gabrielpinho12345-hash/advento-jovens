import { rpc } from '../api.js';
import { studentShell, esc, STAR, startTimer, shuffle, toast } from '../ui.js';

const clean = (w) => w.replace(/[.,;:!?"“”()]/g, '');

export async function render(app) {
  let d = await rpc('app_verses');
  let timer = null, game = null, picked = null, built = [], result = null;

  function queue() {
    const left = Math.max(0, d.limit - d.done_today);
    return d.verses.filter((v) => v.unlocked && !v.today)
      .sort((a, b) => (a.memorized - b.memorized) || String(a.last || '').localeCompare(String(b.last || '')) || Math.random() - 0.5)
      .slice(0, left);
  }

  function makeGame(v) {
    const words = v.text.split(/\s+/);
    const mode = v.days % 3; // 0 completar, 1 referência, 2 montar
    const others = d.verses.filter((o) => o.ref !== v.ref);
    const time = Math.ceil(words.length / Math.max(1, d.wps)) + d.extra + (mode === 2 ? 6 : 0);
    if (mode === 0) {
      const cands = words.map((w, i) => ({ w: clean(w), i })).filter((x) => x.w.length > 3);
      const target = cands.sort((a, b) => b.w.length - a.w.length)[Math.floor(Math.random() * Math.min(3, cands.length))] || { w: clean(words[0]), i: 0 };
      const pool = [...new Set(others.flatMap((o) => o.text.split(/\s+/).map(clean)).filter((w) => w.length > 3 && w.toLowerCase() !== target.w.toLowerCase()))];
      const opts = shuffle([target.w, ...shuffle(pool).slice(0, 3)]);
      return { v, mode, time, words, blank: target.i, answer: target.w, opts };
    }
    if (mode === 1) {
      const refs = [...new Set(others.map((o) => o.ref))];
      return { v, mode, time, answer: v.ref, opts: shuffle([v.ref, ...shuffle(refs).slice(0, 3)]) };
    }
    const n = words.length > 10 ? 4 : 3, size = Math.ceil(words.length / n);
    const parts = Array.from({ length: n }, (_, i) => words.slice(i * size, (i + 1) * size).join(' ')).filter(Boolean);
    return { v, mode, time, parts, opts: shuffle(parts.map((p, i) => ({ p, i }))) };
  }

  function start() {
    const q = queue();
    timer && timer.stop(); picked = null; built = []; result = null;
    game = q.length ? makeGame(q[0]) : null;
    draw();
    if (game) timer = startTimer(document.getElementById('tm'), game.time, game.time, () => finish(false, true));
  }

  async function finish(ok, timeout) {
    timer && timer.stop();
    result = { ok, timeout };
    try {
      const r = await rpc('app_verse_result', { p_lesson: game.v.lesson_id, p_idx: game.v.idx, p_ok: ok });
      if (r.xp) toast(`+${r.xp} XP`);
      if (ok && r.memorized && !game.v.memorized) toast('★ Versículo memorizado!');
    } catch (e) { toast(e.message, 'err'); }
    d = await rpc('app_verses');
    draw();
  }

  function gameHtml() {
    const g = game;
    if (!g) return `<div class="center stack-s">${STAR(48, '#e0b04a', 'glow')}<b class="gold-t">Treino de hoje concluído!</b><span class="small">Volte amanhã para treinar mais ${d.limit} versículos.</span></div>`;
    const modeName = ['Complete a palavra', 'Qual é a referência?', 'Monte o versículo na ordem'][g.mode];
    let body = '';
    if (g.mode === 0) {
      const txt = g.words.map((w, i) => i === g.blank ? `<span class="blank">${result ? esc(g.answer) : '______'}</span>` : esc(w)).join(' ');
      body = `<b class="refs gold-t">${esc(g.v.ref).toUpperCase()}</b><div class="verse big${result && !result.ok ? ' shake' : ''}">“${txt}”</div>
        <div class="opts2">${g.opts.map((o) => `<button class="vopt${result ? (o === g.answer ? ' right' : o === picked ? ' wrongp' : '') : ''}" data-opt="${esc(o)}" ${result ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>`;
    } else if (g.mode === 1) {
      body = `<div class="verse big">“${esc(g.v.text)}”</div>
        <div class="opts2">${g.opts.map((o) => `<button class="vopt${result ? (o === g.answer ? ' right' : o === picked ? ' wrongp' : '') : ''}" data-opt="${esc(o)}" ${result ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>`;
    } else {
      body = `<b class="refs gold-t">${esc(g.v.ref).toUpperCase()}</b>
        <div class="built">${built.map((i) => `<span class="piece on">${esc(g.parts[i])}</span>`).join(' ') || '<span class="small">Toque nos pedaços na ordem certa</span>'}</div>
        <div class="opts2">${g.opts.filter((o) => !built.includes(o.i)).map((o) => `<button class="vopt" data-part="${o.i}" ${result ? 'disabled' : ''}>${esc(o.p)}</button>`).join('')}</div>`;
    }
    const fb = !result ? '' : result.ok ? `<div class="okbox pop">Isso! Versículo treinado hoje.</div>`
      : result.timeout ? `<div class="badbox pop">Tempo esgotado! Esse versículo volta amanhã.</div>` : `<div class="badbox pop">Quase! Esse versículo volta amanhã.</div>`;
    return `<div class="between"><div class="stack-xs"><span class="kicker gold-t">TREINO DO DIA · ${Math.min(d.done_today + (result ? 0 : 1), d.limit)} DE ${d.limit}</span><small>${modeName} · +${d.xp} XP</small></div><div id="tm"></div></div>
      ${body}${fb}${result ? '<button class="btn outline-gold" data-next="1">Próximo versículo</button>' : ''}`;
  }

  function draw() {
    const unlocked = d.verses.filter((v) => v.unlocked);
    const mem = unlocked.filter((v) => v.memorized).length;
    const cards = d.verses.map((v) => {
      const st = !v.unlocked ? ['Em breve', 'lockc'] : v.memorized ? ['★ Memorizado', 'memc'] : v.days > 0 ? [`Treinando ${v.days}/${d.mem}`, 'trc'] : ['Novo', 'newc'];
      return `<div class="vcard ${!v.unlocked ? 'locked' : v.memorized ? 'mem' : ''}"><div class="between"><b class="refs red">${esc(v.ref).toUpperCase()}</b><span class="vchip ${st[1]}">${st[0]}</span></div>
        <span class="verse">${v.unlocked ? esc(v.text) : 'Libera depois da aula ' + String(v.lesson_number).padStart(2, '0') + '.'}</span><small class="brown">Aula ${String(v.lesson_number).padStart(2, '0')}</small></div>`;
    }).join('');
    app.innerHTML = studentShell('versiculos', `
      <div class="between wrap-gap"><div><div class="kicker">SUA COLEÇÃO</div><div class="script red">Baú de versículos</div>
        <p class="small brown">Cada aula libera versículos novos. Treine para memorizar e ganhar XP.</p></div>
        <div class="red-card row-c">${STAR(26)}<span class="stack-xs"><b class="xl">${mem} de ${unlocked.length}</b><small>memorizados</small></span></div></div>
      <div class="grid2">
        <section class="dark-card game stack">${gameHtml()}
          <div class="small rules">· ${d.limit} versículos por dia, cada um vale XP uma vez por dia.<br>· Acerte o mesmo versículo em ${d.mem} dias diferentes: ganha a ★.<br>· O jogo muda: completar a palavra, achar a referência, montar o versículo.</div>
        </section>
        <section class="vgrid">${cards}</section>
      </div>`);
  }

  app.onclick = (ev) => {
    if (ev.target.closest('[data-next]')) { start(); return; }
    if (!game || result) return;
    const o = ev.target.closest('[data-opt]');
    if (o) { picked = o.dataset.opt; finish(picked === game.answer, false); return; }
    const p = ev.target.closest('[data-part]');
    if (p) {
      const i = Number(p.dataset.part);
      if (i !== built.length) { finish(false, false); return; }
      built.push(i);
      if (built.length === game.parts.length) finish(true, false); else {
        const left = timer.left; timer.stop(); draw();
        timer = startTimer(document.getElementById('tm'), game.time, left, () => finish(false, true));
      }
    }
  };

  start();
  return () => timer && timer.stop();
}

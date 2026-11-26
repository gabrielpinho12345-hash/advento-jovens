import { rpc } from '../api.js';
import { adminShell, esc, toast } from '../ui.js';

const COVERS = ['/img/aula1.jpg', '/img/aula2.jpg', '/img/aula3.jpg', '/img/aula4.jpg', '/img/aula5.jpg', '/img/aula6.jpg', '/img/hero.jpg'];
const toLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 16) : '');
const fromLocal = (v) => (v ? v + ':00-03:00' : '');

export async function render(app, [id]) {
  const { rules } = await rpc('app_admin_rules');
  let L;
  if (id === 'novo') {
    const all = await rpc('app_admin_lessons');
    L = { id: null, number: (all.reduce((m, l) => Math.max(m, l.number), 0) || 0) + 1, title: '', texts: '', central_truth: '',
      lesson_at: '', cover: '', status: 'draft', pre_opens: '', pre_closes: '', pos_released: false, pos_auto: true, bonus: 1,
      verses: [], questions: [] };
  } else {
    L = await rpc('app_admin_lesson', { p_id: Number(id) });
  }
  let tab = 'pre', saving = false;

  const autoTime = (q) => {
    const w = (q.text + ' ' + q.options.join(' ')).trim().split(/\s+/).filter(Boolean).length;
    return { w, read: Math.ceil(w / Math.max(1, rules.wps)), t: Math.ceil(w / Math.max(1, rules.wps)) + rules.extra };
  };

  function qHtml(q, gi, n) {
    const at = autoTime(q);
    return `<div class="card stack-s">
      <div class="between"><span class="kicker">PERGUNTA ${n}</span><div class="row-c">
        <button class="icon-btn" data-up="${gi}" aria-label="Mover para cima">↑</button>
        <button class="icon-btn" data-down="${gi}" aria-label="Mover para baixo">↓</button>
        <button class="icon-btn danger" data-delq="${gi}" aria-label="Excluir pergunta">✕</button></div></div>
      <label class="sr" for="qt${gi}">Enunciado</label>
      <textarea id="qt${gi}" class="input" rows="2" data-q="${gi}" data-qf="text" placeholder="Escreva a pergunta">${esc(q.text)}</textarea>
      <div class="stack-xs">${q.options.map((o, oi) => `<div class="opt-edit${q.correct === oi ? ' right' : ''}">
        <input type="radio" name="c${gi}" aria-label="Marcar como correta" data-correct="${gi}:${oi}" ${q.correct === oi ? 'checked' : ''}>
        <input class="input" data-q="${gi}" data-o="${oi}" value="${esc(o)}" placeholder="Alternativa ${'ABCDEF'[oi]}">
        ${q.correct === oi ? '<small class="good">CORRETA</small>' : ''}
        ${q.options.length > 2 ? `<button class="icon-btn" data-delo="${gi}:${oi}" aria-label="Remover alternativa">✕</button>` : ''}</div>`).join('')}
        ${q.options.length < 6 ? `<button class="link" data-addo="${gi}">+ alternativa</button>` : ''}</div>
      ${q.kind === 'pos' ? `<label for="qe${gi}">EXPLICAÇÃO NO GABARITO</label><textarea id="qe${gi}" class="input" rows="2" data-q="${gi}" data-qf="explanation">${esc(q.explanation || '')}</textarea>` : ''}
      <div class="row-c wrap-gap small brown">⏱ <b class="red">${q.time_seconds || at.t} s</b>
        <span>${q.time_seconds ? 'tempo ajustado à mão' : `= leitura de ${at.w} palavras (${at.read} s) + ${rules.extra} s`}</span>
        <label class="row-c">Ajustar: <input class="input tiny" type="number" min="5" max="120" data-q="${gi}" data-qf="time_seconds" value="${q.time_seconds || ''}" placeholder="auto"></label></div>
    </div>`;
  }

  function draw() {
    const qs = L.questions.map((q, gi) => ({ q, gi })).filter((x) => x.q.kind === tab);
    const nPre = L.questions.filter((q) => q.kind === 'pre').length, nPos = L.questions.length - nPre;
    app.innerHTML = adminShell('aulas', `
      <div class="between wrap-gap"><div><a href="#/admin/aulas" class="link">‹ Todas as aulas</a><h1 class="h1">${L.id ? 'Editar aula ' + String(L.number).padStart(2, '0') : 'Nova aula'}</h1></div>
        <div class="row-c"><button class="btn outline" data-save="draft" ${saving ? 'disabled' : ''}>Salvar como rascunho</button>
        <button class="btn" data-save="published" ${saving ? 'disabled' : ''}>${L.status === 'published' ? 'Salvar' : 'Publicar aula'}</button></div></div>
      <div class="grid2">
        <section class="card stack-s side-col">
          <b>Dados da aula</b>
          <label for="f-title">TEMA / TÍTULO</label><input id="f-title" class="input" data-f="title" value="${esc(L.title)}">
          <div class="row2"><div class="stack-xs"><label for="f-number">Nº</label><input id="f-number" class="input" type="number" data-f="number" value="${L.number}"></div>
            <div class="stack-xs"><label for="f-at">DATA E HORA DA AULA</label><input id="f-at" class="input" type="datetime-local" data-f="lesson_at" data-dt="1" value="${toLocal(L.lesson_at)}"></div></div>
          <label for="f-texts">TEXTOS PRINCIPAIS</label><input id="f-texts" class="input" data-f="texts" value="${esc(L.texts || '')}">
          <label for="f-ct">VERDADE CENTRAL</label><textarea id="f-ct" class="input" rows="3" data-f="central_truth">${esc(L.central_truth || '')}</textarea>
          <span class="label">IMAGEM DE CAPA</span>
          <div class="covers">${COVERS.map((c) => `<button class="cover${L.cover === c ? ' on' : ''}" data-cover="${c}" aria-label="Usar imagem ${c}"><img src="${c}" alt=""></button>`).join('')}</div>
          <span class="label">VERSÍCULOS PARA GUARDAR</span>
          ${L.verses.map((v, i) => `<div class="verse-edit stack-xs"><div class="row-c"><input class="input" data-v="${i}" data-vf="ref" value="${esc(v.ref)}" placeholder="Referência" aria-label="Referência">
            <button class="icon-btn danger" data-delv="${i}" aria-label="Remover versículo">✕</button></div>
            <textarea class="input" rows="2" data-v="${i}" data-vf="text" placeholder="Texto do versículo" aria-label="Texto do versículo">${esc(v.text)}</textarea></div>`).join('')}
          <button class="link" data-addv="1">+ versículo</button>
          <div class="dark-card stack-s"><b class="gold-t">LIBERAÇÃO E PONTUAÇÃO</b>
            <label for="f-po">Pré-aula abre</label><input id="f-po" class="input" type="datetime-local" data-f="pre_opens" data-dt="1" value="${toLocal(L.pre_opens)}">
            <small>Vazio = abre assim que publicar.</small>
            <label for="f-pc">Pré-aula fecha</label><input id="f-pc" class="input" type="datetime-local" data-f="pre_closes" data-dt="1" value="${toLocal(L.pre_closes)}">
            <div class="between"><span>Pós-aula libera sozinho 1h30 depois do início da aula</span><button class="switch${L.pos_auto ? ' on' : ''}" data-tog="pos_auto" aria-label="Liberar pós-aula automaticamente"><span></span></button></div>
            <div class="between"><span>Liberar pós-aula agora</span><button class="switch${L.pos_released ? ' on' : ''}" data-tog="pos_released" aria-label="Liberar pós-aula agora"><span></span></button></div>
            <span>XP desta aula</span>
            <div class="seg dark">${[[1, 'Padrão'], [1.5, '1,5×'], [2, '2× (especial)']].map(([b, t]) => `<button data-bonus="${b}" class="${Number(L.bonus) === b ? 'on' : ''}">${t}</button>`).join('')}</div>
          </div>
        </section>
        <section class="col">
          <div class="seg"><button data-tab="pre" class="${tab === 'pre' ? 'on' : ''}">Pré-aula · ${nPre} perguntas</button><button data-tab="pos" class="${tab === 'pos' ? 'on' : ''}">Pós-aula · ${nPos} perguntas</button></div>
          <small class="brown">${tab === 'pre' ? `Pré-aula: +${rules.pre} XP por resposta, certa ou não. A alternativa certa serve para o diagnóstico.` : `Pós-aula: +${rules.pos} XP por acerto. A explicação aparece no gabarito.`} O tempo é calculado sozinho (${rules.wps} palavras/s + ${rules.extra} s).</small>
          ${qs.map((x, n) => qHtml(x.q, x.gi, n + 1)).join('')}
          <button class="btn outline big" data-addq="1">+ Adicionar pergunta</button>
        </section>
      </div>`);
  }

  const move = (gi, dir) => {
    const same = L.questions.map((q, i) => ({ q, i })).filter((x) => x.q.kind === L.questions[gi].kind).map((x) => x.i);
    const p = same.indexOf(gi), t = same[p + dir];
    if (t === undefined) return;
    [L.questions[gi], L.questions[t]] = [L.questions[t], L.questions[gi]];
  };

  app.oninput = (ev) => {
    const e = ev.target, ds = e.dataset;
    if (ds.f) L[ds.f] = ds.dt ? fromLocal(e.value) : ds.f === 'number' ? Number(e.value) : e.value;
    if (ds.q !== undefined && ds.o !== undefined) L.questions[ds.q].options[ds.o] = e.value;
    else if (ds.q !== undefined && ds.qf) L.questions[ds.q][ds.qf] = ds.qf === 'time_seconds' ? (e.value ? Number(e.value) : null) : e.value;
    if (ds.v !== undefined) L.verses[ds.v][ds.vf] = e.value;
  };
  app.onchange = (ev) => {
    const c = ev.target.dataset.correct;
    if (c) { const [gi, oi] = c.split(':').map(Number); L.questions[gi].correct = oi; draw(); }
    if (ev.target.dataset.qf === 'time_seconds') draw();
  };
  app.onclick = async (ev) => {
    const t = ev.target.closest('button,[data-cover]'); if (!t) return;
    const d = t.dataset;
    if (d.tab) tab = d.tab;
    else if (d.cover) L.cover = d.cover;
    else if (d.tog) L[d.tog] = !L[d.tog];
    else if (d.bonus) L.bonus = Number(d.bonus);
    else if (d.addv) L.verses.push({ ref: '', text: '' });
    else if (d.delv !== undefined) L.verses.splice(Number(d.delv), 1);
    else if (d.addq) L.questions.push({ kind: tab, text: '', options: ['', '', '', ''], correct: 0, explanation: '', time_seconds: null });
    else if (d.delq !== undefined) L.questions.splice(Number(d.delq), 1);
    else if (d.up !== undefined) move(Number(d.up), -1);
    else if (d.down !== undefined) move(Number(d.down), 1);
    else if (d.addo !== undefined) L.questions[d.addo].options.push('');
    else if (d.delo) { const [gi, oi] = d.delo.split(':').map(Number); const q = L.questions[gi]; q.options.splice(oi, 1); if (q.correct >= q.options.length) q.correct = 0; }
    else if (d.save) { await save(d.save); return; }
    else return;
    draw();
  };

  async function save(status) {
    if (!L.title.trim()) { toast('Dê um título para a aula', 'err'); return; }
    const bad = L.questions.find((q) => !q.text.trim() || q.options.some((o) => !o.trim()));
    if (bad) { toast('Tem pergunta ou alternativa em branco', 'err'); return; }
    saving = true; draw();
    try {
      const payload = { ...L, status, verses: L.verses.filter((v) => v.ref.trim() || v.text.trim()),
        questions: L.questions.map((q) => ({ id: q.id || '', kind: q.kind, text: q.text, options: q.options, correct: q.correct, explanation: q.explanation || null, time_seconds: q.time_seconds || '' })) };
      L = await rpc('app_admin_save_lesson', { p: payload });
      toast(status === 'published' ? 'Aula salva e publicada!' : 'Rascunho salvo');
      if (id === 'novo') { location.hash = `#/admin/aula/${L.id}`; return; }
    } catch (e) { toast(e.message, 'err'); }
    saving = false; draw();
  }

  draw();
}

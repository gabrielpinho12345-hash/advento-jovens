import { rpc } from '../api.js';
import { adminShell, esc, fmtDate, toast } from '../ui.js';

export async function render(app) {
  let lessons = await rpc('app_admin_lessons');
  let confirm = null;
  const chip = (ok, txt) => `<span class="vchip ${ok ? 'okc' : 'lockc'}">${txt}</span>`;

  function draw() {
    app.innerHTML = adminShell('aulas', `
      <div class="between wrap-gap"><div><div class="kicker">AULAS E PERGUNTAS</div><h1 class="h1">Série Advento</h1>
        <p class="small brown">${lessons.length} aulas · clique em Editar para mudar dados, perguntas e liberação</p></div>
        <a class="btn" href="#/admin/aula/novo">+ Nova aula</a></div>
      <div class="stack-s">${lessons.map((l) => `
        <div class="card lesson-row">
          ${l.cover ? `<img src="${esc(l.cover)}" alt="">` : '<span class="noimg"></span>'}
          <div class="grow stack-xs"><span class="kicker">AULA ${String(l.number).padStart(2, '0')} · ${fmtDate(l.lesson_at)}</span>
            <b class="h3">${esc(l.title)}</b><small class="brown">${esc(l.texts || '')}</small></div>
          <div class="row-c wrap-gap">
            ${l.status === 'draft' ? '<span class="vchip noc">Rascunho</span>' : ''}
            ${chip(l.pre_open, 'Pré: ' + (l.pre_open ? 'aberto' : 'fechado'))}
            ${chip(l.pos_open, 'Pós: ' + (l.pos_open ? 'liberado' : 'bloqueado'))}
            <span class="vchip lockc">${l.n_pre + l.n_pos} perguntas</span>
            ${l.bonus > 1 ? `<span class="vchip memc">XP ${String(l.bonus).replace('.', ',')}×</span>` : ''}
          </div>
          ${confirm === l.id ? `<div class="confirm row-c"><span>Excluir a aula e todas as respostas dela?</span>
              <button class="btn small outline" data-cancel="1">Cancelar</button><button class="btn small danger" data-del="${l.id}">Excluir</button></div>`
            : `<div class="row-c"><a class="btn small" href="#/admin/aula/${l.id}">Editar</a>
              <button class="icon-btn danger" data-ask="${l.id}" aria-label="Excluir aula"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></div>`}
        </div>`).join('')}</div>`);
  }

  app.onclick = async (ev) => {
    const a = ev.target.closest('[data-ask]'); if (a) { confirm = Number(a.dataset.ask); draw(); return; }
    if (ev.target.closest('[data-cancel]')) { confirm = null; draw(); return; }
    const d = ev.target.closest('[data-del]');
    if (d) {
      await rpc('app_admin_delete_lesson', { p_id: Number(d.dataset.del) });
      toast('Aula excluída'); confirm = null; lessons = await rpc('app_admin_lessons'); draw();
    }
  };
  draw();
}

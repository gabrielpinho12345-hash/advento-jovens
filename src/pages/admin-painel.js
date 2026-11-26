import { rpc } from '../api.js';
import { adminShell, esc, avatar, fmtDateTime, toast } from '../ui.js';

export async function render(app) {
  const lessons = (await rpc('app_admin_lessons')).filter((l) => l.status === 'published');
  let sel = (lessons.filter((l) => l.n_pre + l.n_pos > 0 && (l.pre_open || l.pos_open)).pop() || lessons[lessons.length - 1] || {}).id;
  let filter = 0;
  let ov = null;

  async function load() { ov = sel ? await rpc('app_admin_overview', { p_lesson: sel }) : null; draw(); }

  function draw() {
    if (!ov) { app.innerHTML = adminShell('painel', '<div class="card">Nenhuma aula publicada ainda. Crie uma em "Aulas e perguntas".</div>'); return; }
    const done = (r, k) => r[k + '_done'] >= Math.max(ov['n_' + k], 1);
    const rows = ov.rows.filter((r) => filter === 0 || (filter === 1 ? done(r, 'pos') || done(r, 'pre') : !done(r, 'pre') || !done(r, 'pos')));
    const chip = (ok, txt) => `<span class="vchip ${ok ? 'okc' : 'noc'}">${txt}</span>`;
    const pendPos = ov.rows.filter((r) => !done(r, 'pos'));
    const pendPre = ov.rows.filter((r) => !done(r, 'pre'));
    const qrow = (q) => `<div class="stack-xs"><div class="between small"><span>${esc(q.text)}</span><b>${q.pct == null ? '—' : q.pct + '%'}</b></div>
      <div class="pbar"><div style="width:${q.pct || 0}%;background:${q.kind === 'pre' ? '#7a0c0c' : '#e0b04a'}"></div></div></div>`;
    app.innerHTML = adminShell('painel', `
      <div class="between wrap-gap"><div><div class="kicker">VISÃO GERAL</div><h1 class="h1">Quem está jogando</h1></div>
        <div class="row-c wrap-gap">
          <label class="sr" for="aula">Aula</label>
          <select id="aula" class="input">${lessons.map((l) => `<option value="${l.id}" ${l.id === sel ? 'selected' : ''}>Aula ${String(l.number).padStart(2, '0')} · ${esc(l.title)}</option>`).join('')}</select>
          <button class="btn" data-card="1">Gerar card do ranking</button>
        </div></div>
      <div class="kpis">
        <div class="kpi"><small>Cadastrados</small><b>${ov.total_users}</b></div>
        <div class="kpi"><small>Fizeram o pré-aula</small><b>${ov.done_pre} / ${ov.total_users}</b></div>
        <div class="kpi"><small>Fizeram o pós-aula</small><b>${ov.done_pos} / ${ov.total_users}</b></div>
        <div class="kpi red-card"><small>Acerto médio</small><b class="gold-t">${ov.acc_pre ?? '—'}% → ${ov.acc_pos ?? '—'}%</b><small>do pré para o pós</small></div>
      </div>
      <section class="card nopad">
        <div class="between pad wrap-gap"><b>Respostas por aluno</b>
          <div class="row-c">${['Todos', 'Responderam', 'Pendentes'].map((t, i) => `<button class="pill${filter === i ? ' on' : ''}" data-f="${i}">${t}</button>`).join('')}</div></div>
        <div class="table-wrap"><table>
          <thead><tr><th>ALUNO</th><th>PRÉ-AULA</th><th>ACERTO PRÉ</th><th>PÓS-AULA</th><th>ACERTO PÓS</th><th>EVOLUÇÃO</th><th>XP</th></tr></thead>
          <tbody>${rows.map((r) => {
            const evo = r.pre_done && r.pos_done ? r.pos_ok - r.pre_ok : null;
            return `<tr><td><span class="row-c">${avatar(r.avatar, 30)}<b>${esc(r.name)}</b></span></td>
              <td>${chip(!!r.pre_at, r.pre_at ? fmtDateTime(r.pre_at) : 'Pendente')}</td><td>${r.pre_done ? `${r.pre_ok}/${ov.n_pre}` : '—'}</td>
              <td>${chip(!!r.pos_at, r.pos_at ? fmtDateTime(r.pos_at) : 'Pendente')}</td><td>${r.pos_done ? `${r.pos_ok}/${ov.n_pos}` : '—'}</td>
              <td class="${evo > 0 ? 'good' : ''}"><b>${evo === null ? '—' : (evo > 0 ? '+' : '') + evo + ' acertos'}</b></td><td><b class="red">${r.xp}</b></td></tr>`;
          }).join('') || '<tr><td colspan="7">Ninguém nesta lista.</td></tr>'}</tbody></table></div>
      </section>
      <div class="grid2">
        <section class="card stack-s"><b>Acerto por pergunta</b>
          <span class="kicker">PRÉ-AULA</span>${ov.questions.filter((q) => q.kind === 'pre').map(qrow).join('') || '<small>Sem perguntas.</small>'}
          <span class="kicker">PÓS-AULA</span>${ov.questions.filter((q) => q.kind === 'pos').map(qrow).join('') || '<small>Sem perguntas.</small>'}
        </section>
        <section class="dark-card stack-s"><b class="gold-t">Ainda não fizeram o pré-aula (${pendPre.length})</b>
          <span class="small">${pendPre.map((r) => esc(r.name)).join(', ') || 'Todo mundo fez!'}</span>
          <b class="gold-t">Ainda não fizeram o pós-aula (${pendPos.length})</b>
          <span class="small">${pendPos.map((r) => esc(r.name)).join(', ') || 'Todo mundo fez!'}</span>
          <button class="btn gold" data-copy="1">Copiar lembrete para o WhatsApp</button>
        </section>
      </div>`);
  }

  app.onchange = (ev) => { if (ev.target.id === 'aula') { sel = Number(ev.target.value); load(); } };
  app.onclick = async (ev) => {
    const f = ev.target.closest('[data-f]'); if (f) { filter = Number(f.dataset.f); draw(); return; }
    if (ev.target.closest('[data-copy]')) {
      const l = lessons.find((x) => x.id === sel);
      const names = ov.rows.filter((r) => r.pos_done < Math.max(ov.n_pos, 1)).map((r) => r.name.split(' ')[0]);
      const txt = `🌟 Galera, a revisão da aula "${l.title}" está no app! Bora garantir o XP da semana:\n${location.origin}\n\n${names.length ? 'Ainda faltam: ' + names.join(', ') : ''}`;
      try { await navigator.clipboard.writeText(txt); toast('Mensagem copiada!'); } catch { prompt('Copie a mensagem:', txt); }
    }
    if (ev.target.closest('[data-card]')) rankingCard();
  };

  async function rankingCard() {
    const list = (await rpc('app_ranking', { p_scope: 'all' })).slice(0, 10);
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const g = c.getContext('2d');
    g.fillStyle = '#2b0705'; g.fillRect(0, 0, 1080, 1350);
    g.strokeStyle = '#e0b04a'; g.lineWidth = 6; g.strokeRect(30, 30, 1020, 1290);
    g.fillStyle = '#e0b04a'; g.textAlign = 'center';
    g.font = '800 30px Cinzel, serif'; g.fillText('ESCOLA BÍBLICA DE JOVENS', 540, 110);
    g.fillStyle = '#fbf1dc'; g.font = '800 96px Cinzel, serif'; g.fillText('RANKING', 540, 215);
    g.fillStyle = '#f3cf73'; g.font = '48px "Kaushan Script", cursive'; g.fillText('Advento — Um nascimento que mudou tudo', 540, 285);
    list.forEach((r, i) => {
      const y = 380 + i * 92;
      g.fillStyle = i < 3 ? '#7a0c0c' : 'rgba(251,241,220,0.06)';
      g.fillRect(90, y - 58, 900, 80);
      g.textAlign = 'left'; g.fillStyle = i === 0 ? '#f3cf73' : '#fbf1dc'; g.font = '800 40px Cinzel, serif';
      g.fillText(`${r.pos}º`, 120, y); g.font = '700 40px Nunito, sans-serif'; g.fillText(r.name, 230, y);
      g.textAlign = 'right'; g.fillStyle = '#f3cf73'; g.font = '900 40px Nunito, sans-serif'; g.fillText(`${r.xp} XP`, 960, y);
    });
    g.textAlign = 'center'; g.fillStyle = '#e8d6b4'; g.font = '700 30px Nunito, sans-serif'; g.fillText(location.host, 540, 1290);
    const a = document.createElement('a'); a.download = 'ranking-advento.png'; a.href = c.toDataURL('image/png'); a.click();
    toast('Card do ranking baixado!');
  }

  await load();
}

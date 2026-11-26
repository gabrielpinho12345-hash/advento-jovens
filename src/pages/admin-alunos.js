import { rpc } from '../api.js';
import { adminShell, esc, avatar, fmtDateTime, toast } from '../ui.js';

export async function render(app) {
  let d = await rpc('app_admin_users');
  let q = '', ask = null, reset = null;

  function draw() {
    const users = d.users.filter((u) => !q || (u.name + ' ' + u.email).toLowerCase().includes(q.toLowerCase()));
    const admins = d.users.filter((u) => u.is_admin).length;
    app.innerHTML = adminShell('alunos', `
      <div class="between wrap-gap"><div><div class="kicker">CADASTRADOS</div><h1 class="h1">Jovens e administradores</h1>
        <p class="small brown">${d.users.length} cadastros · ${admins} administradores</p></div>
        <div class="row-c wrap-gap"><label class="sr" for="busca">Buscar</label>
          <input id="busca" class="input" type="search" placeholder="Buscar por nome ou e-mail" value="${esc(q)}">
          <div class="card row-c tight"><span class="small"><b>Admins aparecem no ranking</b></span>
            <button class="switch${d.rules.admins_in_ranking ? ' on' : ''}" data-rank="1" aria-label="Administradores aparecem no ranking"><span></span></button></div></div></div>
      ${reset ? `<div class="dark-card pop row-c wrap-gap">
          <div class="grow stack-xs"><b class="gold-t">PIN PROVISÓRIO DE ${esc(reset.name).toUpperCase()}</b>
            <span class="bigpin">${reset.pin}</span>
            <small>Vale por 24 horas. No próximo acesso, a pessoa entra com o e-mail dela e esse PIN, e o app pede para criar um PIN novo.</small></div>
          <div class="stack-s"><button class="btn gold" data-copypin="1">Copiar mensagem para o WhatsApp</button><button class="btn outline-gold" data-close="1">Fechar</button></div></div>` : ''}
      <section class="card nopad"><div class="table-wrap"><table>
        <thead><tr><th>NOME</th><th>E-MAIL (LOGIN)</th><th>CADASTRO</th><th>ÚLTIMO ACESSO</th><th>XP</th><th>PAPEL</th><th>AÇÕES</th></tr></thead>
        <tbody>${users.map((u) => {
          const me = u.id === d.me;
          return `<tr class="${ask === u.id ? 'hl' : ''}"><td><span class="row-c">${avatar(u.avatar, 34)}<b>${esc(u.name)}${me ? ' (você)' : ''}</b></span></td>
            <td class="brown">${esc(u.email)}</td><td class="brown">${fmtDateTime(u.created_at)}</td><td class="brown">${u.last_seen_at ? fmtDateTime(u.last_seen_at) : '—'}</td>
            <td><b class="red">${u.xp}</b></td>
            <td><span class="vchip ${u.is_admin ? 'redc' : 'lockc'}">${u.is_admin ? 'Administrador' : 'Aluno'}</span>${u.must_change_pin ? ' <span class="vchip noc">PIN provisório</span>' : ''}</td>
            <td>${ask === u.id ? `<span class="row-c"><small><b>${u.is_admin ? 'Tirar o acesso de admin?' : 'Dar acesso de admin?'}</b></small>
                <button class="btn small outline" data-cancel="1">Cancelar</button><button class="btn small" data-confirm="${u.id}">Confirmar</button></span>`
              : `<span class="row-c"><button class="btn small outline" data-reset="${u.id}">Resetar PIN</button>
                ${me ? '' : `<button class="btn small ${u.is_admin ? 'outline danger-t' : ''}" data-ask="${u.id}">${u.is_admin ? 'Remover admin' : 'Tornar admin'}</button>`}</span>`}</td></tr>`;
        }).join('')}</tbody></table></div></section>
      <p class="small brown">Administradores criam e editam aulas, veem as respostas de todos, resetam PINs e promovem outras pessoas. Eles também jogam normalmente pelo botão "Participar como aluno".</p>`);
    const b = document.getElementById('busca');
    if (b && document.activeElement !== b && q) { b.focus(); b.setSelectionRange(q.length, q.length); }
  }

  app.oninput = (ev) => { if (ev.target.id === 'busca') { q = ev.target.value; draw(); const b = document.getElementById('busca'); b.focus(); b.setSelectionRange(q.length, q.length); } };
  app.onclick = async (ev) => {
    const t = ev.target.closest('button'); if (!t) return;
    const ds = t.dataset;
    try {
      if (ds.ask) ask = ds.ask;
      else if (ds.cancel) ask = null;
      else if (ds.confirm) {
        const u = d.users.find((x) => x.id === ds.confirm);
        await rpc('app_admin_set_admin', { p_user: u.id, p_value: !u.is_admin });
        toast(u.is_admin ? 'Acesso de admin removido' : `${u.name} agora é administrador`);
        ask = null; d = await rpc('app_admin_users');
      } else if (ds.reset) {
        const u = d.users.find((x) => x.id === ds.reset);
        const r = await rpc('app_admin_reset_pin', { p_user: u.id });
        reset = { name: u.name.split(' ')[0], pin: r.pin }; d = await rpc('app_admin_users');
      } else if (ds.close) reset = null;
      else if (ds.copypin) {
        const txt = `Oi, ${reset.name}! Seu PIN provisório do app da Escola Bíblica é ${reset.pin} (vale por 24h).\nEntre com seu e-mail e esse PIN em ${location.origin} e crie um PIN novo.`;
        try { await navigator.clipboard.writeText(txt); toast('Mensagem copiada!'); } catch { prompt('Copie a mensagem:', txt); }
        return;
      } else if (ds.rank) {
        await rpc('app_admin_save_rules', { p_rules: { admins_in_ranking: !d.rules.admins_in_ranking }, p_summary: `Admins no ranking: ${d.rules.admins_in_ranking ? 'não' : 'sim'}` });
        d = await rpc('app_admin_users');
      } else return;
      draw();
    } catch (e) { toast(e.message, 'err'); }
  };
  draw();
}

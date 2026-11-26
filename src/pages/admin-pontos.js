import { rpc } from '../api.js';
import { adminShell, esc, fmtDateTime, toast } from '../ui.js';

const META = {
  cad: ['Criar cadastro', 'Uma vez só, no primeiro acesso', 'XP', 5],
  pre: ['Pré-aula: por resposta', 'Vale mesmo se errar (é diagnóstico)', 'XP', 5],
  pos: ['Pós-aula: por acerto', 'Só conta resposta certa dentro do tempo', 'XP', 5],
  sem: ['Semana completa', 'Fez o pré e o pós da mesma aula', 'XP', 5],
  ver: ['Treino de versículo: por acerto', 'Cada versículo vale uma vez por dia', 'XP', 1],
  lim: ['Versículos no treino do dia', 'Quantos o app oferece por dia', 'por dia', 1],
  mem: ['Dias para memorizar', 'Acertos em dias diferentes para ganhar a ★', 'dias', 1],
  wps: ['Velocidade de leitura', 'Usada para calcular o tempo de cada pergunta', 'pal./s', 1],
  extra: ['Tempo extra para responder', 'Somado ao tempo de leitura', 'seg', 1],
};
const GROUPS = [['XP POR ATIVIDADE', ['cad', 'pre', 'pos', 'sem']], ['VERSÍCULOS', ['ver', 'lim', 'mem']], ['CRONÔMETRO', ['wps', 'extra']]];

export async function render(app) {
  let d = await rpc('app_admin_rules');
  let base = JSON.parse(JSON.stringify(d.rules)), v = JSON.parse(JSON.stringify(d.rules)), confirming = false;

  const changes = () => {
    const out = Object.keys(META).filter((k) => v[k] !== base[k]).map((k) => `${META[k][0]}: ${base[k]} → ${v[k]}`);
    v.levels.forEach((l, i) => { if (l[1] !== base.levels[i][1]) out.push(`${l[0]}: ${base.levels[i][1]} → ${l[1]} XP`); });
    return out;
  };
  const row = (label, help, unit, val, old, key) => `<div class="rule-row"><div class="grow stack-xs"><b>${label}</b><small class="brown">${help}</small></div>
    <div class="row-c">${val !== old ? `<small class="old">${old}</small>` : ''}
      <button class="step" data-dec="${key}" aria-label="Diminuir ${label}">−</button><span class="val${val !== old ? ' changed' : ''}">${val}</span>
      <button class="step" data-inc="${key}" aria-label="Aumentar ${label}">+</button><small class="unit">${unit}</small></div></div>`;

  function draw() {
    const ch = changes();
    const maxAula = v.pre * 5 + v.pos * 5 + v.sem, maxVers = v.ver * v.lim * 7, maxSem = maxAula + maxVers;
    const top = v.levels[v.levels.length - 1];
    app.innerHTML = adminShell('pontos', `
      <div class="between wrap-gap"><div><div class="kicker">PONTUAÇÃO</div><h1 class="h1">Regras de XP e níveis</h1>
        <p class="small brown">Valem para a série inteira. Cada aula pode ter um bônus no editor da aula.</p></div>
        <div class="row-c"><button class="btn outline" data-undo="1">Desfazer mudanças</button>
        <button class="btn" data-ask="1" ${ch.length ? '' : 'disabled'}>Salvar novas regras</button></div></div>
      ${confirming ? `<div class="dark-card pop row-c wrap-gap"><div class="grow stack-xs"><b class="gold-t">CONFIRMAR ${ch.length} MUDANÇA(S)</b>
          <span>As novas regras valem <b>a partir de agora</b>. Todo XP já ganho continua igual, e o ranking não é recalculado para trás.</span></div>
          <button class="btn outline-gold" data-cancel="1">Voltar</button><button class="btn gold" data-save="1">Salvar e aplicar</button></div>` : ''}
      <div class="grid2">
        <div class="col">
          ${GROUPS.map(([t, keys]) => `<section class="card"><span class="kicker">${t}</span>${keys.map((k) => row(META[k][0], META[k][1], META[k][2], v[k], base[k], k)).join('')}</section>`).join('')}
          <section class="card"><span class="kicker">NÍVEIS (XP TOTAL)</span>${v.levels.map((l, i) => i === 0 ? '' : row(esc(l[0]), `Nível ${i + 1}`, 'XP', l[1], base.levels[i][1], 'lv' + i)).join('')}</section>
        </div>
        <aside class="col side-col">
          <section class="red-card stack-s"><span class="kicker gold-t">SIMULAÇÃO</span>
            <div class="between"><span>Máximo por aula (5+5 perguntas)</span><b>${maxAula} XP</b></div>
            <div class="between"><span>Versículos por semana</span><b>${maxVers} XP</b></div>
            <div class="between big-xp"><span>Máximo na semana</span><b>${maxSem} XP</b></div>
            <small>Para chegar a ${esc(top[0])}, um jovem que faz tudo precisa de ${Math.ceil(top[1] / Math.max(1, maxSem))} semanas.</small></section>
          <section class="card stack-s"><span class="kicker">HISTÓRICO DE MUDANÇAS</span>
            ${d.log.map((l) => `<div class="log"><small class="brown">${fmtDateTime(l.when)} · ${esc(l.who || '')}</small><span>${esc(l.summary)}</span></div>`).join('') || '<small class="brown">Nenhuma mudança ainda: valem as regras iniciais.</small>'}</section>
        </aside>
      </div>`);
  }

  app.onclick = async (ev) => {
    const t = ev.target.closest('button'); if (!t) return;
    const ds = t.dataset;
    const bump = (k, dir) => {
      if (k.startsWith('lv')) { const i = Number(k.slice(2)); v.levels[i][1] = Math.max(0, v.levels[i][1] + 50 * dir); }
      else v[k] = Math.max(k === 'wps' || k === 'lim' || k === 'mem' ? 1 : 0, v[k] + META[k][3] * dir);
    };
    if (ds.inc) bump(ds.inc, 1);
    else if (ds.dec) bump(ds.dec, -1);
    else if (ds.undo) { v = JSON.parse(JSON.stringify(base)); confirming = false; }
    else if (ds.ask) confirming = true;
    else if (ds.cancel) confirming = false;
    else if (ds.save) {
      try {
        d = await rpc('app_admin_save_rules', { p_rules: v, p_summary: changes().join(' · ') });
        base = JSON.parse(JSON.stringify(d.rules)); v = JSON.parse(JSON.stringify(d.rules)); confirming = false;
        toast('Regras salvas. Valem a partir das próximas respostas.');
      } catch (e) { toast(e.message, 'err'); }
    } else return;
    draw();
  };
  draw();
}

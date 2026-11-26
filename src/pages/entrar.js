import { rpc, session } from '../api.js';
import { STAR, esc, avatar } from '../ui.js';
import { AVATARS, AVATAR_KEYS } from '../avatars.js';

export async function render(app) {
  if (session.token && !session.user) {
    try { session.user = await rpc('app_me'); } catch {}
  }
  if (session.user && !session.user.must_change_pin) { location.hash = '#/inicio'; return; }
  const st = { mode: session.user?.must_change_pin ? 'new' : 'cad', av: 'pastor', more: false, forgot: false, busy: false, err: '' };

  const field = (id, label, type = 'text', ph = '', extra = '') =>
    `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${type}" placeholder="${ph}" ${extra}></div>`;
  const pinAttrs = 'inputmode="numeric" maxlength="4" pattern="\\d{4}" autocomplete="off" class="pin"';

  function draw() {
    const keys = st.more ? AVATAR_KEYS : AVATAR_KEYS.slice(0, 5);
    const tabs = st.mode === 'new' ? '' : `<div class="seg"><button type="button" data-mode="cad" class="${st.mode === 'cad' ? 'on' : ''}">Criar cadastro</button><button type="button" data-mode="ent" class="${st.mode !== 'cad' ? 'on' : ''}">Já tenho cadastro</button></div>`;
    let form = '';
    if (st.mode === 'cad') form = `
      <form id="f" class="stack" novalidate>
        <div><div class="kicker">MISSÃO 1 · CRIE SEU PERFIL</div><h1 class="h1">Bora começar a jornada?</h1>
        <p class="muted">Ganhe <b class="red">+20 XP</b> só por criar seu cadastro.</p></div>
        ${field('nome', 'NOME', 'text', 'Como te chamam no grupo', 'autocomplete="name"')}
        ${field('email', 'E-MAIL (SEU LOGIN)', 'email', 'seuemail@gmail.com', 'autocomplete="email"')}
        <div class="row2">${field('pin', 'CRIE UM PIN (4 NÚMEROS)', 'password', '••••', pinAttrs)}${field('pin2', 'REPITA O PIN', 'password', '••••', pinAttrs)}</div>
        <div class="stack-s"><span class="label">ESCOLHA SEU PERSONAGEM</span><b>${esc(AVATARS[st.av].name)}</b>
          <div class="avatars">${keys.map((k) => `<button type="button" class="av-pick${st.av === k ? ' on' : ''}" data-av="${k}" aria-label="${AVATARS[k].name}">${avatar(k, 52)}</button>`).join('')}
          <button type="button" class="av-more" data-more="1" aria-label="${st.more ? 'Mostrar menos' : 'Mostrar mais 5 personagens'}">${st.more ? '−' : '+5'}</button></div></div>
        ${st.err ? `<div class="alert">${esc(st.err)}</div>` : ''}
        <button class="btn big" ${st.busy ? 'disabled' : ''}>Começar jornada <span class="chip gold">+20 XP</span></button>
      </form>`;
    if (st.mode === 'ent') form = `
      <form id="f" class="stack" novalidate>
        <h1 class="h1">Que bom te ver de volta!</h1>
        ${field('email', 'E-MAIL', 'email', 'seuemail@gmail.com', 'autocomplete="email"')}
        ${field('pin', 'PIN', 'password', '••••', pinAttrs)}
        ${st.err ? `<div class="alert">${esc(st.err)}</div>` : ''}
        <button class="btn big" ${st.busy ? 'disabled' : ''}>Entrar</button>
        <button type="button" class="link" data-forgot="1">Esqueci meu PIN</button>
        ${st.forgot ? `<div class="dark-card stack-s"><b class="gold-t">Sem problema!</b><span>Fale com um líder da escola bíblica. Ele gera um <b>PIN provisório</b> para você. Entre com seu e-mail e esse PIN, e o app pede para você criar um PIN novo.</span></div>` : ''}
      </form>`;
    if (st.mode === 'new') form = `
      <form id="f" class="stack" novalidate>
        <div class="note">Você entrou com um <b>PIN provisório</b>. Crie agora o seu PIN pessoal para continuar.</div>
        <h1 class="h1">Crie seu novo PIN</h1>
        ${field('pin', 'NOVO PIN (4 NÚMEROS)', 'password', '••••', pinAttrs)}
        ${field('pin2', 'REPITA O NOVO PIN', 'password', '••••', pinAttrs)}
        ${st.err ? `<div class="alert">${esc(st.err)}</div>` : ''}
        <button class="btn big" ${st.busy ? 'disabled' : ''}>Salvar e entrar</button>
      </form>`;
    const keep = {}; app.querySelectorAll('input').forEach((i) => { keep[i.id] = i.value; });
    app.innerHTML = `<div class="login">
      <section class="login-hero" style="background-image:url(/img/hero.jpg)"><div class="login-hero-in">
        <div class="brand"><svg width="28" height="22" viewBox="0 0 28 22" fill="none" stroke="#f6e6c6" stroke-width="1.8" aria-hidden="true"><path d="M14 4C10 1 5 1 1 2v17c4-1 9-1 13 2 4-3 9-3 13-2V2c-4-1-9-1-13 2zM14 4v17"/></svg><span><small style="color:#f6e6c6;font-size:11px;line-height:1.4">ESCOLA BÍBLICA<br>DE JOVENS</small></span></div>
        <div class="hero-title">${STAR(54, '#e0b04a', 'glow floaty')}<div class="advento">ADVENTO</div>
          <div class="script">Um nascimento que mudou tudo</div><div class="ref">ISAÍAS 9:6 · NOV — DEZ 2026</div></div>
        <div class="small center">AD Templo Central de Itaitinga</div>
      </div></section>
      <section class="login-form"><div class="login-box">${tabs}${form}</div></section>
    </div>`;
    Object.entries(keep).forEach(([id, v]) => { const i = document.getElementById(id); if (i) i.value = v; });
  }

  app.onclick = (ev) => {
    const t = ev.target.closest('[data-mode],[data-av],[data-more],[data-forgot]');
    if (!t) return;
    if (t.dataset.mode) { st.mode = t.dataset.mode; st.err = ''; st.forgot = false; }
    if (t.dataset.av) st.av = t.dataset.av;
    if (t.dataset.more) st.more = !st.more;
    if (t.dataset.forgot) st.forgot = true;
    draw();
  };

  app.onsubmit = async (ev) => {
    ev.preventDefault();
    const v = (id) => (document.getElementById(id)?.value || '').trim();
    st.err = '';
    try {
      if (st.mode !== 'ent' && v('pin') !== v('pin2')) throw new Error('Os dois PINs não são iguais.');
      if (!/^\d{4}$/.test(v('pin'))) throw new Error('O PIN precisa ter 4 números.');
      st.busy = true; draw();
      if (st.mode === 'cad') {
        const r = await rpc('app_register', { p_name: v('nome'), p_email: v('email'), p_pin: v('pin'), p_avatar: st.av }, false);
        session.set(r.token); session.user = r.user;
      } else if (st.mode === 'ent') {
        const r = await rpc('app_login', { p_email: v('email'), p_pin: v('pin') }, false);
        session.set(r.token); session.user = r.user;
        if (r.user.must_change_pin) { st.mode = 'new'; st.busy = false; draw(); return; }
      } else {
        session.user = await rpc('app_change_pin', { p_pin: v('pin') });
      }
      location.hash = '#/inicio';
    } catch (e) {
      st.err = e.message; st.busy = false; draw();
    }
  };
  draw();
}

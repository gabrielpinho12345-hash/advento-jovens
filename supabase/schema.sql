-- =====================================================================
-- Advento Jovens · banco de dados (Supabase / Postgres)
-- Todo acesso do app passa por funções (RPC). As tabelas ficam fechadas
-- (RLS ligado e nenhuma policy), então a chave pública não lê nada direto.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tabelas ----------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  pin_hash text not null,
  avatar text not null default 'pastor',
  is_admin boolean not null default false,
  must_change_pin boolean not null default false,
  temp_pin_expires timestamptz,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table if not exists public.sessions (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days'
);

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  rules jsonb not null
);

create table if not exists public.settings_log (
  id bigserial primary key,
  changed_at timestamptz not null default now(),
  changed_by uuid references public.users(id) on delete set null,
  summary text not null,
  rules jsonb not null
);

create table if not exists public.lessons (
  id serial primary key,
  series text not null default 'Advento — Um nascimento que mudou tudo',
  number int not null,
  title text not null,
  texts text,
  central_truth text,
  lesson_at timestamptz,
  cover text,
  status text not null default 'draft' check (status in ('draft','published')),
  pre_opens timestamptz,
  pre_closes timestamptz,
  pos_released boolean not null default false,
  pos_auto boolean not null default true,
  bonus numeric not null default 1,
  verses jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id serial primary key,
  lesson_id int not null references public.lessons(id) on delete cascade,
  kind text not null check (kind in ('pre','pos')),
  position int not null default 0,
  text text not null,
  options jsonb not null,
  correct int not null default 0,
  explanation text,
  time_seconds int
);

create table if not exists public.question_views (
  user_id uuid not null references public.users(id) on delete cascade,
  question_id int not null references public.questions(id) on delete cascade,
  served_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table if not exists public.answers (
  id bigserial primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  question_id int not null references public.questions(id) on delete cascade,
  lesson_id int not null references public.lessons(id) on delete cascade,
  kind text not null,
  chosen int,            -- null = tempo esgotado; -1 = "ainda não sei"
  is_correct boolean not null default false,
  answered_at timestamptz not null default now(),
  unique (user_id, question_id)
);

create table if not exists public.xp_events (
  id bigserial primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  amount int not null,
  reason text not null,
  ref text,
  lesson_id int references public.lessons(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists xp_events_ref_uniq on public.xp_events(user_id, ref) where ref is not null;

create table if not exists public.verse_progress (
  user_id uuid not null references public.users(id) on delete cascade,
  lesson_id int not null references public.lessons(id) on delete cascade,
  verse_idx int not null,
  correct_days int not null default 0,
  last_correct_date date,
  primary key (user_id, lesson_id, verse_idx)
);

alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.settings enable row level security;
alter table public.settings_log enable row level security;
alter table public.lessons enable row level security;
alter table public.questions enable row level security;
alter table public.question_views enable row level security;
alter table public.answers enable row level security;
alter table public.xp_events enable row level security;
alter table public.verse_progress enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

insert into public.settings (id, rules) values (1, '{
  "cad": 20, "pre": 10, "pos": 20, "sem": 30, "ver": 5, "lim": 3, "mem": 3,
  "wps": 3, "extra": 10, "admins_in_ranking": true,
  "levels": [["Pastor",0],["Peregrino",150],["Sábio",300],["Arauto",500],["Profeta",800]]
}'::jsonb) on conflict (id) do nothing;

-- ---------- Funções auxiliares (internas) ----------
create or replace function public._rules() returns jsonb
language sql stable security definer set search_path = public as $$
  select rules from public.settings where id = 1
$$;

create or replace function public._today() returns date
language sql stable as $$ select (now() at time zone 'America/Fortaleza')::date $$;

create or replace function public._week_start() returns timestamptz
language sql stable as $$
  -- semana da escola bíblica: de quinta 00h até quarta (dia da aula)
  select ((public._today() - ((extract(dow from public._today())::int + 3) % 7))::timestamp
          at time zone 'America/Fortaleza')
$$;

create or replace function public._auth(p_token text) returns public.users
language plpgsql security definer set search_path = public as $$
declare u public.users;
begin
  select usr.* into u from public.sessions s join public.users usr on usr.id = s.user_id
   where s.token::text = p_token and s.expires_at > now();
  if not found then raise exception 'NAO_AUTENTICADO'; end if;
  update public.users set last_seen_at = now() where id = u.id;
  return u;
end $$;

create or replace function public._admin(p_token text) returns public.users
language plpgsql security definer set search_path = public as $$
declare u public.users;
begin
  u := public._auth(p_token);
  if not u.is_admin then raise exception 'SEM_PERMISSAO'; end if;
  return u;
end $$;

create or replace function public._q_time(p_text text, p_options jsonb, p_override int) returns int
language plpgsql stable security definer set search_path = public as $$
declare r jsonb := public._rules(); w int; t text;
begin
  if p_override is not null and p_override > 0 then return p_override; end if;
  t := p_text || ' ' || coalesce((select string_agg(x, ' ') from jsonb_array_elements_text(p_options) x), '');
  w := coalesce(array_length(regexp_split_to_array(trim(t), '\s+'), 1), 0);
  return ceil(w::numeric / greatest((r->>'wps')::numeric, 1))::int + (r->>'extra')::int;
end $$;

create or replace function public._xp(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::int from public.xp_events where user_id = p_user
$$;

create or replace function public._level(p_xp int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lv jsonb := public._rules()->'levels'; i int; cur int := 0;
begin
  for i in 0 .. jsonb_array_length(lv) - 1 loop
    if p_xp >= (lv->i->>1)::int then cur := i; end if;
  end loop;
  return jsonb_build_object(
    'idx', cur + 1, 'name', lv->cur->>0, 'base', (lv->cur->>1)::int,
    'next_name', case when cur + 1 < jsonb_array_length(lv) then lv->(cur+1)->>0 end,
    'next_xp', case when cur + 1 < jsonb_array_length(lv) then (lv->(cur+1)->>1)::int end);
end $$;

create or replace function public._pre_open(l public.lessons) returns boolean
language sql stable as $$
  select l.status = 'published'
     and (l.pre_opens is null or now() >= l.pre_opens)
     and (l.pre_closes is null or now() <= l.pre_closes)
$$;

create or replace function public._pos_open(l public.lessons) returns boolean
language sql stable as $$
  select l.status = 'published'
     and (l.pos_released or (l.pos_auto and l.lesson_at is not null and now() >= l.lesson_at + interval '90 minutes'))
$$;

create or replace function public._user_json(u public.users) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare x int := public._xp(u.id);
begin
  return jsonb_build_object('id', u.id, 'name', u.name, 'email', u.email, 'avatar', u.avatar,
    'is_admin', u.is_admin, 'must_change_pin', u.must_change_pin, 'xp', x, 'level', public._level(x));
end $$;

create or replace function public._award(p_user uuid, p_amount int, p_reason text, p_ref text, p_lesson int)
returns int language plpgsql security definer set search_path = public as $$
begin
  if p_amount <= 0 then return 0; end if;
  insert into public.xp_events(user_id, amount, reason, ref, lesson_id)
  values (p_user, p_amount, p_reason, p_ref, p_lesson)
  on conflict (user_id, ref) where ref is not null do nothing;
  if found then return p_amount; end if;
  return 0;
end $$;

-- ---------- Conta ----------
create or replace function public.app_register(p_name text, p_email text, p_pin text, p_avatar text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare u public.users; tok uuid; first_admin boolean;
begin
  p_email := lower(trim(p_email));
  if coalesce(trim(p_name), '') = '' then raise exception 'NOME_OBRIGATORIO'; end if;
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;
  if p_pin !~ '^\d{4}$' then raise exception 'PIN_INVALIDO'; end if;
  if exists (select 1 from public.users where email = p_email) then raise exception 'EMAIL_JA_CADASTRADO'; end if;
  first_admin := not exists (select 1 from public.users where is_admin);
  insert into public.users(name, email, pin_hash, avatar, is_admin)
  values (trim(p_name), p_email, crypt(p_pin, gen_salt('bf')), coalesce(p_avatar, 'pastor'), first_admin)
  returning * into u;
  perform public._award(u.id, (public._rules()->>'cad')::int, 'Cadastro', 'cad', null);
  insert into public.sessions(user_id) values (u.id) returning token into tok;
  return jsonb_build_object('token', tok, 'user', public._user_json(u));
end $$;

create or replace function public.app_login(p_email text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare u public.users; tok uuid;
begin
  select * into u from public.users where email = lower(trim(p_email));
  if not found then return jsonb_build_object('error', 'LOGIN_INVALIDO'); end if;
  if u.locked_until is not null and u.locked_until > now() then return jsonb_build_object('error', 'BLOQUEADO'); end if;
  if u.pin_hash <> crypt(p_pin, u.pin_hash) then
    update public.users set failed_attempts = failed_attempts + 1,
      locked_until = case when failed_attempts + 1 >= 5 then now() + interval '10 minutes' end
     where id = u.id;
    return jsonb_build_object('error', 'LOGIN_INVALIDO');
  end if;
  if u.must_change_pin and u.temp_pin_expires is not null and u.temp_pin_expires < now() then
    return jsonb_build_object('error', 'PIN_EXPIRADO');
  end if;
  update public.users set failed_attempts = 0, locked_until = null, last_seen_at = now() where id = u.id;
  insert into public.sessions(user_id) values (u.id) returning token into tok;
  return jsonb_build_object('token', tok, 'user', public._user_json(u));
end $$;

create or replace function public.app_change_pin(p_token text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare u public.users;
begin
  u := public._auth(p_token);
  if p_pin !~ '^\d{4}$' then raise exception 'PIN_INVALIDO'; end if;
  update public.users set pin_hash = crypt(p_pin, gen_salt('bf')), must_change_pin = false, temp_pin_expires = null
   where id = u.id returning * into u;
  return public._user_json(u);
end $$;

create or replace function public.app_logout(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from public.sessions where token::text = p_token
$$;

create or replace function public.app_me(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin return public._user_json(public._auth(p_token)); end $$;

create or replace function public.app_set_avatar(p_token text, p_avatar text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users;
begin
  u := public._auth(p_token);
  update public.users set avatar = p_avatar where id = u.id returning * into u;
  return public._user_json(u);
end $$;

-- ---------- Ranking ----------
create or replace function public._ranking(p_since timestamptz) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(r order by r.xp desc, r.name), '[]'::jsonb) from (
    select u.id, u.name, u.avatar, u.is_admin,
           coalesce(sum(e.amount) filter (where p_since is null or e.created_at >= p_since), 0)::int as xp,
           public._xp(u.id) as total
      from public.users u left join public.xp_events e on e.user_id = u.id
     where (not u.is_admin) or coalesce((public._rules()->>'admins_in_ranking')::boolean, true)
     group by u.id
  ) r
$$;

create or replace function public.app_ranking(p_token text, p_scope text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users; lst jsonb; res jsonb := '[]'::jsonb; i int;
begin
  u := public._auth(p_token);
  lst := public._ranking(case when p_scope = 'week' then public._week_start() end);
  for i in 0 .. jsonb_array_length(lst) - 1 loop
    res := res || jsonb_build_array((lst->i) || jsonb_build_object('pos', i + 1, 'me', (lst->i->>'id') = u.id::text,
      'level', public._level((lst->i->>'total')::int)->>'name'));
  end loop;
  return res;
end $$;

-- ---------- Início ----------
create or replace function public.app_home(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users; lessons jsonb; rk jsonb; my_pos int; weeks int; acc numeric; vweek jsonb;
begin
  u := public._auth(p_token);
  select coalesce(jsonb_agg(x order by x.number), '[]'::jsonb) into lessons from (
    select l.id, l.number, l.title, l.texts, l.lesson_at, l.cover,
      public._pre_open(l) as pre_open, public._pos_open(l) as pos_open,
      (select count(*) from public.questions q where q.lesson_id = l.id and q.kind = 'pre') as pre_total,
      (select count(*) from public.questions q where q.lesson_id = l.id and q.kind = 'pos') as pos_total,
      (select count(*) from public.answers a where a.lesson_id = l.id and a.user_id = u.id and a.kind = 'pre') as pre_done,
      (select count(*) from public.answers a where a.lesson_id = l.id and a.user_id = u.id and a.kind = 'pos') as pos_done,
      (select count(*) from public.answers a where a.lesson_id = l.id and a.user_id = u.id and a.kind = 'pos' and a.is_correct) as pos_correct,
      (select coalesce(sum(amount), 0) from public.xp_events e where e.lesson_id = l.id and e.user_id = u.id) as xp,
      l.bonus
    from public.lessons l where l.status = 'published'
  ) x;
  rk := public._ranking(null);
  select i::int into my_pos from jsonb_array_elements(rk) with ordinality t(v, i) where v->>'id' = u.id::text;
  select count(*) into weeks from public.xp_events where user_id = u.id and reason = 'Semana completa';
  select case when count(*) = 0 then null else round(100.0 * count(*) filter (where is_correct) / count(*)) end
    into acc from public.answers where user_id = u.id and kind = 'pos';
  select jsonb_build_object('ref', l.verses->0->>'ref', 'text', l.verses->0->>'text') into vweek
    from public.lessons l where public._pos_open(l) and jsonb_array_length(l.verses) > 0
   order by l.number desc limit 1;
  return jsonb_build_object('user', public._user_json(u), 'rank', my_pos, 'weeks', weeks, 'accuracy', acc,
    'lessons', lessons, 'top_week', (select coalesce(jsonb_agg(v), '[]'::jsonb) from
      (select v from jsonb_array_elements(public._ranking(public._week_start())) v limit 3) t),
    'verse', vweek, 'rules', public._rules());
end $$;

-- ---------- Quiz (pré e pós) ----------
create or replace function public.app_next_question(p_token text, p_lesson int, p_kind text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users; l public.lessons; q public.questions; served timestamptz; t int; remaining int;
        total int; idx int;
begin
  u := public._auth(p_token);
  select * into l from public.lessons where id = p_lesson;
  if not found then raise exception 'AULA_NAO_ENCONTRADA'; end if;
  if p_kind = 'pre' and not public._pre_open(l) then raise exception 'PRE_FECHADO'; end if;
  if p_kind = 'pos' and not public._pos_open(l) then raise exception 'POS_FECHADO'; end if;
  select count(*) into total from public.questions where lesson_id = l.id and kind = p_kind;
  loop
    select qq.* into q from public.questions qq
     where qq.lesson_id = l.id and qq.kind = p_kind
       and not exists (select 1 from public.answers a where a.user_id = u.id and a.question_id = qq.id)
     order by qq.position, qq.id limit 1;
    if not found then
      return jsonb_build_object('done', true, 'total', total);
    end if;
    insert into public.question_views(user_id, question_id) values (u.id, q.id) on conflict do nothing;
    select served_at into served from public.question_views where user_id = u.id and question_id = q.id;
    t := public._q_time(q.text, q.options, q.time_seconds);
    remaining := t - floor(extract(epoch from now() - served))::int;
    if remaining > 0 then exit; end if;
    -- tempo já esgotado (saiu do app, por exemplo): conta como sem resposta
    insert into public.answers(user_id, question_id, lesson_id, kind, chosen, is_correct)
    values (u.id, q.id, l.id, p_kind, null, false) on conflict do nothing;
  end loop;
  select count(*) + 1 into idx from public.answers where user_id = u.id and lesson_id = l.id and kind = p_kind;
  return jsonb_build_object('done', false, 'index', idx, 'total', total,
    'lesson', jsonb_build_object('id', l.id, 'number', l.number, 'title', l.title, 'cover', l.cover),
    'question', jsonb_build_object('id', q.id, 'text', q.text, 'options', q.options, 'time', t, 'remaining', remaining));
end $$;

create or replace function public.app_answer(p_token text, p_question int, p_choice int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users; q public.questions; l public.lessons; served timestamptz; t int; timeout boolean;
        ok boolean; gained int := 0; r jsonb := public._rules(); n_pre int; n_pos int; a_pre int; a_pos int;
begin
  u := public._auth(p_token);
  select * into q from public.questions where id = p_question;
  if not found then raise exception 'PERGUNTA_NAO_ENCONTRADA'; end if;
  select * into l from public.lessons where id = q.lesson_id;
  if exists (select 1 from public.answers where user_id = u.id and question_id = q.id) then
    return jsonb_build_object('already', true);
  end if;
  select served_at into served from public.question_views where user_id = u.id and question_id = q.id;
  if not found then raise exception 'PERGUNTA_NAO_INICIADA'; end if;
  t := public._q_time(q.text, q.options, q.time_seconds);
  timeout := extract(epoch from now() - served) > t + 3 or p_choice is null;
  ok := (not timeout) and p_choice = q.correct;
  insert into public.answers(user_id, question_id, lesson_id, kind, chosen, is_correct)
  values (u.id, q.id, l.id, q.kind, case when timeout then null else p_choice end, ok);
  if not timeout then
    if q.kind = 'pre' then
      gained := public._award(u.id, round((r->>'pre')::int * l.bonus)::int, 'Pré-aula', 'q:' || q.id, l.id);
    elsif ok then
      gained := public._award(u.id, round((r->>'pos')::int * l.bonus)::int, 'Pós-aula', 'q:' || q.id, l.id);
    end if;
  end if;
  select count(*) filter (where kind = 'pre'), count(*) filter (where kind = 'pos') into n_pre, n_pos
    from public.questions where lesson_id = l.id;
  select count(*) filter (where kind = 'pre'), count(*) filter (where kind = 'pos') into a_pre, a_pos
    from public.answers where lesson_id = l.id and user_id = u.id;
  if n_pre > 0 and n_pos > 0 and a_pre >= n_pre and a_pos >= n_pos then
    gained := gained + public._award(u.id, round((r->>'sem')::int * l.bonus)::int, 'Semana completa', 'sem:' || l.id, l.id);
  end if;
  return jsonb_build_object('timeout', timeout, 'xp', gained);
end $$;

create or replace function public.app_results(p_token text, p_lesson int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users; l public.lessons; items jsonb; pre_ok int; pos_ok int; pos_total int; xp_total int; sem int;
begin
  u := public._auth(p_token);
  select * into l from public.lessons where id = p_lesson;
  if not found then raise exception 'AULA_NAO_ENCONTRADA'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('text', q.text, 'options', q.options, 'correct', q.correct,
           'explanation', q.explanation, 'chosen', a.chosen, 'is_correct', a.is_correct,
           'answered', a.id is not null) order by q.position, q.id), '[]'::jsonb)
    into items
    from public.questions q left join public.answers a on a.question_id = q.id and a.user_id = u.id
   where q.lesson_id = l.id and q.kind = 'pos';
  select count(*) filter (where kind = 'pre' and is_correct), count(*) filter (where kind = 'pos' and is_correct)
    into pre_ok, pos_ok from public.answers where user_id = u.id and lesson_id = l.id;
  select count(*) into pos_total from public.questions where lesson_id = l.id and kind = 'pos';
  select coalesce(sum(amount), 0) into xp_total from public.xp_events where user_id = u.id and lesson_id = l.id;
  select coalesce(sum(amount), 0) into sem from public.xp_events where user_id = u.id and ref = 'sem:' || l.id;
  return jsonb_build_object('lesson', jsonb_build_object('id', l.id, 'number', l.number, 'title', l.title, 'cover', l.cover),
    'items', items, 'pre_correct', pre_ok, 'pos_correct', pos_ok, 'pos_total', pos_total,
    'xp', xp_total, 'xp_sem', sem, 'verses', l.verses, 'user', public._user_json(u));
end $$;

-- ---------- Versículos ----------
create or replace function public.app_verses(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users; r jsonb := public._rules(); lst jsonb; done_today int;
begin
  u := public._auth(p_token);
  select coalesce(jsonb_agg(jsonb_build_object(
      'lesson_id', l.id, 'lesson_number', l.number, 'idx', v.i - 1, 'ref', v.e->>'ref', 'text', v.e->>'text',
      'unlocked', public._pos_open(l),
      'days', coalesce(p.correct_days, 0), 'memorized', coalesce(p.correct_days, 0) >= (r->>'mem')::int,
      'today', p.last_correct_date = public._today(), 'last', p.last_correct_date)
      order by l.number, v.i), '[]'::jsonb)
    into lst
    from public.lessons l
    cross join lateral jsonb_array_elements(l.verses) with ordinality v(e, i)
    left join public.verse_progress p on p.user_id = u.id and p.lesson_id = l.id and p.verse_idx = v.i - 1
   where l.status = 'published';
  select count(*) into done_today from public.xp_events
   where user_id = u.id and reason = 'Versículo' and (created_at at time zone 'America/Fortaleza')::date = public._today();
  return jsonb_build_object('verses', lst, 'done_today', done_today, 'limit', (r->>'lim')::int,
    'mem', (r->>'mem')::int, 'xp', (r->>'ver')::int, 'wps', (r->>'wps')::int, 'extra', (r->>'extra')::int);
end $$;

create or replace function public.app_verse_result(p_token text, p_lesson int, p_idx int, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users; r jsonb := public._rules(); done_today int; gained int := 0; p public.verse_progress;
begin
  u := public._auth(p_token);
  if not exists (select 1 from public.lessons l where l.id = p_lesson and public._pos_open(l)) then
    raise exception 'VERSICULO_BLOQUEADO';
  end if;
  select count(*) into done_today from public.xp_events
   where user_id = u.id and reason = 'Versículo' and (created_at at time zone 'America/Fortaleza')::date = public._today();
  if p_ok then
    insert into public.verse_progress(user_id, lesson_id, verse_idx) values (u.id, p_lesson, p_idx) on conflict do nothing;
    select * into p from public.verse_progress where user_id = u.id and lesson_id = p_lesson and verse_idx = p_idx;
    if p.last_correct_date is distinct from public._today() then
      update public.verse_progress set correct_days = correct_days + 1, last_correct_date = public._today()
       where user_id = u.id and lesson_id = p_lesson and verse_idx = p_idx returning * into p;
      if done_today < (r->>'lim')::int then
        gained := public._award(u.id, (r->>'ver')::int, 'Versículo',
          'v:' || p_lesson || ':' || p_idx || ':' || public._today(), p_lesson);
      end if;
    end if;
  end if;
  return jsonb_build_object('xp', gained, 'days', coalesce(p.correct_days, 0),
    'memorized', coalesce(p.correct_days, 0) >= (r->>'mem')::int);
end $$;

-- ---------- Admin ----------
create or replace function public.app_admin_lessons(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'number', l.number, 'title', l.title,
      'texts', l.texts, 'lesson_at', l.lesson_at, 'cover', l.cover, 'status', l.status,
      'pre_open', public._pre_open(l), 'pos_open', public._pos_open(l),
      'pre_opens', l.pre_opens, 'bonus', l.bonus,
      'n_pre', (select count(*) from public.questions q where q.lesson_id = l.id and q.kind = 'pre'),
      'n_pos', (select count(*) from public.questions q where q.lesson_id = l.id and q.kind = 'pos'))
      order by l.number), '[]'::jsonb) from public.lessons l);
end $$;

create or replace function public.app_admin_lesson(p_token text, p_id int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.lessons;
begin
  perform public._admin(p_token);
  select * into l from public.lessons where id = p_id;
  if not found then raise exception 'AULA_NAO_ENCONTRADA'; end if;
  return to_jsonb(l) || jsonb_build_object('questions', (select coalesce(jsonb_agg(to_jsonb(q) ||
      jsonb_build_object('auto_time', public._q_time(q.text, q.options, null)) order by q.kind, q.position, q.id), '[]'::jsonb)
      from public.questions q where q.lesson_id = l.id));
end $$;

create or replace function public.app_admin_save_lesson(p_token text, p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare lid int; q jsonb; keep int[] := '{}'; qid int; pos_pre int := 0; pos_pos int := 0; posn int;
begin
  perform public._admin(p_token);
  lid := nullif(p->>'id', '')::int;
  if lid is null then
    insert into public.lessons(number, title) values ((p->>'number')::int, p->>'title') returning id into lid;
  end if;
  update public.lessons set
    number = coalesce((p->>'number')::int, number), title = coalesce(p->>'title', title),
    texts = p->>'texts', central_truth = p->>'central_truth',
    lesson_at = nullif(p->>'lesson_at', '')::timestamptz, cover = p->>'cover',
    status = coalesce(p->>'status', status),
    pre_opens = nullif(p->>'pre_opens', '')::timestamptz, pre_closes = nullif(p->>'pre_closes', '')::timestamptz,
    pos_released = coalesce((p->>'pos_released')::boolean, pos_released),
    pos_auto = coalesce((p->>'pos_auto')::boolean, pos_auto),
    bonus = coalesce((p->>'bonus')::numeric, bonus),
    verses = coalesce(p->'verses', verses)
  where id = lid;
  for q in select * from jsonb_array_elements(coalesce(p->'questions', '[]'::jsonb)) loop
    if q->>'kind' = 'pre' then posn := pos_pre; pos_pre := pos_pre + 1; else posn := pos_pos; pos_pos := pos_pos + 1; end if;
    qid := nullif(q->>'id', '')::int;
    if qid is not null and exists (select 1 from public.questions where id = qid and lesson_id = lid) then
      update public.questions set kind = q->>'kind', position = posn, text = q->>'text', options = q->'options',
        correct = coalesce((q->>'correct')::int, 0), explanation = q->>'explanation',
        time_seconds = nullif(q->>'time_seconds', '')::int
       where id = qid;
    else
      insert into public.questions(lesson_id, kind, position, text, options, correct, explanation, time_seconds)
      values (lid, q->>'kind', posn, q->>'text', q->'options', coalesce((q->>'correct')::int, 0), q->>'explanation',
              nullif(q->>'time_seconds', '')::int)
      returning id into qid;
    end if;
    keep := keep || qid;
  end loop;
  if p ? 'questions' then
    delete from public.questions where lesson_id = lid and not (id = any(keep));
  end if;
  return public.app_admin_lesson(p_token, lid);
end $$;

create or replace function public.app_admin_delete_lesson(p_token text, p_id int)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  delete from public.lessons where id = p_id;
end $$;

create or replace function public.app_admin_overview(p_token text, p_lesson int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rws jsonb; qs jsonb; tot int; n_pre int; n_pos int; d_pre int; d_pos int; acc_pre numeric; acc_pos numeric;
begin
  perform public._admin(p_token);
  select count(*) into tot from public.users;
  select count(*) filter (where kind = 'pre'), count(*) filter (where kind = 'pos') into n_pre, n_pos
    from public.questions where lesson_id = p_lesson;
  select coalesce(jsonb_agg(x order by x.xp desc, x.name), '[]'::jsonb) into rws from (
    select u.id, u.name, u.avatar, u.is_admin,
      min(a.answered_at) filter (where a.kind = 'pre') as pre_at,
      count(a.id) filter (where a.kind = 'pre') as pre_done,
      count(a.id) filter (where a.kind = 'pre' and a.is_correct) as pre_ok,
      min(a.answered_at) filter (where a.kind = 'pos') as pos_at,
      count(a.id) filter (where a.kind = 'pos') as pos_done,
      count(a.id) filter (where a.kind = 'pos' and a.is_correct) as pos_ok,
      (select coalesce(sum(e.amount), 0) from public.xp_events e where e.user_id = u.id and e.lesson_id = p_lesson) as xp
    from public.users u left join public.answers a on a.user_id = u.id and a.lesson_id = p_lesson
    group by u.id) x;
  select count(*) filter (where (r->>'pre_done')::int >= greatest(n_pre, 1)),
         count(*) filter (where (r->>'pos_done')::int >= greatest(n_pos, 1))
    into d_pre, d_pos from jsonb_array_elements(rws) r;
  select round(100.0 * count(*) filter (where is_correct and kind = 'pre') / nullif(count(*) filter (where kind = 'pre'), 0)),
         round(100.0 * count(*) filter (where is_correct and kind = 'pos') / nullif(count(*) filter (where kind = 'pos'), 0))
    into acc_pre, acc_pos from public.answers where lesson_id = p_lesson;
  select coalesce(jsonb_agg(jsonb_build_object('text', q.text, 'kind', q.kind, 'position', q.position,
      'answers', (select count(*) from public.answers a where a.question_id = q.id),
      'pct', (select round(100.0 * count(*) filter (where is_correct) / nullif(count(*), 0)) from public.answers a where a.question_id = q.id))
      order by q.kind desc, q.position), '[]'::jsonb) into qs
    from public.questions q where q.lesson_id = p_lesson;
  return jsonb_build_object('total_users', tot, 'n_pre', n_pre, 'n_pos', n_pos, 'done_pre', d_pre, 'done_pos', d_pos,
    'acc_pre', acc_pre, 'acc_pos', acc_pos, 'rows', rws, 'questions', qs);
end $$;

create or replace function public.app_admin_users(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me public.users;
begin
  me := public._admin(p_token);
  return jsonb_build_object('me', me.id, 'rules', public._rules(), 'users', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', u.id, 'name', u.name, 'email', u.email, 'avatar', u.avatar, 'is_admin', u.is_admin,
      'created_at', u.created_at, 'last_seen_at', u.last_seen_at, 'xp', public._xp(u.id),
      'must_change_pin', u.must_change_pin) order by u.is_admin desc, u.name), '[]'::jsonb) from public.users u));
end $$;

create or replace function public.app_admin_reset_pin(p_token text, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare pin text := lpad((floor(random() * 10000))::int::text, 4, '0');
begin
  perform public._admin(p_token);
  update public.users set pin_hash = crypt(pin, gen_salt('bf')), must_change_pin = true,
    temp_pin_expires = now() + interval '24 hours', failed_attempts = 0, locked_until = null
   where id = p_user;
  delete from public.sessions where user_id = p_user;
  return jsonb_build_object('pin', pin);
end $$;

create or replace function public.app_admin_set_admin(p_token text, p_user uuid, p_value boolean)
returns void language plpgsql security definer set search_path = public as $$
declare me public.users;
begin
  me := public._admin(p_token);
  if me.id = p_user then raise exception 'NAO_PODE_ALTERAR_A_SI_MESMO'; end if;
  update public.users set is_admin = p_value where id = p_user;
end $$;

create or replace function public.app_admin_rules(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  return jsonb_build_object('rules', public._rules(), 'log', (select coalesce(jsonb_agg(jsonb_build_object(
    'when', s.changed_at, 'who', u.name, 'summary', s.summary) order by s.changed_at desc), '[]'::jsonb)
    from (select * from public.settings_log order by changed_at desc limit 20) s left join public.users u on u.id = s.changed_by));
end $$;

create or replace function public.app_admin_save_rules(p_token text, p_rules jsonb, p_summary text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me public.users;
begin
  me := public._admin(p_token);
  update public.settings set rules = rules || p_rules where id = 1;
  insert into public.settings_log(changed_by, summary, rules) values (me.id, coalesce(p_summary, 'Regras alteradas'), public._rules());
  return public.app_admin_rules(p_token);
end $$;

-- ---------- Permissões: só as funções app_* ficam visíveis para o site ----------
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.app_register(text, text, text, text), public.app_login(text, text), public.app_change_pin(text, text),
  public.app_logout(text), public.app_me(text), public.app_set_avatar(text, text), public.app_ranking(text, text),
  public.app_home(text), public.app_next_question(text, int, text), public.app_answer(text, int, int),
  public.app_results(text, int), public.app_verses(text), public.app_verse_result(text, int, int, boolean),
  public.app_admin_lessons(text), public.app_admin_lesson(text, int), public.app_admin_save_lesson(text, jsonb),
  public.app_admin_delete_lesson(text, int), public.app_admin_overview(text, int), public.app_admin_users(text),
  public.app_admin_reset_pin(text, uuid), public.app_admin_set_admin(text, uuid, boolean),
  public.app_admin_rules(text), public.app_admin_save_rules(text, jsonb, text)
to anon, authenticated;

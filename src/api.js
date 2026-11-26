import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });

const KEY = 'advento_token';
export const session = {
  get token() { try { return localStorage.getItem(KEY); } catch { return null; } },
  set(t) { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch {} },
  user: null,
};

const MSG = {
  NAO_AUTENTICADO: 'Sua sessão expirou. Entre de novo.',
  SEM_PERMISSAO: 'Só administradores podem fazer isso.',
  LOGIN_INVALIDO: 'E-mail ou PIN incorretos.',
  BLOQUEADO: 'Muitas tentativas erradas. Espere 10 minutos e tente de novo.',
  PIN_EXPIRADO: 'Esse PIN provisório expirou. Peça um novo a um líder.',
  PIN_INVALIDO: 'O PIN precisa ter 4 números.',
  EMAIL_INVALIDO: 'Confira o e-mail digitado.',
  EMAIL_JA_CADASTRADO: 'Esse e-mail já tem cadastro. Use "Já tenho cadastro".',
  NOME_OBRIGATORIO: 'Digite seu nome.',
  PRE_FECHADO: 'O pré-aula desta aula não está aberto agora.',
  POS_FECHADO: 'O pós-aula ainda não foi liberado.',
  VERSICULO_BLOQUEADO: 'Esse versículo ainda não foi liberado.',
  NAO_PODE_ALTERAR_A_SI_MESMO: 'Você não pode mudar o seu próprio acesso.',
};

export class ApiError extends Error {
  constructor(code) { super(MSG[code] || 'Algo deu errado. Tente de novo.'); this.code = code; }
}

export async function rpc(fn, params = {}, withToken = true) {
  const args = withToken ? { p_token: session.token, ...params } : params;
  const { data, error } = await sb.rpc(fn, args);
  if (error) {
    const code = Object.keys(MSG).find((k) => (error.message || '').includes(k)) || 'ERRO';
    if (code === 'NAO_AUTENTICADO') { session.set(null); session.user = null; location.hash = '#/entrar'; }
    throw new ApiError(code);
  }
  if (data && data.error) throw new ApiError(data.error);
  return data;
}

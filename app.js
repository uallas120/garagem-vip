import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const $ = (id) => document.getElementById(id);
// sem Supabase configurado, mostra a tela de demonstração
if (!SUPABASE_URL.startsWith('https://')) { location.replace('demo.html'); await new Promise(() => {}); }
const db = createClient(SUPABASE_URL, SUPABASE_KEY);
const form = $('entrar');
let novo = false;

const cartao = (texto) => {
  const d = document.createElement('div');
  d.className = 'card';
  d.textContent = texto; // textContent: nomes digitados por usuários nunca viram HTML
  return d;
};

async function mostrar(sessao) {
  form.hidden = !!sessao;
  $('app').hidden = !sessao;
  if (!sessao) return;
  const id = sessao.user.id;
  const [perfil, lavaJatos, lavagens] = await Promise.all([
    db.from('usuarios').select('nome').eq('id', id).single(),
    db.from('lava_jatos').select('nome, aberto, vagas, admin_id'),
    db.from('lavagens').select('id', { count: 'exact', head: true }).eq('cliente_id', id),
  ]);
  const erro = perfil.error || lavaJatos.error || lavagens.error;
  $('aviso').textContent = erro ? 'Não foi possível carregar. Tente de novo.' : '';
  if (erro) return;
  const meus = lavaJatos.data.filter((l) => l.admin_id === id);
  const situacao = (l) => `${l.nome}: ${l.aberto ? 'aberto' : 'fechado'}, ${l.vagas} vagas`;
  $('ola').textContent = `Olá, ${perfil.data.nome}${meus.length ? ' (administrador)' : ''}`;
  $('conteudo').replaceChildren(...(meus.length
    ? meus.map((l) => cartao(situacao(l)))
    : [cartao(`Lavagens registradas: ${lavagens.count}`), ...lavaJatos.data.map((l) => cartao(situacao(l)))]));
}

$('trocar').onclick = () => {
  novo = !novo;
  document.querySelectorAll('.novo').forEach((e) => { e.hidden = !novo; e.querySelector('input').required = novo; });
  $('enviar').textContent = novo ? 'Criar conta' : 'Entrar';
  $('trocar').textContent = novo ? 'Já tenho conta' : 'Criar conta';
};

form.onsubmit = async (e) => {
  e.preventDefault();
  const { nome, telefone, email, senha } = Object.fromEntries(new FormData(form));
  $('enviar').disabled = true;
  const { data, error } = novo
    ? await db.auth.signUp({ email, password: senha, options: { data: { nome, telefone } } })
    : await db.auth.signInWithPassword({ email, password: senha });
  $('enviar').disabled = false;
  $('aviso').textContent = error ? (novo ? 'Não foi possível criar a conta.' : 'E-mail ou senha incorretos.')
    : (novo && !data.session ? 'Confirme o cadastro pelo link enviado ao seu e-mail.' : '');
};

$('sair').onclick = () => db.auth.signOut();
db.auth.onAuthStateChange((_evento, sessao) => setTimeout(() => mostrar(sessao)));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

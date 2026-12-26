// shortcut: dados só neste aparelho (localStorage) e sem login; trocar pelo Supabase para uso real
const CHAVE = 'garagem-vip-v1';
const inicial = () => ({
  admin: false, aba: 'inicio', atual: 0, pedidos: [], lavagens: [],
  cliente: { nome: '', carro: '', placa: '' },
  lojas: ['Lava Jato do Centro', 'Lava Jato da Praça'].map((nome) => ({
    nome, endereco: 'Jequié - BA', pix: '', aberto: true, vagas: 2, busca: true, taxa: 10,
    servicos: [{ nome: 'Lavagem simples', preco: 30 }, { nome: 'Lavagem completa', preco: 50 }, { nome: 'Completa + cera', preco: 70 }],
  })),
});
let d;
try { d = JSON.parse(localStorage.getItem(CHAVE)); } catch {}
d ||= inicial();

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rs = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const quando = (s) => new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const loja = () => d.lojas[d.atual];
// lavagens desde o último desconto, só deste lava-jato
function selos(i) {
  let n = 0;
  for (const l of d.lavagens) if (l.loja === i) n = l.desconto ? 0 : n + 1;
  return n;
}
function registrar(i, servico, preco) {
  const desconto = selos(i) >= 5;
  d.lavagens.push({ loja: i, servico, desconto, valor: desconto ? preco / 2 : preco, data: Date.now() });
}

const card = (h) => `<div class="card">${h}</div>`;
const botao = (acao, texto, classe = '') => `<button class="${classe}" data-a="${acao}">${texto}</button>`;
const campo = (rotulo, nome, valor, extra = '') => `<label>${rotulo}<input name="${nome}" value="${esc(valor)}" ${extra}></label>`;
const situacao = (l) => `<span class="${l.aberto ? 'ok' : 'sub'}">● ${l.aberto ? 'Aberto' : 'Fechado'} • ${l.vagas} vagas livres</span>`;
const escolher = () => `<label>Lava-jato<select id="loja">${d.lojas.map((l, i) => `<option value="${i}" ${i === d.atual ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}</select></label>`;

function cartao() {
  const n = selos(d.atual);
  const bolas = [1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'f' : ''}">${i <= n ? '✓' : i}</i>`).join('');
  return card(`<h2>Cartão fidelidade</h2><div class="selos">${bolas}<i class="${n >= 5 ? 'd' : ''}">6ª</i></div>
    <div>${n >= 5 ? '<b class="ok">Sua próxima lavagem tem 50% de desconto!</b>' : `Faltam ${5 - n} para liberar 50% na 6ª`}</div>`);
}
function pedido(p) {
  const fotos = ['retirada', 'entrega'].filter((m) => p.fotos[m]);
  let acoes = '';
  if (d.admin && p.situacao === 'Pendente') acoes = botao(`confirmar:${p.id}`, 'Confirmar', 'p') + botao(`recusar:${p.id}`, 'Recusar');
  if (d.admin && p.situacao === 'Confirmado') {
    if (p.buscar) acoes = ['retirada', 'entrega'].map((m) => `<label>Foto na ${m}<input type="file" accept="image/*" data-foto="${p.id}:${m}"></label>`).join('');
    acoes += botao(`concluir:${p.id}`, 'Pagamento recebido e lavagem concluída', 'p');
  }
  return card(`<b>${quando(p.data)} • ${p.situacao}</b>
    <div class="sub">${esc(d.lojas[p.loja].nome)} • ${esc(p.servico)}${d.admin ? ` • ${esc(p.cliente)}` : ''}</div>
    <div>Total ${rs(p.valor + p.taxa)}${p.taxa ? ` (busca ${rs(p.taxa)})` : ''} • ${p.pagamento}</div>
    ${p.buscar ? `<div class="sub">Buscar em: ${esc(p.endereco)}</div>` : ''}
    ${fotos.length ? `<div class="fotos">${fotos.map((m) => `<img src="${p.fotos[m]}" alt="Foto na ${m}">`).join('')}</div>` : ''}${acoes}`);
}

const telas = {
  inicio: () => `<h1>Olá${d.cliente.nome ? `, ${esc(d.cliente.nome)}` : ''}!</h1>${escolher()}
    ${card(`${situacao(loja())}<div class="sub">${esc(loja().endereco)}</div>`)}${cartao()}
    ${botao('ir:agendar', 'AGENDAR LAVAGEM', 'p')}
    ${loja().busca ? `<div class="sub">Buscamos seu carro (taxa de ${rs(loja().taxa)})</div>` : ''}`,
  agendar: () => `<h1>Agendar</h1>${escolher()}<form id="agendar" class="card">
    <label>Serviço<select name="s">${loja().servicos.map((s, i) => `<option value="${i}">${esc(s.nome)} - ${rs(s.preco)}</option>`).join('')}</select></label>
    ${campo('Dia e hora', 'data', '', 'type="datetime-local" required')}
    ${loja().busca ? `<label class="linha"><input type="checkbox" name="buscar">Buscar meu carro (+ ${rs(loja().taxa)})</label>${campo('Endereço (se for buscar)', 'endereco', '')}` : ''}
    <label>Pagamento<select name="pagamento"><option>No local</option><option>Pix</option></select></label>
    ${loja().pix ? `<div class="sub">Chave Pix: ${esc(loja().pix)}</div>` : ''}
    <div id="total"></div><button class="p">Pedir agendamento</button></form>`,
  pedidos: () => `<h1>${d.admin ? 'Agendamentos' : 'Meus pedidos'}</h1>${
    d.pedidos.filter((p) => !d.admin || p.loja === d.atual).reverse().map(pedido).join('') || card('Nenhum pedido ainda.')}`,
  historico: () => `<h1>Histórico</h1>${d.lavagens.slice().reverse().map((l) =>
    card(`<b>${quando(l.data)}</b><div>${esc(d.lojas[l.loja].nome)} • ${esc(l.servico)}</div><div>${rs(l.valor)}${l.desconto ? ' (50% de desconto)' : ''}</div>`)).join('') || card('Nenhuma lavagem registrada.')}`,
  perfil: () => `<h1>Meu perfil</h1><form id="perfil" class="card">${campo('Nome', 'nome', d.cliente.nome)}${campo('Carro', 'carro', d.cliente.carro)}${campo('Placa', 'placa', d.cliente.placa)}<button class="p">Salvar</button></form>
    ${botao('zerar', 'Apagar dados de teste')}`,
  painel: () => `<h1>Painel</h1>${escolher()}<form id="painel" class="card">
    <label class="linha"><input type="checkbox" name="aberto" ${loja().aberto ? 'checked' : ''}>Aberto</label>
    ${campo('Vagas livres', 'vagas', loja().vagas, 'type="number" min="0" required')}
    ${campo('Endereço', 'endereco', loja().endereco)}${campo('Chave Pix', 'pix', loja().pix)}
    <label class="linha"><input type="checkbox" name="busca" ${loja().busca ? 'checked' : ''}>Oferecer busca do carro</label>
    ${campo('Taxa de busca (R$)', 'taxa', loja().taxa, 'type="number" min="0" step="0.01" required')}
    ${loja().servicos.map((s, i) => campo(`${esc(s.nome)} (R$)`, `p${i}`, s.preco, 'type="number" min="0" step="0.01" required')).join('')}
    <button class="p">Salvar</button></form>
    ${cartao()}<form id="avulsa" class="card"><h2>Lavagem sem agendamento</h2>
    <select name="s" aria-label="Serviço">${loja().servicos.map((s, i) => `<option value="${i}">${esc(s.nome)}</option>`).join('')}</select><button>Registrar lavagem</button></form>`,
};

function desenhar() {
  const abas = d.admin ? { painel: 'Painel', pedidos: 'Pedidos', historico: 'Histórico' }
    : { inicio: 'Início', agendar: 'Agendar', pedidos: 'Pedidos', historico: 'Histórico', perfil: 'Perfil' };
  if (!abas[d.aba]) d.aba = Object.keys(abas)[0];
  document.getElementById('modo').textContent = d.admin ? 'Ver como cliente' : 'Ver como admin';
  document.getElementById('tela').innerHTML = telas[d.aba]();
  document.getElementById('menu').innerHTML = Object.entries(abas).map(([k, v]) =>
    `<button data-a="ir:${k}" ${k === d.aba ? 'aria-current="page"' : ''}>${v}</button>`).join('');
  total();
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch { alert('Memória cheia: os últimos dados não serão guardados.'); }
  desenhar();
}
function total() {
  const f = document.getElementById('agendar');
  if (!f) return;
  const s = loja().servicos[f.s.value], desconto = selos(d.atual) >= 5, taxa = f.buscar?.checked ? loja().taxa : 0;
  document.getElementById('total').textContent = `Total: ${rs((desconto ? s.preco / 2 : s.preco) + taxa)}${desconto ? ' (com 50% na lavagem)' : ''}`;
}

addEventListener('click', (e) => {
  const acao = e.target.dataset?.a || (e.target.id === 'modo' && 'modo');
  if (!acao) return;
  const [a, v] = acao.split(':');
  const p = d.pedidos.find((x) => x.id === Number(v));
  if (a === 'ir') d.aba = v;
  if (a === 'modo') d.admin = !d.admin;
  if (a === 'confirmar') p.situacao = 'Confirmado';
  if (a === 'recusar') p.situacao = 'Recusado';
  if (a === 'concluir') {
    // o desconto vale o que estiver no cartão na hora da lavagem
    registrar(p.loja, p.servico, p.preco);
    p.valor = d.lavagens.at(-1).valor;
    p.situacao = 'Concluído';
  }
  if (a === 'zerar') { if (!confirm('Apagar todos os dados de teste deste aparelho?')) return; d = inicial(); }
  salvar();
});
addEventListener('change', (e) => {
  if (e.target.id === 'loja') { d.atual = Number(e.target.value); return salvar(); }
  if (!e.target.dataset.foto) return total();
  const [id, momento] = e.target.dataset.foto.split(':');
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'), k = Math.min(1, 640 / Math.max(img.width, img.height));
    c.width = img.width * k; c.height = img.height * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    d.pedidos.find((x) => x.id === Number(id)).fotos[momento] = c.toDataURL('image/jpeg', 0.7);
    URL.revokeObjectURL(img.src);
    salvar();
  };
  img.onerror = () => alert('Não foi possível ler essa foto.');
  img.src = URL.createObjectURL(e.target.files[0]);
});
addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, x = Object.fromEntries(new FormData(f));
  if (f.id === 'perfil') { d.cliente = x; d.aba = 'inicio'; }
  if (f.id === 'agendar') {
    const s = loja().servicos[x.s], buscar = !!x.buscar;
    if (buscar && !x.endereco.trim()) return alert('Informe o endereço para buscar o carro.');
    if (new Date(x.data) < new Date()) return alert('Escolha um dia e hora no futuro.');
    if (!loja().vagas) return alert('Sem vagas no momento.');
    d.pedidos.push({ id: Date.now(), loja: d.atual, cliente: [d.cliente.nome || 'Cliente', d.cliente.placa].join(' '), servico: s.nome, preco: s.preco,
      valor: selos(d.atual) >= 5 ? s.preco / 2 : s.preco, taxa: buscar ? loja().taxa : 0, data: x.data, buscar, endereco: x.endereco || '',
      pagamento: x.pagamento, situacao: 'Pendente', fotos: {} });
    d.aba = 'pedidos';
  }
  if (f.id === 'painel') {
    Object.assign(loja(), { aberto: !!x.aberto, busca: !!x.busca, vagas: Number(x.vagas), taxa: Number(x.taxa), endereco: x.endereco, pix: x.pix });
    loja().servicos.forEach((s, i) => { s.preco = Number(x[`p${i}`]); });
    alert('Salvo.');
  }
  if (f.id === 'avulsa') { const s = loja().servicos[x.s]; registrar(d.atual, s.nome, s.preco); }
  salvar();
});
desenhar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

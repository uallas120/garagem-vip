create table usuarios (
  id uuid primary key references auth.users on delete cascade,
  nome text not null default '',
  telefone text not null default '',
  placa text not null default '',
  dono_plataforma boolean not null default false
);
create table lava_jatos (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references usuarios,
  nome text not null,
  endereco text not null default '',
  chave_pix text not null default '',
  aberto boolean not null default false,
  vagas int not null default 0 check (vagas >= 0),
  busca_ativa boolean not null default false,
  taxa_busca numeric(10,2) not null default 0 check (taxa_busca >= 0),
  aprovado boolean not null default false
);
create table servicos (
  id uuid primary key default gen_random_uuid(),
  lava_jato_id uuid not null references lava_jatos on delete cascade,
  nome text not null,
  preco numeric(10,2) not null check (preco >= 0)
);
create table agendamentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references usuarios,
  lava_jato_id uuid not null references lava_jatos,
  servico_id uuid not null references servicos,
  data_hora timestamptz not null,
  buscar_carro boolean not null default false,
  endereco_busca text not null default '',
  valor_lavagem numeric(10,2) not null,
  taxa_busca numeric(10,2) not null default 0,
  forma_pagamento text not null check (forma_pagamento in ('local','pix')),
  pago boolean not null default false,
  situacao text not null default 'pendente' check (situacao in ('pendente','confirmado','recusado','concluido'))
);
create table lavagens (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references usuarios,
  lava_jato_id uuid not null references lava_jatos,
  agendamento_id uuid references agendamentos,
  data timestamptz not null default now(),
  com_desconto boolean not null default false,
  valor numeric(10,2) not null check (valor >= 0)
);
create table fotos (
  id uuid primary key default gen_random_uuid(),
  agendamento_id uuid not null references agendamentos on delete cascade,
  momento text not null check (momento in ('retirada','entrega')),
  arquivo text not null
);

-- perfil criado junto com a conta
create function criar_perfil() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.usuarios (id, nome, telefone)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome',''), coalesce(new.raw_user_meta_data->>'telefone',''));
  return new;
end $$;
revoke execute on function criar_perfil() from public, anon, authenticated;
create trigger ao_criar_conta after insert on auth.users for each row execute function criar_perfil();

alter table usuarios enable row level security;
alter table lava_jatos enable row level security;
alter table servicos enable row level security;
alter table agendamentos enable row level security;
alter table lavagens enable row level security;
alter table fotos enable row level security;

-- só leitura por padrão; cada etapa libera a escrita que precisar
revoke all on usuarios, lava_jatos, servicos, agendamentos, lavagens, fotos from anon, authenticated;
grant select on usuarios, lava_jatos, servicos, agendamentos, lavagens, fotos to authenticated;
grant update (nome, telefone, placa) on usuarios to authenticated;
grant update (nome, endereco, chave_pix, aberto, vagas, busca_ativa, taxa_busca) on lava_jatos to authenticated;

create policy ver on lava_jatos for select to authenticated using (aprovado or admin_id = (select auth.uid()));
create policy editar on lava_jatos for update to authenticated using (admin_id = (select auth.uid()));
create policy ver on servicos for select to authenticated using (exists (select 1 from lava_jatos l where l.id = lava_jato_id));
create policy ver on agendamentos for select to authenticated using (
  cliente_id = (select auth.uid()) or exists (select 1 from lava_jatos l where l.id = lava_jato_id and l.admin_id = (select auth.uid())));
create policy ver on lavagens for select to authenticated using (
  cliente_id = (select auth.uid()) or exists (select 1 from lava_jatos l where l.id = lava_jato_id and l.admin_id = (select auth.uid())));
create policy ver on fotos for select to authenticated using (exists (select 1 from agendamentos a where a.id = agendamento_id));
create policy ver on usuarios for select to authenticated using (
  id = (select auth.uid())
  or exists (select 1 from agendamentos a join lava_jatos l on l.id = a.lava_jato_id where a.cliente_id = usuarios.id and l.admin_id = (select auth.uid()))
  or exists (select 1 from lavagens v join lava_jatos l on l.id = v.lava_jato_id where v.cliente_id = usuarios.id and l.admin_id = (select auth.uid())));
create policy editar on usuarios for update to authenticated using (id = (select auth.uid()));

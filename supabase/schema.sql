-- ============================================================
-- Voluntários Cascais Rugby — esquema completo
-- Corre este ficheiro inteiro no SQL Editor do Supabase.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- Tabelas
-- ------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nome text not null default '',
  total_pontos int not null default 0,
  tipo text not null default 'voluntario' check (tipo in ('voluntario', 'head', 'admin')),
  criado_em timestamptz not null default now()
);

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  data timestamptz not null,
  local text not null default '',
  descricao text not null default '',
  estado text not null default 'aberto' check (estado in ('aberto', 'fechado')),
  criado_em timestamptz not null default now()
);

create table public.tarefas (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references public.eventos(id) on delete cascade,
  titulo text not null,
  descricao text not null default '',
  vagas int not null default 1 check (vagas >= 0),
  pontos int not null default 1 check (pontos >= 0),
  criado_em timestamptz not null default now()
);

create table public.inscricoes (
  id uuid primary key default gen_random_uuid(),
  voluntario_id uuid not null references public.profiles(id) on delete cascade,
  evento_id uuid not null references public.eventos(id) on delete cascade,
  tarefa_id uuid references public.tarefas(id) on delete restrict,
  estado text not null default 'inscrito'
    check (estado in ('inscrito', 'pendente_aprovacao', 'suplente', 'presenca_confirmada', 'cancelado')),
  pontos_atribuidos int not null default 0,
  criado_em timestamptz not null default now()
);

-- Uma inscrição ativa por tarefa, e uma inscrição geral ativa por evento.
create unique index uq_inscricao_tarefa on public.inscricoes (voluntario_id, tarefa_id)
  where estado <> 'cancelado' and tarefa_id is not null;
create unique index uq_inscricao_geral on public.inscricoes (voluntario_id, evento_id)
  where estado <> 'cancelado' and tarefa_id is null;

create table public.premios (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descricao text not null default '',
  custo_pontos int not null check (custo_pontos > 0),
  stock int not null default 0 check (stock >= 0),
  imagem_url text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.resgates (
  id uuid primary key default gen_random_uuid(),
  voluntario_id uuid not null references public.profiles(id) on delete cascade,
  premio_id uuid not null references public.premios(id) on delete restrict,
  estado text not null default 'pedido' check (estado in ('pedido', 'aprovado', 'levantado', 'rejeitado')),
  codigo_voucher text unique, -- gerado apenas quando o admin aprova
  criado_em timestamptz not null default now()
);

create table public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  voluntario_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null default 'geral',
  mensagem text not null,
  lida boolean not null default false,
  agendada_para timestamptz,
  referencia text, -- para deduplicar lembretes agendados (ex.: 'lembrete:3:<evento_id>')
  criado_em timestamptz not null default now()
);

create unique index uq_notificacao_referencia on public.notificacoes (voluntario_id, referencia)
  where referencia is not null;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  voluntario_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,
  criado_em timestamptz not null default now()
);

create table public.alertas (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null references public.profiles(id) on delete cascade,
  mensagem text not null,
  criado_em timestamptz not null default now()
);

create table public.alertas_leituras (
  id uuid primary key default gen_random_uuid(),
  alerta_id uuid not null references public.alertas(id) on delete cascade,
  voluntario_id uuid not null references public.profiles(id) on delete cascade,
  lida boolean not null default false,
  lida_em timestamptz,
  unique (alerta_id, voluntario_id)
);

-- ------------------------------------------------------------
-- Funções auxiliares (security definer para evitar recursão RLS)
-- ------------------------------------------------------------

create or replace function public.meu_tipo()
returns text language sql stable security definer set search_path = public as
$$ select tipo from profiles where id = auth.uid() $$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(public.meu_tipo() in ('head', 'admin'), false) $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(public.meu_tipo() = 'admin', false) $$;

-- ------------------------------------------------------------
-- Perfil criado automaticamente no registo
-- ------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nome)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'nome', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Impede que um utilizador altere o próprio tipo ou os pontos.
-- (as funções security definer correm como postgres e passam nesta guarda)
create or replace function public.protege_perfil()
returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if new.tipo is distinct from old.tipo or new.total_pontos is distinct from old.total_pontos then
      raise exception 'Sem permissão para alterar o papel ou os pontos.';
    end if;
  end if;
  -- ninguém promove a admin pela app; faz-se diretamente na base de dados
  if current_user = 'authenticated' and new.tipo = 'admin' and old.tipo <> 'admin' then
    raise exception 'A promoção a admin faz-se diretamente na base de dados.';
  end if;
  return new;
end $$;

create trigger trg_protege_perfil
  before update on public.profiles
  for each row execute function public.protege_perfil();

-- ------------------------------------------------------------
-- total_pontos mantém-se em sincronia com pontos_atribuidos
-- ------------------------------------------------------------

create or replace function public.sync_total_pontos()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.pontos_atribuidos <> old.pontos_atribuidos then
    update profiles
      set total_pontos = total_pontos + new.pontos_atribuidos - old.pontos_atribuidos
      where id = new.voluntario_id;
  end if;
  return new;
end $$;

create trigger trg_sync_total_pontos
  after update on public.inscricoes
  for each row execute function public.sync_total_pontos();

-- ------------------------------------------------------------
-- Vistas públicas (contagens visíveis a todos, sem expor dados pessoais)
-- ------------------------------------------------------------

create or replace view public.tarefas_publico as
select t.*,
  greatest(
    t.vagas - (
      select count(*)::int from public.inscricoes i
      where i.tarefa_id = t.id and i.estado in ('inscrito', 'presenca_confirmada')
    ), 0
  ) as vagas_restantes
from public.tarefas t;

create or replace view public.eventos_publico as
select e.*,
  coalesce((select sum(t.vagas)::int from public.tarefas t where t.evento_id = e.id), 0) as total_vagas,
  coalesce((
    select count(*)::int from public.inscricoes i
    join public.tarefas t2 on t2.id = i.tarefa_id
    where t2.evento_id = e.id and i.estado in ('inscrito', 'presenca_confirmada')
  ), 0) as vagas_ocupadas
from public.eventos e;

create or replace view public.alertas_publico as
select a.*, p.nome as autor_nome
from public.alertas a
join public.profiles p on p.id = a.autor_id;

grant select on public.tarefas_publico, public.eventos_publico, public.alertas_publico to authenticated;

-- ------------------------------------------------------------
-- RPC: inscrever num evento (geral) ou numa tarefa
-- Regras:
--  · evento fechado ou tarefa sem vagas -> suplente
--  · 2.ª tarefa no mesmo evento -> pendente_aprovacao (a geral não conta)
-- ------------------------------------------------------------

create or replace function public.inscrever(p_evento_id uuid, p_tarefa_id uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_evento eventos%rowtype;
  v_tarefa tarefas%rowtype;
  v_estado text := 'inscrito';
  v_rotulo text;
begin
  if v_uid is null then raise exception 'Sessão inválida.'; end if;

  select * into v_evento from eventos where id = p_evento_id;
  if not found then raise exception 'Evento não encontrado.'; end if;
  if v_evento.data < now() then raise exception 'Este evento já decorreu.'; end if;

  if p_tarefa_id is null then
    if exists (
      select 1 from inscricoes
      where voluntario_id = v_uid and evento_id = p_evento_id and tarefa_id is null and estado <> 'cancelado'
    ) then
      raise exception 'Já tens uma inscrição geral neste evento.';
    end if;
  else
    -- lock na tarefa para a contagem de vagas ser fiável em inscrições simultâneas
    select * into v_tarefa from tarefas where id = p_tarefa_id and evento_id = p_evento_id for update;
    if not found then raise exception 'Tarefa não encontrada neste evento.'; end if;
    if exists (
      select 1 from inscricoes
      where voluntario_id = v_uid and tarefa_id = p_tarefa_id and estado <> 'cancelado'
    ) then
      raise exception 'Já estás inscrito nesta tarefa.';
    end if;
  end if;

  if v_evento.estado = 'fechado' then
    v_estado := 'suplente';
  elsif p_tarefa_id is not null then
    if (select count(*) from inscricoes
        where tarefa_id = p_tarefa_id and estado in ('inscrito', 'presenca_confirmada')) >= v_tarefa.vagas then
      v_estado := 'suplente';
    elsif exists (
      select 1 from inscricoes
      where voluntario_id = v_uid and evento_id = p_evento_id and tarefa_id is not null
        and estado in ('inscrito', 'pendente_aprovacao', 'suplente', 'presenca_confirmada')
    ) then
      v_estado := 'pendente_aprovacao';
    end if;
  end if;

  insert into inscricoes (voluntario_id, evento_id, tarefa_id, estado)
  values (v_uid, p_evento_id, p_tarefa_id, v_estado);

  v_rotulo := coalesce(v_tarefa.titulo, 'Dia inteiro');
  insert into notificacoes (voluntario_id, tipo, mensagem)
  values (
    v_uid, 'inscricao',
    case v_estado
      when 'suplente' then 'Ficaste como suplente em "' || v_rotulo || '" — ' || v_evento.titulo || '.'
      when 'pendente_aprovacao' then 'O teu pedido para "' || v_rotulo || '" (' || v_evento.titulo || ') aguarda aprovação de um Head ou Admin.'
      else 'Inscrição confirmada em "' || v_rotulo || '" — ' || v_evento.titulo || '.'
    end
  );

  return v_estado;
end $$;

-- ------------------------------------------------------------
-- RPC: cancelar inscrição
--  · o próprio: até 48h antes do evento
--  · head/admin: a qualquer momento (retira pontos se já confirmada)
-- ------------------------------------------------------------

create or replace function public.cancelar_inscricao(p_inscricao_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_i inscricoes%rowtype;
  v_evento eventos%rowtype;
begin
  select * into v_i from inscricoes where id = p_inscricao_id;
  if not found then raise exception 'Inscrição não encontrada.'; end if;
  if v_i.estado = 'cancelado' then return; end if;

  select * into v_evento from eventos where id = v_i.evento_id;

  if public.is_staff() then
    null; -- staff cancela sempre
  elsif v_i.voluntario_id = auth.uid() then
    if v_i.estado = 'presenca_confirmada' then
      raise exception 'Esta inscrição já tem presença confirmada.';
    end if;
    if v_evento.data - interval '48 hours' < now() then
      raise exception 'Faltam menos de 48 horas — fala com um Head ou Admin para cancelar.';
    end if;
  else
    raise exception 'Sem permissão.';
  end if;

  update inscricoes set estado = 'cancelado', pontos_atribuidos = 0 where id = p_inscricao_id;

  if v_i.voluntario_id <> auth.uid() then
    insert into notificacoes (voluntario_id, tipo, mensagem)
    values (v_i.voluntario_id, 'inscricao', 'A tua inscrição em "' || v_evento.titulo || '" foi cancelada pela equipa.');
  end if;
end $$;

-- ------------------------------------------------------------
-- RPC: aprovar/rejeitar pedido de 2.ª tarefa (head/admin)
-- Se entretanto a tarefa encheu, a aprovação entra como suplente.
-- ------------------------------------------------------------

create or replace function public.aprovar_inscricao(p_inscricao_id uuid, p_aprovar boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_i inscricoes%rowtype;
  v_tarefa tarefas%rowtype;
  v_evento eventos%rowtype;
  v_novo text;
begin
  if not public.is_staff() then raise exception 'Sem permissão.'; end if;

  select * into v_i from inscricoes where id = p_inscricao_id;
  if not found or v_i.estado <> 'pendente_aprovacao' then
    raise exception 'Este pedido já não está pendente.';
  end if;

  select * into v_evento from eventos where id = v_i.evento_id;
  select * into v_tarefa from tarefas where id = v_i.tarefa_id for update;

  if not p_aprovar then
    update inscricoes set estado = 'cancelado' where id = p_inscricao_id;
    insert into notificacoes (voluntario_id, tipo, mensagem)
    values (v_i.voluntario_id, 'inscricao',
      'O teu pedido para "' || v_tarefa.titulo || '" (' || v_evento.titulo || ') não foi aprovado.');
    return 'cancelado';
  end if;

  if (select count(*) from inscricoes
      where tarefa_id = v_i.tarefa_id and estado in ('inscrito', 'presenca_confirmada')) >= v_tarefa.vagas then
    v_novo := 'suplente';
  else
    v_novo := 'inscrito';
  end if;

  update inscricoes set estado = v_novo where id = p_inscricao_id;
  insert into notificacoes (voluntario_id, tipo, mensagem)
  values (v_i.voluntario_id, 'inscricao',
    case v_novo
      when 'suplente' then 'O teu pedido para "' || v_tarefa.titulo || '" foi aprovado, mas a tarefa encheu entretanto — ficas como suplente.'
      else 'Pedido aprovado! Estás inscrito em "' || v_tarefa.titulo || '" — ' || v_evento.titulo || '.'
    end);
  return v_novo;
end $$;

-- ------------------------------------------------------------
-- RPC: confirmar/desmarcar presença (head/admin) — credita/retira pontos
-- ------------------------------------------------------------

create or replace function public.confirmar_presenca(p_inscricao_id uuid, p_confirmar boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_i inscricoes%rowtype;
  v_pontos int;
  v_evento_titulo text;
begin
  if not public.is_staff() then raise exception 'Sem permissão.'; end if;

  select * into v_i from inscricoes where id = p_inscricao_id;
  if not found then raise exception 'Inscrição não encontrada.'; end if;
  select titulo into v_evento_titulo from eventos where id = v_i.evento_id;

  if p_confirmar then
    if v_i.estado not in ('inscrito', 'suplente', 'pendente_aprovacao') then
      raise exception 'Estado inválido para confirmar presença.';
    end if;
    v_pontos := coalesce((select pontos from tarefas where id = v_i.tarefa_id), 1);
    update inscricoes set estado = 'presenca_confirmada', pontos_atribuidos = v_pontos where id = p_inscricao_id;
    insert into notificacoes (voluntario_id, tipo, mensagem)
    values (v_i.voluntario_id, 'pontos',
      'Presença confirmada em "' || v_evento_titulo || '" — ganhaste ' || v_pontos ||
      case when v_pontos = 1 then ' ponto! 🎉' else ' pontos! 🎉' end);
  else
    if v_i.estado <> 'presenca_confirmada' then raise exception 'A presença não estava confirmada.'; end if;
    update inscricoes set estado = 'inscrito', pontos_atribuidos = 0 where id = p_inscricao_id;
  end if;
end $$;

-- ------------------------------------------------------------
-- RPC: resgatar prémio — reserva pontos e stock, cria pedido
-- ------------------------------------------------------------

create or replace function public.resgatar_premio(p_premio_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_premio premios%rowtype;
  v_saldo int;
  v_resgate_id uuid;
begin
  if v_uid is null then raise exception 'Sessão inválida.'; end if;

  select * into v_premio from premios where id = p_premio_id for update;
  if not found or not v_premio.ativo then raise exception 'Prémio indisponível.'; end if;
  if v_premio.stock <= 0 then raise exception 'Prémio esgotado.'; end if;

  select total_pontos into v_saldo from profiles where id = v_uid for update;
  if v_saldo < v_premio.custo_pontos then raise exception 'Não tens pontos suficientes.'; end if;

  update premios set stock = stock - 1 where id = p_premio_id;
  update profiles set total_pontos = total_pontos - v_premio.custo_pontos where id = v_uid;

  insert into resgates (voluntario_id, premio_id) values (v_uid, p_premio_id)
  returning id into v_resgate_id;

  insert into notificacoes (voluntario_id, tipo, mensagem)
  values (v_uid, 'resgate',
    'O teu prémio "' || v_premio.titulo || '" foi requisitado ao administrador, que o deve aprovar brevemente.');

  return v_resgate_id;
end $$;

-- ------------------------------------------------------------
-- RPC: aprovar/rejeitar resgate (admin) — voucher só na aprovação
-- ------------------------------------------------------------

create or replace function public.decidir_resgate(p_resgate_id uuid, p_aprovar boolean)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  v_r resgates%rowtype;
  v_premio premios%rowtype;
  v_codigo text;
begin
  if not public.is_admin() then raise exception 'Só o admin gere resgates.'; end if;

  select * into v_r from resgates where id = p_resgate_id for update;
  if not found or v_r.estado <> 'pedido' then raise exception 'Este resgate já foi decidido.'; end if;
  select * into v_premio from premios where id = v_r.premio_id;

  if p_aprovar then
    v_codigo := upper(encode(gen_random_bytes(4), 'hex'));
    update resgates set estado = 'aprovado', codigo_voucher = v_codigo where id = p_resgate_id;
    insert into notificacoes (voluntario_id, tipo, mensagem)
    values (v_r.voluntario_id, 'resgate',
      'Resgate aprovado! 🎁 O voucher do teu prémio "' || v_premio.titulo || '" é ' || v_codigo || '.');
  else
    update resgates set estado = 'rejeitado' where id = p_resgate_id;
    update premios set stock = stock + 1 where id = v_r.premio_id;
    update profiles set total_pontos = total_pontos + v_premio.custo_pontos where id = v_r.voluntario_id;
    insert into notificacoes (voluntario_id, tipo, mensagem)
    values (v_r.voluntario_id, 'resgate',
      'O resgate de "' || v_premio.titulo || '" foi rejeitado. Os teus ' || v_premio.custo_pontos || ' pontos foram devolvidos.');
  end if;
end $$;

create or replace function public.marcar_levantado(p_resgate_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Só o admin gere resgates.'; end if;
  update resgates set estado = 'levantado' where id = p_resgate_id and estado = 'aprovado';
  if not found then raise exception 'O resgate tem de estar aprovado.'; end if;
end $$;

-- ------------------------------------------------------------
-- Evento criado: notificação para todos os voluntários
-- ------------------------------------------------------------

create or replace function public.on_evento_criado()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notificacoes (voluntario_id, tipo, mensagem)
  select p.id, 'evento',
    'Novo evento: ' || new.titulo || ' — ' ||
    to_char(new.data at time zone 'Europe/Lisbon', 'DD/MM/YYYY')
  from profiles p;
  return new;
end $$;

create trigger trg_evento_criado
  after insert on public.eventos
  for each row execute function public.on_evento_criado();

-- ------------------------------------------------------------
-- Alertas: ao criar, gera leitura + notificação para toda a gente
-- ------------------------------------------------------------

create or replace function public.on_alerta_criado()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into alertas_leituras (alerta_id, voluntario_id)
  select new.id, p.id from profiles p;

  insert into notificacoes (voluntario_id, tipo, mensagem)
  select p.id, 'alerta', new.mensagem from profiles p;

  return new;
end $$;

create trigger trg_alerta_criado
  after insert on public.alertas
  for each row execute function public.on_alerta_criado();

-- ------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.eventos enable row level security;
alter table public.tarefas enable row level security;
alter table public.inscricoes enable row level security;
alter table public.premios enable row level security;
alter table public.resgates enable row level security;
alter table public.notificacoes enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.alertas enable row level security;
alter table public.alertas_leituras enable row level security;

-- profiles: cada um vê o seu; heads/admins veem todos; admin edita papéis (head/voluntario)
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- eventos: todos leem; heads/admins criam e editam; só admin apaga
create policy eventos_select on public.eventos for select to authenticated using (true);
create policy eventos_insert on public.eventos for insert to authenticated with check (public.is_staff());
create policy eventos_update on public.eventos for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy eventos_delete on public.eventos for delete to authenticated using (public.is_admin());

-- tarefas: todos leem; heads/admins gerem
create policy tarefas_select on public.tarefas for select to authenticated using (true);
create policy tarefas_insert on public.tarefas for insert to authenticated with check (public.is_staff());
create policy tarefas_update on public.tarefas for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy tarefas_delete on public.tarefas for delete to authenticated using (public.is_staff());

-- inscricoes: cada um vê as suas; heads/admins veem todas.
-- Escrita SÓ via funções (inscrever, cancelar_inscricao, ...) — sem policies de insert/update.
create policy inscricoes_select on public.inscricoes for select to authenticated
  using (voluntario_id = auth.uid() or public.is_staff());

-- premios: ativos visíveis a todos; admin vê e gere tudo
create policy premios_select on public.premios for select to authenticated
  using (ativo = true or public.is_admin());
create policy premios_insert on public.premios for insert to authenticated with check (public.is_admin());
create policy premios_update on public.premios for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy premios_delete on public.premios for delete to authenticated using (public.is_admin());

-- resgates: cada um vê os seus; admin vê todos. Escrita só via funções.
create policy resgates_select on public.resgates for select to authenticated
  using (voluntario_id = auth.uid() or public.is_admin());

-- notificacoes: cada um vê e marca como lidas as suas
create policy notificacoes_select on public.notificacoes for select to authenticated
  using (voluntario_id = auth.uid());
create policy notificacoes_update on public.notificacoes for update to authenticated
  using (voluntario_id = auth.uid()) with check (voluntario_id = auth.uid());

-- push_subscriptions: cada um gere as suas
create policy push_select on public.push_subscriptions for select to authenticated
  using (voluntario_id = auth.uid());
create policy push_insert on public.push_subscriptions for insert to authenticated
  with check (voluntario_id = auth.uid());
create policy push_update on public.push_subscriptions for update to authenticated
  using (voluntario_id = auth.uid()) with check (voluntario_id = auth.uid());
create policy push_delete on public.push_subscriptions for delete to authenticated
  using (voluntario_id = auth.uid());

-- alertas: heads/admins criam (a leitura é via vista alertas_publico)
create policy alertas_select on public.alertas for select to authenticated using (true);
create policy alertas_insert on public.alertas for insert to authenticated
  with check (public.is_staff() and autor_id = auth.uid());

-- alertas_leituras: cada um vê/atualiza a sua; heads/admins veem todas (recibos de leitura)
create policy leituras_select on public.alertas_leituras for select to authenticated
  using (voluntario_id = auth.uid() or public.is_staff());
create policy leituras_update on public.alertas_leituras for update to authenticated
  using (voluntario_id = auth.uid()) with check (voluntario_id = auth.uid());

-- ============================================================
-- Depois de correres isto:
-- 1. Regista-te na app.
-- 2. Promove a tua conta a admin:
--    update public.profiles set tipo = 'admin' where email = 'tom@rame-rame.pt';
-- ============================================================

-- Assinaturas pagas pela Kiwify: plano, situação e histórico de pagamentos de cada AV.

-- Assinatura: código da assinatura na Kiwify e e-mail usado na compra.
alter table public.assinaturas
  add column if not exists kiwify_assinatura_id text,
  add column if not exists kiwify_email text,
  add column if not exists atualizado_em timestamptz not null default now();

-- Histórico de pagamentos (cada cobrança da Kiwify vira uma linha).
create table if not exists public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  assistente_id uuid not null references public.assistentes (id) on delete cascade,
  plano_id text references public.planos (id),
  kiwify_pedido_id text not null unique,
  kiwify_assinatura_id text,
  valor_centavos int not null default 0,
  status text not null check (status in ('pago', 'pendente', 'recusado', 'reembolsado')),
  forma_pagamento text,
  pago_em timestamptz,
  criado_em timestamptz not null default now()
);

create index if not exists pagamentos_assistente_idx on public.pagamentos (assistente_id, criado_em desc);

alter table public.pagamentos enable row level security;

drop policy if exists "próprios pagamentos" on public.pagamentos;
create policy "próprios pagamentos" on public.pagamentos
  for select using (assistente_id = auth.uid());

-- Registro de tudo que a Kiwify enviou, para conferir quando algo não bater
-- (ex.: compra feita com um e-mail que não tem cadastro no ZapDesk).
-- Sem regras de acesso: só o servidor (chave de serviço) lê e grava.
create table if not exists public.kiwify_eventos (
  id uuid primary key default gen_random_uuid(),
  evento text,
  email text,
  assistente_id uuid references public.assistentes (id) on delete set null,
  resultado text,
  dados jsonb not null,
  recebido_em timestamptz not null default now()
);

alter table public.kiwify_eventos enable row level security;

-- Encontra a AV pelo e-mail do login. Só o servidor pode chamar.
create or replace function public.assistente_por_email(p_email text)
returns uuid
language sql stable security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) limit 1
$$;

revoke all on function public.assistente_por_email(text) from public, anon, authenticated;
grant execute on function public.assistente_por_email(text) to service_role;

-- Assinatura cancelada continua valendo até o fim do período já pago (próxima cobrança).
create or replace function public.assinatura_liberada(p_status text, p_proxima date)
returns boolean
language sql stable as $$
  select p_status in ('teste', 'ativa')
    or (p_status = 'cancelada' and p_proxima is not null and p_proxima >= (now() at time zone 'America/Sao_Paulo')::date)
$$;

-- Limite de clientes: agora também vale para quem cancelou mas ainda está no período pago.
create or replace function public.verificar_limite_clientes() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  limite int;
  total int;
begin
  select p.limite_clientes into limite
  from public.assinaturas a join public.planos p on p.id = a.plano_id
  where a.assistente_id = new.assistente_id and public.assinatura_liberada(a.status, a.proxima_cobranca);

  if limite is null then
    raise exception 'ASSINATURA_INATIVA';
  end if;

  select count(*) into total from public.clientes where assistente_id = new.assistente_id;
  if total >= limite then
    raise exception 'LIMITE_CLIENTES';
  end if;
  return new;
end;
$$;

-- Fim do teste grátis: a conta nova nasce "pendente" (aguardando o primeiro pagamento na Kiwify)
-- e só libera o sistema quando a compra é aprovada. Contas que já estão em "teste" não mudam.

alter table public.assinaturas drop constraint if exists assinaturas_status_check;
alter table public.assinaturas
  add constraint assinaturas_status_check check (status in ('pendente', 'teste', 'ativa', 'atrasada', 'cancelada'));
alter table public.assinaturas alter column status set default 'pendente';

-- Novo usuário: cria o perfil da assistente e a assinatura pendente no plano escolhido na página de vendas
-- (vem em raw_user_meta_data.plano; se não vier ou não existir, fica no Plano 3).
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  plano text := new.raw_user_meta_data ->> 'plano';
begin
  if plano is null or not exists (select 1 from public.planos where id = plano) then
    plano := 'plano_3';
  end if;
  insert into public.assistentes (id, nome)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nome', ''));
  insert into public.assinaturas (assistente_id, plano_id, status) values (new.id, plano, 'pendente');
  return new;
end;
$$;

-- Chat no estilo WhatsApp Web: responder, reagir, encaminhar, fixar, favoritar e apagar mensagens;
-- favoritar e fixar conversas.

alter table public.mensagens
  add column if not exists resposta_wa_id text,      -- mensagem citada (quando é uma resposta)
  add column if not exists resposta_texto text,      -- prévia da mensagem citada
  add column if not exists encaminhada boolean not null default false,
  add column if not exists minha_reacao text,        -- emoji que a assistente reagiu
  add column if not exists reacao_contato text,      -- emoji que o contato reagiu
  add column if not exists fixada boolean not null default false,
  add column if not exists favorita boolean not null default false,
  add column if not exists apagada text check (apagada in ('todos', 'mim'));

create index if not exists mensagens_wa_id_idx on public.mensagens (assistente_id, wa_id);

alter table public.conversas
  add column if not exists favorita boolean not null default false,
  add column if not exists fixada boolean not null default false;

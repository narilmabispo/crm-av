import { hoje } from "@/lib/datas";
import type { Etiqueta } from "@/lib/etiquetas";
import { createClient } from "@/lib/supabase/server";
import { ConectarWhatsapp } from "./ConectarWhatsapp";
import { Inbox, type Conversa, type Mensagem } from "./Inbox";

const COLUNAS_CONVERSA = "id, jid, nome, ultima_mensagem, ultima_em, nao_lidas";
const COLUNAS_CONVERSA_0005 = "favorita, fixada";
const COLUNAS_MENSAGEM = "id, wa_id, de_mim, tipo, texto, midia_nome, enviada_em";
const COLUNAS_MENSAGEM_0005 =
  "resposta_wa_id, resposta_texto, encaminhada, minha_reacao, reacao_contato, fixada, favorita, apagada";

type Props = { clienteId: string; nomeCliente: string; conversaId?: string };

export async function Atendimento({ clienteId, nomeCliente, conversaId }: Props) {
  const supabase = await createClient();
  const { data: conexao } = await supabase
    .from("conexoes_whatsapp")
    .select("status, qr_code, numero")
    .eq("cliente_id", clienteId)
    .maybeSingle();

  if (conexao?.status !== "conectado") {
    return <ConectarWhatsapp clienteId={clienteId} nomeCliente={nomeCliente} conexao={conexao} />;
  }

  // Com a migração 0005 vêm também favoritas e fixadas; sem ela, o chat continua funcionando.
  const buscarConversas = (colunas: string) =>
    supabase
      .from("conversas")
      .select(colunas)
      .eq("cliente_id", clienteId)
      .order("ultima_em", { ascending: false, nullsFirst: false })
      .limit(200);
  const [resConversas, { data: etiquetas }, { data: marcadas }] = await Promise.all([
    buscarConversas(`${COLUNAS_CONVERSA}, ${COLUNAS_CONVERSA_0005}`),
    supabase.from("etiquetas").select("id, nome, cor").order("criado_em"),
    supabase
      .from("conversa_etiquetas")
      .select("conversa_id, etiqueta_id, conversa:conversas!inner(cliente_id)")
      .eq("conversa.cliente_id", clienteId),
  ]);

  const conversas = (resConversas.error ? (await buscarConversas(COLUNAS_CONVERSA)).data : resConversas.data) as unknown as Conversa[] | null;

  const marcacoes: Record<string, string[]> = {};
  for (const m of marcadas ?? []) (marcacoes[m.conversa_id] ??= []).push(m.etiqueta_id);

  const selecionada = (conversas ?? []).find((c) => c.id === conversaId) ?? null;
  let mensagens: Mensagem[] = [];
  if (selecionada) {
    const buscarMensagens = (colunas: string) =>
      supabase
        .from("mensagens")
        .select(colunas)
        .eq("conversa_id", selecionada.id)
        .order("enviada_em", { ascending: false })
        .limit(150);
    let res = await buscarMensagens(`${COLUNAS_MENSAGEM}, ${COLUNAS_MENSAGEM_0005}`);
    if (res.error) res = await buscarMensagens(COLUNAS_MENSAGEM);
    mensagens = ((res.data ?? []) as unknown as Mensagem[]).filter((m) => m.apagada !== "mim").reverse();
  }

  return (
    <Inbox
      clienteId={clienteId}
      numero={conexao.numero}
      conversas={conversas ?? []}
      selecionada={selecionada}
      mensagens={mensagens}
      etiquetas={(etiquetas ?? []) as Etiqueta[]}
      marcacoes={marcacoes}
      hoje={hoje()}
    />
  );
}

import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
import { NAO_SUPORTADA, ehConversaIndividual, lerConteudo, lerEvento, resumo } from "@/lib/mensagem-whatsapp";

type Admin = ReturnType<typeof createAdminClient>;
export type Conexao = { cliente_id: string; assistente_id: string };

export type MensagemEvolution = {
  key?: {
    id?: string;
    remoteJid?: string;
    remoteJidAlt?: string;
    senderPn?: string;
    fromMe?: boolean;
  };
  pushName?: string;
  message?: Parameters<typeof lerConteudo>[0];
  messageTimestamp?: number | string;
};

// O WhatsApp às vezes identifica o contato por um código interno (@lid) e às vezes pelo número.
// Usamos o número sempre que ele vier junto, para a mesma pessoa não virar duas conversas
// e para a resposta ir para o número certo.
export function jidCanonico(key: MensagemEvolution["key"]): string {
  const jid = key?.remoteJid ?? "";
  if (jid.endsWith("@lid")) {
    const alternativo = [key?.remoteJidAlt, key?.senderPn].find((j) => j?.endsWith("@s.whatsapp.net"));
    if (alternativo) return alternativo;
  }
  return jid;
}

// Grava mensagens vindas da Evolution API (em tempo real ou do histórico) e atualiza as conversas.
export async function salvarMensagens(
  supabase: Admin,
  conexao: Conexao,
  lista: MensagemEvolution[],
  { historico = false, nomes = new Map<string, string>() } = {},
) {
  const porConversa = new Map<string, MensagemEvolution[]>();
  for (const m of lista) {
    const jid = jidCanonico(m?.key);
    if (!m?.key?.id || !ehConversaIndividual(jid)) continue;
    porConversa.set(jid, [...(porConversa.get(jid) ?? []), m]);
  }

  for (const [jid, mensagens] of porConversa) {
    const { data: existente } = await supabase
      .from("conversas")
      .select("id, nome, nao_lidas, ultima_em")
      .eq("cliente_id", conexao.cliente_id)
      .eq("jid", jid)
      .maybeSingle();

    let conversaId = existente?.id as string | undefined;
    if (!conversaId) {
      const { data: nova } = await supabase
        .from("conversas")
        .upsert(
          { cliente_id: conexao.cliente_id, assistente_id: conexao.assistente_id, jid },
          { onConflict: "cliente_id,jid" },
        )
        .select("id")
        .single();
      conversaId = nova?.id;
    }
    if (!conversaId) continue;

    // Reações, edições e mensagens apagadas pelo remetente atualizam a mensagem original.
    for (const m of mensagens) {
      const evento = lerEvento(m.message);
      if (!evento) continue;
      const mudanca =
        evento.tipo === "apagada"
          ? { apagada: "todos" }
          : evento.tipo === "editada"
            ? { texto: evento.texto }
            : { [m.key?.fromMe ? "minha_reacao" : "reacao_contato"]: evento.emoji || null };
      const { error } = await supabase
        .from("mensagens")
        .update(mudanca)
        .eq("conversa_id", conversaId)
        .eq("wa_id", evento.alvoWaId);
      if (error) console.error("evento de mensagem", error.message); // migração 0005 ainda não aplicada
    }

    const linhas = mensagens.flatMap((m) => {
      const conteudo = lerConteudo(m.message);
      if (!conteudo) return []; // reações e avisos técnicos não viram mensagem no chat
      const quando = m.messageTimestamp
        ? new Date(Number(m.messageTimestamp) * 1000).toISOString()
        : new Date().toISOString();
      return [
        {
          conversa_id: conversaId,
          assistente_id: conexao.assistente_id,
          wa_id: m.key!.id!,
          de_mim: Boolean(m.key!.fromMe),
          tipo: conteudo.tipo,
          texto: conteudo.texto,
          midia_mimetype: conteudo.mimetype ?? null,
          midia_nome: conteudo.nome ?? null,
          enviada_em: quando,
          resposta_wa_id: conteudo.respostaWaId ?? null,
          resposta_texto: conteudo.respostaTexto ?? null,
          encaminhada: Boolean(conteudo.encaminhada),
        },
      ];
    });
    if (!linhas.length) continue;

    const gravar = (dados: Record<string, unknown>[]) =>
      supabase
        .from("mensagens")
        .upsert(dados, { onConflict: "conversa_id,wa_id", ignoreDuplicates: true })
        .select("de_mim, tipo, texto, enviada_em");
    let { data: inseridas, error: erroGravar } = await gravar(linhas);
    if (erroGravar) {
      // Banco sem a migração 0005: grava sem citação e "Encaminhada" para não perder a mensagem.
      console.error("salvarMensagens", erroGravar.message);
      ({ data: inseridas, error: erroGravar } = await gravar(
        linhas.map((l) => {
          const antiga: Record<string, unknown> = { ...l };
          for (const c of ["resposta_wa_id", "resposta_texto", "encaminhada"]) delete antiga[c];
          return antiga;
        }),
      ));
    }

    await corrigirNaoSuportadas(supabase, conversaId, mensagens, linhas);

    const nomeContato =
      mensagens.find((m) => !m.key?.fromMe && m.pushName)?.pushName ||
      nomes.get(jid) ||
      nomes.get(mensagens[0]?.key?.remoteJid ?? "");

    // Nada novo (por exemplo, a mensagem que a própria plataforma acabou de enviar).
    // Ainda assim aproveita para preencher o nome de quem estava sem nome.
    if (!inseridas?.length) {
      if (!existente?.nome && nomeContato) await supabase.from("conversas").update({ nome: nomeContato }).eq("id", conversaId);
      continue;
    }

    const maisRecente = inseridas.reduce((a, b) => (b.enviada_em > a.enviada_em ? b : a));
    const novasRecebidas = historico ? 0 : inseridas.filter((m) => !m.de_mim).length;
    const ehMaisNova = !existente?.ultima_em || maisRecente.enviada_em >= existente.ultima_em;

    await supabase
      .from("conversas")
      .update({
        nome: existente?.nome || nomeContato || null,
        ...(ehMaisNova ? { ultima_mensagem: resumo(maisRecente.tipo, maisRecente.texto), ultima_em: maisRecente.enviada_em } : {}),
        nao_lidas: !historico && maisRecente.de_mim ? 0 : (existente?.nao_lidas ?? 0) + novasRecebidas,
      })
      .eq("id", conversaId);
  }
}

type Linha = { wa_id: string; tipo: string; texto: string; midia_mimetype: string | null; midia_nome: string | null };

// Mensagens gravadas antes como "[mensagem não suportada]": quando chegam de novo (pela importação
// do histórico), passam a mostrar o conteúdo, ou somem se eram avisos técnicos que não aparecem no WhatsApp.
async function corrigirNaoSuportadas(supabase: Admin, conversaId: string, mensagens: MensagemEvolution[], linhas: Linha[]) {
  const legiveis = linhas.filter((l) => l.texto !== NAO_SUPORTADA);
  const tecnicas = mensagens
    .filter((m) => !lerConteudo(m.message) && !lerEvento(m.message))
    .map((m) => m.key!.id!);
  const ids = [...legiveis.map((l) => l.wa_id), ...tecnicas];
  if (!ids.length) return;

  const { data: antigas } = await supabase
    .from("mensagens")
    .select("wa_id")
    .eq("conversa_id", conversaId)
    .eq("texto", NAO_SUPORTADA)
    .in("wa_id", ids);
  if (!antigas?.length) return;

  const porId = new Map(legiveis.map((l) => [l.wa_id, l]));
  for (const { wa_id } of antigas) {
    const nova = porId.get(wa_id);
    const consulta = supabase.from("mensagens");
    const filtro = nova
      ? consulta.update({ tipo: nova.tipo, texto: nova.texto, midia_mimetype: nova.midia_mimetype, midia_nome: nova.midia_nome })
      : consulta.delete();
    await filtro.eq("conversa_id", conversaId).eq("wa_id", wa_id);
  }

  // A prévia na lista de conversas acompanha a correção.
  const { data: ultima } = await supabase
    .from("mensagens")
    .select("tipo, texto")
    .eq("conversa_id", conversaId)
    .order("enviada_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ultima) await supabase.from("conversas").update({ ultima_mensagem: resumo(ultima.tipo, ultima.texto) }).eq("id", conversaId);
}

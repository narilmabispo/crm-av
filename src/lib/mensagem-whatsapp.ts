// Converte a mensagem recebida da Evolution API num tipo e num texto para exibir no chat.

type Contexto = { stanzaId?: string; quotedMessage?: Conteudo; isForwarded?: boolean };
type Midia = {
  caption?: string;
  text?: string;
  mimetype?: string;
  fileName?: string;
  title?: string;
  contextInfo?: Contexto;
};
type Conteudo = Record<string, Midia | string | undefined | Record<string, unknown>>;

export type ConteudoLido = {
  tipo: string;
  texto: string;
  mimetype?: string;
  nome?: string;
  // Quando a mensagem responde outra (citação) ou foi encaminhada.
  respostaWaId?: string;
  respostaTexto?: string;
  encaminhada?: boolean;
};

// Tipos que têm arquivo para baixar e mostrar no chat.
export const TIPOS_MIDIA = ["imagem", "vídeo", "áudio", "documento", "figurinha"];

const ROTULOS: Record<string, string> = {
  imageMessage: "imagem",
  videoMessage: "vídeo",
  ptvMessage: "vídeo",
  audioMessage: "áudio",
  documentMessage: "documento",
  stickerMessage: "figurinha",
  lottieStickerMessage: "figurinha",
};

// Prévia curta para a lista de conversas.
export const PREVIA: Record<string, string> = {
  imagem: "📷 Foto",
  "vídeo": "🎥 Vídeo",
  "áudio": "🎤 Áudio",
  documento: "📄 Documento",
  figurinha: "🌟 Figurinha",
  "localização": "📍 Localização",
  contato: "👤 Contato",
  enquete: "📊 Enquete",
  evento: "📅 Evento",
  "ligação": "📞 Ligação",
  pedido: "🛒 Pedido",
  produto: "🛍️ Produto",
  convite: "👥 Convite de grupo",
  "pagamento": "💲 Pagamento",
};

export const NAO_SUPORTADA = "[mensagem não suportada]";

// Mensagens que não aparecem no chat do WhatsApp (reações, avisos técnicos, edições, fixar...).
const IGNORAR = [
  "reactionMessage",
  "encReactionMessage",
  "protocolMessage",
  "senderKeyDistributionMessage",
  "messageContextInfo",
  "editedMessage",
  "pollUpdateMessage",
  "encEventResponseMessage",
  "keepInChatMessage",
  "pinInChatMessage",
  "albumMessage", // só o "cabeçalho" do álbum: as fotos chegam como mensagens separadas
  "deviceSentMessage",
  "secretEncryptedMessage",
  "placeholderMessage",
  "statusMentionMessage",
];

// Algumas mensagens vêm "embrulhadas" (temporárias, visualização única, documento com legenda,
// enviadas de outro aparelho seu, menção em grupo...).
const EMBRULHOS = [
  "ephemeralMessage",
  "viewOnceMessage",
  "viewOnceMessageV2",
  "viewOnceMessageV2Extension",
  "documentWithCaptionMessage",
  "deviceSentMessage",
  "groupMentionedMessage",
  "botInvokeMessage",
  "associatedChildMessage",
  "futureProofMessage",
  "lottieStickerMessage",
];

function desembrulhar(message: Conteudo): Conteudo {
  for (const chave of EMBRULHOS) {
    const embrulho = message[chave] as { message?: Conteudo } | undefined;
    if (embrulho?.message) return desembrulhar(embrulho.message);
  }
  return message;
}

// Citação e "Encaminhada" vêm no contextInfo da mensagem.
function lerContexto(midia: Midia | undefined): Partial<ConteudoLido> {
  const ctx = midia?.contextInfo;
  if (!ctx) return {};
  const citada = ctx.quotedMessage ? lerConteudo(ctx.quotedMessage) : null;
  return {
    respostaWaId: ctx.stanzaId || undefined,
    respostaTexto: citada ? resumo(citada.tipo, citada.texto) : undefined,
    encaminhada: Boolean(ctx.isForwarded) || undefined,
  };
}

type Qualquer = Record<string, unknown> | undefined;
const txt = (...valores: unknown[]) =>
  valores
    .filter((v): v is string => typeof v === "string" && v.trim() !== "")
    .join("\n")
    .trim();
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : undefined);

// Mensagens de empresas (botões, listas, modelos), respostas a botões, contatos, localização,
// enquetes e outras que não são texto comum nem arquivo.
function lerEspeciais(message: Conteudo): ConteudoLido | null {
  const m = message as Record<string, unknown>;
  const ctx = (v: unknown) => lerContexto(obj(v) as Midia | undefined);

  const contato = obj(m.contactMessage);
  if (contato) {
    const fone = String(contato.vcard ?? "").match(/waid=(\d+)/)?.[1];
    return { tipo: "contato", texto: txt(contato.displayName as string, fone ? `+${fone}` : ""), ...ctx(contato) };
  }
  const contatos = obj(m.contactsArrayMessage);
  if (contatos) {
    const lista = (contatos.contacts as Qualquer[] | undefined) ?? [];
    return { tipo: "contato", texto: txt(contatos.displayName, lista.map((c) => c?.displayName).filter(Boolean).join(", ")) };
  }

  const local = obj(m.locationMessage) ?? obj(m.liveLocationMessage);
  if (local) {
    const mapa =
      local.degreesLatitude != null ? `https://maps.google.com/?q=${local.degreesLatitude},${local.degreesLongitude}` : "";
    return { tipo: "localização", texto: txt(local.name, local.address, local.caption, mapa), ...ctx(local) };
  }

  const enquete = obj(m.pollCreationMessage) ?? obj(m.pollCreationMessageV2) ?? obj(m.pollCreationMessageV3);
  if (enquete) {
    const opcoes = ((enquete.options as Qualquer[] | undefined) ?? []).map((o) => `• ${o?.optionName ?? ""}`);
    return { tipo: "enquete", texto: txt(enquete.name, opcoes.join("\n")) };
  }

  // Respostas a botões e listas (o contato tocou numa opção).
  const respBotao = obj(m.buttonsResponseMessage);
  if (respBotao) return { tipo: "texto", texto: txt(respBotao.selectedDisplayText, respBotao.selectedButtonId), ...ctx(respBotao) };
  const respLista = obj(m.listResponseMessage);
  if (respLista) return { tipo: "texto", texto: txt(respLista.title, respLista.description), ...ctx(respLista) };
  const respModelo = obj(m.templateButtonReplyMessage);
  if (respModelo) return { tipo: "texto", texto: txt(respModelo.selectedDisplayText), ...ctx(respModelo) };
  const respInterativa = obj(m.interactiveResponseMessage);
  if (respInterativa) return { tipo: "texto", texto: txt(obj(respInterativa.body)?.text), ...ctx(respInterativa) };

  // Mensagens de empresas com botões, listas e modelos.
  const botoes = obj(m.buttonsMessage);
  if (botoes) return { tipo: "texto", texto: txt(botoes.text, botoes.contentText, botoes.footerText) };
  const lista = obj(m.listMessage);
  if (lista) return { tipo: "texto", texto: txt(lista.title, lista.description, lista.footerText) };
  const modelo = obj(m.templateMessage);
  if (modelo) {
    const h = obj(modelo.hydratedTemplate) ?? obj(modelo.hydratedFourRowTemplate) ?? obj(obj(modelo.interactiveMessageTemplate)?.body);
    return { tipo: "texto", texto: txt(h?.hydratedTitleText, h?.hydratedContentText, h?.text, h?.hydratedFooterText) };
  }
  const interativa = obj(m.interactiveMessage);
  if (interativa)
    return { tipo: "texto", texto: txt(obj(interativa.header)?.title, obj(interativa.body)?.text, obj(interativa.footer)?.text) };
  const estruturada = obj(m.highlyStructuredMessage);
  if (estruturada) return { tipo: "texto", texto: txt(estruturada.elementName) || "[mensagem de empresa]" };

  const evento = obj(m.eventMessage);
  if (evento) return { tipo: "evento", texto: txt(evento.name, evento.description) };
  const ligacao = obj(m.callLogMesssage) ?? obj(m.callLogMessage) ?? obj(m.scheduledCallCreationMessage);
  if (ligacao) return { tipo: "ligação", texto: txt(ligacao.title) };
  const pedido = obj(m.orderMessage);
  if (pedido) return { tipo: "pedido", texto: txt(pedido.orderTitle, pedido.message) };
  const produto = obj(m.productMessage);
  if (produto) return { tipo: "produto", texto: txt(obj(produto.product)?.title, obj(produto.product)?.description) };
  const convite = obj(m.groupInviteMessage);
  if (convite) return { tipo: "convite", texto: txt(convite.groupName, convite.caption) };
  if (m.requestPaymentMessage || m.sendPaymentMessage) return { tipo: "pagamento", texto: "" };
  if (m.requestPhoneNumberMessage) return { tipo: "texto", texto: "📱 Pediu seu número de telefone" };
  return null;
}

export function lerConteudo(bruta: Conteudo | undefined): ConteudoLido | null {
  if (!bruta) return null;
  const message = desembrulhar(bruta);
  if (typeof message.conversation === "string") return { tipo: "texto", texto: message.conversation };

  const estendida = message.extendedTextMessage as Midia | undefined;
  if (estendida && typeof estendida === "object" && estendida.text)
    return { tipo: "texto", texto: estendida.text, ...lerContexto(estendida) };

  for (const [chave, tipo] of Object.entries(ROTULOS)) {
    const midia = message[chave] as Midia | undefined;
    if (midia) {
      return {
        tipo,
        texto: midia.caption ?? "",
        mimetype: midia.mimetype,
        nome: midia.fileName ?? midia.title,
        ...lerContexto(midia),
      };
    }
  }

  const especial = lerEspeciais(message);
  if (especial) return especial;

  const chaves = Object.keys(message);
  if (!chaves.length || chaves.every((c) => IGNORAR.includes(c))) return null;
  // Fica registrado nos logs da Vercel qual tipo apareceu, para dar suporte no futuro.
  console.warn("mensagem não suportada:", chaves.join(", "));
  return { tipo: "outro", texto: NAO_SUPORTADA };
}

// Reação ("👍" numa mensagem), mensagem apagada para todos ou editada pelo remetente.
export type EventoMensagem =
  | { tipo: "reacao"; alvoWaId: string; emoji: string }
  | { tipo: "apagada"; alvoWaId: string }
  | { tipo: "editada"; alvoWaId: string; texto: string };

export function lerEvento(bruta: Conteudo | undefined): EventoMensagem | null {
  if (!bruta) return null;
  const message = desembrulhar(bruta);
  const reacao = message.reactionMessage as { key?: { id?: string }; text?: string } | undefined;
  if (reacao?.key?.id) return { tipo: "reacao", alvoWaId: reacao.key.id, emoji: reacao.text ?? "" };
  const protocolo = message.protocolMessage as
    | { key?: { id?: string }; type?: string | number; editedMessage?: Conteudo }
    | undefined;
  if (protocolo?.key?.id && (protocolo.type === 0 || protocolo.type === "REVOKE"))
    return { tipo: "apagada", alvoWaId: protocolo.key.id };
  if (protocolo?.key?.id && protocolo.editedMessage) {
    const nova = lerConteudo(protocolo.editedMessage);
    if (nova?.texto) return { tipo: "editada", alvoWaId: protocolo.key.id, texto: nova.texto };
  }
  // Formato antigo de edição.
  const editada = message.editedMessage as { message?: { protocolMessage?: typeof protocolo } } | undefined;
  const p2 = editada?.message?.protocolMessage;
  if (p2?.key?.id && p2.editedMessage) {
    const nova = lerConteudo(p2.editedMessage);
    if (nova?.texto) return { tipo: "editada", alvoWaId: p2.key.id, texto: nova.texto };
  }
  return null;
}

// Texto para a lista de conversas: legenda ou a prévia do tipo.
export function resumo(tipo: string, texto: string | null) {
  if (texto) return PREVIA[tipo] ? `${PREVIA[tipo]}: ${texto}` : texto;
  return PREVIA[tipo] ?? "[mensagem]";
}

// Só atendemos conversas individuais: grupos, status e canais ficam de fora.
export function ehConversaIndividual(jid: string) {
  return jid.endsWith("@s.whatsapp.net") || jid.endsWith("@lid");
}

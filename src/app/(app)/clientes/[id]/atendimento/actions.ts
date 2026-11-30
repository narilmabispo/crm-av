"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import * as evolution from "@/lib/evolution";
import { TIPOS_MIDIA, ehConversaIndividual, resumo } from "@/lib/mensagem-whatsapp";
import { garantirArquivo, linkTemporario } from "@/lib/midia";
import { salvarMensagens, type MensagemEvolution } from "@/lib/salvar-mensagens";

export type Conexao = { status: string; qr_code: string | null; numero: string | null };

// Confere que o cliente pertence à assistente logada (as regras do banco filtram a consulta).
async function clienteDaAssistente(clienteId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("clientes").select("id, assistente_id").eq("id", clienteId).single();
  if (!data) throw new Error("Cliente não encontrado");
  return data;
}

const VARIAVEIS = ["EVOLUTION_API_URL", "EVOLUTION_API_KEY", "SUPABASE_SERVICE_ROLE_KEY", "APP_URL", "WEBHOOK_SECRET"];

// Traduz a falha da Evolution API numa mensagem que diz o que conferir na configuração.
function explicarErro(e: unknown): string {
  if (!(e instanceof evolution.ErroEvolution)) return "Erro inesperado no servidor do WhatsApp.";
  if (e.status === 0) return `Não consegui acessar o servidor do WhatsApp. Confira o EVOLUTION_API_URL na Vercel. (${e.corpo.slice(0, 120)})`;
  if (e.status === 401 || (e.status === 403 && /unauthorized|forbidden/i.test(e.corpo)))
    return "O servidor do WhatsApp recusou a chave. Confira o EVOLUTION_API_KEY na Vercel.";
  if (e.status === 404) return "Endereço do servidor do WhatsApp incompleto. Confira o EVOLUTION_API_URL na Vercel.";
  return `O servidor do WhatsApp respondeu com erro ${e.status}: ${e.corpo.slice(0, 160)}`;
}

export async function conectarWhatsapp(clienteId: string): Promise<{ conexao?: Conexao; erro?: string }> {
  const faltando = VARIAVEIS.filter((v) => !process.env[v]?.trim());
  if (faltando.length) return { erro: `Falta configurar na Vercel: ${faltando.join(", ")}.` };

  const cliente = await clienteDaAssistente(clienteId);
  const admin = createAdminClient();
  const instancia = `av-${cliente.id}`;

  const { data: existente, error: erroBanco } = await admin
    .from("conexoes_whatsapp")
    .select("id")
    .eq("cliente_id", cliente.id)
    .maybeSingle();
  if (erroBanco) return { erro: "Não consegui acessar o banco de dados. Confira o SUPABASE_SERVICE_ROLE_KEY na Vercel." };

  let qr: string | null = null;
  try {
    if (existente) {
      qr = (await evolution.gerarQrCode(instancia)).base64 ?? null;
    } else {
      try {
        qr = (await evolution.criarInstancia(instancia)).qrcode?.base64 ?? null;
      } catch (e) {
        // A instância já existe no servidor (por exemplo, de uma tentativa anterior): só pede um QR Code novo.
        if (!(e instanceof evolution.ErroEvolution && /already in use/i.test(e.corpo))) throw e;
        qr = (await evolution.gerarQrCode(instancia)).base64 ?? null;
      }
    }
  } catch (e) {
    console.error("conectarWhatsapp", e);
    return { erro: explicarErro(e) };
  }
  await evolution.configurarInstancia(instancia).catch((e) => console.error("configurarInstancia", e));

  const conexao = { status: "aguardando_qr", qr_code: qr, numero: null };
  const { error: erroSalvar } = await admin.from("conexoes_whatsapp").upsert(
    {
      cliente_id: cliente.id,
      assistente_id: cliente.assistente_id,
      instancia,
      ...conexao,
      atualizado_em: new Date().toISOString(),
    },
    { onConflict: "cliente_id" },
  );
  if (erroSalvar) return { erro: "Não consegui salvar a conexão no banco. Confira o SUPABASE_SERVICE_ROLE_KEY na Vercel." };
  return { conexao };
}

// Chamado enquanto o QR Code está na tela: confirma o estado direto na Evolution API,
// caso o aviso pelo webhook demore ou se perca.
export async function verificarConexao(clienteId: string): Promise<Conexao> {
  const cliente = await clienteDaAssistente(clienteId);
  const admin = createAdminClient();
  const { data } = await admin
    .from("conexoes_whatsapp")
    .select("instancia, status, qr_code, numero")
    .eq("cliente_id", cliente.id)
    .maybeSingle();
  if (!data) return { status: "desconectado", qr_code: null, numero: null };

  const estado = await evolution.estadoConexao(data.instancia).catch(() => null);
  if (estado === "open" && data.status !== "conectado") {
    await admin
      .from("conexoes_whatsapp")
      .update({ status: "conectado", qr_code: null, atualizado_em: new Date().toISOString() })
      .eq("cliente_id", cliente.id);
    revalidatePath(`/clientes/${clienteId}`);
    return { status: "conectado", qr_code: null, numero: data.numero };
  }
  return { status: data.status, qr_code: data.qr_code, numero: data.numero };
}

export async function desconectarWhatsapp(clienteId: string) {
  const cliente = await clienteDaAssistente(clienteId);
  const admin = createAdminClient();
  await evolution.desconectar(`av-${cliente.id}`);
  await admin
    .from("conexoes_whatsapp")
    .update({ status: "desconectado", qr_code: null, atualizado_em: new Date().toISOString() })
    .eq("cliente_id", cliente.id);
  revalidatePath(`/clientes/${clienteId}`);
}

type Envio = {
  tipo: string;
  texto: string;
  midia_path?: string;
  midia_mimetype?: string;
  midia_nome?: string;
  resposta_wa_id?: string;
  resposta_texto?: string;
  encaminhada?: boolean;
};

// Colunas da migração 0005: se o banco ainda não tem, a mensagem é gravada sem elas.
const COLUNAS_NOVAS = ["resposta_wa_id", "resposta_texto", "encaminhada"] as const;

// Confere a conversa e a conexão, envia pelo WhatsApp e registra a mensagem no chat.
async function enviar(
  conversaId: string,
  envio: Envio,
  mandar: (instancia: string, jid: string) => Promise<{ key?: { id?: string } }>,
): Promise<{ erro?: string }> {
  const supabase = await createClient();
  const { data: conversa } = await supabase
    .from("conversas")
    .select("id, jid, cliente_id, assistente_id")
    .eq("id", conversaId)
    .single();
  if (!conversa) return { erro: "Conversa não encontrada." };

  const admin = createAdminClient();
  const { data: conexao } = await admin
    .from("conexoes_whatsapp")
    .select("instancia, status")
    .eq("cliente_id", conversa.cliente_id)
    .single();
  if (conexao?.status !== "conectado") return { erro: "O WhatsApp deste cliente está desconectado." };

  let waId: string | undefined;
  try {
    waId = (await mandar(conexao.instancia, conversa.jid)).key?.id;
  } catch (e) {
    console.error("enviar", e);
    return { erro: `Não foi possível enviar. ${explicarErro(e)}` };
  }

  const agora = new Date().toISOString();
  const linha: Record<string, unknown> = {
    conversa_id: conversa.id,
    assistente_id: conversa.assistente_id,
    wa_id: waId ?? `local-${crypto.randomUUID()}`,
    de_mim: true,
    enviada_em: agora,
    ...envio,
  };
  // Sem ignorar duplicadas: se o aviso do WhatsApp chegou antes, completamos com o arquivo.
  const { error } = await admin.from("mensagens").upsert(linha, { onConflict: "conversa_id,wa_id" });
  if (error) {
    for (const c of COLUNAS_NOVAS) delete linha[c];
    await admin.from("mensagens").upsert(linha, { onConflict: "conversa_id,wa_id" });
  }
  await admin
    .from("conversas")
    .update({ ultima_mensagem: resumo(envio.tipo, envio.texto), ultima_em: agora, nao_lidas: 0 })
    .eq("id", conversa.id);
  return {};
}

export async function enviarMensagem(
  conversaId: string,
  texto: string,
  respostaA?: string,
): Promise<{ erro?: string }> {
  const limpo = texto.trim();
  if (!limpo) return {};
  let citada: evolution.Citada | undefined;
  let extra: Partial<Envio> = {};
  if (respostaA) {
    const original = await mensagemDaAssistente(respostaA);
    if (original) {
      const previa = resumo(original.tipo, original.texto);
      extra = { resposta_wa_id: original.wa_id, resposta_texto: previa };
      if (!original.wa_id.startsWith("local-"))
        citada = { waId: original.wa_id, deMim: original.de_mim, texto: original.texto || previa };
    }
  }
  return enviar(conversaId, { tipo: "texto", texto: limpo, ...extra }, (instancia, jid) =>
    evolution.enviarTexto(instancia, jid, limpo, citada),
  );
}

// ---------- Menu da mensagem: reagir, apagar, fixar, favoritar, encaminhar ----------

type MensagemCompleta = {
  id: string;
  wa_id: string;
  de_mim: boolean;
  tipo: string;
  texto: string | null;
  midia_path: string | null;
  midia_mimetype: string | null;
  midia_nome: string | null;
  assistente_id: string;
  conversa_id: string;
  conversa: { jid: string; cliente_id: string };
};

// As regras do banco só devolvem mensagens da assistente logada.
async function mensagemDaAssistente(id: string): Promise<MensagemCompleta | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("mensagens")
    .select(
      "id, wa_id, de_mim, tipo, texto, midia_path, midia_mimetype, midia_nome, assistente_id, conversa_id, conversa:conversas(jid, cliente_id)",
    )
    .eq("id", id)
    .maybeSingle();
  return (data as unknown as MensagemCompleta) ?? null;
}

async function instanciaConectada(clienteId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("conexoes_whatsapp")
    .select("instancia, status")
    .eq("cliente_id", clienteId)
    .maybeSingle();
  return data?.status === "conectado" ? data.instancia : null;
}

const SEM_MIGRACAO = "Falta aplicar a migração 0005 no Supabase para usar esta função.";

async function atualizarMensagem(id: string, mudanca: Record<string, unknown>) {
  const { error } = await createAdminClient().from("mensagens").update(mudanca).eq("id", id);
  if (error) console.error("atualizarMensagem", error.message);
  return error ? { erro: SEM_MIGRACAO } : {};
}

export async function reagirMensagem(id: string, emoji: string): Promise<{ erro?: string }> {
  const msg = await mensagemDaAssistente(id);
  if (!msg) return { erro: "Mensagem não encontrada." };
  if (msg.wa_id.startsWith("local-")) return { erro: "Essa mensagem não pode receber reação." };
  const instancia = await instanciaConectada(msg.conversa.cliente_id);
  if (!instancia) return { erro: "O WhatsApp deste cliente está desconectado." };
  try {
    await evolution.reagir(instancia, msg.conversa.jid, { waId: msg.wa_id, deMim: msg.de_mim }, emoji);
  } catch (e) {
    console.error("reagirMensagem", e);
    return { erro: `Não foi possível reagir. ${explicarErro(e)}` };
  }
  return atualizarMensagem(id, { minha_reacao: emoji || null });
}

export async function apagarMensagem(id: string, paraTodos: boolean): Promise<{ erro?: string }> {
  const msg = await mensagemDaAssistente(id);
  if (!msg) return { erro: "Mensagem não encontrada." };
  if (paraTodos) {
    if (!msg.de_mim) return { erro: "Só dá para apagar para todos as mensagens que você enviou." };
    const instancia = await instanciaConectada(msg.conversa.cliente_id);
    if (!instancia) return { erro: "O WhatsApp deste cliente está desconectado." };
    if (!msg.wa_id.startsWith("local-")) {
      try {
        await evolution.apagarParaTodos(instancia, msg.conversa.jid, msg.wa_id);
      } catch (e) {
        console.error("apagarMensagem", e);
        return { erro: `O WhatsApp não deixou apagar. ${explicarErro(e)}` };
      }
    }
  }
  return atualizarMensagem(id, { apagada: paraTodos ? "todos" : "mim", fixada: false });
}

export async function marcarMensagem(
  id: string,
  campo: "fixada" | "favorita",
  valor: boolean,
): Promise<{ erro?: string }> {
  const msg = await mensagemDaAssistente(id);
  if (!msg) return { erro: "Mensagem não encontrada." };
  return atualizarMensagem(id, { [campo]: valor });
}

// O WhatsApp não tem um "encaminhar" pela API: a mensagem é enviada de novo para cada conversa escolhida.
export async function encaminharMensagem(id: string, conversaIds: string[]): Promise<{ erro?: string; enviadas?: number }> {
  const msg = await mensagemDaAssistente(id);
  if (!msg) return { erro: "Mensagem não encontrada." };
  const texto = msg.texto ?? "";

  let url: string | null = null;
  let caminho: string | null = null;
  if (msg.tipo !== "texto") {
    if (!TIPOS_MIDIA.includes(msg.tipo)) return { erro: "Esse tipo de mensagem não pode ser encaminhado." };
    const admin = createAdminClient();
    caminho = await garantirArquivo(admin, { ...msg, cliente_id: msg.conversa.cliente_id });
    url = caminho ? await linkTemporario(admin, caminho, 600) : null;
    if (!caminho || !url) return { erro: "O arquivo dessa mensagem não está mais disponível." };
  }

  const mime = msg.midia_mimetype ?? "application/octet-stream";
  const nome = msg.midia_nome ?? "arquivo";
  const base = { encaminhada: true, midia_path: caminho ?? undefined, midia_mimetype: msg.midia_mimetype ?? undefined, midia_nome: msg.midia_nome ?? undefined };

  let enviadas = 0;
  const erros: string[] = [];
  for (const destinoId of conversaIds.slice(0, 5)) {
    const r = await enviar(destinoId, { ...base, tipo: msg.tipo, texto }, (instancia, jid) => {
      switch (msg.tipo) {
        case "texto":
          return evolution.enviarTexto(instancia, jid, texto);
        case "áudio":
          return evolution.enviarAudio(instancia, jid, url!);
        case "figurinha":
          return evolution.enviarFigurinha(instancia, jid, url!);
        default: {
          const tipo = msg.tipo === "imagem" ? "image" : msg.tipo === "vídeo" ? "video" : "document";
          return evolution.enviarMidia(instancia, jid, { tipo, url: url!, mimetype: mime, nome, legenda: texto });
        }
      }
    });
    if (r.erro) erros.push(r.erro);
    else enviadas++;
  }
  return erros.length ? { erro: erros[0], enviadas } : { enviadas };
}

// Favoritar, fixar e marcar como não lida (conversa).
export async function alternarConversa(
  conversaId: string,
  campo: "favorita" | "fixada",
  valor: boolean,
): Promise<{ erro?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("conversas").update({ [campo]: valor }).eq("id", conversaId);
  return error ? { erro: SEM_MIGRACAO } : {};
}

export async function marcarComoNaoLida(conversaId: string) {
  const supabase = await createClient();
  await supabase.from("conversas").update({ nao_lidas: 1 }).eq("id", conversaId);
}

type Arquivo = { caminho: string; mimetype: string; nome: string; legenda?: string };

// O navegador já subiu o arquivo para a pasta da assistente no Supabase; aqui ele vai para o WhatsApp.
export async function enviarArquivo(conversaId: string, arquivo: Arquivo): Promise<{ erro?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !arquivo.caminho.startsWith(`${user.id}/`)) return { erro: "Arquivo inválido." };

  const admin = createAdminClient();
  const url = await linkTemporario(admin, arquivo.caminho, 600);
  if (!url) return { erro: "Não encontrei o arquivo enviado. Tente de novo." };

  const mime = arquivo.mimetype || "application/octet-stream";
  const legenda = arquivo.legenda?.trim() ?? "";
  const base = { texto: legenda, midia_path: arquivo.caminho, midia_mimetype: mime, midia_nome: arquivo.nome };

  if (mime.startsWith("audio/")) {
    return enviar(conversaId, { ...base, tipo: "áudio", texto: "" }, (instancia, jid) =>
      evolution.enviarAudio(instancia, jid, url),
    );
  }
  const tipo = mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "document";
  const rotulo = { image: "imagem", video: "vídeo", document: "documento" }[tipo];
  return enviar(conversaId, { ...base, tipo: rotulo }, (instancia, jid) =>
    evolution.enviarMidia(instancia, jid, { tipo, url, mimetype: mime, nome: arquivo.nome, legenda }),
  );
}

// Figurinhas que a assistente já recebeu, para reaproveitar no envio.
export async function listarFigurinhas(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("mensagens")
    .select("id")
    .eq("tipo", "figurinha")
    .order("enviada_em", { ascending: false })
    .limit(40);
  return (data ?? []).map((m) => m.id);
}

export async function enviarFigurinha(conversaId: string, mensagemOrigemId: string): Promise<{ erro?: string }> {
  const supabase = await createClient();
  const { data: origem } = await supabase
    .from("mensagens")
    .select("id, wa_id, assistente_id, midia_path, midia_mimetype, conversa:conversas(cliente_id)")
    .eq("id", mensagemOrigemId)
    .single();
  if (!origem) return { erro: "Figurinha não encontrada." };

  const admin = createAdminClient();
  const caminho = await garantirArquivo(admin, {
    ...origem,
    cliente_id: (origem.conversa as unknown as { cliente_id: string }).cliente_id,
  });
  const url = caminho ? await linkTemporario(admin, caminho, 600) : null;
  if (!caminho || !url) return { erro: "Essa figurinha não está mais disponível." };

  return enviar(
    conversaId,
    { tipo: "figurinha", texto: "", midia_path: caminho, midia_mimetype: origem.midia_mimetype ?? "image/webp" },
    (instancia, jid) => evolution.enviarFigurinha(instancia, jid, url),
  );
}

export async function marcarComoLida(conversaId: string) {
  const supabase = await createClient();
  await supabase.from("conversas").update({ nao_lidas: 0 }).eq("id", conversaId);
}

const LIMITE_CONVERSAS = 40;
const LIMITE_MENSAGENS = 50;

// Traz para a plataforma as conversas que o servidor do WhatsApp já guardou
// (o histórico que o WhatsApp entrega quando o aparelho é conectado).
export async function importarHistorico(clienteId: string): Promise<{ conversas?: number; erro?: string }> {
  const cliente = await clienteDaAssistente(clienteId);
  const admin = createAdminClient();
  const instancia = `av-${cliente.id}`;
  const conexao = { cliente_id: cliente.id, assistente_id: cliente.assistente_id };

  try {
    await evolution.configurarInstancia(instancia).catch((e) => console.error("configurarInstancia", e));
    const [chats, nomes] = await Promise.all([evolution.listarConversas(instancia), evolution.listarNomes(instancia)]);
    for (const c of chats) if (c.nome && !nomes.has(c.jid)) nomes.set(c.jid, c.nome);
    const jids = chats.map((c) => c.jid).filter(ehConversaIndividual).slice(0, LIMITE_CONVERSAS);

    let importadas = 0;
    for (let i = 0; i < jids.length; i += 5) {
      const lote = jids.slice(i, i + 5);
      await Promise.all(
        lote.map(async (jid) => {
          const mensagens = (await evolution.listarMensagens(instancia, jid, LIMITE_MENSAGENS)) as MensagemEvolution[];
          if (!mensagens.length) return;
          await salvarMensagens(admin, conexao, mensagens, { historico: true, nomes });
          importadas++;
        }),
      );
    }
    revalidatePath(`/clientes/${clienteId}`);
    return { conversas: importadas };
  } catch (e) {
    console.error("importarHistorico", e);
    return { erro: explicarErro(e) };
  }
}

// Abre (ou reaproveita) uma conversa com um número digitado pela assistente.
export async function novaConversa(clienteId: string, numeroDigitado: string): Promise<{ conversaId?: string; erro?: string }> {
  const cliente = await clienteDaAssistente(clienteId);
  let numero = numeroDigitado.replace(/\D/g, "");
  if (numero.length === 10 || numero.length === 11) numero = "55" + numero; // DDD + número, sem o 55
  if (numero.length < 12 || numero.length > 15) return { erro: "Número inválido. Digite com DDD, ex.: (73) 98805-4315." };

  const admin = createAdminClient();
  const { data: conexao } = await admin
    .from("conexoes_whatsapp")
    .select("instancia, status")
    .eq("cliente_id", clienteId)
    .single();
  if (conexao?.status !== "conectado") return { erro: "O WhatsApp deste cliente está desconectado." };

  let jid = `${numero}@s.whatsapp.net`;
  try {
    const r = await evolution.verificarNumero(conexao.instancia, numero);
    if (!r.existe) return { erro: "Esse número não tem WhatsApp." };
    if (r.jid) jid = r.jid;
  } catch (e) {
    console.error("verificarNumero", e); // se a checagem falhar, seguimos com o número digitado
  }

  const { data: existente } = await admin
    .from("conversas")
    .select("id")
    .eq("cliente_id", clienteId)
    .eq("jid", jid)
    .maybeSingle();
  if (existente) return { conversaId: existente.id };

  const { data: nova, error } = await admin
    .from("conversas")
    .insert({ cliente_id: clienteId, assistente_id: cliente.assistente_id, jid, ultima_em: new Date().toISOString() })
    .select("id")
    .single();
  if (error || !nova) return { erro: "Não foi possível abrir a conversa." };
  return { conversaId: nova.id };
}

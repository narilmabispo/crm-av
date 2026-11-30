"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icone } from "@/components/Icone";
import { createClient } from "@/lib/supabase/client";
import type { Etiqueta } from "@/lib/etiquetas";
import {
  alternarConversa,
  apagarMensagem,
  marcarComoLida,
  marcarComoNaoLida,
  marcarMensagem,
  reagirMensagem,
} from "./actions";
import { AcoesConversa } from "./AcoesConversa";
import { Bolha } from "./Bolha";
import { Composer } from "./Composer";
import { Avatar, Encaminhar } from "./Encaminhar";
import { previa, rotuloDia, telefone, titulo } from "./formato";
import { ListaConversas } from "./ListaConversas";
import { MenuMensagem, type AcaoMensagem } from "./MenuMensagem";

export type Conversa = {
  id: string;
  jid: string;
  nome: string | null;
  ultima_mensagem: string | null;
  ultima_em: string | null;
  nao_lidas: number;
  favorita?: boolean;
  fixada?: boolean;
};

export type Mensagem = {
  id: string;
  wa_id: string;
  de_mim: boolean;
  tipo: string;
  texto: string | null;
  midia_nome: string | null;
  enviada_em: string;
  resposta_wa_id?: string | null;
  resposta_texto?: string | null;
  encaminhada?: boolean;
  minha_reacao?: string | null;
  reacao_contato?: string | null;
  fixada?: boolean;
  favorita?: boolean;
  apagada?: "todos" | "mim" | null;
};

type Props = {
  clienteId: string;
  numero: string | null;
  conversas: Conversa[];
  selecionada: Conversa | null;
  mensagens: Mensagem[];
  etiquetas: Etiqueta[];
  // Etiquetas de cada conversa: id da conversa -> ids das etiquetas.
  marcacoes: Record<string, string[]>;
  hoje: string;
};

type MenuAberto = { m: Mensagem; ancora: DOMRect; soReacoes: boolean };

export function Inbox({
  clienteId,
  numero,
  conversas: iniciais,
  selecionada: selecionadaInicial,
  mensagens: msgsIniciais,
  etiquetas,
  marcacoes,
  hoje,
}: Props) {
  const [conversas, setConversas] = useState(iniciais);
  const [mensagens, setMensagens] = useState(msgsIniciais);
  const [menu, setMenu] = useState<MenuAberto | null>(null);
  const [respondendo, setRespondendo] = useState<Mensagem | null>(null);
  const [encaminhando, setEncaminhando] = useState<Mensagem | null>(null);
  const [aviso, setAviso] = useState<string>();
  const [destaque, setDestaque] = useState<string>();
  const [buscaChat, setBuscaChat] = useState<string | null>(null);
  const [soFavoritas, setSoFavoritas] = useState(false);
  const [opcoesChat, setOpcoesChat] = useState(false);
  const [fixadaAtual, setFixadaAtual] = useState(0);
  const areaChat = useRef<HTMLDivElement>(null);
  const totalAnterior = useRef(0);
  const router = useRouter();

  useEffect(() => {
    setConversas(iniciais);
  }, [iniciais]);
  useEffect(() => {
    setMensagens(msgsIniciais);
  }, [msgsIniciais]);

  const selecionadaId = selecionadaInicial?.id;
  // A conversa aberta usa o estado local (favorita/fixada mudam na hora).
  const selecionada = conversas.find((c) => c.id === selecionadaId) ?? selecionadaInicial;

  // Ao trocar de conversa, limpa resposta, busca e filtros.
  useEffect(() => {
    setRespondendo(null);
    setBuscaChat(null);
    setSoFavoritas(false);
    setFixadaAtual(0);
    totalAnterior.current = 0;
    if (selecionadaId) marcarComoLida(selecionadaId);
  }, [selecionadaId]);

  // Desce até o fim só quando chega mensagem nova (reagir ou fixar não mexe na rolagem).
  useEffect(() => {
    const el = areaChat.current;
    if (el && mensagens.length > totalAnterior.current) el.scrollTop = el.scrollHeight;
    totalAnterior.current = mensagens.length;
  }, [mensagens]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(undefined), 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  // Atualiza a lista de conversas e o chat aberto em tempo real.
  useEffect(() => {
    const supabase = createClient();
    const canal = supabase
      // Nome único por montagem: reaproveitar um canal já assinado derruba a página.
      .channel(`atendimento-${clienteId}-${selecionadaId ?? "lista"}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversas", filter: `cliente_id=eq.${clienteId}` },
        ({ new: nova }) => {
          const c = nova as Conversa;
          if (!c?.id) return;
          setConversas((atuais) =>
            [c, ...atuais.filter((x) => x.id !== c.id)].sort((a, b) =>
              (b.ultima_em ?? "").localeCompare(a.ultima_em ?? ""),
            ),
          );
        },
      );
    if (selecionadaId) {
      canal.on(
        "postgres_changes",
        { event: "*", schema: "public", table: "mensagens", filter: `conversa_id=eq.${selecionadaId}` },
        ({ eventType, new: nova }) => {
          const m = nova as Mensagem;
          if (!m?.id) return;
          if (eventType === "UPDATE") {
            setMensagens((atuais) =>
              m.apagada === "mim" ? atuais.filter((x) => x.id !== m.id) : atuais.map((x) => (x.id === m.id ? { ...x, ...m } : x)),
            );
            return;
          }
          if (eventType !== "INSERT") return;
          setMensagens((atuais) => (atuais.some((x) => x.id === m.id) ? atuais : [...atuais, m]));
          if (!m.de_mim) marcarComoLida(selecionadaId);
        },
      );
    }
    canal.subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [clienteId, selecionadaId]);

  // Garantia caso o tempo real não chegue: busca novidades a cada poucos segundos com a aba aberta.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 4000);
    return () => clearInterval(timer);
  }, [router]);

  // ---------- Ações das mensagens (atualizam a tela na hora e desfazem se der erro) ----------

  const mudarMensagem = (id: string, mudanca: Partial<Mensagem>) =>
    setMensagens((atuais) => atuais.map((x) => (x.id === id ? { ...x, ...mudanca } : x)));

  const tentar = async (acao: Promise<{ erro?: string }>, desfazer: () => void, ok?: string) => {
    const r = await acao;
    if (r.erro) {
      desfazer();
      setAviso(r.erro);
    } else {
      if (ok) setAviso(ok);
      router.refresh();
    }
  };

  const reagir = (m: Mensagem, emoji: string) => {
    setMenu(null);
    mudarMensagem(m.id, { minha_reacao: emoji || null });
    tentar(reagirMensagem(m.id, emoji), () => mudarMensagem(m.id, { minha_reacao: m.minha_reacao }));
  };

  const executar = async (m: Mensagem, acao: AcaoMensagem) => {
    setMenu(null);
    switch (acao) {
      case "responder":
        setRespondendo(m);
        break;
      case "copiar":
        try {
          await navigator.clipboard.writeText(m.texto ?? "");
          setAviso("Mensagem copiada.");
        } catch {
          setAviso("O navegador não deixou copiar.");
        }
        break;
      case "encaminhar":
        setEncaminhando(m);
        break;
      case "fixar":
        mudarMensagem(m.id, { fixada: !m.fixada });
        setFixadaAtual(0);
        tentar(
          marcarMensagem(m.id, "fixada", !m.fixada),
          () => mudarMensagem(m.id, { fixada: m.fixada }),
          m.fixada ? "Mensagem desafixada." : "Mensagem fixada no topo do chat.",
        );
        break;
      case "favoritar":
        mudarMensagem(m.id, { favorita: !m.favorita });
        tentar(marcarMensagem(m.id, "favorita", !m.favorita), () => mudarMensagem(m.id, { favorita: m.favorita }));
        break;
      case "apagar-mim":
        setMensagens((atuais) => atuais.filter((x) => x.id !== m.id));
        tentar(apagarMensagem(m.id, false), () => setMensagens(msgsIniciais), "Mensagem apagada para você.");
        break;
      case "apagar-todos":
        mudarMensagem(m.id, { apagada: "todos", fixada: false });
        tentar(apagarMensagem(m.id, true), () => mudarMensagem(m.id, { apagada: null, fixada: m.fixada }));
        break;
    }
  };

  const alternar = (c: Conversa, campo: "favorita" | "fixada") => {
    const valor = !c[campo];
    const aplicar = (v: boolean) => setConversas((atuais) => atuais.map((x) => (x.id === c.id ? { ...x, [campo]: v } : x)));
    aplicar(valor);
    tentar(alternarConversa(c.id, campo, valor), () => aplicar(!valor));
  };

  const marcarNaoLida = async (c: Conversa) => {
    setConversas((atuais) => atuais.map((x) => (x.id === c.id ? { ...x, nao_lidas: Math.max(1, x.nao_lidas) } : x)));
    await marcarComoNaoLida(c.id);
    if (c.id === selecionadaId) router.push(`/clientes/${clienteId}?aba=atendimento`);
  };

  // Rola até a mensagem citada ou fixada e pisca a borda.
  const irPara = (waId: string) => {
    const el = document.getElementById(`msg-${waId}`);
    if (!el) return setAviso("Essa mensagem é mais antiga e não está carregada.");
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setDestaque(waId);
    setTimeout(() => setDestaque(undefined), 1600);
  };

  // ---------- Montagem da tela ----------

  const nomeContato = selecionada ? titulo(selecionada) : "";
  const porWaId = new Map(mensagens.map((m) => [m.wa_id, m]));
  const fixadas = mensagens.filter((m) => m.fixada && m.apagada !== "todos").reverse();
  const fixada = fixadas[fixadaAtual % Math.max(1, fixadas.length)];
  const termo = buscaChat?.trim().toLowerCase() ?? "";
  const exibidas = mensagens.filter(
    (m) => (!soFavoritas || m.favorita) && (!termo || (m.texto ?? "").toLowerCase().includes(termo)),
  );

  return (
    <div className="relative grid h-[calc(100dvh-15rem)] min-h-[560px] grid-cols-1 overflow-hidden rounded-2xl border border-wa-borda bg-wa-fundo text-wa-texto shadow-xl md:grid-cols-[minmax(300px,30%)_1fr]">
      <ListaConversas
        clienteId={clienteId}
        numero={numero}
        conversas={conversas}
        selecionadaId={selecionadaId}
        etiquetas={etiquetas}
        marcacoes={marcacoes}
        aoAlternar={alternar}
        aoMarcarNaoLida={marcarNaoLida}
        oculta={Boolean(selecionada)}
      />

      {selecionada ? (
        <section className="flex min-h-0 flex-col">
          <header className="flex items-center gap-3 border-b border-wa-borda bg-wa-fundo px-3 py-2">
            <Link href={`/clientes/${clienteId}?aba=atendimento`} className="p-1 text-wa-suave md:hidden" aria-label="Voltar">
              <Icone nome="voltar" className="h-5 w-5" />
            </Link>
            <Avatar />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] text-wa-texto">{nomeContato}</p>
              <p className="truncate text-xs text-wa-suave">
                {(selecionada.nome && telefone(selecionada.jid)) || "WhatsApp"}
              </p>
            </div>
            <div className="hidden lg:block">
              <AcoesConversa
                key={selecionada.id}
                clienteId={clienteId}
                conversaId={selecionada.id}
                nomeContato={nomeContato}
                etiquetas={etiquetas}
                marcadas={marcacoes[selecionada.id] ?? []}
                hoje={hoje}
              />
            </div>
            <button
              type="button"
              title="Pesquisar no chat"
              onClick={() => setBuscaChat((v) => (v === null ? "" : null))}
              className={`rounded-full p-2 hover:text-wa-texto ${buscaChat !== null ? "bg-wa-campo text-wa-texto" : "text-wa-suave hover:bg-wa-hover"}`}
            >
              <Icone nome="busca" className="h-5 w-5" />
            </button>
            <div className="relative">
              <button
                type="button"
                title="Mais opções"
                onClick={() => setOpcoesChat((v) => !v)}
                className={`rounded-full p-2 hover:text-wa-texto ${opcoesChat ? "bg-wa-campo text-wa-texto" : "text-wa-suave hover:bg-wa-hover"}`}
              >
                <Icone nome="pontos" className="h-5 w-5" />
              </button>
              {opcoesChat && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setOpcoesChat(false)} />
                  <ul className="absolute top-full right-0 z-40 mt-1 w-60 rounded-xl bg-wa-painel py-2 text-sm text-wa-texto shadow-2xl ring-1 ring-white/5">
                    {[
                      { rotulo: soFavoritas ? "Mostrar todas as mensagens" : "Mensagens favoritas", acao: () => setSoFavoritas((v) => !v) },
                      { rotulo: selecionada.favorita ? "Remover dos favoritos" : "Adicionar aos favoritos", acao: () => alternar(selecionada, "favorita") },
                      { rotulo: selecionada.fixada ? "Desafixar conversa" : "Fixar conversa", acao: () => alternar(selecionada, "fixada") },
                      { rotulo: "Marcar como não lida", acao: () => marcarNaoLida(selecionada) },
                      { rotulo: "Fechar conversa", acao: () => router.push(`/clientes/${clienteId}?aba=atendimento`) },
                    ].map((i) => (
                      <li key={i.rotulo}>
                        <button
                          type="button"
                          onClick={() => {
                            setOpcoesChat(false);
                            i.acao();
                          }}
                          className="w-full px-5 py-2.5 text-left hover:bg-wa-hover"
                        >
                          {i.rotulo}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </header>

          {/* Etiquetas e lembrete em telas menores */}
          <div className="border-b border-wa-borda bg-wa-fundo px-3 py-1.5 lg:hidden">
            <AcoesConversa
              key={selecionada.id}
              clienteId={clienteId}
              conversaId={selecionada.id}
              nomeContato={nomeContato}
              etiquetas={etiquetas}
              marcadas={marcacoes[selecionada.id] ?? []}
              hoje={hoje}
            />
          </div>

          {buscaChat !== null && (
            <div className="flex items-center gap-3 border-b border-wa-borda bg-wa-fundo px-4 py-2">
              <Icone nome="busca" className="h-4 w-4 text-wa-suave" />
              <input
                autoFocus
                value={buscaChat}
                onChange={(e) => setBuscaChat(e.target.value)}
                placeholder="Pesquisar mensagens nesta conversa"
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-wa-suave"
              />
              {termo && <span className="text-xs text-wa-suave">{exibidas.length} encontrada(s)</span>}
              <button type="button" onClick={() => setBuscaChat(null)} aria-label="Fechar busca" className="text-wa-suave">
                <Icone nome="fechar" className="h-4 w-4" />
              </button>
            </div>
          )}

          {fixada && (
            <button
              type="button"
              onClick={() => {
                irPara(fixada.wa_id);
                setFixadaAtual((i) => i + 1);
              }}
              className="flex items-center gap-3 border-b border-wa-borda bg-wa-fundo px-4 py-2 text-left hover:bg-wa-hover"
            >
              {fixadas.length > 1 && (
                <span className="flex flex-col gap-0.5">
                  {fixadas.slice(0, 3).map((f, i) => (
                    <span key={f.id} className={`h-2 w-0.5 rounded ${i === fixadaAtual % fixadas.length ? "bg-wa-verde" : "bg-wa-suave/40"}`} />
                  ))}
                </span>
              )}
              <Icone nome="fixar" className="h-4 w-4 shrink-0 text-wa-suave" />
              <span className="min-w-0 flex-1 truncate text-sm text-wa-suave">{previa(fixada)}</span>
            </button>
          )}

          {soFavoritas && (
            <p className="flex items-center justify-between border-b border-wa-borda bg-wa-fundo px-4 py-2 text-sm text-wa-suave">
              Mostrando só as mensagens favoritas
              <button type="button" onClick={() => setSoFavoritas(false)} className="text-wa-verde">
                Ver todas
              </button>
            </p>
          )}

          <div ref={areaChat} className="wa-papel wa-rolagem min-h-0 flex-1 space-y-1 overflow-y-auto px-[4%] py-4">
            {exibidas.length === 0 && (
              <p className="mx-auto mt-6 w-fit rounded-lg bg-wa-painel px-4 py-2 text-center text-sm text-wa-suave">
                {termo || soFavoritas ? "Nenhuma mensagem encontrada." : "Nenhuma mensagem ainda. Mande a primeira!"}
              </p>
            )}
            {exibidas.map((m, i) => {
              const dia = rotuloDia(m.enviada_em);
              const novoDia = i === 0 || rotuloDia(exibidas[i - 1].enviada_em) !== dia;
              const citada = m.resposta_wa_id ? porWaId.get(m.resposta_wa_id) : undefined;
              return (
                <Fragment key={m.id}>
                  {novoDia && (
                    <div className="sticky top-0 z-10 flex justify-center py-2">
                      <span className="rounded-lg bg-wa-painel px-3 py-1 text-xs text-wa-suave shadow first-letter:uppercase">{dia}</span>
                    </div>
                  )}
                  <Bolha
                    m={m}
                    autorCitada={citada ? (citada.de_mim ? "Você" : nomeContato) : undefined}
                    destacada={destaque === m.wa_id}
                    aoAbrirMenu={(msg, ancora) => setMenu({ m: msg, ancora, soReacoes: false })}
                    aoReagir={(msg, ancora) => setMenu({ m: msg, ancora, soReacoes: true })}
                    aoIrPara={irPara}
                  />
                </Fragment>
              );
            })}
          </div>

          <Composer
            key={selecionada.id}
            conversaId={selecionada.id}
            nomeContato={nomeContato}
            respondendo={respondendo}
            aoCancelarResposta={() => setRespondendo(null)}
            aoEnviar={() => router.refresh()}
          />
        </section>
      ) : (
        <section className="wa-papel hidden flex-col items-center justify-center gap-4 border-b-4 border-wa-verde p-10 text-center md:flex">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-wa-painel text-wa-verde">
            <Icone nome="whatsapp" className="h-10 w-10" />
          </span>
          <h3 className="text-3xl font-light text-wa-texto" style={{ fontFamily: "inherit" }}>
            Atendimento pelo WhatsApp
          </h3>
          <p className="max-w-md text-sm text-wa-suave">
            Escolha uma conversa à esquerda para responder, ou pesquise um número para começar uma conversa nova.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-wa-suave">
            <Icone nome="cadeado" className="h-3.5 w-3.5" /> Suas conversas ficam guardadas só na sua conta.
          </p>
        </section>
      )}

      {menu && (
        <MenuMensagem
          m={menu.m}
          ancora={menu.ancora}
          soReacoes={menu.soReacoes}
          aoEscolher={(acao) => executar(menu.m, acao)}
          aoReagir={(emoji) => reagir(menu.m, emoji)}
          aoFechar={() => setMenu(null)}
        />
      )}

      {encaminhando && (
        <Encaminhar
          m={encaminhando}
          conversas={conversas}
          aoFechar={() => setEncaminhando(null)}
          aoConcluir={(texto) => {
            setEncaminhando(null);
            setAviso(texto);
            router.refresh();
          }}
        />
      )}

      {aviso && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-wa-painel px-4 py-2.5 text-sm text-wa-texto shadow-2xl ring-1 ring-white/10">
          {aviso}
        </div>
      )}
    </div>
  );
}

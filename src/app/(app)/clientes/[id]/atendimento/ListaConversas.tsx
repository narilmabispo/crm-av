"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icone } from "@/components/Icone";
import { corDaEtiqueta, type Etiqueta } from "@/lib/etiquetas";
import { NAO_SUPORTADA } from "@/lib/mensagem-whatsapp";
import { desconectarWhatsapp, importarHistorico, novaConversa } from "./actions";
import { Avatar } from "./Encaminhar";
import { quandoNaLista, telefone, titulo } from "./formato";
import type { Conversa } from "./Inbox";

type Filtro = "tudo" | "nao-lidas" | "favoritas" | "grupos" | `etiqueta:${string}`;

type Props = {
  clienteId: string;
  numero: string | null;
  conversas: Conversa[];
  selecionadaId?: string;
  etiquetas: Etiqueta[];
  marcacoes: Record<string, string[]>;
  aoAlternar: (c: Conversa, campo: "favorita" | "fixada") => void;
  aoMarcarNaoLida: (c: Conversa) => void;
  oculta: boolean;
};

// Coluna da esquerda: busca, filtros e a lista de conversas, como no WhatsApp Web.
export function ListaConversas({
  clienteId,
  numero,
  conversas,
  selecionadaId,
  etiquetas,
  marcacoes,
  aoAlternar,
  aoMarcarNaoLida,
  oculta,
}: Props) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("tudo");
  const [menuAberto, setMenuAberto] = useState<string | null>(null);
  const [opcoes, setOpcoes] = useState(false);
  const [aviso, setAviso] = useState<string>();
  const [ocupado, iniciar] = useTransition();

  const termo = busca.trim().toLowerCase();
  const digitos = termo.replace(/\D/g, "");
  const visiveis = conversas
    .filter((c) => {
      if (filtro === "nao-lidas" && !(c.nao_lidas > 0)) return false;
      if (filtro === "favoritas" && !c.favorita) return false;
      if (filtro === "grupos") return false; // grupos ainda não entram no CRM
      if (filtro.startsWith("etiqueta:") && !marcacoes[c.id]?.includes(filtro.slice(9))) return false;
      if (!termo) return true;
      return (
        titulo(c).toLowerCase().includes(termo) ||
        (c.ultima_mensagem ?? "").toLowerCase().includes(termo) ||
        (digitos.length >= 3 && c.jid.includes(digitos))
      );
    })
    // Conversas fixadas ficam no topo, como no WhatsApp.
    .sort((a, b) => Number(Boolean(b.fixada)) - Number(Boolean(a.fixada)));

  // Digitou um número que não está na lista: oferece começar uma conversa nova.
  const podeIniciar = digitos.length >= 10 && digitos.length === termo.replace(/[\s()+-]/g, "").length;

  const iniciarConversa = () =>
    iniciar(async () => {
      setAviso(undefined);
      const r = await novaConversa(clienteId, digitos);
      if (r.erro) return setAviso(r.erro);
      setBusca("");
      router.push(`/clientes/${clienteId}?aba=atendimento&conversa=${r.conversaId}`);
    });

  const importar = () =>
    iniciar(async () => {
      setOpcoes(false);
      setAviso("Importando histórico...");
      const r = await importarHistorico(clienteId);
      setAviso(
        r.erro ??
          (r.conversas
            ? `${r.conversas} conversas importadas.`
            : "Nenhum histórico disponível no servidor. Desconecte e escaneie o QR Code de novo para o WhatsApp enviar o histórico."),
      );
      router.refresh();
    });

  const filtros: { id: Filtro; nome: string }[] = [
    { id: "tudo", nome: "Tudo" },
    { id: "nao-lidas", nome: "Não lidas" },
    { id: "favoritas", nome: "Favoritas" },
    { id: "grupos", nome: "Grupos" },
    ...etiquetas.map((e) => ({ id: `etiqueta:${e.id}` as Filtro, nome: e.nome })),
  ];

  const vazio =
    filtro === "grupos"
      ? "Por enquanto o CRM atende só conversas individuais. Os grupos ficam no celular."
      : filtro === "favoritas"
        ? "Nenhuma conversa favorita. Use o menu da conversa para favoritar."
        : filtro === "nao-lidas"
          ? "Nenhuma conversa não lida."
          : termo
            ? "Nenhuma conversa encontrada."
            : "As conversas aparecem aqui quando alguém mandar mensagem.";

  return (
    <aside className={`flex min-h-0 flex-col border-r border-wa-borda bg-wa-fundo ${oculta ? "hidden md:flex" : "flex"}`}>
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <div>
          <h2 className="text-[22px] font-bold text-wa-texto" style={{ fontFamily: "inherit" }}>
            Conversas
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-wa-suave">
            <span className="h-2 w-2 rounded-full bg-wa-verde" /> Conectado{numero ? ` · ${telefone(numero + "@s.whatsapp.net")}` : ""}
          </p>
        </div>
        <div className="relative flex items-center gap-1">
          <button
            type="button"
            title="Nova conversa"
            onClick={() => document.getElementById("busca-conversas")?.focus()}
            className="rounded-full p-2 text-wa-suave hover:bg-wa-hover hover:text-wa-texto"
          >
            <Icone nome="novaConversa" className="h-5 w-5" />
          </button>
          <button
            type="button"
            title="Mais opções"
            onClick={() => setOpcoes((v) => !v)}
            className={`rounded-full p-2 hover:text-wa-texto ${opcoes ? "bg-wa-campo text-wa-texto" : "text-wa-suave hover:bg-wa-hover"}`}
          >
            <Icone nome="pontos" className="h-5 w-5" />
          </button>
          {opcoes && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setOpcoes(false)} />
              <ul className="absolute top-full right-0 z-40 mt-1 w-56 rounded-xl bg-wa-painel py-2 text-sm text-wa-texto shadow-2xl ring-1 ring-white/5">
                <li>
                  <button type="button" onClick={importar} disabled={ocupado} className="w-full px-5 py-2.5 text-left hover:bg-wa-hover">
                    Importar histórico
                  </button>
                </li>
                <li>
                  <Link href="/etiquetas" className="block px-5 py-2.5 hover:bg-wa-hover">
                    Gerenciar etiquetas
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => confirm("Desconectar o WhatsApp deste cliente?") && desconectarWhatsapp(clienteId)}
                    className="w-full px-5 py-2.5 text-left text-red-400 hover:bg-wa-hover"
                  >
                    Desconectar WhatsApp
                  </button>
                </li>
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="px-3">
        <label className="flex items-center gap-3 rounded-full bg-wa-campo px-4 py-2 focus-within:ring-1 focus-within:ring-wa-verde">
          <Icone nome="busca" className="h-4 w-4 shrink-0 text-wa-suave" />
          <input
            id="busca-conversas"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && podeIniciar && !visiveis.length && iniciarConversa()}
            placeholder="Pesquisar ou começar uma nova conversa"
            className="w-full bg-transparent text-sm text-wa-texto outline-none placeholder:text-wa-suave"
          />
          {busca && (
            <button type="button" onClick={() => setBusca("")} aria-label="Limpar busca" className="text-wa-suave">
              <Icone nome="fechar" className="h-4 w-4" />
            </button>
          )}
        </label>
      </div>

      <div className="wa-rolagem flex gap-2 overflow-x-auto px-3 py-2.5">
        {filtros.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFiltro(f.id)}
            className={`shrink-0 rounded-full border px-3 py-1 text-sm whitespace-nowrap ${
              filtro === f.id
                ? "border-transparent bg-[#103529] font-medium text-[#d9fdd3]"
                : "border-wa-borda text-wa-suave hover:bg-wa-hover"
            }`}
          >
            {f.nome}
          </button>
        ))}
      </div>

      {aviso && (
        <p className="mx-3 mb-2 rounded-lg bg-wa-hover px-3 py-2 text-xs text-wa-suave">
          {aviso}{" "}
          <button type="button" onClick={() => setAviso(undefined)} className="text-wa-verde">
            OK
          </button>
        </p>
      )}

      <ul className="wa-rolagem min-h-0 flex-1 overflow-y-auto">
        {podeIniciar && (
          <li>
            <button
              type="button"
              onClick={iniciarConversa}
              disabled={ocupado}
              className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-wa-hover"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wa-verde text-wa-fundo">
                <Icone nome="novaConversa" className="h-6 w-6" />
              </span>
              <span className="min-w-0">
                <span className="block text-wa-texto">{ocupado ? "Abrindo conversa..." : "Conversar com este número"}</span>
                <span className="block text-sm text-wa-suave">{busca}</span>
              </span>
            </button>
          </li>
        )}
        {visiveis.length === 0 && !podeIniciar && <li className="px-6 py-8 text-center text-sm text-wa-suave">{vazio}</li>}
        {visiveis.map((c) => {
          const ativa = c.id === selecionadaId;
          const naoLida = c.nao_lidas > 0 && !ativa;
          const tags = etiquetas.filter((e) => marcacoes[c.id]?.includes(e.id));
          return (
            <li key={c.id} className="group relative px-2">
              <Link
                href={`/clientes/${clienteId}?aba=atendimento&conversa=${c.id}`}
                className={`flex items-center gap-3 rounded-lg px-2 py-2.5 ${ativa ? "bg-wa-campo" : "hover:bg-wa-hover"}`}
              >
                <Avatar tamanho="h-12 w-12" />
                <div className="min-w-0 flex-1 border-b border-wa-borda/60 pb-2.5 group-last:border-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[16px] text-wa-texto">{titulo(c)}</p>
                    <span className={`shrink-0 text-xs ${naoLida ? "font-medium text-wa-verde" : "text-wa-suave"}`}>
                      {quandoNaLista(c.ultima_em)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <p className="min-w-0 flex-1 truncate text-sm text-wa-suave">
                      {c.ultima_mensagem === NAO_SUPORTADA ? "📱 Mensagem para ver no celular" : c.ultima_mensagem}
                    </p>
                    {c.favorita && <Icone nome="estrela" className="h-3.5 w-3.5 shrink-0 fill-current text-wa-suave" />}
                    {c.fixada && <Icone nome="fixar" className="h-4 w-4 shrink-0 text-wa-suave" />}
                    {naoLida && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-wa-verde px-1.5 text-[11px] font-semibold text-wa-fundo">
                        {c.nao_lidas}
                      </span>
                    )}
                    {/* lugar da setinha do menu, que aparece ao passar o mouse */}
                    <span className="hidden w-5 shrink-0 group-hover:block" />
                  </div>
                  {tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {tags.map((e) => (
                        <span key={e.id} className={`rounded-full px-2 py-px text-[10px] font-medium ${corDaEtiqueta(e.cor).chip}`}>
                          {e.nome}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMenuAberto(menuAberto === c.id ? null : c.id)}
                aria-label="Opções da conversa"
                className={`absolute top-9 right-4 rounded-full text-wa-suave hover:text-wa-texto ${
                  menuAberto === c.id ? "block" : "hidden group-hover:block"
                }`}
              >
                <Icone nome="abaixo" className="h-5 w-5" />
              </button>
              {menuAberto === c.id && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuAberto(null)} />
                  <ul className="absolute top-14 right-4 z-40 w-56 rounded-xl bg-wa-painel py-2 text-sm text-wa-texto shadow-2xl ring-1 ring-white/5">
                    {[
                      { rotulo: c.fixada ? "Desafixar conversa" : "Fixar conversa", acao: () => aoAlternar(c, "fixada") },
                      { rotulo: c.favorita ? "Remover dos favoritos" : "Adicionar aos favoritos", acao: () => aoAlternar(c, "favorita") },
                      { rotulo: "Marcar como não lida", acao: () => aoMarcarNaoLida(c) },
                    ].map((i) => (
                      <li key={i.rotulo}>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuAberto(null);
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
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

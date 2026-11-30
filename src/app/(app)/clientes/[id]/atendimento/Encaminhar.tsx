"use client";

import { useState, useTransition } from "react";
import { Icone } from "@/components/Icone";
import { encaminharMensagem } from "./actions";
import { previa, titulo } from "./formato";
import type { Conversa, Mensagem } from "./Inbox";

const LIMITE = 5;

type Props = {
  m: Mensagem;
  conversas: Conversa[];
  aoFechar: () => void;
  aoConcluir: (aviso: string) => void;
};

// Janela "Encaminhar mensagem para": escolhe até 5 conversas deste WhatsApp.
export function Encaminhar({ m, conversas, aoFechar, aoConcluir }: Props) {
  const [busca, setBusca] = useState("");
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  const [erro, setErro] = useState<string>();
  const [enviando, iniciar] = useTransition();

  const termo = busca.trim().toLowerCase();
  const lista = conversas.filter(
    (c) => !termo || titulo(c).toLowerCase().includes(termo) || c.jid.includes(termo.replace(/\D/g, "") || "#"),
  );

  const alternar = (id: string) =>
    setEscolhidas((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : atual.length < LIMITE ? [...atual, id] : atual,
    );

  const enviar = () =>
    iniciar(async () => {
      setErro(undefined);
      const r = await encaminharMensagem(m.id, escolhidas);
      if (r.erro && !r.enviadas) return setErro(r.erro);
      aoConcluir(
        r.erro
          ? `Encaminhada para ${r.enviadas} de ${escolhidas.length}. ${r.erro}`
          : r.enviadas === 1
            ? "Mensagem encaminhada."
            : `Mensagem encaminhada para ${r.enviadas} conversas.`,
      );
    });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={aoFechar}>
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-xl bg-wa-painel text-wa-texto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-4 px-5 py-4">
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="text-wa-suave hover:text-wa-texto">
            <Icone nome="fechar" className="h-5 w-5" />
          </button>
          <p className="text-[17px]">Encaminhar mensagem para</p>
        </div>
        <div className="px-4 pb-2">
          <div className="flex items-center gap-3 rounded-full bg-wa-campo px-4 py-2">
            <Icone nome="busca" className="h-4 w-4 text-wa-suave" />
            <input
              autoFocus
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Pesquisar nome ou número"
              className="w-full bg-transparent text-sm outline-none placeholder:text-wa-suave"
            />
          </div>
          <p className="mt-2 truncate rounded-md bg-black/20 px-3 py-1.5 text-xs text-wa-suave">“{previa(m)}”</p>
        </div>
        <ul className="wa-rolagem flex-1 overflow-y-auto">
          {lista.length === 0 && <li className="px-5 py-6 text-sm text-wa-suave">Nenhuma conversa encontrada.</li>}
          {lista.map((c) => {
            const marcada = escolhidas.includes(c.id);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => alternar(c.id)}
                  className="flex w-full items-center gap-4 px-5 py-2.5 text-left hover:bg-wa-hover"
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${
                      marcada ? "border-wa-verde bg-wa-verde text-wa-fundo" : "border-wa-suave"
                    }`}
                  >
                    {marcada && (
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3}>
                        <path d="m5 12 5 5 9-10" />
                      </svg>
                    )}
                  </span>
                  <Avatar />
                  <span className="truncate">{titulo(c)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between gap-3 border-t border-wa-borda bg-wa-fundo px-5 py-3">
          <p className="min-w-0 truncate text-sm text-wa-suave">
            {erro ? <span className="text-red-400">{erro}</span> : escolhidas.length ? `${escolhidas.length} selecionada(s)` : `Até ${LIMITE} conversas`}
          </p>
          <button
            type="button"
            onClick={enviar}
            disabled={!escolhidas.length || enviando}
            aria-label="Encaminhar"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wa-verde text-wa-fundo disabled:opacity-40"
          >
            {enviando ? "…" : <Icone nome="enviar" className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Avatar({ tamanho = "h-10 w-10" }: { tamanho?: string }) {
  return (
    <span className={`flex ${tamanho} shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#3b3d3d] text-[#c7c8c8]`}>
      <svg viewBox="0 0 24 24" className="mt-[35%] h-full w-full" fill="currentColor" aria-hidden>
        <circle cx="12" cy="7" r="5" />
        <path d="M2 24c0-6 4.5-10 10-10s10 4 10 10z" />
      </svg>
    </span>
  );
}

"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Icone, type NomeIcone } from "@/components/Icone";
import { GRUPOS_EMOJI, REACOES_RAPIDAS } from "./emojis";
import type { Mensagem } from "./Inbox";

export type AcaoMensagem =
  | "responder"
  | "copiar"
  | "encaminhar"
  | "fixar"
  | "favoritar"
  | "apagar-mim"
  | "apagar-todos";

type Props = {
  m: Mensagem;
  ancora: DOMRect;
  // Só a barra de reações (o botão de carinha ao lado da mensagem).
  soReacoes?: boolean;
  aoEscolher: (acao: AcaoMensagem) => void;
  aoReagir: (emoji: string) => void;
  aoFechar: () => void;
};

// Mensagens enviadas há até 2 dias ainda podem ser apagadas para todos (regra do WhatsApp).
const PRAZO_APAGAR = 2 * 24 * 60 * 60 * 1000;

export function MenuMensagem({ m, ancora, soReacoes, aoEscolher, aoReagir, aoFechar }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: -9999, left: -9999 });
  const [todosEmojis, setTodosEmojis] = useState(false);
  const [confirmarApagar, setConfirmarApagar] = useState(false);

  // Abre ao lado do botão, virando para cima ou para a esquerda quando não cabe na tela.
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const margem = 8;
    // A pergunta "Apagar mensagem?" aparece no meio da tela, como no WhatsApp.
    if (confirmarApagar) {
      setPos({ top: (window.innerHeight - height) / 2, left: (window.innerWidth - width) / 2 });
      return;
    }
    let top = ancora.bottom + 4;
    if (top + height > window.innerHeight - margem) top = Math.max(margem, ancora.top - height - 4);
    let left = m.de_mim ? ancora.right - width : ancora.left;
    left = Math.min(Math.max(margem, left), window.innerWidth - width - margem);
    setPos({ top, left });
  }, [ancora, m.de_mim, todosEmojis, confirmarApagar]);

  const podeApagarParaTodos = m.de_mim && Date.now() - new Date(m.enviada_em).getTime() < PRAZO_APAGAR;
  const temTexto = Boolean(m.texto);

  const itens: { acao: AcaoMensagem | "apagar"; rotulo: string; icone: NomeIcone; mostrar: boolean }[] = [
    { acao: "responder", rotulo: "Responder", icone: "responder", mostrar: true },
    { acao: "copiar", rotulo: "Copiar", icone: "copiar", mostrar: temTexto },
    { acao: "encaminhar", rotulo: "Encaminhar", icone: "encaminhar", mostrar: true },
    { acao: "fixar", rotulo: m.fixada ? "Desafixar" : "Fixar", icone: "fixar", mostrar: true },
    { acao: "favoritar", rotulo: m.favorita ? "Desfavoritar" : "Favoritar", icone: "estrela", mostrar: true },
    { acao: "apagar", rotulo: "Apagar", icone: "lixeira", mostrar: true },
  ];

  const barraReacoes = (
    <div className="flex items-center gap-1 rounded-full bg-wa-painel px-2 py-1.5 shadow-xl ring-1 ring-white/5">
      {REACOES_RAPIDAS.map((e) => (
        <button
          key={e}
          type="button"
          onClick={() => aoReagir(m.minha_reacao === e ? "" : e)}
          className={`rounded-full p-1 text-2xl leading-none transition-transform hover:scale-125 ${
            m.minha_reacao === e ? "bg-wa-campo" : ""
          }`}
          aria-label={`Reagir com ${e}`}
        >
          {e}
        </button>
      ))}
      <button
        type="button"
        onClick={() => setTodosEmojis((v) => !v)}
        className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-wa-campo text-wa-suave hover:text-wa-texto"
        aria-label="Mais reações"
      >
        <Icone nome="mais" className="h-5 w-5" />
      </button>
    </div>
  );

  return (
    <div className={`fixed inset-0 z-50 ${confirmarApagar ? "bg-black/60" : ""}`} onClick={aoFechar} onContextMenu={(e) => (e.preventDefault(), aoFechar())}>
      <div
        ref={caixa}
        style={{ top: pos.top, left: pos.left }}
        className="fixed flex flex-col gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {confirmarApagar ? (
          <div className="w-80 rounded-xl bg-wa-painel p-5 text-wa-texto shadow-2xl ring-1 ring-white/5">
            <p className="mb-4 text-[15px]">Apagar mensagem?</p>
            <div className="flex flex-col items-end gap-2 text-sm font-medium text-wa-verde">
              {podeApagarParaTodos && (
                <button type="button" onClick={() => aoEscolher("apagar-todos")} className="rounded-full px-4 py-2 hover:bg-wa-hover">
                  Apagar para todos
                </button>
              )}
              <button type="button" onClick={() => aoEscolher("apagar-mim")} className="rounded-full px-4 py-2 hover:bg-wa-hover">
                Apagar para mim
              </button>
              <button type="button" onClick={aoFechar} className="rounded-full px-4 py-2 hover:bg-wa-hover">
                Cancelar
              </button>
            </div>
            <p className="mt-3 text-xs text-wa-suave">
              &quot;Apagar para mim&quot; só tira a mensagem da plataforma; ela continua no WhatsApp.
            </p>
          </div>
        ) : (
          <>
            {!soReacoes && (
              <ul className="w-60 rounded-xl bg-wa-painel py-2 text-[14.5px] text-wa-texto shadow-2xl ring-1 ring-white/5">
                {itens
                  .filter((i) => i.mostrar)
                  .map((i) => (
                    <li key={i.acao}>
                      {i.acao === "apagar" && <hr className="my-1.5 border-wa-borda" />}
                      <button
                        type="button"
                        onClick={() => (i.acao === "apagar" ? setConfirmarApagar(true) : aoEscolher(i.acao))}
                        className="flex w-full items-center gap-4 px-5 py-2.5 text-left hover:bg-wa-hover"
                      >
                        <Icone nome={i.icone} className="h-5 w-5 text-wa-suave" />
                        {i.rotulo}
                      </button>
                    </li>
                  ))}
              </ul>
            )}
            {barraReacoes}
            {todosEmojis && (
              <div className="wa-rolagem h-64 w-80 overflow-y-auto rounded-xl bg-wa-painel p-3 shadow-2xl ring-1 ring-white/5">
                {GRUPOS_EMOJI.map((g) => (
                  <div key={g.nome} className="mb-2">
                    <p className="mb-1 text-xs text-wa-suave">{g.nome}</p>
                    <div className="grid grid-cols-8 gap-1">
                      {g.emojis.map((e) => (
                        <button key={e} type="button" onClick={() => aoReagir(e)} className="rounded p-1 text-xl hover:bg-wa-hover">
                          {e}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

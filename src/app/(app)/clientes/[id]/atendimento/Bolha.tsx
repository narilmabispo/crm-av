import { Icone } from "@/components/Icone";
import { NAO_SUPORTADA, PREVIA } from "@/lib/mensagem-whatsapp";
import { hora } from "./formato";
import type { Mensagem } from "./Inbox";

// Conteúdo de uma mensagem do chat: texto, foto, figurinha, áudio, vídeo ou documento.
function Conteudo({ m }: { m: Mensagem }) {
  const src = `/api/midia/${m.id}`;
  switch (m.tipo) {
    case "imagem":
      return (
        <a href={src} target="_blank" rel="noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="Foto" loading="lazy" className="max-h-80 max-w-full rounded-md bg-black/20" />
        </a>
      );
    case "figurinha":
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src} alt="Figurinha" loading="lazy" className="h-36 w-36 object-contain" />;
    case "áudio":
      return <audio controls preload="none" src={src} className="w-64 max-w-full [color-scheme:dark]" />;
    case "vídeo":
      return <video controls preload="none" src={src} className="max-h-80 max-w-full rounded-md bg-black" />;
    case "documento":
      return (
        <a href={src} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-md bg-black/20 px-3 py-2.5">
          <Icone nome="documento" className="h-7 w-7 shrink-0 text-wa-suave" />
          <span className="break-all">{m.midia_nome || "Documento"}</span>
        </a>
      );
    default:
      if (m.texto === NAO_SUPORTADA) return null; // o aviso amigável sai no lugar do texto
      return PREVIA[m.tipo] ? <p className="px-1 text-wa-suave">{PREVIA[m.tipo]}</p> : null;
  }
}

// Deixa os links da mensagem clicáveis (abrem numa aba nova).
const LINK = /((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?)\]'"])/gi;
function TextoComLinks({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(LINK).map((parte, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={parte.startsWith("www.") ? `https://${parte}` : parte}
            target="_blank"
            rel="noreferrer noopener"
            className="break-all text-[#53bdeb] underline"
          >
            {parte}
          </a>
        ) : (
          parte
        ),
      )}
    </>
  );
}

type Props = {
  m: Mensagem;
  // Quem escreveu a mensagem citada: "Você" ou o nome do contato.
  autorCitada?: string;
  destacada?: boolean;
  aoAbrirMenu: (m: Mensagem, ancora: DOMRect) => void;
  aoReagir: (m: Mensagem, ancora: DOMRect) => void;
  aoIrPara: (waId: string) => void;
};

export function Bolha({ m, autorCitada, destacada, aoAbrirMenu, aoReagir, aoIrPara }: Props) {
  const figurinha = m.tipo === "figurinha";
  const apagada = m.apagada === "todos";
  const reacoes = [m.reacao_contato, m.minha_reacao].filter(Boolean) as string[];
  const lado = m.de_mim ? "justify-end" : "justify-start";

  return (
    <div id={`msg-${m.wa_id}`} className={`group flex ${lado} ${reacoes.length ? "mb-4" : ""}`}>
      <div className={`relative flex max-w-[85%] items-center gap-1 sm:max-w-[65%] ${m.de_mim ? "flex-row-reverse" : ""}`}>
        <div
          className={`relative min-w-[90px] rounded-lg px-1.5 pt-1 pb-1.5 text-[14.2px] leading-[19px] text-wa-texto transition-shadow ${
            figurinha && !apagada ? "" : m.de_mim ? "bg-wa-enviada shadow-sm" : "bg-wa-recebida shadow-sm"
          } ${destacada ? "ring-2 ring-wa-verde/70" : ""}`}
        >
          {!apagada && (
            <button
              type="button"
              onClick={(e) => aoAbrirMenu(m, e.currentTarget.getBoundingClientRect())}
              aria-label="Opções da mensagem"
              className={`absolute top-0.5 right-0.5 z-10 rounded-full bg-linear-to-l from-60% to-transparent pl-3 text-wa-suave opacity-0 group-hover:opacity-100 focus:opacity-100 ${
                m.de_mim ? "from-wa-enviada" : "from-wa-recebida"
              }`}
            >
              <Icone nome="abaixo" className="h-5 w-5" />
            </button>
          )}

          {apagada ? (
            <p className="flex items-center gap-1.5 px-1 py-0.5 text-wa-suave italic">
              <span aria-hidden>🚫</span> {m.de_mim ? "Você apagou esta mensagem" : "Esta mensagem foi apagada"}
            </p>
          ) : (
            <div className="space-y-1">
              {m.encaminhada && (
                <p className="flex items-center gap-1 px-1 text-xs text-wa-suave italic">
                  <Icone nome="encaminhar" className="h-3.5 w-3.5" /> Encaminhada
                </p>
              )}
              {m.resposta_texto && (
                <button
                  type="button"
                  onClick={() => m.resposta_wa_id && aoIrPara(m.resposta_wa_id)}
                  className="block w-full overflow-hidden rounded-md border-l-4 border-wa-verde bg-black/20 px-2 py-1 text-left"
                >
                  <span className="block text-xs font-medium text-wa-verde">{autorCitada ?? "Mensagem"}</span>
                  <span className="line-clamp-2 text-[13px] text-wa-suave">{m.resposta_texto}</span>
                </button>
              )}
              <Conteudo m={m} />
              {m.texto === NAO_SUPORTADA ? (
                <p className="px-1 pr-16 text-wa-suave italic">📱 Este tipo de mensagem só aparece no celular</p>
              ) : m.texto && (
                <p className="px-1 break-words whitespace-pre-wrap">
                  <TextoComLinks texto={m.texto} />
                  {/* espaço reservado para a hora não cobrir o texto */}
                  <span className="inline-block w-16" />
                </p>
              )}
            </div>
          )}

          <p
            className={`flex items-center justify-end gap-1 px-1 text-[11px] text-wa-suave ${
              m.texto && !apagada && m.texto !== NAO_SUPORTADA ? "-mt-4" : "mt-0.5"
            } ${figurinha && !apagada ? "rounded bg-black/40 px-1.5" : ""}`}
          >
            {m.favorita && <Icone nome="estrela" className="h-3 w-3 fill-current" />}
            {m.fixada && <Icone nome="fixar" className="h-3 w-3" />}
            {hora(m.enviada_em)}
            {m.de_mim && !apagada && (
              <svg viewBox="0 0 16 11" className="h-3 w-4" aria-label="Enviada">
                <path d="M11.1.6 5.3 7.7 2.6 5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
              </svg>
            )}
          </p>

          {reacoes.length > 0 && (
            <span
              className={`absolute -bottom-4 ${m.de_mim ? "right-2" : "left-2"} flex items-center gap-0.5 rounded-full border border-wa-fundo bg-wa-hover px-1.5 py-px text-sm shadow`}
            >
              {reacoes.join("")}
              {reacoes.length > 1 && <span className="ml-0.5 text-[11px] text-wa-suave">2</span>}
            </span>
          )}
        </div>

        {!apagada && (
          <button
            type="button"
            onClick={(e) => aoReagir(m, e.currentTarget.getBoundingClientRect())}
            aria-label="Reagir"
            className="shrink-0 rounded-full bg-black/30 p-1 text-wa-suave opacity-0 group-hover:opacity-100 hover:text-wa-texto focus:opacity-100"
          >
            <Icone nome="emoji" className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}

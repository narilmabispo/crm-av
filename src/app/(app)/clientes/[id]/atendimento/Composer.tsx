"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Icone } from "@/components/Icone";
import { createClient } from "@/lib/supabase/client";
import { enviarArquivo, enviarFigurinha, enviarMensagem, listarFigurinhas } from "./actions";
import { GRUPOS_EMOJI } from "./emojis";
import { previa } from "./formato";
import type { Mensagem } from "./Inbox";

type Props = {
  conversaId: string;
  nomeContato: string;
  respondendo: Mensagem | null;
  aoCancelarResposta: () => void;
  aoEnviar: () => void;
};

// Sobe o arquivo para a pasta da assistente no Supabase e devolve o caminho.
async function subirArquivo(arquivo: Blob, nome: string, tipo: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada. Entre de novo.");
  const seguro = nome.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80);
  const caminho = `${user.id}/enviadas/${crypto.randomUUID()}-${seguro}`;
  const { error } = await supabase.storage.from("midias").upload(caminho, arquivo, { contentType: tipo });
  if (error) throw new Error("Não foi possível subir o arquivo. " + error.message);
  return caminho;
}

const duracao = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Composer({ conversaId, nomeContato, respondendo, aoCancelarResposta, aoEnviar }: Props) {
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [enviando, iniciar] = useTransition();
  const [painel, setPainel] = useState<"emoji" | "figurinhas" | null>(null);
  const [figurinhas, setFigurinhas] = useState<string[] | null>(null);
  const [anexo, setAnexo] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const entradaDocumento = useRef<HTMLInputElement>(null);
  const entradaMidia = useRef<HTMLInputElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const gravador = useRef<MediaRecorder | null>(null);
  const descartar = useRef(false);

  // Ao clicar em "Responder", o cursor já vai para o campo de mensagem.
  useEffect(() => {
    if (respondendo) campo.current?.focus();
  }, [respondendo]);

  // Campo cresce com o texto, até umas 6 linhas.
  useEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = "auto";
    // Vazio, fica com uma linha (o texto de exemplo não deve esticar o campo no celular).
    if (texto) el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [texto]);

  useEffect(() => {
    if (!gravando) return;
    setSegundos(0);
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [gravando]);

  const executar = (rotulo: string, acao: () => Promise<{ erro?: string } | void>) =>
    iniciar(async () => {
      setErro(undefined);
      setStatus(rotulo);
      try {
        const r = await acao();
        if (r?.erro) setErro(r.erro);
        else aoEnviar();
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Não foi possível enviar.");
      } finally {
        setStatus(undefined);
      }
    });

  const enviarTexto = (e?: React.FormEvent) => {
    e?.preventDefault();
    const conteudo = texto.trim();
    if (!conteudo) return;
    const resposta = respondendo?.id;
    setTexto("");
    setPainel(null);
    aoCancelarResposta();
    executar("Enviando...", async () => {
      const r = await enviarMensagem(conversaId, conteudo, resposta);
      if (r.erro) setTexto(conteudo);
      return r;
    });
  };

  const escolherArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    setAnexo(false);
    if (!arquivo) return;
    const legenda = texto.trim();
    setTexto("");
    executar("Enviando arquivo...", async () => {
      const tipo = arquivo.type || "application/octet-stream";
      const caminho = await subirArquivo(arquivo, arquivo.name, tipo);
      return enviarArquivo(conversaId, { caminho, mimetype: tipo, nome: arquivo.name, legenda });
    });
  };

  const iniciarGravacao = async () => {
    setErro(undefined);
    let fluxo: MediaStream;
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErro("Permita o uso do microfone no navegador para gravar áudio.");
      return;
    }
    const tipo = ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/webm"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    );
    const rec = new MediaRecorder(fluxo, tipo ? { mimeType: tipo } : undefined);
    const partes: Blob[] = [];
    descartar.current = false;
    rec.ondataavailable = (ev) => partes.push(ev.data);
    rec.onstop = () => {
      fluxo.getTracks().forEach((t) => t.stop());
      gravador.current = null;
      setGravando(false);
      if (descartar.current) return;
      const mime = (rec.mimeType || "audio/webm").split(";")[0];
      const audio = new Blob(partes, { type: mime });
      if (audio.size < 1000) return; // clique sem gravar nada
      executar("Enviando áudio...", async () => {
        const nome = `audio.${mime.includes("ogg") ? "ogg" : "webm"}`;
        const caminho = await subirArquivo(audio, nome, mime);
        return enviarArquivo(conversaId, { caminho, mimetype: mime, nome });
      });
    };
    rec.start();
    gravador.current = rec;
    setGravando(true);
  };

  const pararGravacao = (enviar: boolean) => {
    descartar.current = !enviar;
    gravador.current?.stop();
  };

  const abrirPainel = async (qual: "emoji" | "figurinhas") => {
    setAnexo(false);
    if (painel === qual) return setPainel(null);
    setPainel(qual);
    if (qual === "figurinhas" && !figurinhas) setFigurinhas(await listarFigurinhas());
  };

  // Coloca o emoji onde está o cursor.
  const inserirEmoji = (emoji: string) => {
    const el = campo.current;
    const ini = el?.selectionStart ?? texto.length;
    const fim = el?.selectionEnd ?? texto.length;
    setTexto(texto.slice(0, ini) + emoji + texto.slice(fim));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(ini + emoji.length, ini + emoji.length);
    });
  };

  return (
    <div className="relative bg-wa-fundo px-3 pt-1 pb-3 sm:px-4">
      {painel && (
        <div className="absolute right-3 bottom-full left-3 z-20 mb-1 overflow-hidden rounded-2xl bg-wa-painel shadow-2xl ring-1 ring-white/5 sm:right-auto sm:w-[420px]">
          <div className="flex gap-1 border-b border-wa-borda px-3 pt-2 text-sm">
            {(["emoji", "figurinhas"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => abrirPainel(p)}
                className={`rounded-t-lg px-3 py-2 ${painel === p ? "border-b-2 border-wa-verde text-wa-texto" : "text-wa-suave"}`}
              >
                {p === "emoji" ? "Emojis" : "Figurinhas"}
              </button>
            ))}
          </div>
          <div className="wa-rolagem h-64 overflow-y-auto p-3">
            {painel === "emoji" ? (
              GRUPOS_EMOJI.map((g) => (
                <div key={g.nome} className="mb-3">
                  <p className="mb-1 text-xs text-wa-suave">{g.nome}</p>
                  <div className="grid grid-cols-8 gap-1 sm:grid-cols-10">
                    {g.emojis.map((e) => (
                      <button key={e} type="button" onClick={() => inserirEmoji(e)} className="rounded p-1 text-2xl hover:bg-wa-hover">
                        {e}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            ) : figurinhas === null ? (
              <p className="text-sm text-wa-suave">Carregando...</p>
            ) : figurinhas.length === 0 ? (
              <p className="text-sm text-wa-suave">
                Nenhuma figurinha ainda. As figurinhas que seus contatos mandarem aparecem aqui para você reaproveitar.
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                {figurinhas.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPainel(null);
                      executar("Enviando figurinha...", () => enviarFigurinha(conversaId, id));
                    }}
                    className="rounded-md p-1 hover:bg-wa-hover"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/midia/${id}`} alt="Figurinha" loading="lazy" className="h-16 w-16 object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {anexo && (
        <ul className="absolute bottom-full left-3 z-20 mb-1 w-56 rounded-2xl bg-wa-painel py-2 text-[14.5px] text-wa-texto shadow-2xl ring-1 ring-white/5">
          <li>
            <button type="button" onClick={() => entradaDocumento.current?.click()} className="flex w-full items-center gap-4 px-5 py-2.5 hover:bg-wa-hover">
              <Icone nome="documento" className="h-5 w-5 text-[#7f66ff]" /> Documento
            </button>
          </li>
          <li>
            <button type="button" onClick={() => entradaMidia.current?.click()} className="flex w-full items-center gap-4 px-5 py-2.5 hover:bg-wa-hover">
              <Icone nome="imagem" className="h-5 w-5 text-[#007bfc]" /> Fotos e vídeos
            </button>
          </li>
          <li>
            <button type="button" onClick={() => abrirPainel("figurinhas")} className="flex w-full items-center gap-4 px-5 py-2.5 hover:bg-wa-hover">
              <Icone nome="figurinha" className="h-5 w-5 text-[#02a698]" /> Figurinha
            </button>
          </li>
        </ul>
      )}
      <input ref={entradaDocumento} type="file" onChange={escolherArquivo} className="hidden" />
      <input ref={entradaMidia} type="file" accept="image/*,video/*" onChange={escolherArquivo} className="hidden" />

      {(status || erro) && (
        <p className={`px-2 pb-1 text-xs ${erro ? "text-red-400" : "text-wa-suave"}`}>{erro ?? status}</p>
      )}

      <div className="rounded-3xl bg-wa-hover">
        {respondendo && (
          <div className="flex items-start gap-2 px-2 pt-2">
            <div className="min-w-0 flex-1 overflow-hidden rounded-xl border-l-4 border-wa-verde bg-black/25 px-3 py-2">
              <p className="text-xs font-medium text-wa-verde">{respondendo.de_mim ? "Você" : nomeContato}</p>
              <p className="truncate text-[13px] text-wa-suave">{previa(respondendo)}</p>
            </div>
            <button type="button" onClick={aoCancelarResposta} aria-label="Cancelar resposta" className="p-2 text-wa-suave hover:text-wa-texto">
              <Icone nome="fechar" className="h-5 w-5" />
            </button>
          </div>
        )}

        {gravando ? (
          <div className="flex items-center gap-3 px-3 py-2">
            <button type="button" onClick={() => pararGravacao(false)} aria-label="Descartar áudio" className="p-2 text-wa-suave hover:text-red-400">
              <Icone nome="lixeira" className="h-5 w-5" />
            </button>
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            <span className="flex-1 text-sm text-wa-texto tabular-nums">Gravando {duracao(segundos)}</span>
            <button
              type="button"
              onClick={() => pararGravacao(true)}
              aria-label="Enviar áudio"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-wa-verde text-wa-fundo"
            >
              <Icone nome="enviar" className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <form onSubmit={enviarTexto} className="flex items-end gap-1 px-2 py-1.5">
            <button
              type="button"
              onClick={() => {
                setPainel(null);
                setAnexo((v) => !v);
              }}
              title="Anexar"
              className={`rounded-full p-2 ${anexo ? "rotate-45 bg-wa-campo text-wa-texto" : "text-wa-suave hover:text-wa-texto"} transition-transform`}
            >
              <Icone nome={anexo ? "mais" : "clipe"} className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => abrirPainel("emoji")}
              title="Emojis e figurinhas"
              className={`rounded-full p-2 ${painel ? "text-wa-verde" : "text-wa-suave hover:text-wa-texto"}`}
            >
              <Icone nome="emoji" className="h-6 w-6" />
            </button>
            <textarea
              ref={campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  enviarTexto();
                }
                if (e.key === "Escape") {
                  setPainel(null);
                  aoCancelarResposta();
                }
              }}
              rows={1}
              placeholder="Digite uma mensagem"
              className="wa-rolagem max-h-36 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] text-wa-texto outline-none placeholder:text-wa-suave"
            />
            {texto.trim() ? (
              <button
                disabled={enviando}
                aria-label="Enviar"
                className="m-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-wa-verde text-wa-fundo disabled:opacity-60"
              >
                <Icone nome="enviar" className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={iniciarGravacao}
                disabled={enviando}
                title="Gravar áudio"
                className="rounded-full p-2 text-wa-suave hover:text-wa-texto disabled:opacity-60"
              >
                <Icone nome="microfone" className="h-6 w-6" />
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

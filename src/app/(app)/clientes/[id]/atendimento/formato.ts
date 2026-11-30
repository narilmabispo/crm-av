// Formatação usada na lista de conversas e no chat (roda no navegador).
import type { Conversa, Mensagem } from "./Inbox";
import { PREVIA } from "@/lib/mensagem-whatsapp";

export const hora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";

const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();

// Como o WhatsApp mostra a data: hora (hoje), "Ontem", dia da semana ou a data.
export function quandoNaLista(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const agora = new Date();
  if (mesmoDia(d, agora)) return hora(iso);
  const ontem = new Date(agora);
  ontem.setDate(agora.getDate() - 1);
  if (mesmoDia(d, ontem)) return "Ontem";
  if (agora.getTime() - d.getTime() < 6 * 86400000) return d.toLocaleDateString("pt-BR", { weekday: "long" });
  return d.toLocaleDateString("pt-BR");
}

// Separador de dias dentro do chat.
export function rotuloDia(iso: string) {
  const d = new Date(iso);
  const agora = new Date();
  if (mesmoDia(d, agora)) return "Hoje";
  const ontem = new Date(agora);
  ontem.setDate(agora.getDate() - 1);
  if (mesmoDia(d, ontem)) return "Ontem";
  if (agora.getTime() - d.getTime() < 6 * 86400000) return d.toLocaleDateString("pt-BR", { weekday: "long" });
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

// Número legível a partir do código do WhatsApp: +55 73 98805-4315.
export function telefone(jid: string) {
  if (jid.endsWith("@lid")) return "";
  const n = jid.split("@")[0];
  const m = n.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : `+${n}`;
}

// Contatos com código interno (@lid) não têm número visível: mostramos "Contato sem nome".
export const titulo = (c: Conversa) => c.nome || (c.jid.endsWith("@lid") ? "Contato sem nome" : telefone(c.jid));

// Texto curto da mensagem (para citação, fixada e cópia).
export const previa = (m: Pick<Mensagem, "tipo" | "texto">) =>
  m.texto || PREVIA[m.tipo] || (m.tipo === "texto" ? "" : "[mensagem]");

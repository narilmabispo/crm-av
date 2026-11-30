import { NextResponse, type NextRequest } from "next/server";
import { hoje, somarDias } from "@/lib/datas";
import { assinaturaValida, planoDoAviso, soData } from "@/lib/kiwify";
import { createAdminClient } from "@/lib/supabase/admin";

const PAGO = ["order_approved", "subscription_renewed"];

const STATUS_PAGAMENTO: Record<string, string> = {
  paid: "pago",
  approved: "pago",
  waiting_payment: "pendente",
  refused: "recusado",
  refunded: "reembolsado",
  chargedback: "reembolsado",
};

// Recebe os avisos da Kiwify (compra aprovada, renovação, atraso, cancelamento, reembolso)
// e atualiza o plano, a situação da assinatura e o histórico de pagamentos da AV.
export async function POST(request: NextRequest) {
  const bruto = await request.text();
  if (!assinaturaValida(bruto, request.nextUrl.searchParams.get("signature"))) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }

  const corpo = JSON.parse(bruto);
  const dados = corpo.order ?? corpo;
  const evento = String(dados.webhook_event_type ?? "").toLowerCase();
  const statusPedido = String(dados.order_status ?? "").toLowerCase();
  const email = String(dados.Customer?.email ?? "").trim().toLowerCase();
  const pedidoId = dados.order_id ? String(dados.order_id) : null;
  const assinaturaId = String(dados.subscription_id ?? dados.Subscription?.id ?? "") || null;
  const plano = planoDoAviso(dados);
  const proxima = soData(dados.Subscription?.next_payment);

  const supabase = createAdminClient();
  const registrar = (resultado: string, assistenteId: string | null = null) =>
    supabase.from("kiwify_eventos").insert({ evento, email, assistente_id: assistenteId, resultado, dados: corpo });

  const { data: assistenteId } = email ? await supabase.rpc("assistente_por_email", { p_email: email }) : { data: null };
  if (!assistenteId) {
    await registrar("sem_cadastro");
    return NextResponse.json({ ok: true, aviso: "e-mail sem cadastro" });
  }

  // Histórico de pagamentos.
  const statusPagamento = STATUS_PAGAMENTO[statusPedido];
  if (pedidoId && statusPagamento) {
    const dataCobranca = soData(dados.approved_date) ?? hoje();
    const chave = evento === "subscription_renewed" ? `${pedidoId}-${dataCobranca}` : pedidoId;
    const valor = Number(dados.Commissions?.charge_amount ?? dados.Commissions?.product_base_price ?? 0);
    await supabase.from("pagamentos").upsert(
      {
        assistente_id: assistenteId,
        plano_id: plano,
        kiwify_pedido_id: chave,
        kiwify_assinatura_id: assinaturaId,
        valor_centavos: Number.isFinite(valor) ? Math.round(valor) : 0,
        status: statusPagamento,
        forma_pagamento: dados.payment_method ?? null,
        pago_em: statusPagamento === "pago" ? (dados.approved_date ? new Date(dados.approved_date).toISOString() : new Date().toISOString()) : null,
      },
      { onConflict: "kiwify_pedido_id" },
    );
  }

  // Situação da assinatura.
  const { data: atual } = await supabase
    .from("assinaturas")
    .select("kiwify_assinatura_id")
    .eq("assistente_id", assistenteId)
    .single();
  // Avisos de uma assinatura antiga (ex.: a AV trocou de plano) não mexem na assinatura atual.
  const mesmaAssinatura = !atual?.kiwify_assinatura_id || !assinaturaId || atual.kiwify_assinatura_id === assinaturaId;

  let mudanca: Record<string, unknown> | null = null;
  if (PAGO.includes(evento) && ["paid", "approved"].includes(statusPedido)) {
    if (evento === "order_approved" || mesmaAssinatura) {
      mudanca = {
        status: "ativa",
        proxima_cobranca: proxima,
        kiwify_assinatura_id: assinaturaId,
        kiwify_email: email,
        ...(plano ? { plano_id: plano } : {}),
      };
    }
  } else if (evento === "subscription_late" && mesmaAssinatura) {
    mudanca = { status: "atrasada" };
  } else if (evento === "subscription_canceled" && mesmaAssinatura) {
    // Continua usando até o fim do período já pago.
    mudanca = { status: "cancelada", ...(proxima ? { proxima_cobranca: proxima } : {}) };
  } else if (["order_refunded", "chargedback"].includes(evento) && mesmaAssinatura) {
    // Dinheiro devolvido: o acesso acaba na hora.
    mudanca = { status: "cancelada", proxima_cobranca: somarDias(hoje(), -1) };
  }

  if (mudanca) {
    await supabase
      .from("assinaturas")
      .update({ ...mudanca, atualizado_em: new Date().toISOString() })
      .eq("assistente_id", assistenteId);
  }

  const aviso = PAGO.includes(evento) && !plano ? " (plano não reconhecido: confira o nome ou o link do plano na Kiwify)" : "";
  await registrar((mudanca ? `assinatura: ${String(mudanca.status)}` : "só registrado") + aviso, assistenteId);
  return NextResponse.json({ ok: true });
}

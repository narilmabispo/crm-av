/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHmac, timingSafeEqual } from "node:crypto";
import { VENDAS } from "@/lib/vendas";

const checkoutPadrao = (id: string) => VENDAS.planos.find((p) => p.id === id)?.checkout;

// Links de checkout da Kiwify de cada plano (configurados na Vercel; sem eles, usa os da página de vendas).
const CHECKOUT: Record<string, string | undefined> = {
  plano_3: process.env.KIWIFY_CHECKOUT_PLANO_3?.trim() || checkoutPadrao("plano_3"),
  plano_5: process.env.KIWIFY_CHECKOUT_PLANO_5?.trim() || checkoutPadrao("plano_5"),
};

// Códigos extras de cada plano na Kiwify (opcional): código do produto ou do plano da assinatura.
const CODIGOS: Record<string, string | undefined> = {
  plano_3: process.env.KIWIFY_PRODUTO_PLANO_3,
  plano_5: process.env.KIWIFY_PRODUTO_PLANO_5,
};

// Link para a AV assinar um plano, já com o e-mail dela preenchido no checkout.
export function linkCheckout(planoId: string, email: string, nome?: string) {
  const base = CHECKOUT[planoId]?.trim();
  if (!base) return null;
  try {
    const url = new URL(base);
    if (email) url.searchParams.set("email", email);
    if (nome) url.searchParams.set("name", nome);
    return url.toString();
  } catch {
    return null;
  }
}

// Último pedaço do link de checkout: https://pay.kiwify.com.br/agTHkl1 -> "agTHkl1".
function codigoDoLink(link?: string | null) {
  const texto = (link ?? "").trim();
  if (!texto) return "";
  try {
    return new URL(texto).pathname.split("/").filter(Boolean).pop() ?? "";
  } catch {
    return texto.split("/").filter(Boolean).pop() ?? "";
  }
}

// Descobre o plano a partir do aviso da Kiwify. Funciona com um produto por plano ou com um produto
// só que tem vários planos/ofertas (cada um com o seu link de checkout).
// 1) código do link de checkout; 2) códigos configurados; 3) "3 clientes"/"5 clientes" no nome do plano ou do produto.
export function planoDoAviso(dados: Record<string, any>): string | null {
  const assinatura = dados.Subscription ?? {};
  const codigosRecebidos = [
    codigoDoLink(dados.checkout_link),
    codigoDoLink(dados.checkout_url),
    assinatura.plan?.id,
    assinatura.plan?.checkout_link,
    dados.Product?.product_id,
    dados.product_id,
    dados.offer_id,
  ]
    .filter(Boolean)
    .map((c) => String(c).trim());

  for (const plano of Object.keys(CHECKOUT)) {
    const meus = [codigoDoLink(CHECKOUT[plano]), CODIGOS[plano]?.trim()].filter(Boolean) as string[];
    if (meus.some((c) => codigosRecebidos.includes(c))) return plano;
  }

  const nomes = [assinatura.plan?.name, dados.offer_name, dados.Product?.product_offer_name, dados.Product?.product_name];
  for (const nome of nomes) {
    const texto = String(nome ?? "").toLowerCase();
    if (/\b5\s*clientes\b/.test(texto)) return "plano_5";
    if (/\b3\s*clientes\b/.test(texto)) return "plano_3";
  }
  return null;
}

// A Kiwify assina cada aviso com o token do webhook (HMAC-SHA1 do corpo, no parâmetro ?signature=).
export function assinaturaValida(corpoBruto: string, assinatura: string | null) {
  const token = process.env.KIWIFY_WEBHOOK_TOKEN?.trim();
  if (!token || !assinatura) return false;
  const recebida = Buffer.from(assinatura.trim().toLowerCase());

  const candidatos = [corpoBruto];
  try {
    candidatos.push(JSON.stringify(JSON.parse(corpoBruto)));
  } catch {
    return false;
  }

  return candidatos.some((texto) => {
    const esperada = Buffer.from(createHmac("sha1", token).update(texto).digest("hex"));
    return esperada.length === recebida.length && timingSafeEqual(esperada, recebida);
  });
}

// "2026-12-30 10:00:00" ou ISO -> "2026-12-30"
export function soData(valor: unknown): string | null {
  const texto = typeof valor === "string" ? valor : "";
  const achou = texto.match(/^(\d{4}-\d{2}-\d{2})/);
  return achou ? achou[1] : null;
}

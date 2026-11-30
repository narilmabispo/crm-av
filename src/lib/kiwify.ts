import { createHmac, timingSafeEqual } from "node:crypto";

// Links de checkout da Kiwify de cada plano (configurados na Vercel).
const CHECKOUT: Record<string, string | undefined> = {
  plano_3: process.env.KIWIFY_CHECKOUT_PLANO_3,
  plano_5: process.env.KIWIFY_CHECKOUT_PLANO_5,
};

// Código do produto de cada plano na Kiwify (opcional: sem ele, o plano é reconhecido pelo nome do produto).
const PRODUTO: Record<string, string | undefined> = {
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

// Descobre o plano a partir do produto comprado na Kiwify.
export function planoDoProduto(produtoId?: string | null, produtoNome?: string | null): string | null {
  for (const [plano, id] of Object.entries(PRODUTO)) {
    if (id?.trim() && produtoId && id.trim() === produtoId) return plano;
  }
  const nome = (produtoNome ?? "").toLowerCase();
  if (/\b5\s*clientes\b/.test(nome)) return "plano_5";
  if (/\b3\s*clientes\b/.test(nome)) return "plano_3";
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

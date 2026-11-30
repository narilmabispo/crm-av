import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const ROTAS_PUBLICAS = ["/login", "/cadastro", "/auth", "/api/whatsapp"];

// Quando falta configuração, mostra qual variável falta (sem revelar valores) em vez da tela genérica da Vercel.
function erroDeConfiguracao(motivo: string) {
  return new NextResponse(`O sistema não conseguiu iniciar: ${motivo}`, {
    status: 500,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

export async function updateSession(request: NextRequest) {
  // Acesso direto (process.env.NOME) para o Next embutir os valores no build.
  const faltando = [
    ["NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL],
    ["NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY],
  ]
    .filter(([, valor]) => !valor?.trim())
    .map(([nome]) => nome);
  if (faltando.length) return erroDeConfiguracao(`falta configurar na Vercel ${faltando.join(" e ")} para este ambiente.`);
  try {
    return await atualizarSessao(request);
  } catch (e) {
    console.error("middleware", e);
    return erroDeConfiguracao(`erro ao falar com o Supabase (${e instanceof Error ? e.message : String(e)}).`);
  }
}

async function atualizarSessao(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const publica = path === "/" || ROTAS_PUBLICAS.some((r) => path.startsWith(r));

  if (!user && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (user && (path === "/login" || path === "/cadastro")) {
    const url = request.nextUrl.clone();
    url.pathname = "/painel";
    return NextResponse.redirect(url);
  }
  return response;
}

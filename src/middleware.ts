import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export function middleware(request: NextRequest) {
  return updateSession(request);
}

// /api/kiwify fica de fora: a Kiwify chama sem login e a rota confere a assinatura do aviso.
export const config = {
  matcher: ["/((?!api/kiwify|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};

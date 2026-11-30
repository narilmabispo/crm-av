import { createClient } from "@/lib/supabase/server";
import { EscolherPlano, type PlanoVenda } from "./EscolherPlano";
import { Icone } from "./Icone";

type Props = { email: string; nome: string; planoAtual: string | null; status: string };

// Aparece no lugar de qualquer tela quando a assinatura venceu ou foi cancelada.
export async function AssinaturaVencida({ email, nome, planoAtual, status }: Props) {
  const supabase = await createClient();
  const { data: planos } = await supabase.from("planos").select("id, nome, limite_clientes, preco_centavos").order("limite_clientes");

  return (
    <div className="mx-auto max-w-lg">
      <div className="cartao p-6 text-sm sm:p-8">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-creme text-laranja">
          <Icone nome="coroa" className="h-7 w-7" />
        </span>
        {status === "pendente" ? (
          <>
            <h1 className="mt-4 text-2xl font-bold text-tinta">Falta só a assinatura</h1>
            <p className="mt-2 mb-6 text-gray-600">
              Sua conta está criada. Para começar a usar o ZapDesk, faça o pagamento do seu plano. O acesso é liberado
              assim que a Kiwify confirmar (normalmente em poucos minutos).
            </p>
          </>
        ) : (
          <>
            <h1 className="mt-4 text-2xl font-bold text-tinta">Sua assinatura não está ativa</h1>
            <p className="mt-2 mb-6 text-gray-600">
              Para continuar usando o ZapDesk, escolha um plano e faça o pagamento. Seus clientes e conversas continuam
              guardados e voltam assim que o pagamento for confirmado (normalmente em poucos minutos).
            </p>
          </>
        )}
        <EscolherPlano planos={(planos ?? []) as PlanoVenda[]} planoAtual={planoAtual} status={status} email={email} nome={nome} />
      </div>
    </div>
  );
}

import { dinheiro } from "@/lib/datas";
import { linkCheckout } from "@/lib/kiwify";

export type PlanoVenda = {
  id: string;
  nome: string;
  limite_clientes: number;
  preco_centavos: number;
};

type Props = {
  planos: PlanoVenda[];
  planoAtual: string | null;
  status: string;
  email: string;
  nome: string;
};

// Sem preço cadastrado (0), não mostra nada.
export const precoPlano = (p: PlanoVenda) => (p.preco_centavos > 0 ? `${dinheiro(p.preco_centavos)}/mês` : "");

// Lista de planos com o botão de pagar pela Kiwify. Usada no Meu perfil e na tela de assinatura vencida.
export function EscolherPlano({ planos, planoAtual, status, email, nome }: Props) {
  const pago = status === "ativa";

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {planos.map((p) => {
          const atual = p.id === planoAtual;
          const link = linkCheckout(p.id, email, nome);
          const texto = atual ? (status === "atrasada" ? "Pagar agora" : "Assinar este plano") : pago ? "Trocar para este plano" : "Assinar este plano";

          return (
            <li key={p.id} className={`rounded-xl border p-4 ${atual ? "border-marca bg-lavanda" : "border-gray-200"}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{p.nome}</p>
                {atual && <span className="text-xs font-semibold text-marca-escura">Seu plano</span>}
              </div>
              <p className="text-gray-600">
                Até {p.limite_clientes} clientes{precoPlano(p) && ` · ${precoPlano(p)}`}
              </p>
              {!(atual && pago) &&
                (link ? (
                  <a href={link} target="_blank" rel="noopener noreferrer" className={`mt-3 w-full justify-center ${atual ? "botao" : "botao-laranja"}`}>
                    {texto}
                  </a>
                ) : (
                  <p className="mt-2 text-xs text-gray-500">Pagamento ainda não disponível para este plano.</p>
                ))}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-gray-500">
        O pagamento é feito na Kiwify. Use o mesmo e-mail do seu login ({email}) para o plano ser liberado
        automaticamente.
        {pago && " Ao trocar de plano, cancele a assinatura antiga na Kiwify para não pagar as duas."}
      </p>
    </div>
  );
}

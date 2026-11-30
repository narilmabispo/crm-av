import Link from "next/link";
import { cadastrar } from "../actions";
import { Campo } from "../Campo";
import { FormAuth } from "../FormAuth";
import { VENDAS } from "@/lib/vendas";

type Props = { searchParams: Promise<{ plano?: string }> };

export default async function Cadastro({ searchParams }: Props) {
  const { plano: escolhido } = await searchParams;
  const plano = VENDAS.planos.find((p) => p.id === escolhido) ?? VENDAS.planos[0];

  return (
    <>
      <h1 className="text-center text-xl font-bold text-tinta">Crie sua conta</h1>
      <p className="mt-2 mb-6 text-center text-sm text-gray-600">
        Depois você segue para o pagamento do <strong className="text-tinta">{plano.nome}</strong> ({plano.primeiroMes} no
        primeiro mês, depois {plano.renovacao}/mês). Use o e-mail que vai usar na compra.
      </p>
      <FormAuth acao={cadastrar} botao="Criar conta e ir para o pagamento">
        <input type="hidden" name="plano" value={plano.id} />
        <Campo icone="usuario" name="nome" placeholder="Seu nome" required />
        <Campo icone="email" name="email" type="email" placeholder="Seu e-mail" required />
        <Campo icone="cadeado" name="senha" type="password" placeholder="Senha (mínimo 8 caracteres)" required />
      </FormAuth>
      <div className="my-6 flex items-center gap-3 text-sm text-gray-500">
        <span className="h-px flex-1 bg-gray-200" />
        Já tem uma conta?
        <span className="h-px flex-1 bg-gray-200" />
      </div>
      <Link href="/login" className="botao-laranja w-full py-3 text-base">
        Entrar
      </Link>
    </>
  );
}

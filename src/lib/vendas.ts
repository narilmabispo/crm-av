// Textos da página de vendas que ainda dependem de definição.
// Enquanto um valor estiver como null, a página mostra um espaço marcado em amarelo no lugar dele.
// Para preencher: troque null pelo valor, por exemplo diasTeste: 7 e preco: "R$ 47".
export const VENDAS = {
  diasTeste: null as number | null,
  planos: [
    {
      id: "plano_3",
      nome: "Plano 3 clientes",
      clientes: 3,
      preco: null as string | null,
      checkout: "https://pay.kiwify.com.br/agTHkl1",
      destaque: false,
    },
    {
      id: "plano_5",
      nome: "Plano 5 clientes",
      clientes: 5,
      preco: null as string | null,
      checkout: "https://pay.kiwify.com.br/IjjDuoJ",
      destaque: true,
    },
  ],
};

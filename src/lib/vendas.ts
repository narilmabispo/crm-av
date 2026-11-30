// Preços e condições mostrados na página de vendas. Para mudar um valor, edite aqui.
// Os preços também precisam estar iguais no checkout da Kiwify.
export const VENDAS = {
  garantiaDias: 7,
  planos: [
    {
      id: "plano_3",
      nome: "Plano 3 clientes",
      clientes: 3,
      primeiroMes: "R$ 9,90",
      renovacao: "R$ 67,00",
      checkout: "https://pay.kiwify.com.br/agTHkl1",
      destaque: false,
    },
    {
      id: "plano_5",
      nome: "Plano 5 clientes",
      clientes: 5,
      primeiroMes: "R$ 19,90",
      renovacao: "R$ 127,00",
      checkout: "https://pay.kiwify.com.br/IjjDuoJ",
      destaque: true,
    },
  ],
};

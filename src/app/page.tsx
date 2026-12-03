import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Icone, type NomeIcone } from "@/components/Icone";
import { Logo, Simbolo } from "@/components/Logo";
import { Mancha } from "@/components/Mancha";
import { FitasCruzadas } from "@/components/FitasCruzadas";
import { MARCA } from "@/lib/marca";
import { VENDAS } from "@/lib/vendas";

export const metadata: Metadata = {
  title: `${MARCA.nome} | Vários WhatsApps. Uma rotina mais simples.`,
  description:
    "Vários WhatsApps. Uma rotina mais simples. Todos os seus clientes numa só central: atendimento no visual do WhatsApp Web, com etiquetas, tarefas, lembretes e relatório mensal por cliente.",
};

// Contatos para dúvidas.
const CONTATO = {
  instagram: "https://www.instagram.com/narilmabispo/",
  whatsapp: "https://wa.me/557388110234",
  whatsappTexto: "(73) 8811-0234",
  email: "contato@narilmabispo.com.br",
};

function IconeInstagram({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </svg>
  );
}

const garantia = `${VENDAS.garantiaDias} dias de garantia`;
const menorPreco = VENDAS.planos[0].primeiroMes;

function BotaoAssinar({ className = "", texto }: { className?: string; texto?: string }) {
  return (
    <a href="#planos" className={`botao px-6 py-3.5 text-base shadow-lg shadow-marca/30 ${className}`}>
      {texto ?? `Assinar a partir de ${menorPreco}`}
      <Icone nome="seta" className="h-5 w-5" />
    </a>
  );
}

function Titulo({ selo, children, texto }: { selo: string; children: React.ReactNode; texto?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="inline-block rounded-full bg-laranja/15 px-3 py-1 text-xs font-semibold tracking-wide text-laranja-escura uppercase">
        {selo}
      </span>
      <h2 className="mt-4 text-3xl font-bold text-tinta sm:text-4xl">{children}</h2>
      {texto && <p className="mt-4 text-lg text-gray-600">{texto}</p>}
    </div>
  );
}

// Miniatura da tela de atendimento, no visual do WhatsApp Web.
function TelaExemplo() {
  const conversas = [
    { nome: "Clínica Sorriso", msg: "Tem horário amanhã às 15h?", hora: "09:42", naoLidas: 2, cor: "bg-violet-400", etiqueta: "Agendamento" },
    { nome: "Studio Bela", msg: "Qual o valor da escova?", hora: "09:30", naoLidas: 1, cor: "bg-orange-400", etiqueta: "Orçamento" },
    { nome: "Dra. Ana Lima", msg: "Você: Confirmado! Até sexta.", hora: "08:15", naoLidas: 0, cor: "bg-emerald-400", etiqueta: "" },
    { nome: "Loja Flor de Lis", msg: "Chegou o pedido 🎉", hora: "Ontem", naoLidas: 0, cor: "bg-sky-400", etiqueta: "Pós-venda" },
  ];
  return (
    <div className="overflow-hidden rounded-2xl border border-white/60 bg-wa-fundo text-left shadow-2xl shadow-marca/30">
      <div className="flex items-center gap-2 border-b border-wa-borda bg-wa-painel px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        <span className="ml-3 text-xs text-wa-suave">zapdesk · Atendimentos</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.15fr]">
        <div className="border-r border-wa-borda bg-wa-painel">
          <div className="flex gap-1.5 overflow-hidden px-3 py-3 text-[11px]">
            <span className="rounded-full bg-wa-verde/20 px-2.5 py-1 text-wa-verde">Todos</span>
            <span className="rounded-full bg-wa-campo px-2.5 py-1 text-wa-suave">Não lidas</span>
            <span className="rounded-full bg-wa-campo px-2.5 py-1 text-wa-suave">Etiquetas</span>
          </div>
          <ul>
            {conversas.map((c, i) => (
              <li key={c.nome} className={`flex items-center gap-3 px-3 py-2.5 ${i === 0 ? "bg-wa-hover" : ""}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${c.cor}`}>
                  {c.nome.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm text-wa-texto">{c.nome}</p>
                    <span className={`text-[10px] ${c.naoLidas ? "text-wa-verde" : "text-wa-suave"}`}>{c.hora}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-wa-suave">{c.msg}</p>
                    {c.naoLidas > 0 && (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-wa-verde px-1 text-[10px] font-bold text-black">
                        {c.naoLidas}
                      </span>
                    )}
                  </div>
                  {c.etiqueta && (
                    <span className="mt-1 inline-block rounded bg-marca/25 px-1.5 text-[10px] text-lilas">{c.etiqueta}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="wa-papel hidden flex-col gap-2 p-4 sm:flex">
          <p className="mx-auto rounded-md bg-wa-painel px-2 py-0.5 text-[10px] text-wa-suave">HOJE</p>
          <p className="max-w-[85%] rounded-lg rounded-tl-none bg-wa-recebida px-3 py-2 text-xs text-wa-texto">
            Oi! Tem horário amanhã às 15h para limpeza?
          </p>
          <p className="ml-auto max-w-[85%] rounded-lg rounded-tr-none bg-wa-enviada px-3 py-2 text-xs text-wa-texto">
            Bom dia! Tenho sim 😊 Posso confirmar no seu nome?
          </p>
          <p className="max-w-[85%] rounded-lg rounded-tl-none bg-wa-recebida px-3 py-2 text-xs text-wa-texto">Pode sim, obrigada!</p>
          <div className="mt-auto flex items-center gap-2 rounded-lg bg-wa-campo px-3 py-2 text-[11px] text-wa-suave">
            <Icone nome="emoji" className="h-4 w-4" />
            Digite uma mensagem
          </div>
        </div>
      </div>
    </div>
  );
}

const BENEFICIOS: { titulo: string; texto: string; icone: NomeIcone }[] = [
  { titulo: "Tudo centralizado", texto: "Tenha os acessos dos seus clientes organizados em uma única interface.", icone: "whatsapp" },
  { titulo: "Menos tempo perdido", texto: "Reduza a necessidade de abrir e localizar diferentes páginas para trabalhar.", icone: "busca" },
  { titulo: "Uma rotina mais profissional", texto: "Organize sua operação e esteja preparada para gerenciar mais clientes.", icone: "coroa" },
];

const DORES = [
  "Dois ou três celulares em cima da mesa, um para cada cliente.",
  "WhatsApp Web aberto em várias abas e a dúvida de qual é de quem.",
  "Mensagem que ficou sem resposta porque se perdeu no meio das outras.",
  "Fim do mês chegando e o relatório para o cliente feito na mão.",
];

const PASSOS: { titulo: string; texto: string; icone: NomeIcone }[] = [
  { titulo: "Cadastre o cliente", texto: "Crie o perfil de cada cliente com nome, empresa e as observações que você precisa lembrar.", icone: "clientes" },
  { titulo: "Conecte o WhatsApp dele", texto: "Leia o QR Code com o celular do cliente, como no WhatsApp Web. Ele continua usando o WhatsApp normalmente.", icone: "whatsapp" },
  { titulo: "Atenda tudo numa tela só", texto: "As conversas de todos os clientes chegam no ZapDesk. Você responde sem trocar de celular nem de aba.", icone: "atendimentos" },
];

const RECURSOS: { titulo: string; texto: string; icone: NomeIcone }[] = [
  { titulo: "Visual do WhatsApp Web", texto: "Você já sabe usar. Conversas, áudios, fotos e documentos do jeitinho que você conhece.", icone: "whatsapp" },
  { titulo: "Etiquetas", texto: "Marque conversas como agendamento, orçamento ou pós-venda e encontre tudo em segundos.", icone: "etiquetas" },
  { titulo: "Tarefas e lembretes", texto: "Anote o que precisa fazer por cliente e crie lembretes direto da conversa. Nada fica para trás.", icone: "tarefas" },
  { titulo: "Relatório mensal por cliente", texto: "Veja quantas conversas você atendeu e em quanto tempo respondeu. Pronto para mostrar o seu trabalho.", icone: "relatorios" },
  { titulo: "Perfil de cada cliente", texto: "Informações, observações e WhatsApp de cada cliente organizados num lugar só.", icone: "usuario" },
  { titulo: "Separado por cliente", texto: "Cada WhatsApp fica no seu espaço. Você sabe sempre em nome de quem está respondendo.", icone: "cadeado" },
];

function itensDoPlano({ plano }: { plano: (typeof VENDAS.planos)[number] }) {
  return [
    `Até ${plano.clientes} WhatsApps de clientes conectados`,
    "Caixa de entrada única no visual do WhatsApp Web",
    "Etiquetas, tarefas e lembretes",
    "Relatório mensal de cada cliente",
    "Funciona no computador e no celular",
  ];
}

const DUVIDAS = [
  {
    p: "É uma assinatura?",
    r: "Sim. O ZapDesk é uma assinatura mensal com renovação automática. O primeiro mês tem preço promocional e, a partir do segundo, é cobrado o valor normal do plano todo mês, até você cancelar.",
  },
  {
    p: "Como funciona a garantia?",
    r: `Você tem ${VENDAS.garantiaDias} dias de garantia. Se nesse prazo achar que o ZapDesk não é para você, pede o reembolso pela Kiwify e recebe o valor de volta.`,
  },
  {
    p: "O WhatsApp do meu cliente continua funcionando no celular dele?",
    r: "Sim. A conexão funciona como o WhatsApp Web: o cliente continua usando o WhatsApp normalmente e as conversas aparecem para você no ZapDesk.",
  },
  {
    p: "Funciona com WhatsApp Business?",
    r: "Sim. Funciona com o WhatsApp comum e com o WhatsApp Business. Basta ler o QR Code com o celular do cliente.",
  },
  {
    p: "Posso trocar de plano depois?",
    r: "Pode. Se ganhar mais clientes, é só passar para o plano maior dentro da sua conta, em Meu perfil.",
  },
  {
    p: "Como é feito o pagamento?",
    r: "O pagamento é feito pela Kiwify, com cartão, Pix ou boleto, conforme as opções do checkout. Use o mesmo e-mail da sua conta para o plano ser liberado automaticamente.",
  },
  {
    p: "Tem fidelidade? Como cancelo?",
    r: "Não tem fidelidade. Você cancela quando quiser pela Kiwify e a renovação para de ser cobrada. Seu acesso continua até o fim do período já pago.",
  },
];

export default function PaginaDeVendas() {
  return (
    <div className="bg-creme text-foreground">
      {/* Topo */}
      <header className="sticky top-0 z-20 border-b border-lilas/40 bg-white/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" aria-label={MARCA.nome}>
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-gray-600 md:flex">
            <a href="#como-funciona" className="hover:text-marca">Como funciona</a>
            <a href="#recursos" className="hover:text-marca">Recursos</a>
            <a href="#planos" className="hover:text-marca">Planos</a>
            <a href="#duvidas" className="hover:text-marca">Dúvidas</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden px-3 py-2 text-sm font-semibold text-tinta hover:text-marca sm:inline">
              Entrar
            </Link>
            <a href="#planos" className="botao">
              Assinar
            </a>
          </div>
        </div>
      </header>

      {/* Abertura */}
      <section className="relative overflow-hidden bg-gradient-to-br from-lavanda via-creme to-lavanda">
        <Mancha className="-top-40 -left-40 h-[28rem] w-[28rem]" cor="rgb(139 92 246 / 0.25)" />
        <Mancha className="-right-32 -bottom-40 h-[32rem] w-[32rem]" cor="rgb(253 186 116 / 0.4)" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-marca-escura shadow-sm">
              <Simbolo className="h-4 w-5" /> {MARCA.slogan}
            </span>
            <h1 className="mt-5 text-4xl leading-tight font-extrabold text-tinta sm:text-5xl">
              Vários WhatsApps. <span className="text-laranja">Uma rotina mais simples.</span>
            </h1>
            <p className="mt-5 text-lg text-gray-600">
              Gerencie todos os seus atendimentos em um só lugar e tenha mais organização, praticidade e tempo para o que
              realmente importa.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <BotaoAssinar />
              <a href="#como-funciona" className="botao-laranja px-6 py-3.5 text-base">
                Ver como funciona
              </a>
            </div>
            <p className="mt-4 text-sm text-gray-500">
              Assinatura mensal · {garantia} · cancele quando quiser
            </p>
          </div>
          <TelaExemplo />
        </div>
      </section>

      {/* Benefícios */}
      <section className="mx-auto -mt-8 max-w-6xl px-4 sm:px-6">
        <div className="relative rounded-3xl bg-white p-6 text-center shadow-md sm:p-8">
          <h2 className="text-2xl font-bold text-tinta sm:text-3xl">
            Chega de viver entre abas. <span className="text-marca">Seus WhatsApps, em um só lugar.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-gray-600">
            Centralize o acesso aos WhatsApps dos seus clientes em uma única plataforma e simplifique sua rotina de
            atendimento como assistente virtual.
          </p>
        </div>
        <div className="relative mt-4 grid gap-4 md:grid-cols-3">
          {BENEFICIOS.map((b) => (
            <div key={b.titulo} className="cartao flex items-start gap-4 p-6 shadow-md">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lavanda text-marca">
                <Icone nome={b.icone} className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-lg font-semibold text-tinta">{b.titulo}</h3>
                <p className="mt-1 text-gray-600">{b.texto}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Fitas cruzadas */}
      <div className="mt-14">
        <FitasCruzadas />
      </div>

      {/* Conheça o ZapDesk */}
      <section className="mx-auto max-w-3xl px-4 pt-14 text-center sm:px-6">
        <span className="inline-block rounded-full bg-laranja/15 px-3 py-1 text-xs font-semibold tracking-wide text-laranja-escura uppercase">
          Conheça o {MARCA.nome}
        </span>
        <h2 className="mt-4 text-3xl font-bold text-tinta sm:text-4xl">{MARCA.slogan}</h2>
        <p className="mt-6 text-xl font-medium text-tinta">
          Cansada de abrir várias janelas para acessar os WhatsApps dos seus clientes?
        </p>
        <p className="mt-4 text-lg text-gray-600">
          Com o {MARCA.nome}, você reúne o acesso aos diferentes WhatsApps que administra em uma única plataforma,
          conectando as sessões por QR Code e simplificando sua rotina de atendimento.
        </p>
        <ul className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
          {["Mais organização no dia a dia", "Menos troca de janelas", "Uma experiência de trabalho mais prática"].map((t) => (
            <li key={t} className="rounded-full bg-white px-4 py-2 font-medium text-tinta shadow-sm">
              ✨ {t}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-lg font-semibold text-marca-escura">
          Você cuida dos atendimentos. O {MARCA.nome} ajuda a organizar sua rotina.
        </p>
        <p className="mt-2 text-gray-600">Conheça uma forma mais simples de gerenciar múltiplos WhatsApps.</p>
      </section>

      {/* Dor */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <Titulo selo="Sua rotina hoje">Quantas abas do WhatsApp você precisa abrir para trabalhar hoje?</Titulo>
        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {DORES.map((d) => (
            <div key={d} className="cartao flex items-start gap-3 p-5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-laranja/10 text-laranja">
                <Icone nome="fechar" className="h-4 w-4" />
              </span>
              <p className="text-gray-700">{d}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-10 max-w-2xl text-center text-lg font-medium text-tinta">
          Feito para assistentes virtuais que cuidam de vários clientes sem querer enlouquecer com tantas janelas.
        </p>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="scroll-mt-20 bg-lavanda py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Titulo selo="Como funciona" texto="Em poucos minutos você sai de vários celulares para uma única mesa de trabalho.">
            Seus clientes são vários. Sua central de atendimento pode ser uma só.
          </Titulo>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {PASSOS.map((p, i) => (
              <li key={p.titulo} className="cartao relative p-6">
                <span className="absolute -top-4 left-6 flex h-8 w-8 items-center justify-center rounded-full bg-laranja text-sm font-bold text-white shadow">
                  {i + 1}
                </span>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-lavanda text-marca">
                  <Icone nome={p.icone} className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-tinta">{p.titulo}</h3>
                <p className="mt-2 text-gray-600">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Recursos */}
      <section id="recursos" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <Titulo selo="Recursos" texto="Tudo o que você precisa para atender vários WhatsApps, atender bem e mostrar resultado.">
          Organização de verdade, sem complicação
        </Titulo>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {RECURSOS.map((r) => (
            <div key={r.titulo} className="cartao p-6 transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-laranja/10 text-laranja">
                <Icone nome={r.icone} className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-tinta">{r.titulo}</h3>
              <p className="mt-2 text-gray-600">{r.texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Planos */}
      <section id="planos" className="scroll-mt-20 bg-gradient-to-b from-lavanda to-background py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <Titulo selo="Planos" texto="Assinatura mensal, escolhida pelo número de clientes que você atende. Todos os recursos estão em todos os planos.">
            Um plano do tamanho da sua carteira
          </Titulo>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {VENDAS.planos.map((p) => (
              <div
                key={p.id}
                className={`relative flex flex-col rounded-3xl bg-white p-8 shadow-sm ${
                  p.destaque ? "border-2 border-marca shadow-xl shadow-marca/20" : "border border-gray-100"
                }`}
              >
                {p.destaque && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-laranja px-4 py-1 text-xs font-bold text-white uppercase shadow">
                    Mais escolhido
                  </span>
                )}
                <h3 className="text-xl font-bold text-tinta">{p.nome}</h3>
                <p className="mt-1 text-gray-600">Para quem atende até {p.clientes} clientes</p>
                <p className="mt-6 text-sm font-semibold text-laranja-escura">Primeiro mês</p>
                <p className="flex items-end gap-1">
                  <span className="titulo text-4xl font-extrabold text-tinta">{p.primeiroMes}</span>
                </p>
                <p className="mt-1 text-gray-600">
                  Depois, <strong className="text-tinta">{p.renovacao}/mês</strong> na renovação mensal
                </p>
                <ul className="mt-6 flex-1 space-y-3">
                  {itensDoPlano({ plano: p }).map((item) => (
                    <li key={item} className="flex items-start gap-2 text-gray-700">
                      <Icone nome="check" className="mt-0.5 h-5 w-5 shrink-0 text-marca" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/cadastro?plano=${p.id}`}
                  className={`mt-8 w-full py-3.5 text-base ${p.destaque ? "botao" : "botao-laranja"}`}
                >
                  Assinar o {p.nome}
                </Link>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-gray-600">
                  <Icone nome="cadeado" className="h-4 w-4 text-marca" />
                  {garantia}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-gray-500">
            Você cria sua conta e segue para o pagamento seguro na Kiwify. Assinatura com renovação automática todo mês;
            cancele quando quiser.
          </p>
        </div>
      </section>

      {/* Quem criou */}
      <section className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
        <div className="cartao flex flex-col items-center gap-8 p-8 text-center sm:flex-row sm:text-left">
          <div className="shrink-0 rounded-full bg-gradient-to-br from-marca to-laranja p-1.5">
            <Image
              src="/narilma-bispo.jpg"
              alt="Foto de Narilma Bispo"
              width={176}
              height={176}
              className="h-40 w-40 rounded-full border-4 border-white object-cover sm:h-44 sm:w-44"
            />
          </div>
          <div>
            <span className="text-xs font-semibold tracking-wide text-laranja-escura uppercase">Quem está por trás</span>
            <h2 className="mt-1 text-2xl font-bold text-tinta">Narilma Bispo</h2>
            <p className="font-medium text-marca-escura">Operação de Negócios Digitais</p>
            <p className="mt-3 text-gray-600">
              Organizo os bastidores de quem já vende online: alunos, WhatsApp, plataformas e processos. São mais de 10
              anos em cursos, mentorias e lançamentos. O {MARCA.nome} nasceu dessa rotina, para quem atende vários
              negócios ao mesmo tempo ter menos abas abertas e mais tempo para atender bem.
            </p>
            <a
              href={CONTATO.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="botao-laranja mt-5"
            >
              <IconeInstagram /> @narilmabispo
            </a>
          </div>
        </div>
      </section>

      {/* Dúvidas */}
      <section id="duvidas" className="scroll-mt-20 bg-lavanda py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Titulo selo="Dúvidas">Perguntas frequentes</Titulo>
          <div className="mt-10 space-y-3">
            {DUVIDAS.map((d) => (
              <details key={d.p} className="group cartao p-5">
                <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold text-tinta">
                  {d.p}
                  <Icone nome="abaixo" className="h-5 w-5 shrink-0 text-marca transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-gray-600">{d.r}</p>
              </details>
            ))}
          </div>
          <div className="cartao mt-8 p-6 text-center">
            <p className="text-lg font-semibold text-tinta">Ainda ficou com alguma dúvida?</p>
            <p className="mt-1 text-gray-600">Fale com a gente pelo WhatsApp ou por e-mail.</p>
            <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
              <a href={CONTATO.whatsapp} target="_blank" rel="noopener noreferrer" className="botao">
                <Icone nome="whatsapp" className="h-5 w-5" /> {CONTATO.whatsappTexto}
              </a>
              <a href={`mailto:${CONTATO.email}`} className="botao-laranja">
                <Icone nome="email" className="h-5 w-5" /> {CONTATO.email}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Chamada final */}
      <section className="px-4 py-20 sm:px-6">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-tinta px-6 py-14 text-center text-white sm:px-12">
          <Mancha className="-top-28 -right-28 h-96 w-96" cor="rgb(139 92 246 / 0.5)" />
          <Mancha className="-bottom-32 -left-24 h-96 w-96" cor="rgb(249 115 22 / 0.4)" />
          <div className="relative">
            <h2 className="text-3xl font-bold sm:text-4xl">Menos abas abertas. Mais organização para sua operação crescer.</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-white/80">
              Simplifique sua rotina e conheça uma nova forma de gerenciar seus atendimentos. Comece por {menorPreco} no
              primeiro mês. Se não gostar, você tem {garantia} para pedir seu dinheiro de volta.
            </p>
            <BotaoAssinar className="mt-8" texto="Quero assinar o ZapDesk" />
          </div>
        </div>
      </section>

      <footer className="border-t border-lilas/40 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-gray-500 sm:flex-row sm:px-6">
          <Logo />
          <div className="text-center sm:text-left">
            <p>
              © {new Date().getFullYear()} {MARCA.nome} · um produto NB Digital
            </p>
            <p className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 sm:justify-start">
              <a href={CONTATO.whatsapp} target="_blank" rel="noopener noreferrer" className="hover:text-marca">
                WhatsApp {CONTATO.whatsappTexto}
              </a>
              <a href={`mailto:${CONTATO.email}`} className="hover:text-marca">
                {CONTATO.email}
              </a>
              <a href={CONTATO.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-marca">
                Instagram
              </a>
            </p>
          </div>
          <Link href="/login" className="font-medium text-marca hover:underline">
            Já tenho conta
          </Link>
        </div>
      </footer>
    </div>
  );
}

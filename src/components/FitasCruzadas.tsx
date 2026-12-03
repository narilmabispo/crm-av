// Barra com duas faixas inclinadas rolando em velocidades diferentes (página de vendas).
// Para trocar as palavras, edite as listas abaixo. A lista é repetida duas vezes para o movimento não ter emenda.
const TRAS = [
  "Etiquetas",
  "Tarefas",
  "Lembretes",
  "Relatório mensal",
  "Perfil do cliente",
  "QR Code",
  "Visual do WhatsApp Web",
  "Computador e celular",
];

const FRENTE = [
  "Vários WhatsApps",
  "Uma só central",
  "Menos abas abertas",
  "Mais organização",
  "Tudo centralizado",
  "Menos tempo perdido",
  "Rotina mais simples",
  "Atendimento profissional",
];

function Faixa({ palavras, lado }: { palavras: string[]; lado: "tras" | "frente" }) {
  return (
    <div className={`fita__faixa fita__faixa--${lado}`}>
      <div className={`fita__track fita__track--${lado}`}>
        {[...palavras, ...palavras].map((p, i) => (
          <span key={i} aria-hidden={i >= palavras.length}>
            {p}
          </span>
        ))}
      </div>
    </div>
  );
}

export function FitasCruzadas() {
  return (
    <div className="fita" role="presentation">
      <Faixa palavras={TRAS} lado="tras" />
      <Faixa palavras={FRENTE} lado="frente" />
    </div>
  );
}

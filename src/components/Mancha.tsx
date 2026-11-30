// Mancha de cor decorativa do fundo. Usa degradê radial em vez de "blur": no Safari do iPhone,
// elementos grandes com filtro de desfoque saindo da tela apareciam como um quadrado preto.
export function Mancha({ className, cor }: { className: string; cor: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-full ${className}`}
      style={{ background: `radial-gradient(circle closest-side, ${cor}, transparent)` }}
    />
  );
}

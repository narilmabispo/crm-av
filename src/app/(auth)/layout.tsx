import { Logo } from "@/components/Logo";
import { Mancha } from "@/components/Mancha";
import { MARCA } from "@/lib/marca";

export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#f6f0ff] via-creme to-[#f1e8ff] px-4 py-10">
      {/* Manchas decorativas de fundo */}
      <Mancha className="-top-40 -left-40 h-[28rem] w-[28rem]" cor="rgb(196 181 253 / 0.4)" />
      <Mancha className="-right-32 -bottom-40 h-[32rem] w-[32rem]" cor="rgb(167 139 250 / 0.3)" />
      <Mancha className="right-1/3 -bottom-28 h-96 w-96" cor="rgb(254 215 170 / 0.4)" />

      <div className="relative flex w-full max-w-md flex-col items-center gap-8">
        <div className="text-center">
          <Logo tamanho="lg" />
          <p className="mt-3 text-2xl font-semibold text-tinta">{MARCA.slogan}</p>
          <p className="mt-2 text-gray-600">{MARCA.frase}</p>
        </div>
        <div className="w-full rounded-3xl border border-white bg-white p-8 shadow-xl shadow-violet-200/50">
          {children}
        </div>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, Check } from "lucide-react";
import { ErrorBanner, PrimaryBtn, Shell } from "../ui";

// A sessão já existe: "Entrar na app" vai direto ao Início.
export function Pronto({
  nome,
  onEntrar,
  loading,
  erro,
}: {
  nome: string;
  onEntrar: () => void;
  loading: boolean;
  erro: React.ReactNode;
}) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    h1.current?.focus();
  }, []);
  const primeiroNome = nome.trim().split(/\s+/)[0] || "Atleta";

  return (
    <Shell escuro>
      <div
        className="absolute -right-40 -bottom-36 z-0 h-[460px] w-[460px] rounded-full bg-brand opacity-[0.3] blur-[70px]"
        aria-hidden
      />

      <div className="relative z-[2] flex flex-1 flex-col px-8">
        <div className="flex flex-1 items-center justify-center pt-16">
          <div className="relative">
            <div className="flex h-[140px] w-[140px] items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_20px_60px_rgb(0_0_0/0.3)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.webp" alt="Gracie Barra" width={120} height={120} className="object-contain" />
            </div>
            <div className="absolute -bottom-1 -right-1 flex h-11 w-11 items-center justify-center rounded-full border-4 border-ink bg-brand text-white">
              <Check size={20} strokeWidth={3} aria-hidden />
            </div>
          </div>
        </div>

        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand-light">Conta criada</p>
        <h1
          ref={h1}
          tabIndex={-1}
          className="mt-3.5 text-[48px] font-extrabold leading-[0.98] tracking-[-0.035em] outline-none [overflow-wrap:anywhere]"
        >
          Tudo pronto,
          <br />
          {primeiroNome}.
        </h1>
        <p className="mt-3.5 text-[17px] leading-normal text-white/75">
          A tua inscrição está feita. Já podes marcar aulas e seguir a tua progressão.
        </p>

        <div className="h-7" />

        {erro && (
          <div className="mb-3 rounded-xl bg-white">
            <ErrorBanner msg={erro} />
          </div>
        )}
        <PrimaryBtn onClick={onEntrar} loading={loading} escuro>
          Entrar na app
          <ArrowRight size={18} aria-hidden />
        </PrimaryBtn>
        <div className="h-6" />
      </div>
    </Shell>
  );
}

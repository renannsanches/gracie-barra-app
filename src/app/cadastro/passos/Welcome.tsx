"use client";

import { useEffect, useRef } from "react";
import { PrimaryBtn, Shell } from "../ui";

export function Welcome({ onAvancar, onLogin }: { onAvancar: () => void; onLogin: () => void }) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    h1.current?.focus();
  }, []);

  return (
    <Shell escuro>
      <div className="absolute inset-0 z-0 bg-[url(/fachada.webp)] bg-cover bg-center opacity-[0.35]" aria-hidden />
      <div className="absolute inset-0 z-[1] bg-gradient-to-b from-ink/55 via-ink/70 to-ink/95" aria-hidden />
      <div
        className="absolute -right-40 -top-36 z-[1] h-[460px] w-[460px] rounded-full bg-brand opacity-[0.18] blur-[60px]"
        aria-hidden
      />

      <div className="relative z-[2] flex flex-1 flex-col px-8">
        <div className="flex items-center gap-3 pt-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.webp" alt="Gracie Barra" width={44} height={44} className="rounded-full bg-white object-contain" />
          <div className="flex flex-col leading-[1.05]">
            <span className="text-base font-extrabold uppercase tracking-wide">Gracie Barra</span>
            <span className="mt-0.5 font-mono text-xs font-medium uppercase tracking-widest text-white/70">
              Famalicão · Portugal
            </span>
          </div>
        </div>

        <div className="flex-1" />

        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand-light">Brazilian Jiu-Jitsu</p>
        <h1
          ref={h1}
          tabIndex={-1}
          className="mt-3.5 text-[clamp(44px,13vw,54px)] font-extrabold leading-[0.96] tracking-[-0.04em] outline-none [text-shadow:0_2px_20px_rgb(0_0_0/0.4)]"
        >
          Bem-vindo
          <br />à <span className="text-brand-light">família.</span>
        </h1>
        <p className="mt-5 max-w-xs text-[17px] leading-normal text-white/75">
          Marca aulas, segue a tua progressão e mantém-te ligado à academia.
        </p>

        <div className="h-9" />

        <PrimaryBtn onClick={onAvancar} escuro>
          Criar conta
        </PrimaryBtn>
        <button
          type="button"
          onClick={onLogin}
          className="mt-3 h-14 w-full rounded-full border-[1.5px] border-white/40 bg-white/5 text-[17px] font-semibold text-white backdrop-blur-md"
        >
          Já tenho conta
        </button>

        <p className="mb-2 mt-5 text-center text-xs leading-normal text-white/50">
          Ao continuar aceitas os Termos
          <br />e a Política de Privacidade.
        </p>
      </div>
    </Shell>
  );
}

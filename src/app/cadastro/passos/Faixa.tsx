"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { BeltPicker, CabecalhoPasso, GrauPicker, Grupo, PrimaryBtn, Shell, rotuloAvancar, type PassoProps } from "../ui";

export function Faixa({ estado, onMudar, onAvancar, onVoltar, progresso, editar }: PassoProps) {
  // Branca com 0 graus é "Estou a começar"; qualquer outra coisa é "Já treino".
  const [jaTreina, setJaTreina] = useState(estado.faixa !== "branca" || estado.graus > 0);

  const opcoes = [
    { ja: false, titulo: "Estou a começar", frase: "Faixa branca, sem graus" },
    { ja: true, titulo: "Já treino", frase: "Escolhe a tua faixa e os graus" },
  ];

  return (
    <Shell>
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          onAvancar();
        }}
      >
        <CabecalhoPasso {...progresso} onVoltar={onVoltar} titulo="A tua faixa" />
        <div className="flex flex-1 flex-col px-7 pt-8">
          <div className="flex flex-col gap-3">
            {opcoes.map(({ ja, titulo, frase }) => {
              const escolhido = jaTreina === ja;
              return (
                <button
                  key={titulo}
                  type="button"
                  aria-pressed={escolhido}
                  onClick={() => {
                    setJaTreina(ja);
                    if (!ja) onMudar({ faixa: "branca", graus: 0 });
                  }}
                  className={cn(
                    "flex min-h-[68px] flex-col justify-center rounded-2xl border-[1.5px] bg-surface px-4 py-3 text-left transition-colors duration-fast active:bg-subtle",
                    escolhido ? "border-brand ring-1 ring-brand" : "border-line",
                  )}
                >
                  <span className="text-[17px] font-bold text-fg">{titulo}</span>
                  <span className="mt-0.5 text-sm text-fg-muted">{frase}</span>
                </button>
              );
            })}
          </div>

          {jaTreina && (
            <div className="animar-entrada mt-6">
              <Grupo label="Faixa">
                {/* Tocar na faixa escolhida não a apaga: há sempre uma faixa. */}
                <BeltPicker categoria="adulto" faixa={estado.faixa} onFaixa={(v) => v && onMudar({ faixa: v })} />
              </Grupo>
              <Grupo label="Graus">
                <GrauPicker graus={estado.graus} onGraus={(g) => onMudar({ graus: g })} />
              </Grupo>
            </div>
          )}

          <div className="min-h-6 flex-1" />

          <PrimaryBtn type="submit">{rotuloAvancar(editar)}</PrimaryBtn>
        </div>
      </form>
    </Shell>
  );
}

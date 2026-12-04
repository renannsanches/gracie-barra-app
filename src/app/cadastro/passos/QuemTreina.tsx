"use client";

import { Baby, User, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { CabecalhoPasso, Shell, type PassoProps } from "../ui";
import { filhoVazio, temFilhos, type TipoUsuario } from "../wizard";

const OPCOES: { tipo: TipoUsuario; Icone: typeof User; titulo: string; frase: string }[] = [
  { tipo: "aluno", Icone: User, titulo: "Eu", frase: "Eu treino" },
  { tipo: "responsavel", Icone: Baby, titulo: "O meu filho / filha", frase: "Só o meu filho ou filha treina" },
  { tipo: "aluno_responsavel", Icone: Users, titulo: "Eu e o meu filho", frase: "Eu e o meu filho treinamos" },
];

// Escolher um cartão avança logo: não há botão "Continuar".
export function QuemTreina({ estado, onMudar, onAvancar, onVoltar, progresso }: PassoProps) {
  function escolher(tipo: TipoUsuario) {
    // Quem inscreve filhos começa com um ecrã de filho para preencher.
    const filhos = temFilhos(tipo) && estado.filhos.length === 0 ? [filhoVazio()] : estado.filhos;
    onMudar({ tipo, filhos });
    onAvancar();
  }

  return (
    <Shell>
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (estado.tipo) onAvancar();
        }}
      >
        <CabecalhoPasso
          {...progresso}
          onVoltar={onVoltar}
          titulo="Quem vai treinar?"
          subtitulo="Assim pedimos só os dados de quem treina."
        />
        <div className="flex flex-col gap-3 px-7 pt-8">
          {OPCOES.map(({ tipo, Icone, titulo, frase }) => {
            const escolhido = estado.tipo === tipo;
            return (
              <button
                key={tipo}
                type="button"
                aria-pressed={escolhido}
                onClick={() => escolher(tipo)}
                className={cn(
                  "flex min-h-[76px] items-center gap-4 rounded-2xl border-[1.5px] bg-surface px-4 py-3.5 text-left transition-colors duration-fast active:bg-subtle",
                  escolhido ? "border-brand ring-1 ring-brand" : "border-line",
                )}
              >
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
                    escolhido ? "bg-brand text-white" : "bg-subtle text-fg",
                  )}
                >
                  <Icone size={24} aria-hidden />
                </span>
                <span className="flex flex-col">
                  <span className="text-[17px] font-bold text-fg">{titulo}</span>
                  <span className="mt-0.5 text-sm text-fg-muted">{frase}</span>
                </span>
              </button>
            );
          })}
        </div>
      </form>
    </Shell>
  );
}

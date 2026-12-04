"use client";

import { ShieldCheck } from "lucide-react";
import { URL_CONTRATO_PDF } from "@/lib/contrato";
import { cn } from "@/lib/utils";
import { CabecalhoPasso, Field, PrimaryBtn, Shell, TextInput, rotuloAvancar, useTocados, type PassoProps } from "../ui";

export function Contrato({ estado, onMudar, onAvancar, onVoltar, erros, progresso, editar }: PassoProps) {
  const t = useTocados(erros);
  const valido = Object.keys(erros).length === 0;

  return (
    <Shell>
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) onAvancar();
        }}
      >
        <CabecalhoPasso {...progresso} onVoltar={onVoltar} titulo="Emergência e contrato" />
        <div className="flex flex-1 flex-col px-7 pt-8">
          <Field
            label="Contacto de emergência"
            htmlFor="emergencia"
            ajuda="Nome e telemóvel de alguém a quem possamos ligar."
          >
            <TextInput
              id="emergencia"
              placeholder="Nome · +351 919 876 543"
              value={estado.contactoEmergencia}
              onChange={(v) => onMudar({ contactoEmergencia: v })}
              aria-describedby="emergencia-ajuda"
            />
          </Field>

          <div className="mb-4 mt-1 flex gap-2.5 rounded-xl border border-line bg-subtle px-3.5 py-3">
            <ShieldCheck size={18} className="mt-px shrink-0 text-fg-muted" aria-hidden />
            <p className="text-[13px] leading-snug text-fg-muted">
              Os teus dados ficam visíveis apenas para a equipa da Gracie Barra Famalicão.
            </p>
          </div>

          <label
            htmlFor="termo"
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border-[1.5px] px-3.5 py-3 transition-colors duration-fast",
              estado.termoAceito ? "border-brand bg-brand/5" : "border-line bg-surface",
            )}
          >
            <input
              id="termo"
              type="checkbox"
              checked={estado.termoAceito}
              onChange={(e) => {
                onMudar({ termoAceito: e.target.checked });
                t.tocar("termo");
              }}
              aria-describedby="termo-erro"
              className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-brand"
            />
            <span className="text-sm leading-normal text-fg">
              Declaro que estou de acordo com todos os termos do{" "}
              <a
                href={URL_CONTRATO_PDF}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand underline"
              >
                contrato da Gracie Barra Famalicão
              </a>
              .
            </span>
          </label>
          <p id="termo-erro" aria-live="polite" className={cn("text-xs", t.erro("termo") && "mt-1 text-destructive")}>
            {t.erro("termo")}
          </p>

          <div className="min-h-6 flex-1" />

          <PrimaryBtn type="submit" disabled={!valido}>
            {rotuloAvancar(editar)}
          </PrimaryBtn>
        </div>
      </form>
    </Shell>
  );
}

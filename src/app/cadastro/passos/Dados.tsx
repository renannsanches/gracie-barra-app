"use client";

import { AlertTriangle } from "lucide-react";
import { PhoneInput } from "@/components/PhoneInput";
import { CabecalhoPasso, Field, PrimaryBtn, Shell, TextInput, rotuloAvancar, useTocados, type PassoProps } from "../ui";
import { ERRO_MENOR, mascaraData, treinaProprio } from "../wizard";

export function Dados({
  estado,
  onMudar,
  onAvancar,
  onVoltar,
  erros,
  progresso,
  editar,
  onMudarTipo,
  aviso,
}: PassoProps & { onMudarTipo: () => void; aviso?: string }) {
  const t = useTocados(erros);
  const valido = Object.keys(erros).length === 0;
  const responsavel = estado.tipo === "responsavel";
  // O aviso de menor aparece uma só vez, com a saída ao lado (não como erro do campo).
  const menor = erros.dataNasc === ERRO_MENOR;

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
        <CabecalhoPasso {...progresso} onVoltar={onVoltar} titulo={responsavel ? "Dados do responsável" : "Os teus dados"} />
        <div className="flex flex-1 flex-col px-7 pt-8">
          <p aria-live="polite" className={aviso ? "mb-4 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm leading-snug text-fg" : ""}>
            {aviso}
          </p>
          <Field label="Nome completo" htmlFor="nome" erro={t.erro("nome")}>
            <TextInput
              id="nome"
              placeholder={responsavel ? "Maria Silva" : "João Silva"}
              value={estado.nome}
              onChange={(v) => onMudar({ nome: v })}
              onBlur={() => estado.nome && t.tocar("nome")}
              autoComplete="name"
              autoCapitalize="words"
              aria-invalid={!!t.erro("nome")}
              aria-describedby="nome-erro"
            />
          </Field>

          <Field label="Telemóvel" htmlFor="telefone" erro={t.erro("telefone")}>
            {/* text-base: abaixo de 16px o iOS faz zoom ao focar */}
            <PhoneInput
              id="telefone"
              value={estado.telefone || undefined}
              onChange={(v) => onMudar({ telefone: v ?? "" })}
              onBlur={() => t.tocar("telefone")}
              aria-invalid={!!t.erro("telefone")}
              aria-describedby="telefone-erro"
              className="[&_input]:text-base"
            />
          </Field>

          {treinaProprio(estado.tipo) && (
            <Field label="Data de nascimento" htmlFor="nascimento" erro={menor ? undefined : t.erro("dataNasc")}>
              <TextInput
                id="nascimento"
                inputMode="numeric"
                placeholder="DD/MM/AAAA"
                value={estado.dataNasc}
                onChange={(v) => onMudar({ dataNasc: mascaraData(v) })}
                onBlur={() => estado.dataNasc && t.tocar("dataNasc")}
                aria-invalid={menor || !!t.erro("dataNasc")}
                aria-describedby={menor ? "aviso-menor" : "nascimento-erro"}
              />
            </Field>
          )}

          {menor && (
            <div
              id="aviso-menor"
              role="alert"
              className="mb-3 flex gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3"
            >
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-destructive" aria-hidden />
              <div className="flex-1">
                <p className="text-sm font-semibold leading-snug text-destructive">{ERRO_MENOR}</p>
                <button
                  type="button"
                  onClick={onMudarTipo}
                  className="mt-2 min-h-11 rounded-full bg-destructive px-4 text-sm font-bold text-white"
                >
                  Mudar para inscrição de filho
                </button>
              </div>
            </div>
          )}

          <Field label="NIF" htmlFor="nif" erro={t.erro("nif")}>
            <TextInput
              id="nif"
              inputMode="numeric"
              placeholder="123 456 789"
              value={estado.nif}
              onChange={(v) => onMudar({ nif: v })}
              onBlur={() => t.tocar("nif")}
              aria-invalid={!!t.erro("nif")}
              aria-describedby="nif-erro"
            />
          </Field>

          <div className="min-h-6 flex-1" />

          <PrimaryBtn type="submit" disabled={!valido}>
            {rotuloAvancar(editar)}
          </PrimaryBtn>
        </div>
      </form>
    </Shell>
  );
}

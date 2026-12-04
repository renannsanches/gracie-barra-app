"use client";

import { ConfirmHost, confirmar } from "@/components/ConfirmDialog";
import {
  BeltPicker,
  CabecalhoPasso,
  Field,
  GrauPicker,
  Grupo,
  PrimaryBtn,
  Shell,
  TextInput,
  rotuloAvancar,
  useTocados,
  type PassoProps,
} from "../ui";
import { categoriaDoFilho, dataParaISO, mascaraData, type Filho as FilhoT } from "../wizard";

export function Filho({
  estado,
  onMudar,
  onAvancar,
  onVoltar,
  erros,
  progresso,
  editar,
  indice,
  primeiroFilhoIncompleto,
  onAdicionar,
  onRemover,
}: PassoProps & {
  indice: number;
  primeiroFilhoIncompleto: number | null;
  onAdicionar: () => void;
  onRemover?: () => void;
}) {
  const f = estado.filhos[indice];
  const t = useTocados(erros);
  const valido = Object.keys(erros).length === 0;
  const categoriaTexto = !dataParaISO(f.dataNasc)
    ? "definida pela data de nascimento"
    : f.categoria === "adulto" ? "Adulto (16 anos ou mais)" : "Infantil (menos de 16 anos)";
  const faltaOutroFilho = primeiroFilhoIncompleto !== null && primeiroFilhoIncompleto !== indice;

  function mudar(patch: Partial<FilhoT>) {
    onMudar({ filhos: estado.filhos.map((x, i) => (i === indice ? { ...x, ...patch } : x)) });
  }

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
        <CabecalhoPasso
          {...progresso}
          onVoltar={onVoltar}
          titulo={`Dados do ${indice + 1}.º filho`}
        />
        <div className="flex flex-1 flex-col px-7 pt-8">
          {onRemover && (
            <button
              type="button"
              onClick={async () => {
                if (await confirmar({ titulo: "Remover este filho?", confirmar: "Remover", destrutivo: true })) onRemover();
              }}
              className="mb-2 min-h-11 self-end text-sm font-semibold text-destructive underline"
            >
              Remover este filho
            </button>
          )}
          <Field label="Nome completo" htmlFor="filho-nome" erro={t.erro("nome")}>
            <TextInput
              id="filho-nome"
              placeholder="Pedro Silva"
              value={f.nome}
              onChange={(v) => mudar({ nome: v })}
              onBlur={() => f.nome && t.tocar("nome")}
              autoComplete="off"
              autoCapitalize="words"
              aria-invalid={!!t.erro("nome")}
              aria-describedby="filho-nome-erro"
            />
          </Field>

          <Field label="Data de nascimento" htmlFor="filho-nascimento" erro={t.erro("dataNasc")}>
            <TextInput
              id="filho-nascimento"
              inputMode="numeric"
              placeholder="DD/MM/AAAA"
              value={f.dataNasc}
              onChange={(v) => mudar(categoriaDoFilho({ ...f, dataNasc: mascaraData(v) }))}
              onBlur={() => f.dataNasc && t.tocar("dataNasc")}
              aria-invalid={!!t.erro("dataNasc")}
              aria-describedby="filho-nascimento-erro"
            />
          </Field>

          <Field label="NIF" htmlFor="filho-nif" erro={t.erro("nif")}>
            <TextInput
              id="filho-nif"
              inputMode="numeric"
              placeholder="123 456 789"
              value={f.nif}
              onChange={(v) => mudar({ nif: v })}
              onBlur={() => t.tocar("nif")}
              aria-invalid={!!t.erro("nif")}
              aria-describedby="filho-nif-erro"
            />
          </Field>

          <p aria-live="polite" className="mb-4 text-sm text-fg-muted">Categoria: {categoriaTexto}</p>
          <Grupo label="Faixa">
            {/* Tocar na faixa escolhida não a apaga: há sempre uma faixa. */}
            <BeltPicker categoria={f.categoria} faixa={f.faixa} onFaixa={(v) => v && mudar({ faixa: v })} />
          </Grupo>
          <Grupo label="Graus">
            <GrauPicker graus={f.graus} onGraus={(g) => mudar({ graus: g })} />
          </Grupo>

          <div className="min-h-6 flex-1" />

          <button
            type="button"
            onClick={onAdicionar}
            disabled={primeiroFilhoIncompleto !== null}
            className="h-14 w-full rounded-full border-[1.5px] border-dashed border-line-strong text-[15px] font-semibold text-fg disabled:cursor-not-allowed disabled:text-fg-subtle"
          >
            + Adicionar outro filho
          </button>
          <p aria-live="polite" className="text-sm text-fg-muted">
            {faltaOutroFilho ? `Preenche os dados do ${primeiroFilhoIncompleto + 1}.º filho antes de adicionar outro.` : ""}
          </p>
          <div className="mt-3">
            <PrimaryBtn type="submit" disabled={!valido}>
              {rotuloAvancar(editar)}
            </PrimaryBtn>
          </div>
        </div>
      </form>
      {/* O /cadastro não tem os FeedbackHosts dos layouts da app: o diálogo de confirmar vive aqui. */}
      <ConfirmHost />
    </Shell>
  );
}

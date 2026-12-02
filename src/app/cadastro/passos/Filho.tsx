"use client";

import { useState } from "react";
import type { CategoriaFaixa } from "@/lib/types";
import {
  BeltPicker,
  CabecalhoPasso,
  CategoriaPicker,
  Field,
  GrauPicker,
  Grupo,
  PrimaryBtn,
  Shell,
  TextInput,
  faixasDaCategoria,
  rotuloAvancar,
  useTocados,
  type PassoProps,
} from "../ui";
import { categoriaPorIdade, dataParaISO, mascaraData, type Filho as FilhoT } from "../wizard";

export function Filho({
  estado,
  onMudar,
  onAvancar,
  onVoltar,
  erros,
  progresso,
  editar,
  indice,
  onAdicionar,
  onRemover,
}: PassoProps & { indice: number; onAdicionar: () => void; onRemover?: () => void }) {
  const f = estado.filhos[indice];
  const t = useTocados(erros);
  const valido = Object.keys(erros).length === 0;
  // A idade escolhe a categoria até a pessoa a mudar à mão (uma categoria diferente da idade já foi mexida).
  const [categoriaManual, setCategoriaManual] = useState(
    () => !!dataParaISO(f.dataNasc) && f.categoria !== categoriaPorIdade(f.dataNasc),
  );
  const primeiroNome = f.nome.trim().split(/\s+/)[0];

  function mudar(patch: Partial<FilhoT>) {
    // Faixa que não existe na categoria nova volta a branca.
    const faixa = patch.faixa ?? f.faixa;
    if (patch.categoria && faixa && !faixasDaCategoria(patch.categoria).includes(faixa)) {
      patch = { ...patch, faixa: "branca" };
    }
    onMudar({ filhos: estado.filhos.map((x, i) => (i === indice ? { ...x, ...patch } : x)) });
  }

  function mudarData(v: string) {
    const dataNasc = mascaraData(v);
    const patch: Partial<FilhoT> = { dataNasc };
    if (!categoriaManual && dataParaISO(dataNasc)) patch.categoria = categoriaPorIdade(dataNasc);
    mudar(patch);
  }

  function mudarCategoria(categoria: CategoriaFaixa) {
    setCategoriaManual(true);
    mudar({ categoria });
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
          titulo={primeiroNome ? `Dados do ${primeiroNome}` : "Dados do filho"}
        />
        <div className="flex flex-1 flex-col px-7 pt-8">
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
              onChange={mudarData}
              onBlur={() => f.dataNasc && t.tocar("dataNasc")}
              aria-invalid={!!t.erro("dataNasc")}
              aria-describedby="filho-nascimento-erro"
            />
          </Field>

          <Field label="NIF" htmlFor="filho-nif">
            <TextInput
              id="filho-nif"
              inputMode="numeric"
              placeholder="123 456 789"
              value={f.nif}
              onChange={(v) => mudar({ nif: v })}
            />
          </Field>

          <Grupo label="Categoria">
            <CategoriaPicker categoria={f.categoria} onCategoria={mudarCategoria} />
          </Grupo>
          <Grupo label="Faixa">
            {/* Tocar na faixa escolhida não a apaga: há sempre uma faixa. */}
            <BeltPicker categoria={f.categoria} faixa={f.faixa} onFaixa={(v) => v && mudar({ faixa: v })} />
          </Grupo>
          <Grupo label="Graus">
            <GrauPicker graus={f.graus} onGraus={(g) => mudar({ graus: g })} />
          </Grupo>

          <div className="min-h-6 flex-1" />

          <PrimaryBtn type="submit" disabled={!valido}>
            {rotuloAvancar(editar)}
          </PrimaryBtn>
          <button
            type="button"
            onClick={onAdicionar}
            disabled={!valido}
            className="mt-3 h-14 w-full rounded-full border-[1.5px] border-dashed border-line-strong text-[15px] font-semibold text-fg disabled:cursor-not-allowed disabled:text-fg-subtle"
          >
            + Adicionar outro filho
          </button>
          {onRemover && (
            <button
              type="button"
              onClick={onRemover}
              className="mt-2 min-h-11 w-full text-sm font-semibold text-destructive"
            >
              Remover este filho
            </button>
          )}
        </div>
      </form>
    </Shell>
  );
}

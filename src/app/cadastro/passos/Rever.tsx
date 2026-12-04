"use client";

import { labelCorFaixa } from "@/lib/utils";
import { telefoneParaExibir } from "@/lib/phone";
import type { CorFaixa } from "@/lib/types";
import { CabecalhoPasso, ErrorBanner, PrimaryBtn, Shell, type PassoProps } from "../ui";
import { temFilhos, treinaProprio, type PassoId, type TipoUsuario } from "../wizard";

const QUEM: Record<TipoUsuario, string> = {
  aluno: "Eu",
  responsavel: "O meu filho / filha",
  aluno_responsavel: "Eu e o meu filho",
};

const faixaTexto = (faixa: CorFaixa | "", graus: number) =>
  faixa ? `${labelCorFaixa(faixa)} · ${graus} ${graus === 1 ? "grau" : "graus"}` : "";

function Bloco({
  titulo,
  linhas,
  pendente,
  onEditar,
}: {
  titulo: string;
  linhas: [string, string][];
  pendente?: boolean;
  onEditar: () => void;
}) {
  return (
    <section className="rounded-2xl border-[1.5px] border-line bg-surface px-4 pb-3 pt-1.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-bold text-fg">{titulo}</h2>
        <button
          type="button"
          onClick={onEditar}
          aria-label={`Editar ${titulo}`}
          className="-mr-2 min-h-11 px-2 text-sm font-semibold text-brand"
        >
          Editar
        </button>
      </div>
      {pendente && <p className="mb-1 text-xs font-semibold text-destructive">Falta preencher</p>}
      <dl>
        {linhas.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-1 text-sm">
            <dt className="shrink-0 text-fg-muted">{k}</dt>
            <dd className="min-w-0 break-words text-right font-medium text-fg">{v || "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Rever({
  estado: e,
  onVoltar,
  progresso,
  onEditar,
  onConcluir,
  pendentes,
  loading,
  erro,
}: Omit<PassoProps, "onMudar" | "onAvancar" | "erros"> & {
  onEditar: (id: PassoId, voltarAoResumo: boolean) => void;
  onConcluir: () => void;
  pendentes: PassoId[];
  loading: boolean;
  erro: React.ReactNode;
}) {
  const treina = treinaProprio(e.tipo);

  return (
    <Shell>
      <form
        className="flex flex-1 flex-col"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (pendentes.length === 0 && !loading) onConcluir();
        }}
      >
        <CabecalhoPasso
          {...progresso}
          onVoltar={onVoltar}
          titulo="Está tudo certo?"
          subtitulo="Confirma os dados antes de concluir."
        />
        <div className="flex flex-1 flex-col gap-3 px-7 pt-8">
          {/* Mudar quem treina refaz o percurso a partir daí, por isso não volta logo ao resumo. */}
          <Bloco
            titulo="Quem treina"
            linhas={[
              ["Quem", e.tipo ? QUEM[e.tipo] : ""],
              ["Email", e.email],
            ]}
            onEditar={() => onEditar("quem", false)}
            pendente={pendentes.includes("quem")}
          />
          <Bloco
            titulo={treina ? "Tu" : "Responsável"}
            pendente={pendentes.includes("dados")}
            linhas={[
              ["Nome", e.nome],
              ["Telemóvel", telefoneParaExibir(e.telefone)],
              ...(treina ? ([["Nascimento", e.dataNasc]] as [string, string][]) : []),
              ["NIF", e.nif],
            ]}
            onEditar={() => onEditar("dados", true)}
          />
          {treina && (
            <Bloco
              titulo="A tua faixa"
              linhas={[["Faixa", faixaTexto(e.faixa, e.graus)]]}
              onEditar={() => onEditar("faixa", true)}
            />
          )}
          {temFilhos(e.tipo) &&
            e.filhos.map((f, i) => (
              <Bloco
                key={i}
                titulo={`Filho ${i + 1}`}
                pendente={pendentes.includes(`filho-${i}`)}
                linhas={[
                  ["Nome", f.nome],
                  ["Nascimento", f.dataNasc],
                  ["NIF", f.nif],
                  ["Categoria", f.categoria === "adulto" ? "Adulto" : "Infantil"],
                  ["Faixa", faixaTexto(f.faixa, f.graus)],
                ]}
                onEditar={() => onEditar(`filho-${i}`, true)}
              />
            ))}
          <Bloco
            titulo="Emergência"
            pendente={pendentes.includes("contrato")}
            linhas={[
              ["Contacto", e.contactoEmergencia],
              ["Contrato", e.termoAceito ? "Aceite" : ""],
            ]}
            onEditar={() => onEditar("contrato", true)}
          />

          {erro && <ErrorBanner msg={erro} />}

          <div className="min-h-3 flex-1" />

          <PrimaryBtn type="submit" loading={loading} disabled={pendentes.length > 0} testId="btn-concluir-cadastro">
            Concluir inscrição
          </PrimaryBtn>
        </div>
      </form>
    </Shell>
  );
}

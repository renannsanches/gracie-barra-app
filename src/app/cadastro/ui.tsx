"use client";

// Primitivos visuais do wizard de cadastro (só tokens do Tailwind; o /cadastro não tem modo escuro).
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Loader2 } from "lucide-react";
import { cn, labelCorFaixa } from "@/lib/utils";
import type { CategoriaFaixa, CorFaixa } from "@/lib/types";
import type { EstadoWizard } from "./wizard";

// Contrato comum dos ecrãs do wizard (cada um é um <form onSubmit>).
export type PassoProps = {
  estado: EstadoWizard;
  onMudar: (patch: Partial<EstadoWizard>) => void;
  onAvancar: () => void;
  onVoltar?: () => void;
  erros: Record<string, string>;
  progresso: { numero: number; total: number; pct: number };
  editar?: boolean; // aberto pelo "Editar" do Rever: o botão principal volta ao resumo
};

export const rotuloAvancar = (editar?: boolean) => (editar ? "Guardar e voltar ao resumo" : "Continuar");

// Erros só aparecem depois de a pessoa sair do campo: um ecrã novo não começa a vermelho.
export function useTocados(erros: Record<string, string>) {
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  return {
    erro: (k: string) => (tocados[k] ? erros[k] : undefined),
    tocar: (k: string) => setTocados((t) => (t[k] ? t : { ...t, [k]: true })),
  };
}

// ─── Ecrã ────────────────────────────────────────────────────

export function Shell({ children, escuro = false }: { children?: React.ReactNode; escuro?: boolean }) {
  return (
    <div
      className={cn(
        "relative flex min-h-[100dvh] flex-col overflow-hidden pt-safe pb-sheet font-sans",
        escuro ? "bg-ink text-white" : "bg-canvas text-fg",
      )}
    >
      {children}
    </div>
  );
}

// Voltar + "Passo X de N" + barra + título. O <h1> recebe o foco quando o passo muda
// (o orquestrador monta cada ecrã com key={passo}).
export function CabecalhoPasso({
  numero,
  total,
  pct,
  onVoltar,
  titulo,
  subtitulo,
}: {
  numero: number;
  total: number;
  pct: number;
  onVoltar?: () => void;
  titulo: React.ReactNode;
  subtitulo?: React.ReactNode;
}) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    h1.current?.focus();
  }, []);

  return (
    <>
      <div className="flex items-center gap-3.5 px-[22px] pt-2">
        {onVoltar ? (
          <button
            type="button"
            onClick={onVoltar}
            aria-label="Voltar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg"
          >
            <ChevronLeft size={22} aria-hidden />
          </button>
        ) : (
          <div className="h-11 w-0" />
        )}
        <div
          role="progressbar"
          aria-label="Progresso da inscrição"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-1 flex-1 overflow-hidden rounded-full bg-line"
        >
          <div className="h-full rounded-full bg-brand transition-[width] duration-base ease-out-expo" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="px-7 pt-8">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand">
          Passo {numero} de {total}
        </p>
        <h1
          ref={h1}
          tabIndex={-1}
          className="mt-3 text-[34px] font-extrabold leading-[1.05] tracking-tight outline-none"
        >
          {titulo}
        </h1>
        {subtitulo && <p className="mt-3 text-[15px] leading-normal text-fg-muted">{subtitulo}</p>}
      </div>
    </>
  );
}

// ─── Botões e mensagens ──────────────────────────────────────

export function PrimaryBtn({
  children,
  disabled,
  loading,
  onClick,
  type = "button",
  escuro = false,
  testId,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
  escuro?: boolean;
  testId?: string;
}) {
  return (
    <button
      type={type}
      data-testid={testId}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={onClick}
      className={cn(
        "flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand text-[17px] font-semibold tracking-tight text-white",
        "shadow-[0_8px_22px_rgb(var(--brand)/0.32)] transition-opacity duration-fast active:opacity-90",
        "disabled:cursor-not-allowed disabled:shadow-none",
        escuro ? "disabled:bg-white/15 disabled:text-white/45" : "disabled:bg-line disabled:text-fg-subtle",
      )}
    >
      {loading ? (
        <>
          <Loader2 size={20} className="animate-spin" aria-hidden />
          <span className="sr-only">{children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function ErrorBanner({ msg }: { msg: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm leading-snug text-destructive"
    >
      {msg}
    </div>
  );
}

// ─── Campos ──────────────────────────────────────────────────

const ROTULO = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-fg-muted";

// Rótulo visível para grupos de botões (faixa, graus, categoria), que já têm aria-label.
export function Grupo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <p className={ROTULO} aria-hidden>
        {label}
      </p>
      {children}
    </div>
  );
}

// Rótulo + campo + linha de ajuda/erro. O erro vive num aria-live sempre presente
// (id `${htmlFor}-erro`) para o leitor de ecrã o anunciar quando aparece.
export function Field({
  label,
  htmlFor,
  erro,
  ajuda,
  children,
}: {
  label: string;
  htmlFor: string;
  erro?: string;
  ajuda?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-3">
      <label htmlFor={htmlFor} className={ROTULO}>
        {label}
      </label>
      {children}
      <p id={`${htmlFor}-erro`} aria-live="polite" className={cn("text-xs", erro && "mt-1 text-destructive")}>
        {erro}
      </p>
      {ajuda && !erro && (
        <p id={`${htmlFor}-ajuda`} className="mt-1 text-xs text-fg-subtle">
          {ajuda}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  onChange,
  suffix,
  className,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  value: string;
  onChange: (v: string) => void;
  suffix?: React.ReactNode;
}) {
  return (
    <div className="relative">
      <input
        {...props}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-[52px] w-full rounded-xl border-[1.5px] border-line-strong bg-surface px-3.5 text-base font-medium text-fg outline-none",
          "placeholder:text-fg-subtle focus:border-fg focus:ring-1 focus:ring-fg",
          "aria-[invalid=true]:border-destructive disabled:opacity-60",
          suffix && "pr-12",
          className,
        )}
      />
      {suffix && <div className="absolute right-1 top-1/2 -translate-y-1/2">{suffix}</div>}
    </div>
  );
}

// ─── Faixa, graus e categoria ────────────────────────────────

const ADULT_BELTS: CorFaixa[] = ["branca", "azul", "roxa", "marrom", "preta"];
const INFANTIL_BELTS: CorFaixa[] = [
  "branca", "cinza_branca", "cinza", "cinza_preta",
  "amarela_branca", "amarela", "amarela_preta",
  "laranja_branca", "laranja", "laranja_preta",
  "verde_branca", "verde", "verde_preta",
];

// Cores de faixa (paleta do Tailwind, iguais às do ecrã antigo).
const BELT_CLASSE: Partial<Record<CorFaixa, string>> = {
  branca: "bg-white text-gray-700 border-fg",
  cinza_branca: "bg-gray-200 text-gray-700 border-gray-200",
  cinza: "bg-gray-400 text-white border-gray-400",
  cinza_preta: "bg-gray-500 text-white border-gray-500",
  amarela_branca: "bg-yellow-100 text-gray-700 border-yellow-100",
  amarela: "bg-yellow-500 text-gray-800 border-yellow-500",
  amarela_preta: "bg-yellow-700 text-white border-yellow-700",
  laranja_branca: "bg-orange-100 text-gray-700 border-orange-100",
  laranja: "bg-orange-500 text-white border-orange-500",
  laranja_preta: "bg-orange-700 text-white border-orange-700",
  verde_branca: "bg-green-100 text-gray-700 border-green-100",
  verde: "bg-green-500 text-white border-green-500",
  verde_preta: "bg-green-700 text-white border-green-700",
  azul: "bg-blue-600 text-white border-blue-600",
  roxa: "bg-violet-600 text-white border-violet-600",
  marrom: "bg-amber-800 text-white border-amber-800",
  preta: "bg-gray-800 text-white border-gray-800",
};

export const faixasDaCategoria = (c: CategoriaFaixa) => (c === "adulto" ? ADULT_BELTS : INFANTIL_BELTS);

const chip = "h-11 rounded-full text-sm transition-colors duration-fast disabled:cursor-not-allowed";

export function BeltPicker({
  categoria,
  faixa,
  onFaixa,
  disabled,
  rotulo = "Faixa",
}: {
  categoria: CategoriaFaixa;
  faixa: CorFaixa | "";
  onFaixa: (v: CorFaixa | "") => void;
  disabled?: boolean;
  rotulo?: string;
}) {
  const belts = faixasDaCategoria(categoria);
  return (
    <div role="group" aria-label={rotulo} className="flex flex-wrap gap-2">
      {belts.map((b) => {
        const selected = faixa === b;
        return (
          <button
            key={b}
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            onClick={() => onFaixa(selected ? "" : b)}
            className={cn(
              chip,
              "whitespace-nowrap px-3.5",
              selected
                ? cn("border-2 font-bold shadow-md", BELT_CLASSE[b])
                : "border-[1.5px] border-line bg-surface font-medium text-fg-muted",
            )}
          >
            {labelCorFaixa(b)}
          </button>
        );
      })}
    </div>
  );
}

export function GrauPicker({
  graus,
  onGraus,
  disabled,
  rotulo = "Graus",
}: {
  graus: number;
  onGraus: (v: number) => void;
  disabled?: boolean;
  rotulo?: string;
}) {
  return (
    <div role="group" aria-label={rotulo} className="flex gap-2">
      {[0, 1, 2, 3, 4].map((g) => {
        const selected = graus === g;
        return (
          <button
            key={g}
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            onClick={() => onGraus(g)}
            className={cn(
              chip,
              "w-11 text-base font-bold",
              selected ? "border-2 border-ink bg-ink text-white" : "border-[1.5px] border-line bg-surface text-fg-muted",
            )}
          >
            {g}
          </button>
        );
      })}
    </div>
  );
}

export function CategoriaPicker({
  categoria,
  onCategoria,
  disabled,
  soInfantil,
  rotulo = "Categoria",
}: {
  categoria: CategoriaFaixa;
  onCategoria: (v: CategoriaFaixa) => void;
  disabled?: boolean;
  soInfantil?: boolean;
  rotulo?: string;
}) {
  return (
    <div role="group" aria-label={rotulo} className="flex gap-1 rounded-xl border-[1.5px] border-line bg-surface p-1">
      {(["adulto", "infantil"] as CategoriaFaixa[]).map((c) => {
        const selected = categoria === c;
        const bloqueado = !!(soInfantil && c === "adulto");
        return (
          <button
            key={c}
            type="button"
            disabled={disabled || bloqueado}
            aria-pressed={selected}
            onClick={() => onCategoria(c)}
            className={cn(
              "h-11 flex-1 rounded-lg text-sm transition-colors duration-fast disabled:cursor-not-allowed",
              selected ? "bg-ink font-bold text-white" : "font-medium text-fg-muted",
              bloqueado && "opacity-[0.45]",
            )}
          >
            {c === "adulto" ? "Adulto" : "Infantil"}
          </button>
        );
      })}
    </div>
  );
}

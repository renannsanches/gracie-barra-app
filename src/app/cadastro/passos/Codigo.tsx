"use client";

import { useState } from "react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { CabecalhoPasso, ErrorBanner, PrimaryBtn, Shell, type PassoProps } from "../ui";

// Slots até 48×56 (encolhem para caber em 375px) com tokens (as classes por defeito do shadcn v4 incluem ring-3, que não existe no Tailwind 3).
const SLOT =
  "h-14 w-auto min-w-0 flex-1 rounded-xl border-[1.5px] border-line-strong bg-surface text-2xl font-bold text-fg first:rounded-xl first:border-[1.5px] last:rounded-xl data-[active=true]:border-fg data-[active=true]:ring-1 data-[active=true]:ring-fg";

const linkBtn = "min-h-11 font-semibold text-brand underline-offset-2 hover:underline disabled:opacity-50";

export function Codigo({
  estado,
  onVoltar,
  progresso,
  onVerificar,
  onReenviar,
  onEnganei,
  countdown,
  loading,
  erro,
  aviso,
}: Omit<PassoProps, "onMudar" | "onAvancar" | "erros"> & {
  onVerificar: (codigo: string) => void;
  onReenviar: () => void;
  onEnganei: () => void;
  countdown: number;
  loading: boolean;
  erro: React.ReactNode;
  aviso?: string;
}) {
  const [codigo, setCodigo] = useState("");

  return (
    <Shell>
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (codigo.length === 6 && !loading) onVerificar(codigo);
        }}
      >
        <CabecalhoPasso
          {...progresso}
          onVoltar={onVoltar}
          titulo="Vê o teu email"
          subtitulo={
            <>
              Enviámos um código de 6 dígitos para
              <br />
              <span className="break-all font-semibold text-fg">{estado.email}</span>
              <br />
              <button type="button" onClick={onEnganei} disabled={loading} className={linkBtn}>
                Enganei-me no email
              </button>
            </>
          }
        />
        <div className="flex flex-1 flex-col px-7 pt-6">
          {aviso && (
            <div role="status" className="mb-4 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm leading-snug text-fg">
              {aviso}
            </div>
          )}

          <label htmlFor="codigo" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Código
          </label>
          <InputOTP
            id="codigo"
            maxLength={6}
            value={codigo}
            onChange={setCodigo}
            onComplete={(v: string) => !loading && onVerificar(v)}
            inputMode="numeric"
            pattern="^[0-9]*$"
            pasteTransformer={(t) => t.replace(/\D/g, "")}
            disabled={loading}
            containerClassName="justify-center"
          >
            <InputOTPGroup className="w-full max-w-[328px] gap-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <InputOTPSlot key={i} index={i} className={SLOT} />
              ))}
            </InputOTPGroup>
          </InputOTP>

          <p className="mt-5 text-sm text-fg-muted">Não chegou? Vê a pasta Spam ou Promoções.</p>
          <p className="text-sm text-fg-muted">
            {countdown > 0 ? (
              <span className="inline-flex min-h-11 items-center font-semibold text-brand">
                Reenviar em {Math.floor(countdown / 60)}:{String(countdown % 60).padStart(2, "0")}
              </span>
            ) : (
              <button type="button" onClick={onReenviar} disabled={loading} className={linkBtn}>
                Reenviar código
              </button>
            )}
          </p>

          {erro && (
            <div className="mt-3">
              <ErrorBanner msg={erro} />
            </div>
          )}

          <div className="min-h-6 flex-1" />

          <PrimaryBtn type="submit" loading={loading} disabled={codigo.length < 6}>
            Verificar
          </PrimaryBtn>
        </div>
      </form>
    </Shell>
  );
}

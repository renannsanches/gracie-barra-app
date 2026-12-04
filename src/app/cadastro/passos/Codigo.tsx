"use client";

import { useState } from "react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { CabecalhoPasso, ErrorBanner, PrimaryBtn, Shell, useTocados, type PassoProps } from "../ui";
import { CamposSenha } from "./Conta";

// Slots até 48×56 (encolhem para caber em 375px) com tokens (as classes por defeito do shadcn v4 incluem ring-3, que não existe no Tailwind 3).
const SLOT =
  "h-14 w-auto min-w-0 flex-1 rounded-xl border-[1.5px] border-line-strong bg-surface text-2xl font-bold text-fg first:rounded-xl first:border-[1.5px] last:rounded-xl data-[active=true]:border-fg data-[active=true]:ring-1 data-[active=true]:ring-fg";

const linkBtn = "min-h-11 font-semibold text-brand underline-offset-2 hover:underline disabled:opacity-50";

// Só se sai daqui para os dados com a senha desta pessoa na conta (definida depois do código).
// codigoGasto = já há sessão: falta só a senha (a definição falhou, ou recarregou a meio).
export function Codigo({
  estado,
  onVoltar,
  progresso,
  erros,
  onVerificar,
  onDefinirSenha,
  onReenviar,
  onEnganei,
  onSair,
  codigoGasto,
  senha,
  confirmar,
  onSenha,
  onConfirmar,
  countdown,
  loading,
  erro,
  aviso,
}: Omit<PassoProps, "onMudar" | "onAvancar"> & {
  onVerificar: (codigo: string) => void;
  onDefinirSenha: () => void;
  onReenviar: () => void;
  onEnganei: () => void;
  onSair: () => void; // com o código gasto: terminar a sessão e começar do zero
  codigoGasto: boolean;
  senha: string;
  confirmar: string;
  onSenha: (v: string) => void;
  onConfirmar: (v: string) => void;
  countdown: number;
  loading: boolean;
  erro: React.ReactNode;
  aviso?: string;
}) {
  const [codigo, setCodigo] = useState("");
  // A senha não vai para o rascunho: depois de recarregar escolhe-se outra vez, antes de verificar.
  const [semSenha] = useState(!senha);
  const pedirSenha = codigoGasto || semSenha;
  const t = useTocados(erros);
  const senhaOk = !pedirSenha || Object.keys(erros).length === 0;

  function submeter(v: string) {
    if (loading) return;
    if (!senhaOk) {
      t.tocar("senha");
      t.tocar("confirmar");
    } else if (codigoGasto) onDefinirSenha();
    else if (v.length === 6) onVerificar(v);
  }

  return (
    <Shell>
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          submeter(codigo);
        }}
      >
        <CabecalhoPasso
          {...progresso}
          onVoltar={onVoltar}
          titulo={codigoGasto ? "Escolhe a tua senha" : "Vê o teu email"}
          subtitulo={
            codigoGasto ? (
              "O teu email está confirmado. Falta guardar a senha da tua conta."
            ) : (
              <>
                Enviámos um código de 6 dígitos para
                <br />
                <span className="break-all font-semibold text-fg">{estado.email}</span>
                <br />
                <button type="button" onClick={onEnganei} disabled={loading} className={linkBtn}>
                  Enganei-me no email
                </button>
              </>
            )
          }
        />
        <div className="flex flex-1 flex-col px-7 pt-6">
          {aviso && (
            <div role="status" className="mb-4 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm leading-snug text-fg">
              {aviso}
            </div>
          )}

          {!codigoGasto && (
            <>
              <label htmlFor="codigo" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-fg-muted">
                Código
              </label>
              <InputOTP
                id="codigo"
                maxLength={6}
                value={codigo}
                onChange={setCodigo}
                onComplete={(v: string) => senhaOk && submeter(v)}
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
            </>
          )}

          {pedirSenha && (
            <div className="mt-5">
              {!codigoGasto && <p className="mb-3 text-sm text-fg-muted">Por segurança, escolhe outra vez a senha da conta.</p>}
              <CamposSenha senha={senha} confirmar={confirmar} onSenha={onSenha} onConfirmar={onConfirmar} t={t} disabled={loading} />
            </div>
          )}

          {erro && (
            <div className="mt-3">
              <ErrorBanner msg={erro} />
            </div>
          )}

          <div className="min-h-6 flex-1" />

          <PrimaryBtn type="submit" loading={loading} disabled={!codigoGasto && codigo.length < 6}>
            {codigoGasto ? "Guardar senha" : "Verificar"}
          </PrimaryBtn>
          {codigoGasto && (
            <button type="button" onClick={onSair} disabled={loading} className={`${linkBtn} mt-2 self-center`}>
              Sair e recomeçar
            </button>
          )}
        </div>
      </form>
    </Shell>
  );
}

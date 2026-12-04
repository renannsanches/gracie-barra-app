"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { REGRA_SENHA_TEXTO } from "@/lib/senha";
import { CabecalhoPasso, ErrorBanner, Field, PrimaryBtn, Shell, TextInput, useTocados, type PassoProps } from "../ui";

function BotaoVer({ visivel, onClick }: { visivel: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={visivel ? "Esconder senha" : "Mostrar senha"}
      className="flex h-11 w-11 items-center justify-center text-fg-subtle"
    >
      {visivel ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
    </button>
  );
}

// Criar + confirmar senha (Conta, e Código quando a senha tem de ser escolhida outra vez).
// A senha fica só em memória no orquestrador (nunca vai para o rascunho).
export function CamposSenha({
  senha,
  confirmar,
  onSenha,
  onConfirmar,
  t,
  disabled,
}: {
  senha: string;
  confirmar: string;
  onSenha: (v: string) => void;
  onConfirmar: (v: string) => void;
  t: ReturnType<typeof useTocados>;
  disabled: boolean;
}) {
  const [verSenha, setVerSenha] = useState(false);
  const [verConfirmar, setVerConfirmar] = useState(false);
  return (
    <>
      <Field label="Criar senha" htmlFor="senha" erro={t.erro("senha")} ajuda={REGRA_SENHA_TEXTO}>
        <TextInput
          id="senha"
          type={verSenha ? "text" : "password"}
          placeholder="Mín. 8 caracteres"
          value={senha}
          onChange={onSenha}
          onBlur={() => senha && t.tocar("senha")}
          autoComplete="new-password"
          disabled={disabled}
          aria-invalid={!!t.erro("senha")}
          aria-describedby="senha-erro senha-ajuda"
          suffix={<BotaoVer visivel={verSenha} onClick={() => setVerSenha((v) => !v)} />}
        />
      </Field>

      <Field label="Confirmar senha" htmlFor="confirmar" erro={t.erro("confirmar")}>
        <TextInput
          id="confirmar"
          type={verConfirmar ? "text" : "password"}
          placeholder="Repete a senha"
          value={confirmar}
          onChange={onConfirmar}
          onBlur={() => confirmar && t.tocar("confirmar")}
          autoComplete="new-password"
          disabled={disabled}
          aria-invalid={!!t.erro("confirmar")}
          aria-describedby="confirmar-erro"
          suffix={<BotaoVer visivel={verConfirmar} onClick={() => setVerConfirmar((v) => !v)} />}
        />
      </Field>
    </>
  );
}

export function Conta({
  estado,
  onMudar,
  onAvancar,
  onVoltar,
  erros,
  progresso,
  senha,
  confirmar,
  onSenha,
  onConfirmar,
  loading,
  erro,
}: PassoProps & {
  senha: string;
  confirmar: string;
  onSenha: (v: string) => void;
  onConfirmar: (v: string) => void;
  loading: boolean;
  erro: React.ReactNode;
}) {
  const t = useTocados(erros);
  const valido = Object.keys(erros).length === 0;

  return (
    <Shell>
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido && !loading) onAvancar();
        }}
      >
        <CabecalhoPasso
          {...progresso}
          onVoltar={onVoltar}
          titulo={
            <>
              Qual é o teu
              <br />
              email?
            </>
          }
          subtitulo="Vamos enviar-te um código para confirmar."
        />
        <div className="flex flex-1 flex-col px-7 pt-8">
          <Field label="Email" htmlFor="email" erro={t.erro("email")}>
            <TextInput
              id="email"
              type="email"
              placeholder="joao.silva@gmail.com"
              value={estado.email}
              onChange={(v) => onMudar({ email: v })}
              onBlur={() => estado.email && t.tocar("email")}
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={loading}
              aria-invalid={!!t.erro("email")}
              aria-describedby="email-erro"
            />
          </Field>

          <CamposSenha senha={senha} confirmar={confirmar} onSenha={onSenha} onConfirmar={onConfirmar} t={t} disabled={loading} />

          {erro && <ErrorBanner msg={erro} />}

          <div className="min-h-6 flex-1" />

          <PrimaryBtn type="submit" loading={loading} disabled={!valido} testId="btn-enviar-codigo">
            Enviar código
          </PrimaryBtn>

          <p className="mt-4 text-center text-[13px] leading-normal text-fg-subtle">
            Usamos o teu email apenas para confirmar
            <br />a inscrição e avisos da academia.
          </p>
        </div>
      </form>
    </Shell>
  );
}

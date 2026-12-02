"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PhoneInput } from "@/components/PhoneInput";
import type { CategoriaFaixa, CorFaixa } from "@/lib/types";
import { estadoEmail, concluirCadastro } from "./cadastro-actions";
import {
  ESTADO_VAZIO,
  calcularIdade,
  dataParaISO,
  errosPasso,
  mascaraData,
  passoPermitido,
  passosPara,
  progresso,
  filhoVazio,
  temFilhos,
  type EstadoWizard,
  type Filho,
  type PassoId,
  type TipoUsuario,
} from "./wizard";
import { apagarRascunho, guardarRascunho, lerRascunho, passoInicial } from "./rascunho";
import { BeltPicker, CategoriaPicker, ErrorBanner, GrauPicker, PrimaryBtn, Shell, TextInput } from "./ui";
import { Welcome } from "./passos/Welcome";
import { QuemTreina } from "./passos/QuemTreina";
import { Conta } from "./passos/Conta";
import { Codigo } from "./passos/Codigo";

// Temporário (Task 4 apaga): paleta e peças do passo de dados antigo.
// ─── Palette ────────────────────────────────────────────────
const C = {
  red: "#FF0100",
  redDark: "#cc0100",
  blue: "#030A8C",
  navy: "#253659",
  navyDark: "#1a2740",
  bg: "#F2F2F2",
  ink: "#212121",
  ink2: "#52525a",
  ink3: "#9a9aa3",
  line: "#e4e4e8",
};

function BackBar({ progress, onBack }: { progress: number; onBack: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "8px 22px 0" }}>
      <button
        type="button"
        onClick={onBack}
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          background: "#fff",
          border: `1px solid ${C.line}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          cursor: "pointer",
        }}
      >
        <svg width="11" height="18" viewBox="0 0 11 18" fill="none">
          <path d="M9 2L2 9l7 7" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div style={{ flex: 1, height: 4, borderRadius: 2, background: C.line, overflow: "hidden" }}>
        <div
          style={{
            width: `${progress}%`,
            height: "100%",
            background: C.red,
            borderRadius: 2,
            transition: "width 0.4s ease",
          }}
        />
      </div>
    </div>
  );
}

function Eyebrow({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <div
      style={{
        fontFamily: "ui-monospace, monospace",
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: 1.6,
        textTransform: "uppercase",
        color: color ?? C.red,
      }}
    >
      {children}
    </div>
  );
}

function Field({
  label,
  focused,
  children,
}: {
  label: string;
  focused?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: focused ? C.red : C.ink2,
          letterSpacing: 0.3,
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      {children}
    </div>
  );
}

// ─── Step 3 — Personal data ──────────────────────────────────

type DependenteForm = Filho;

function StepDados({
  email,
  tipoUsuario,
  onTipoUsuario,
  nome,
  telefone,
  dataNasc,
  contactoEmergencia,
  categoria,
  faixa,
  graus,
  nif,
  dependentes,
  termoAceito,
  erro,
  loading,
  onNome,
  onTelefone,
  onDataNasc,
  onContacto,
  onCategoria,
  onFaixa,
  onGraus,
  onNif,
  onDependentes,
  onTermoAceito,
  onBack,
  onSubmit,
}: {
  email: string;
  tipoUsuario: TipoUsuario;
  onTipoUsuario: (t: TipoUsuario) => void;
  nome: string;
  telefone: string;
  dataNasc: string;
  contactoEmergencia: string;
  categoria: CategoriaFaixa;
  faixa: CorFaixa | "";
  graus: number;
  nif: string;
  dependentes: DependenteForm[];
  termoAceito: boolean;
  erro: string;
  loading: boolean;
  onNome: (v: string) => void;
  onTelefone: (v: string) => void;
  onDataNasc: (v: string) => void;
  onContacto: (v: string) => void;
  onCategoria: (v: CategoriaFaixa) => void;
  onFaixa: (v: CorFaixa | "") => void;
  onGraus: (v: number) => void;
  onNif: (v: string) => void;
  onDependentes: (deps: DependenteForm[]) => void;
  onTermoAceito: (v: boolean) => void;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const isResponsavel = tipoUsuario === "responsavel";
  const mostraAdulto = tipoUsuario !== "responsavel";
  const nomeValido = nome.trim().split(" ").filter(Boolean).length >= 2;
  const idadeAdulto = mostraAdulto ? calcularIdade(dataNasc) : null;
  const menorDe17 = idadeAdulto !== null && idadeAdulto <= 16;
  const temDependentes = tipoUsuario !== "aluno";
  const todosDepValidos = dependentes.every(
    (d) => d.nome.trim().split(" ").filter(Boolean).length >= 2
  );
  const dadosAdultoValidos = nomeValido && (!mostraAdulto || !menorDe17);
  const podeSubmeter = dadosAdultoValidos && (!temDependentes || todosDepValidos) && termoAceito;

  function updateDep(idx: number, patch: Partial<DependenteForm>) {
    const next = dependentes.map((d, i) => (i === idx ? { ...d, ...patch } : d));
    onDependentes(next);
  }
  function addDep() {
    onDependentes([...dependentes, { nome: "", dataNasc: "", nif: "", categoria: "infantil", faixa: "", graus: 0 }]);
  }
  function removeDep(idx: number) {
    onDependentes(dependentes.filter((_, i) => i !== idx));
  }

  return (
    <Shell>
      <BackBar progress={100} onBack={onBack} />
      <div style={{ padding: "24px 28px 0", flex: 1, display: "flex", flexDirection: "column" }}>
        <Eyebrow>Passo 3 de 3</Eyebrow>
        <h1
          style={{
            fontSize: 34,
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: -1.2,
            margin: "10px 0 16px",
          }}
        >
          Os teus dados
        </h1>

        {/* Email read-only display */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 6 }}>
            Email
          </div>
          <div style={{ fontSize: 14, color: C.ink, padding: "10px 12px", background: "#fff", border: `1.5px solid ${C.line}`, borderRadius: 10 }}>
            {email}
          </div>
          <div style={{ fontSize: 11, color: C.ink3, marginTop: 4 }}>Confirmado por código. Pode alterar mais tarde em /perfil.</div>
        </div>

        {/* Tipo toggle */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 8 }}>
            Sou
          </div>
          <div
            style={{
              display: "flex",
              background: "#fff",
              border: `1.5px solid ${C.line}`,
              borderRadius: 12,
              padding: 4,
              gap: 4,
            }}
          >
            {([
              { value: "aluno", label: "Aluno" },
              { value: "responsavel", label: "Responsável" },
              { value: "aluno_responsavel", label: "Aluno e Resp." },
            ] as { value: TipoUsuario; label: string }[]).map(({ value: t, label }) => {
              const selected = tipoUsuario === t;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={loading}
                  onClick={() => onTipoUsuario(t)}
                  style={{
                    flex: 1,
                    height: 38,
                    borderRadius: 8,
                    background: selected ? C.red : "transparent",
                    color: selected ? "#fff" : C.ink2,
                    border: "none",
                    cursor: loading ? "not-allowed" : "pointer",
                    fontSize: 12,
                    fontWeight: selected ? 700 : 500,
                    fontFamily: "inherit",
                    transition: "all 0.15s",
                    padding: "0 4px",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {tipoUsuario === "aluno" && menorDe17 && (
          <div
            style={{
              marginBottom: 16,
              padding: "12px 14px",
              borderRadius: 12,
              background: "rgba(204,0,0,0.06)",
              border: `1px solid rgba(204,0,0,0.3)`,
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 2 }}>
              <path d="M8 1.5L14.5 13H1.5L8 1.5Z" stroke={C.red} strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M8 6v3.5M8 11.5h.01" stroke={C.red} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: C.red, lineHeight: 1.5, marginBottom: 8, fontWeight: 600 }}>
                Menores de 17 anos devem registar-se como Responsável de Aluno.
              </div>
              <button
                type="button"
                onClick={() => onTipoUsuario("responsavel")}
                style={{
                  background: C.red,
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  padding: "6px 12px",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Mudar para Responsável →
              </button>
            </div>
          </div>
        )}

        <Field label={isResponsavel ? "Nome Completo do Responsável" : "Nome completo"} focused>
          <TextInput
            type="text"
            placeholder={isResponsavel ? "Maria Silva" : "João Silva"}
            value={nome}
            onChange={onNome}
            autoComplete="name"
            required
            disabled={loading}
          />
          {nome.length > 0 && !nomeValido && (
            <div style={{ fontSize: 12, color: C.ink3, marginTop: 4 }}>Insere nome e apelido.</div>
          )}
        </Field>

        <Field label="Telemóvel">
          <PhoneInput
            value={telefone || undefined}
            onChange={(v) => onTelefone(v ?? "")}
            disabled={loading}
          />
        </Field>

        {/* Adult fields — hidden for pure responsavel */}
        {mostraAdulto && (
          <>
            <Field label="Data de nascimento">
              <TextInput
                type="text"
                inputMode="numeric"
                placeholder="DD/MM/AAAA"
                value={dataNasc}
                onChange={(v) => onDataNasc(mascaraData(v))}
                disabled={loading}
              />
            </Field>

            {menorDe17 && (
              <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(255,1,0,0.06)", border: `1px solid rgba(255,1,0,0.2)`, marginBottom: 12 }}>
                <p style={{ fontSize: 13, color: C.red, margin: 0 }}>
                  Para menores de 17 anos, o registo deve ser feito como <strong>Responsável de Aluno</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => { onTipoUsuario("responsavel"); }}
                  style={{ marginTop: 6, background: C.red, color: "#fff", border: "none", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
                >
                  Mudar para Responsável →
                </button>
              </div>
            )}

            <Field label="NIF">
              <TextInput
                type="text"
                placeholder="123 456 789"
                value={nif}
                onChange={onNif}
                disabled={loading}
                inputMode="numeric"
              />
            </Field>

            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 6 }}>
                Categoria
              </div>
              <CategoriaPicker categoria={categoria} onCategoria={onCategoria} disabled={loading} />
            </div>

            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 6 }}>
                Faixa
              </div>
              <BeltPicker categoria={categoria} faixa={faixa} onFaixa={onFaixa} disabled={loading} />
            </div>

            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 6 }}>
                Graus
              </div>
              <GrauPicker graus={graus} onGraus={onGraus} disabled={loading} />
            </div>
          </>
        )}

        {/* NIF do responsavel (pure responsavel doesn't show adult fields above) */}
        {isResponsavel && (
          <Field label="NIF do responsável">
            <TextInput
              type="text"
              placeholder="123 456 789"
              value={nif}
              onChange={onNif}
              disabled={loading}
              inputMode="numeric"
            />
          </Field>
        )}


        <Field label="Contacto de emergência">
          <TextInput
            type="text"
            placeholder="Nome · +351 919 876 543"
            value={contactoEmergencia}
            onChange={onContacto}
            disabled={loading}
          />
        </Field>

        {/* Dependentes */}
        {temDependentes && (
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 10 }}>
              {dependentes.length === 1 ? "Dados do filho / aluno" : "Filhos / Alunos"}
            </div>

            {dependentes.map((dep, idx) => (
              <div
                key={idx}
                style={{
                  marginBottom: 16,
                  padding: "16px 14px",
                  background: "#fff",
                  border: `1.5px solid ${C.line}`,
                  borderRadius: 14,
                }}
              >
                {dependentes.length > 1 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: C.ink2 }}>Filho {idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeDep(idx)}
                      disabled={loading}
                      style={{
                        fontSize: 12,
                        color: C.red,
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                        fontFamily: "inherit",
                      }}
                    >
                      Remover
                    </button>
                  </div>
                )}

                <Field label="Nome completo do aluno" focused={false}>
                  <TextInput
                    type="text"
                    placeholder="Pedro Silva"
                    value={dep.nome}
                    onChange={(v) => updateDep(idx, { nome: v })}
                    disabled={loading}
                  />
                  {dep.nome.length > 0 && dep.nome.trim().split(" ").filter(Boolean).length < 2 && (
                    <div style={{ fontSize: 12, color: C.ink3, marginTop: 4 }}>Insere nome e apelido do aluno.</div>
                  )}
                </Field>

                <Field label="Data de nascimento do aluno">
                  <TextInput
                    type="text"
                    inputMode="numeric"
                    placeholder="DD/MM/AAAA"
                    value={dep.dataNasc}
                    onChange={(v) => updateDep(idx, { dataNasc: mascaraData(v) })}
                    disabled={loading}
                  />
                </Field>

                <Field label="NIF da criança">
                  <TextInput
                    type="text"
                    placeholder="123 456 789"
                    value={dep.nif}
                    onChange={(v) => updateDep(idx, { nif: v })}
                    disabled={loading}
                    inputMode="numeric"
                  />
                </Field>

                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 6 }}>
                    Categoria do aluno
                  </div>
                  <CategoriaPicker
                    categoria={dep.categoria}
                    onCategoria={(cat) => updateDep(idx, { categoria: cat, faixa: "" })}
                    disabled={loading}
                  />
                </div>

                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 6 }}>
                    Faixa do aluno
                  </div>
                  <BeltPicker
                    categoria={dep.categoria}
                    faixa={dep.faixa}
                    onFaixa={(f) => updateDep(idx, { faixa: f })}
                    disabled={loading}
                  />
                </div>

                <div style={{ marginBottom: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.ink2, letterSpacing: 0.3, textTransform: "uppercase", marginBottom: 6 }}>
                    Graus
                  </div>
                  <GrauPicker graus={dep.graus} onGraus={(g) => updateDep(idx, { graus: g })} disabled={loading} />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addDep}
              disabled={loading}
              style={{
                width: "100%",
                height: 44,
                borderRadius: 10,
                background: "transparent",
                border: `1.5px dashed ${C.line}`,
                color: C.ink2,
                fontSize: 14,
                fontWeight: 500,
                cursor: loading ? "not-allowed" : "pointer",
                fontFamily: "inherit",
                marginBottom: 8,
              }}
            >
              + Adicionar outro filho
            </button>
          </div>
        )}

        <div
          style={{
            marginTop: 4,
            padding: "12px 14px",
            borderRadius: 12,
            background: "rgba(3,10,140,0.06)",
            border: `1px solid rgba(3,10,140,0.15)`,
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
            <circle cx="8" cy="8" r="6.5" stroke={C.blue} strokeWidth="1.4" />
            <path d="M8 5v3.5M8 11h.01" stroke={C.blue} strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <span style={{ fontSize: 12, color: C.navy, lineHeight: 1.45 }}>
            Os teus dados ficam visíveis apenas para a equipa da Gracie Barra Famalicão.
          </span>
        </div>

        {/* Terms checkbox */}
        <label
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            marginTop: 4,
            padding: "12px 14px",
            borderRadius: 12,
            background: termoAceito ? "rgba(255,1,0,0.05)" : "#fff",
            border: `1.5px solid ${termoAceito ? C.red : C.line}`,
            cursor: loading ? "not-allowed" : "pointer",
            transition: "border-color 0.15s, background 0.15s",
          }}
        >
          <input
            type="checkbox"
            checked={termoAceito}
            disabled={loading}
            onChange={(e) => onTermoAceito(e.target.checked)}
            style={{
              marginTop: 2,
              width: 18,
              height: 18,
              accentColor: C.red,
              flexShrink: 0,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          />
          <span style={{ fontSize: 13, color: C.ink, lineHeight: 1.5 }}>
            Declaro que estou de acordo com todos os termos do{" "}
            <a
              href="#"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                color: C.red,
                textDecoration: "underline",
                fontWeight: 600,
              }}
            >
              contrato da Gracie Barra Famalicão
            </a>
            .
          </span>
        </label>

        {erro && (
          <div style={{ marginTop: 12 }}>
            <ErrorBanner msg={erro} />
          </div>
        )}

        <div style={{ flex: 1, minHeight: 12 }} />

        <PrimaryBtn loading={loading} disabled={!podeSubmeter} onClick={onSubmit} testId="btn-concluir-cadastro">
          Concluir inscrição
        </PrimaryBtn>
      </div>
    </Shell>
  );
}

// ─── Step 4 — Success ────────────────────────────────────────

function StepPronto({ nome, onLogin }: { nome: string; onLogin: () => void }) {
  const firstName = nome.trim().split(" ")[0] || "Atleta";
  return (
    <Shell escuro style={{ background: C.navy }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", zIndex: 0 }}>
        <div
          style={{
            position: "absolute",
            top: -200,
            left: -100,
            width: 500,
            height: 500,
            borderRadius: "50%",
            background: C.blue,
            opacity: 0.5,
            filter: "blur(60px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -150,
            right: -150,
            width: 460,
            height: 460,
            borderRadius: "50%",
            background: C.red,
            opacity: 0.35,
            filter: "blur(70px)",
          }}
        />
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "0 32px",
          position: "relative",
          zIndex: 2,
        }}
      >
        <div style={{ paddingTop: 64 }} />

        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ position: "relative" }}>
            <div
              style={{
                width: 140,
                height: 140,
                borderRadius: 70,
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                overflow: "hidden",
              }}
            >
              <img src="/logo.webp" alt="Gracie Barra" width={120} height={120} style={{ objectFit: "contain" }} />
            </div>
            <div
              style={{
                position: "absolute",
                bottom: -4,
                right: -4,
                width: 44,
                height: 44,
                borderRadius: 22,
                background: C.red,
                border: `4px solid ${C.navy}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M5 10l3 3 7-8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </div>

        <Eyebrow color="#ff5a59">Conta criada</Eyebrow>
        <h1
          style={{
            fontSize: 48,
            fontWeight: 800,
            lineHeight: 0.98,
            letterSpacing: -1.6,
            margin: "14px 0 0",
            color: "#fff",
          }}
        >
          Tudo pronto,
          <br />
          {firstName}.
        </h1>
        <p
          style={{
            fontSize: 17,
            lineHeight: 1.45,
            color: "rgba(255,255,255,0.78)",
            margin: "14px 0 0",
          }}
        >
          A tua conta foi criada com sucesso. Inicia sessão para começar a usar a aplicação.
        </p>

        <div style={{ height: 28 }} />

        <button
          type="button"
          onClick={onLogin}
          style={{
            height: 56,
            borderRadius: 28,
            background: C.red,
            color: "#fff",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            fontSize: 17,
            fontWeight: 600,
            boxShadow: "0 8px 22px rgba(255,1,0,0.4)",
            fontFamily: "inherit",
            width: "100%",
          }}
        >
          Iniciar sessão
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 8h10M9 4l4 4-4 4" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </Shell>
  );
}

// ─── Orquestrador ────────────────────────────────────────────

const TIPOS: TipoUsuario[] = ["aluno", "responsavel", "aluno_responsavel"];

// localStorage pode lançar (modo privado, dados bloqueados): o rascunho é só conveniência.
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const limiteAtingido = (code?: string) =>
  code === "over_request_rate_limit" || code === "over_email_send_rate_limit";

const ERRO_JA_TEM_CONTA = (
  <>
    Este email já tem conta. Inicia sessão para continuar.{" "}
    <Link href="/login" className="font-semibold underline">
      Iniciar sessão
    </Link>
  </>
);

const AVISO_JA_COMECADO =
  "Já tinhas começado com este email: enviámos um código novo. A senha é a que escolheste da primeira vez.";

const AVISO_JA_COMECADO_LIMITE =
  "Já tinhas começado com este email: usa o último código que te enviámos. A senha é a que escolheste da primeira vez.";

// Quem inscreve filhos tem sempre pelo menos um filho para preencher.
const comFilho = (filhos: Filho[], tipo: TipoUsuario | null) =>
  temFilhos(tipo) && filhos.length === 0 ? [filhoVazio()] : filhos;

export function CadastroForm() {
  const router = useRouter();
  const [passo, setPasso] = useState<PassoId | null>(null); // null até ler a sessão e o rascunho
  const [estado, setEstado] = useState<EstadoWizard>(ESTADO_VAZIO);
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [temSessao, setTemSessao] = useState(false);
  const [aguardaCodigo, setAguardaCodigo] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<React.ReactNode>("");
  const [aviso, setAviso] = useState("");
  const [countdown, setCountdown] = useState(0);

  const mudar = useCallback((patch: Partial<EstadoWizard>) => setEstado((s) => ({ ...s, ...patch })), []);

  // Arranque: sessão em onboarding + rascunho do dispositivo decidem o primeiro ecrã.
  useEffect(() => {
    let vivo = true;
    (async () => {
      const {
        data: { user },
      } = await createClient().auth.getUser();
      const meta = user?.user_metadata;
      const sessao =
        user && meta?.onboarding === true
          ? { email: user.email ?? "", tipo: TIPOS.includes(meta.tipo_cadastro) ? (meta.tipo_cadastro as TipoUsuario) : null }
          : null;
      const s = storage();
      const inicio = passoInicial({ sessao, rascunho: s ? lerRascunho(s) : null });
      if (!vivo) return;
      // passoInicial pode devolver ESTADO_VAZIO por referência: copiar antes de usar.
      const e = inicio.estado;
      setEstado({ ...e, filhos: comFilho(e.filhos.map((f) => ({ ...f })), e.tipo) });
      setTemSessao(!!sessao);
      setAguardaCodigo(!sessao && inicio.passo === "codigo");
      setPasso(inicio.passo);
      window.history.replaceState({ passo: inicio.passo, idx: 0 }, "");
    })();
    return () => {
      vivo = false;
    };
  }, []);

  // Rascunho a cada mudança (sem a senha: guardarRascunho só grava as chaves de EstadoWizard).
  useEffect(() => {
    if (!passo || concluido) return;
    const s = storage();
    if (s) guardarRascunho(s, { versao: 1, passo, aguardaCodigo, estado });
  }, [passo, aguardaCodigo, estado, concluido]);

  // Voltar do browser/Android: recua um ecrã, nunca para conta/código com sessão.
  useEffect(() => {
    function onPop(e: PopStateEvent) {
      setErro("");
      setAviso("");
      setPasso(passoPermitido((e.state?.passo as PassoId | undefined) ?? "boas_vindas", temSessao));
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [temSessao]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const passos = passosPara(estado.tipo, estado.filhos.length);

  function irPara(id: PassoId, substituir = false) {
    setErro("");
    setAviso("");
    setPasso(id);
    const idx = (window.history.state?.idx ?? 0) + (substituir ? 0 : 1);
    if (substituir) window.history.replaceState({ passo: id, idx }, "");
    else window.history.pushState({ passo: id, idx }, "");
  }

  function anterior(p: PassoId): PassoId | null {
    if (p === "boas_vindas") return null;
    if (p === "quem") return temSessao ? null : "boas_vindas";
    const i = passos.indexOf(p);
    return i <= 0 ? "quem" : passoPermitido(passos[i - 1], temSessao);
  }

  // Seta da UI: history.back() quando há uma entrada nossa antes; senão substitui pela anterior.
  function voltar() {
    const a = passo && anterior(passo);
    if (!a) return;
    if ((window.history.state?.idx ?? 0) > 0) window.history.back();
    else irPara(a, true);
  }

  // Do "quem" o seguinte é sempre "conta", mesmo com o tipo acabado de escolher ainda por aplicar.
  function avancar() {
    if (!passo) return;
    let prox = passos[passos.indexOf(passo) + 1];
    if (temSessao && (prox === "conta" || prox === "codigo")) prox = "dados";
    if (prox) irPara(prox);
  }

  function entrarNoCodigo(email: string, avisoTexto = "") {
    mudar({ email });
    setAguardaCodigo(true);
    irPara("codigo");
    setAviso(avisoTexto);
    setCountdown(60);
  }

  async function handleEnviarCodigo() {
    if (Object.keys(errosPasso("conta", estado, { senha, confirmar })).length > 0) return;
    setErro("");
    setLoading(true);
    const email = estado.email.trim().toLowerCase();
    const supabase = createClient();
    try {
      const situacao = await estadoEmail(email).catch(() => "livre" as const);
      if (situacao === "confirmado") {
        setErro(ERRO_JA_TEM_CONTA);
        return;
      }
      if (situacao === "por_confirmar") {
        const { error } = await supabase.auth.resend({ type: "signup", email });
        // Limite de envios: o código anterior continua válido, por isso segue para o ecrã do código.
        if (error && !limiteAtingido(error.code)) {
          setErro("Não foi possível enviar o código. Tenta novamente em instantes.");
          return;
        }
        entrarNoCodigo(email, error ? AVISO_JA_COMECADO_LIMITE : AVISO_JA_COMECADO);
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password: senha,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: { onboarding: true, tipo_cadastro: estado.tipo },
        },
      });
      if (error) {
        setErro(
          error.code === "weak_password"
            ? "Senha fraca. Usa 8+ caracteres, com maiúscula, minúscula e número."
            : "Erro ao enviar código. Tenta novamente.",
        );
        return;
      }
      // identities vazio = o email já existe e está confirmado
      if (!data.user || data.user.identities?.length === 0) {
        setErro(ERRO_JA_TEM_CONTA);
        return;
      }
      entrarNoCodigo(email);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerificar(code: string) {
    setErro("");
    setLoading(true);
    try {
      const { error } = await createClient().auth.verifyOtp({
        email: estado.email.trim().toLowerCase(),
        token: code,
        type: "email",
      });
      if (error) {
        setErro(
          limiteAtingido(error.code)
            ? "Demasiadas tentativas. Espera um minuto antes de tentar novamente."
            : "Código incorreto ou expirado. Verifica o código no email ou pede um novo.",
        );
        return;
      }
      setAguardaCodigo(false);
      setTemSessao(true);
      irPara("dados");
    } finally {
      setLoading(false);
    }
  }

  async function handleReenviar() {
    setErro("");
    setLoading(true);
    try {
      const { error } = await createClient().auth.resend({ type: "signup", email: estado.email.trim().toLowerCase() });
      if (error) {
        setErro(
          limiteAtingido(error.code)
            ? "Aguarda um pouco antes de pedir outro código."
            : "Não foi possível reenviar o código. Tenta novamente em instantes.",
        );
        return;
      }
      setCountdown(60);
    } finally {
      setLoading(false);
    }
  }

  async function handleConcluir() {
    setErro("");
    setLoading(true);
    try {
      const result = await concluirCadastro({
        email: estado.email.trim().toLowerCase(),
        tipo: estado.tipo ?? "aluno",
        nomeResponsavel: estado.nome.trim(),
        telefone: estado.telefone.trim() || null,
        contactoEmergencia: estado.contactoEmergencia || null,
        nif: estado.nif.trim() || null,
        dataNascimento: dataParaISO(estado.dataNasc),
        faixaAdulto: estado.faixa || null,
        grausAdulto: estado.graus,
        categoriaAdulto: "adulto",
        dependentes: estado.filhos.map((d) => ({
          nome: d.nome.trim(),
          dataNasc: dataParaISO(d.dataNasc),
          nif: d.nif.trim() || null,
          faixa: d.faixa || null,
          graus: d.graus,
          categoria: d.categoria,
        })),
      });
      if (!result.ok) {
        setErro(result.erro ?? "Erro ao concluir registo.");
        return;
      }
      await createClient().auth.updateUser({ data: { onboarding: null, tipo_cadastro: null } });
      const s = storage();
      if (s) apagarRascunho(s);
      setConcluido(true);
    } finally {
      setLoading(false);
    }
  }

  if (concluido) return <StepPronto nome={estado.nome} onLogin={() => router.push("/login")} />;
  if (!passo) return <Shell escuro />;

  const comum = {
    estado,
    onMudar: mudar,
    onAvancar: avancar,
    onVoltar: anterior(passo) ? voltar : undefined,
    erros: errosPasso(passo, estado, { senha, confirmar }),
    progresso: progresso(passos, passo),
  };

  switch (passo) {
    case "boas_vindas":
      return <Welcome key={passo} onAvancar={() => irPara("quem")} onLogin={() => router.push("/login")} />;
    case "quem":
      return <QuemTreina key={passo} {...comum} />;
    case "conta":
      return (
        <Conta
          key={passo}
          {...comum}
          onAvancar={handleEnviarCodigo}
          senha={senha}
          confirmar={confirmar}
          onSenha={setSenha}
          onConfirmar={setConfirmar}
          loading={loading}
          erro={erro}
        />
      );
    case "codigo":
      return (
        <Codigo
          key={passo}
          estado={estado}
          onVoltar={comum.onVoltar}
          progresso={comum.progresso}
          onVerificar={handleVerificar}
          onReenviar={handleReenviar}
          onEnganei={() => {
            setAguardaCodigo(false);
            irPara("conta");
          }}
          countdown={countdown}
          loading={loading}
          erro={erro}
          aviso={aviso}
        />
      );
    default:
      // Temporário (Task 4): os passos depois do código usam o ecrã de dados antigo.
      return (
        <StepDados
          email={estado.email}
          tipoUsuario={estado.tipo ?? "aluno"}
          onTipoUsuario={(t) => mudar({ tipo: t, filhos: comFilho(estado.filhos, t) })}
          nome={estado.nome}
          telefone={estado.telefone}
          dataNasc={estado.dataNasc}
          contactoEmergencia={estado.contactoEmergencia}
          categoria="adulto"
          faixa={estado.faixa}
          graus={estado.graus}
          nif={estado.nif}
          dependentes={estado.filhos}
          termoAceito={estado.termoAceito}
          erro={typeof erro === "string" ? erro : ""}
          loading={loading}
          onNome={(v) => mudar({ nome: v })}
          onTelefone={(v) => mudar({ telefone: v })}
          onDataNasc={(v) => mudar({ dataNasc: v })}
          onContacto={(v) => mudar({ contactoEmergencia: v })}
          onCategoria={() => {}}
          onFaixa={(v) => mudar({ faixa: v })}
          onGraus={(v) => mudar({ graus: v })}
          onNif={(v) => mudar({ nif: v })}
          onDependentes={(filhos) => mudar({ filhos })}
          onTermoAceito={(v) => mudar({ termoAceito: v })}
          onBack={voltar}
          onSubmit={handleConcluir}
        />
      );
  }
}

// Rascunho do wizard no dispositivo e retoma. Puro: o orquestrador passa window.localStorage.
// A senha nunca entra no rascunho (só as chaves de EstadoWizard são gravadas).
import { ESTADO_VAZIO, type EstadoWizard, type PassoId, type TipoUsuario } from "./wizard";

export const CHAVE_RASCUNHO = "cadastro-rascunho";

// aguardaCodigo: à espera do código OU, já com sessão, de pôr na conta a senha desta pessoa.
export type Rascunho = { versao: 1; passo: PassoId; aguardaCodigo: boolean; estado: EstadoWizard };

const CHAVES = Object.keys(ESTADO_VAZIO) as (keyof EstadoWizard)[];

const TIPOS = ["aluno", "responsavel", "aluno_responsavel"];
const FIXOS = ["boas_vindas", "quem", "conta", "codigo", "dados", "faixa", "contrato", "rever"];

function passoValido(p: unknown): p is PassoId {
  return typeof p === "string" && (FIXOS.includes(p) || /^filho-\d+$/.test(p));
}

// Valor lido do disco só passa se o tipo bater com o de ESTADO_VAZIO.
function valorValido(k: keyof EstadoWizard, v: unknown): boolean {
  if (k === "tipo") return v === null || (typeof v === "string" && TIPOS.includes(v));
  if (k === "filhos") return Array.isArray(v);
  return typeof v === typeof ESTADO_VAZIO[k];
}

function soChavesConhecidas(e: Partial<EstadoWizard>): EstadoWizard {
  const out: Record<string, unknown> = {};
  for (const k of CHAVES) {
    const v = e[k];
    if (k === "filhos") {
      out[k] = valorValido(k, v) ? (v as unknown[]).filter((f) => f && typeof f === "object") : [];
    } else {
      out[k] = valorValido(k, v) ? v : ESTADO_VAZIO[k];
    }
  }
  return out as EstadoWizard;
}

export function lerRascunho(s: Pick<Storage, "getItem">): Rascunho | null {
  try {
    const raw = s.getItem(CHAVE_RASCUNHO);
    if (!raw) return null;
    const r = JSON.parse(raw);
    if (!r || r.versao !== 1 || !r.estado || typeof r.estado !== "object" || !passoValido(r.passo)) return null;
    return {
      versao: 1,
      passo: r.passo,
      aguardaCodigo: r.aguardaCodigo === true,
      estado: soChavesConhecidas(r.estado),
    };
  } catch {
    return null;
  }
}

export function guardarRascunho(s: Pick<Storage, "setItem">, r: Rascunho): void {
  const limpo: Rascunho = { ...r, estado: soChavesConhecidas(r.estado) };
  try {
    s.setItem(CHAVE_RASCUNHO, JSON.stringify(limpo));
  } catch {
    // quota/modo privado: o rascunho é só conveniência
  }
}

export function apagarRascunho(s: Pick<Storage, "removeItem">): void {
  try {
    s.removeItem(CHAVE_RASCUNHO);
  } catch {}
}

const norm = (e: string) => e.trim().toLowerCase();

export function passoInicial(p: {
  sessao: { email: string; tipo: TipoUsuario | null } | null;
  rascunho: Rascunho | null;
}): { passo: PassoId; estado: EstadoWizard } {
  const { sessao, rascunho: r } = p;
  if (sessao) {
    if (r && norm(r.estado.email) === norm(sessao.email)) {
      // Código gasto, mas a senha desta pessoa ainda não foi para a conta: nunca os dados antes disso.
      if (r.aguardaCodigo) return { passo: "codigo", estado: { ...r.estado, email: sessao.email } };
      const volta = r.passo === "boas_vindas" || r.passo === "conta" || r.passo === "codigo";
      return { passo: volta ? "dados" : r.passo, estado: { ...r.estado, email: sessao.email } };
    }
    return {
      passo: sessao.tipo ? "dados" : "quem",
      estado: { ...ESTADO_VAZIO, email: sessao.email, tipo: sessao.tipo },
    };
  }
  if (r) {
    if (r.aguardaCodigo) return { passo: "codigo", estado: r.estado };
    if (r.passo === "quem" || r.passo === "conta") return { passo: r.passo, estado: r.estado };
  }
  // Rascunho depois do código sem sessão (ex.: "já tem conta" → login): Boas-vindas, mas os dados ficam.
  return { passo: "boas_vindas", estado: r?.estado ?? ESTADO_VAZIO };
}

import { describe, it, expect } from "vitest";
import { ESTADO_VAZIO, type EstadoWizard } from "./wizard";
import {
  guardarRascunho,
  lerRascunho,
  apagarRascunho,
  passoInicial,
  CHAVE_RASCUNHO,
  marcarSenhaDefinida,
  senhaDefinidaNeste,
  type Rascunho,
} from "./rascunho";

function fake() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}
const est = (o: Partial<EstadoWizard> = {}): EstadoWizard => ({ ...ESTADO_VAZIO, ...o });
const rasc = (o: Partial<Rascunho> = {}): Rascunho => ({
  versao: 1, passo: "dados", aguardaCodigo: false, estado: est(), ...o,
});

describe("rascunho storage", () => {
  it("nunca grava a senha", () => {
    const s = fake();
    const r = rasc({ estado: { ...est({ email: "a@b.pt" }), senha: "X" } as EstadoWizard });
    guardarRascunho(s, r);
    expect(s.m.get(CHAVE_RASCUNHO)).not.toContain("senha");
  });
  it("lixo e versão errada dão null; ida e volta igual", () => {
    const s = fake();
    s.m.set(CHAVE_RASCUNHO, "{lixo");
    expect(lerRascunho(s)).toBeNull();
    s.m.set(CHAVE_RASCUNHO, JSON.stringify({ ...rasc(), versao: 2 }));
    expect(lerRascunho(s)).toBeNull();
    s.m.set(CHAVE_RASCUNHO, JSON.stringify({ versao: 1, passo: "dados", aguardaCodigo: false }));
    expect(lerRascunho(s)).toBeNull();
    const r = rasc({ estado: est({ email: "a@b.pt", nome: "Ana" }) });
    guardarRascunho(s, r);
    expect(lerRascunho(s)).toEqual(r);
    apagarRascunho(s);
    expect(lerRascunho(s)).toBeNull();
  });
});

describe("validação do rascunho lido", () => {
  const ler = (o: object) => {
    const s = fake();
    s.m.set(CHAVE_RASCUNHO, JSON.stringify({ versao: 1, aguardaCodigo: false, estado: {}, ...o }));
    return lerRascunho(s);
  };
  it("passo", () => {
    expect(ler({ passo: "lixo" })).toBeNull();
    expect(ler({ passo: undefined })).toBeNull();
    expect(ler({ passo: "filho-2" })?.passo).toBe("filho-2");
  });
  it("tipos do estado", () => {
    const r = ler({ passo: "dados", aguardaCodigo: "x", estado: { tipo: 5, filhos: "x", nome: 3 } })!;
    expect(r.estado.tipo).toBeNull();
    expect(r.estado.filhos).toEqual([]);
    expect(r.estado.nome).toBe("");
    expect(r.aguardaCodigo).toBe(false);
  });
});

describe("passoInicial", () => {
  it("sem sessão", () => {
    const e = est({ email: "a@b.pt" });
    const c = passoInicial({ sessao: null, rascunho: rasc({ passo: "codigo", aguardaCodigo: true, estado: e }) });
    expect(c.passo).toBe("codigo");
    expect(c.estado.email).toBe("a@b.pt");
    expect(passoInicial({ sessao: null, rascunho: rasc({ passo: "conta" }) }).passo).toBe("conta");
    // Depois do código, sem sessão (ex.: "já tem conta" → login): volta às Boas-vindas mas guarda os dados
    const d = passoInicial({ sessao: null, rascunho: rasc({ passo: "dados", estado: est({ email: "a@b.pt", nome: "Ana" }) }) });
    expect(d.passo).toBe("boas_vindas");
    expect(d.estado).toMatchObject({ email: "a@b.pt", nome: "Ana" });
    const v = passoInicial({ sessao: null, rascunho: null });
    expect(v).toEqual({ passo: "boas_vindas", estado: ESTADO_VAZIO });
  });
  it("com sessão e a marca da senha deste dispositivo", () => {
    const e = est({ email: "a@b.pt", tipo: "responsavel" });
    const sessao = { email: "A@b.pt ", tipo: null, senhaDefinida: true };
    const r = passoInicial({ sessao, rascunho: rasc({ passo: "filho-0", estado: e }) });
    expect(r.passo).toBe("filho-0");
    expect(r.estado.tipo).toBe("responsavel");
    expect(passoInicial({ sessao, rascunho: rasc({ passo: "codigo", estado: e }) }).passo).toBe("dados");
    // aguardaCodigo de um rascunho velho não volta a pedir a senha: quem decide é a marca
    expect(passoInicial({ sessao, rascunho: rasc({ passo: "faixa", aguardaCodigo: true, estado: e }) }).passo).toBe("faixa");
    const o = passoInicial({
      sessao: { email: "a@b.pt", tipo: "aluno", senhaDefinida: true },
      rascunho: rasc({ estado: est({ email: "outro@x.pt", nome: "Z" }) }),
    });
    expect(o.passo).toBe("dados");
    expect(o.estado).toEqual({ ...ESTADO_VAZIO, email: "a@b.pt", tipo: "aluno" });
    expect(passoInicial({ sessao: { email: "a@b.pt", tipo: null, senhaDefinida: true }, rascunho: null }).passo).toBe("quem");
  });
  it("com sessão sem a marca (link do email, outro dispositivo, rascunho velho): sempre a senha primeiro", () => {
    const e = est({ email: "a@b.pt", tipo: "aluno", nome: "Ana" });
    const sessao = { email: "A@b.pt", tipo: "aluno" as const, senhaDefinida: false };
    for (const passo of ["codigo", "dados", "rever", "filho-0"] as const) {
      for (const aguardaCodigo of [true, false]) {
        const r = passoInicial({ sessao, rascunho: rasc({ passo, aguardaCodigo, estado: e }) });
        expect(r.passo).toBe("codigo");
        expect(r.estado).toMatchObject({ email: "A@b.pt", nome: "Ana" });
      }
    }
    expect(passoInicial({ sessao, rascunho: null })).toEqual({ passo: "codigo", estado: { ...ESTADO_VAZIO, email: "A@b.pt", tipo: "aluno" } });
    const outro = passoInicial({ sessao, rascunho: rasc({ passo: "rever", estado: est({ email: "x@y.pt", nome: "Z" }) }) });
    expect(outro.passo).toBe("codigo");
    expect(outro.estado.nome).toBe("");
  });
});

describe("marca da senha definida", () => {
  it("só vale para o email marcado e sai ao apagar", () => {
    const s = fake();
    expect(senhaDefinidaNeste(s, "a@b.pt")).toBe(false);
    marcarSenhaDefinida(s, " A@b.pt ");
    expect(senhaDefinidaNeste(s, "a@b.pt")).toBe(true);
    expect(senhaDefinidaNeste(s, "outro@b.pt")).toBe(false);
    expect(senhaDefinidaNeste(s, "")).toBe(false);
    apagarRascunho(s);
    expect(senhaDefinidaNeste(s, "a@b.pt")).toBe(false);
  });
  it("gravar o rascunho (mesmo com lixo) nunca cria a marca", () => {
    const s = fake();
    guardarRascunho(s, { ...rasc({ estado: est({ email: "a@b.pt" }) }), senhaDefinida: true } as Rascunho);
    expect(senhaDefinidaNeste(s, "a@b.pt")).toBe(false);
  });
  it("armazenamento bloqueado = sem marca", () => {
    const bloqueado = { getItem: () => { throw new Error("x"); } };
    expect(senhaDefinidaNeste(bloqueado, "a@b.pt")).toBe(false);
    expect(senhaDefinidaNeste(null, "a@b.pt")).toBe(false);
  });
});

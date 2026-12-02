import { describe, expect, it } from "vitest";
import {
  ESTADO_VAZIO,
  calcularIdade,
  categoriaPorIdade,
  classificarEmail,
  dataParaISO,
  errosPasso,
  filhoVazio,
  passoAposRemoverFilho,
  passoPermitido,
  passosPara,
  progresso,
} from "./wizard";

const hoje = new Date(2026, 11, 2);

describe("passosPara", () => {
  it("aluno", () =>
    expect(passosPara("aluno", 0)).toEqual(["quem", "conta", "codigo", "dados", "faixa", "contrato", "rever"]));
  it("responsavel", () =>
    expect(passosPara("responsavel", 1)).toEqual(["quem", "conta", "codigo", "dados", "filho-0", "contrato", "rever"]));
  it("aluno_responsavel", () => {
    const p = passosPara("aluno_responsavel", 2);
    expect(p).toHaveLength(9);
    expect(p.slice(3)).toEqual(["dados", "faixa", "filho-0", "filho-1", "contrato", "rever"]);
  });
  it("sem tipo", () =>
    expect(passosPara(null, 0)).toEqual(["quem", "conta", "codigo", "dados", "contrato", "rever"]));
});

describe("progresso", () => {
  it("fim e inicio", () => {
    const p = passosPara("aluno", 0);
    expect(progresso(p, "rever")).toEqual({ numero: 7, total: 7, pct: 100 });
    expect(progresso(p, "quem").pct).toBe(14);
  });
});

describe("navegacao", () => {
  it("passoPermitido", () => {
    expect(passoPermitido("codigo", true)).toBe("quem");
    expect(passoPermitido("codigo", false)).toBe("codigo");
    expect(passoPermitido("dados", true)).toBe("dados");
  });
  it("passoAposRemoverFilho", () => {
    expect(passoAposRemoverFilho(0)).toBe("filho-0");
    expect(passoAposRemoverFilho(2)).toBe("filho-1");
  });
});

describe("datas", () => {
  it("calcularIdade", () => {
    expect(calcularIdade("15/06/2010", hoje)).toBe(16);
    expect(calcularIdade("15/06/20", hoje)).toBeNull();
    expect(calcularIdade("31/02/2000", hoje)).toBeNull();
  });
  it("dataParaISO", () => {
    expect(dataParaISO("31/02/2000", hoje)).toBeNull();
    expect(dataParaISO("15/06/2010", hoje)).toBe("2010-06-15");
  });
  it("futuras e antes de 1900", () => {
    expect(calcularIdade("01/01/2090", hoje)).toBeNull();
    expect(calcularIdade("01/01/1850", hoje)).toBeNull();
  });
  it("categoriaPorIdade", () => {
    expect(categoriaPorIdade("01/01/2012", hoje)).toBe("infantil");
    expect(categoriaPorIdade("01/01/2000", hoje)).toBe("adulto");
    expect(categoriaPorIdade("", hoje)).toBe("infantil");
  });
});

describe("errosPasso", () => {
  const base = { ...ESTADO_VAZIO, tipo: "aluno" as const };
  it("nome", () =>
    expect(errosPasso("dados", { ...base, nome: "João" })).toMatchObject({ nome: "Insere nome e apelido." }));
  it("data vazia", () =>
    expect(errosPasso("dados", { ...base, nome: "João Silva", dataNasc: "" })).toMatchObject({
      dataNasc: "Indica a data de nascimento.",
    }));
  it("menor", () =>
    expect(errosPasso("dados", { ...base, nome: "João Silva", dataNasc: "01/01/2012" }, { hoje })).toMatchObject({
      dataNasc: "Menores de 17 anos inscrevem-se através de um pai ou mãe.",
    }));
  it("data futura", () =>
    expect(errosPasso("dados", { ...base, nome: "João Silva", dataNasc: "01/01/2090" }, { hoje })).toHaveProperty("dataNasc"));
  it("17 anos exatos ok, 16 menor", () => {
    expect(errosPasso("dados", { ...base, nome: "João Silva", dataNasc: "02/12/2009" }, { hoje })).not.toHaveProperty("dataNasc");
    expect(errosPasso("dados", { ...base, nome: "João Silva", dataNasc: "03/12/2009" }, { hoje })).toHaveProperty("dataNasc");
  });
  it("responsavel sem data", () =>
    expect(errosPasso("dados", { ...ESTADO_VAZIO, tipo: "responsavel", nome: "Maria Silva", dataNasc: "" })).toEqual({}));
  it("filho", () =>
    expect(errosPasso("filho-0", { ...base, filhos: [{ ...filhoVazio(), nome: "Pedro" }] })).toMatchObject({
      nome: "Insere nome e apelido do aluno.",
      dataNasc: "Indica a data de nascimento.",
    }));
  it("conta", () => {
    const e = { ...base, email: "a@b.pt" };
    expect(errosPasso("conta", e, { senha: "abc", confirmar: "abc" })).toHaveProperty("senha");
    expect(errosPasso("conta", e, { senha: "Abcdefg1", confirmar: "Abcdefg2" })).toMatchObject({
      confirmar: "As senhas não coincidem.",
    });
    expect(errosPasso("conta", { ...base, email: "" }, { senha: "Abcdefg1", confirmar: "Abcdefg1" })).toHaveProperty("email");
    expect(errosPasso("conta", e, { senha: "Abcdefg1", confirmar: "Abcdefg1" })).toEqual({});
  });
  it("contrato", () => expect(errosPasso("contrato", { ...base, termoAceito: false })).toHaveProperty("termo"));
  it("quem", () => expect(errosPasso("quem", { ...ESTADO_VAZIO, tipo: null })).toHaveProperty("tipo"));
  it("passos sem validacao", () => {
    for (const id of ["faixa", "rever", "boas_vindas", "codigo"] as const) expect(errosPasso(id, base)).toEqual({});
  });
});

describe("classificarEmail", () => {
  it("estados", () => {
    expect(classificarEmail([{ email: "A@b.pt", email_confirmed_at: null }], " a@b.pt ")).toBe("por_confirmar");
    expect(classificarEmail([{ email: "A@b.pt", email_confirmed_at: "2026-01-01" }], " a@b.pt ")).toBe("confirmado");
    expect(classificarEmail([], "a@b.pt")).toBe("livre");
  });
});

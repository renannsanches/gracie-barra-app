import { describe, expect, it } from "vitest";
import {
  ESTADO_VAZIO,
  calcularIdade,
  categoriaDoFilho,
  categoriasDosFilhos,
  categoriaPorIdade,
  classificarEmail,
  dataParaISO,
  errosPasso,
  filhoPorPreencher,
  filhoVazio,
  passoAposRemoverFilho,
  passoExistente,
  passosPorPreencher,
  paraConcluir,
  paraInscricaoDeFilho,
  passoPermitido,
  passosPara,
  prepararPedidoCadastro,
  progresso,
  resultadoVerificarCodigo,
} from "./wizard";

const hoje = new Date(2026, 11, 2);
const contactos = { telefone: "+351911234567", nif: "123456789" };
const filhoCompleto = { ...filhoVazio(), nome: "Pedro Silva", dataNasc: "01/01/2016", nif: "123456789" };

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
  it("com código aceite, exige a senha antes de abrir os dados", () => {
    const resultado = resultadoVerificarCodigo(null);
    expect(resultado).toEqual({ passo: "codigo", temSessao: true, aguardaCodigo: true });
    if ("erro" in resultado) throw new Error(resultado.erro);
    expect(passoPermitido("dados", resultado.temSessao, resultado.aguardaCodigo)).toBe("codigo");
  });
  it("rejeita a transição se o código falhar", () => {
    expect(resultadoVerificarCodigo("Código expirado.")).toEqual({ erro: "Código expirado." });
  });
  it("passoPermitido", () => {
    expect(passoPermitido("codigo", true, false)).toBe("quem");
    expect(passoPermitido("codigo", false, false)).toBe("codigo");
    expect(passoPermitido("dados", true, false)).toBe("dados");
    // Código gasto mas a senha desta pessoa ainda não está na conta: só o ecrã do código
    for (const id of ["dados", "quem", "rever", "filho-0", "conta"] as const)
      expect(passoPermitido(id, true, true)).toBe("codigo");
    // Sem sessão, à espera do código, o voltar continua a poder ir à conta
    expect(passoPermitido("conta", false, true)).toBe("conta");
  });
  it("passoExistente", () => {
    expect(passoExistente("filho-1", "responsavel", 2)).toBe("filho-1");
    expect(passoExistente("filho-3", "responsavel", 2)).toBe("filho-1");
    expect(passoExistente("filho-0", "aluno", 1)).toBe("dados");
    expect(passoExistente("faixa", "responsavel", 1)).toBe("filho-0");
    expect(passoExistente("faixa", "responsavel", 0)).toBe("dados");
    expect(passoExistente("boas_vindas", null, 0)).toBe("boas_vindas");
    expect(passoExistente("rever", "aluno", 0)).toBe("rever");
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
    expect(errosPasso("dados", { ...ESTADO_VAZIO, ...contactos, tipo: "responsavel", nome: "Maria Silva" })).toEqual({}));
  it.each(["aluno", "responsavel", "aluno_responsavel"] as const)("exige contactos para %s", (tipo) => {
    const e = { ...base, tipo, nome: "Maria Silva", dataNasc: "02/12/2009" };
    expect(errosPasso("dados", e, { hoje })).toEqual({ telefone: "Indica o telemóvel.", nif: "Indica o NIF." });
    expect(errosPasso("dados", { ...e, telefone: "123", nif: "123456780" }, { hoje })).toEqual({
      telefone: "Telemóvel inválido.", nif: "NIF inválido. Confirma os 9 dígitos.",
    });
    expect(errosPasso("dados", { ...e, ...contactos }, { hoje })).toEqual({});
  });
  it("filho", () =>
    expect(errosPasso("filho-0", { ...base, filhos: [{ ...filhoVazio(), nome: "Pedro" }] })).toMatchObject({
      nome: "Insere nome e apelido do aluno.",
      dataNasc: "Indica a data de nascimento.",
      nif: "Indica o NIF.",
    }));
  it("recusa o NIF inválido do filho", () =>
    expect(errosPasso("filho-0", { ...base, filhos: [{ ...filhoCompleto, nif: "123456780" }] }, { hoje })).toEqual({
      nif: "NIF inválido. Confirma os 9 dígitos.",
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
  it("codigo: a senha (escolhida outra vez depois de recarregar) segue as regras da conta", () => {
    expect(errosPasso("codigo", base, {})).toHaveProperty("senha");
    expect(errosPasso("codigo", base, { senha: "Abcdefg1", confirmar: "x" })).toMatchObject({
      confirmar: "As senhas não coincidem.",
    });
    expect(errosPasso("codigo", base, { senha: "Abcdefg1", confirmar: "Abcdefg1" })).toEqual({});
  });
  it("passos sem validacao", () => {
    for (const id of ["faixa", "rever", "boas_vindas"] as const) expect(errosPasso(id, base)).toEqual({});
  });
});

describe("passosPorPreencher", () => {
  it("lista os ecrãs com erros, sem conta/código", () => {
    const e = { ...ESTADO_VAZIO, ...contactos, tipo: "responsavel" as const, nome: "Maria Silva", filhos: [filhoVazio()] };
    expect(passosPorPreencher(e, hoje)).toEqual(["filho-0", "contrato"]);
    const ok = { ...e, termoAceito: true, filhos: [filhoCompleto] };
    expect(passosPorPreencher(ok, hoje)).toEqual([]);
    expect(passosPorPreencher({ ...ok, telefone: "", nif: "", filhos: [{ ...filhoCompleto, nif: "" }] }, hoje)).toEqual(["dados", "filho-0"]);
  });
});

describe("filhos", () => {
  it("recalcula a categoria e repõe faixa e graus no dia em que faz 16 anos", () => {
    const filho = { ...filhoCompleto, dataNasc: "02/12/2010", faixa: "cinza" as const, graus: 2 };
    expect(categoriaDoFilho(filho, new Date(2026, 11, 1))).toEqual(filho);
    expect(categoriaDoFilho(filho, hoje)).toEqual({ ...filho, categoria: "adulto", faixa: "branca", graus: 0 });
    const dataInvalida = { ...filho, dataNasc: "31/02/2010" };
    expect(categoriaDoFilho(dataInvalida, hoje)).toEqual(dataInvalida);
  });
  it("encontra o primeiro filho incompleto, mesmo depois de um completo", () => {
    const e = { ...ESTADO_VAZIO, filhos: [filhoCompleto, { ...filhoCompleto, nif: "" }, filhoVazio()] };
    expect(filhoPorPreencher(e, hoje)).toBe(1);
    expect(filhoPorPreencher({ ...e, filhos: [filhoCompleto, filhoCompleto] }, hoje)).toBeNull();
  });
});

describe("paraInscricaoDeFilho", () => {
  it("passa nome, data e NIF do menor para o 1.º filho", () => {
    const e = { ...ESTADO_VAZIO, tipo: "aluno" as const, nome: "Rui Costa", dataNasc: "01/01/2012", nif: "123456789" };
    const r = paraInscricaoDeFilho(e, hoje);
    expect(r).toMatchObject({ tipo: "responsavel", nome: "", dataNasc: "", nif: "" });
    expect(r.filhos).toEqual([{ ...filhoVazio(), nome: "Rui Costa", dataNasc: "01/01/2012", nif: "123456789", categoria: "infantil" }]);
  });
  it("reaproveita um filho que já exista", () => {
    const e = { ...ESTADO_VAZIO, nome: "Ana Lima", dataNasc: "01/06/2009", filhos: [{ ...filhoVazio(), faixa: "cinza" as const }, filhoVazio()] };
    const r = paraInscricaoDeFilho(e, hoje);
    expect(r.filhos).toHaveLength(2);
    expect(r.filhos[0]).toMatchObject({ nome: "Ana Lima", faixa: "cinza", categoria: "adulto" });
  });
  it("não escreve por cima de um filho já preenchido", () => {
    const rui = { ...filhoVazio(), nome: "Rui Teste", dataNasc: "03/03/2016" };
    const e = { ...ESTADO_VAZIO, nome: "Ana Lima", dataNasc: "10/05/2012", filhos: [rui] };
    const r = paraInscricaoDeFilho(e, hoje);
    expect(r.filhos.map((f) => f.nome)).toEqual(["Ana Lima", "Rui Teste"]);
  });
});

describe("paraConcluir", () => {
  it("prepara a categoria e a faixa para o dia da submissão", () => {
    const filho = { ...filhoCompleto, dataNasc: "02/12/2010", faixa: "cinza" as const, graus: 2 };
    const e = { ...ESTADO_VAZIO, tipo: "responsavel" as const, filhos: [filho] };
    const ontem = new Date(2026, 11, 1);
    expect(paraConcluir({ ...e, filhos: categoriasDosFilhos(e.filhos, ontem) }, ontem).dependentes[0])
      .toMatchObject({ categoria: "infantil", faixa: "cinza", graus: 2 });
    expect(paraConcluir({ ...e, filhos: categoriasDosFilhos(e.filhos, hoje) }, hoje).dependentes[0])
      .toMatchObject({ categoria: "adulto", faixa: "branca", graus: 0 });
  });
  it("envia o NIF do titular e de cada filho sem espaços", () => {
    const e = {
      ...ESTADO_VAZIO,
      tipo: "responsavel" as const,
      nif: " 123 456 789 ",
      filhos: [{ ...filhoCompleto, nif: "234 567 899" }],
    };
    expect(paraConcluir(e, hoje)).toMatchObject({
      nif: "123456789",
      dependentes: [{ nif: "234567899" }],
    });
  });
  const filho = { ...filhoVazio(), nome: " Pedro Silva ", dataNasc: "01/01/2016" };
  const base = { ...ESTADO_VAZIO, email: " A@B.pt ", nome: "Maria Silva", dataNasc: "01/01/1990", faixa: "azul" as const, graus: 2, filhos: [filho] };
  it("responsavel: sem data nem faixa própria, com filhos", () => {
    const r = paraConcluir({ ...base, tipo: "responsavel" }, hoje);
    expect(r).toMatchObject({ email: "a@b.pt", dataNascimento: null, faixaAdulto: null, grausAdulto: 0 });
    expect(r.dependentes).toEqual([
      { nome: "Pedro Silva", dataNasc: "2016-01-01", nif: null, faixa: "branca", graus: 0, categoria: "infantil" },
    ]);
  });
  it("aluno: data e faixa, sem filhos", () => {
    const r = paraConcluir({ ...base, tipo: "aluno" }, hoje);
    expect(r).toMatchObject({ dataNascimento: "1990-01-01", faixaAdulto: "azul", grausAdulto: 2, categoriaAdulto: "adulto" });
    expect(r.dependentes).toEqual([]);
  });
  it("aluno_responsavel: data e faixa próprias e filhos", () => {
    const r = paraConcluir({ ...base, tipo: "aluno_responsavel" }, hoje);
    expect(r).toMatchObject({ tipo: "aluno_responsavel", dataNascimento: "1990-01-01", faixaAdulto: "azul", grausAdulto: 2 });
    expect(r.dependentes).toHaveLength(1);
  });
});

describe("passosPorPreencher", () => {
  it("sem tipo manda escolher quem treina", () => {
    expect(passosPorPreencher({ ...ESTADO_VAZIO, nome: "Ana Lima" }, hoje)).toEqual(["quem"]);
  });
});

describe("prepararPedidoCadastro", () => {
  const dependente = { ...filhoCompleto, dataNasc: "2010-12-02", categoria: "infantil" as const, faixa: null };
  const pedido = { ...contactos, tipo: "responsavel" as const, dependentes: [dependente] };

  it("normaliza também os NIFs recebidos directamente no servidor", () => {
    const comEspacos = { ...pedido, nif: "123 456 789", dependentes: [{ ...dependente, nif: "\t234 567 899 " }] };
    expect(prepararPedidoCadastro(comEspacos, new Date(2026, 11, 1))).toMatchObject({
      ok: true,
      nif: "123456789",
      dependentes: [{ nif: "234567899" }],
    });
  });

  it.each([
    [{ telefone: null }, "Indica o telemóvel."],
    [{ telefone: "123" }, "Telemóvel inválido."],
    [{ nif: null }, "Indica o NIF."],
    [{ nif: "123456780" }, "NIF inválido. Confirma os 9 dígitos."],
    [{ dependentes: [dependente, { ...dependente, nif: null }] }, "2.º filho: Indica o NIF."],
    [{ dependentes: [{ ...dependente, nif: "123456780" }] }, "1.º filho: NIF inválido. Confirma os 9 dígitos."],
    [{ dependentes: [{ ...dependente, dataNasc: "2010-02-31" }] }, "1.º filho: Indica a data de nascimento."],
  ] as const)("recusa %j antes de gravar", (alteracao, erro) => {
    const invalidos = { ...pedido, ...alteracao, dependentes: "dependentes" in alteracao ? [...alteracao.dependentes] : pedido.dependentes };
    expect(prepararPedidoCadastro(invalidos, hoje)).toEqual({ ok: false, erro });
  });

  it("repõe a faixa e os graus quando corrige a categoria recebida", () => {
    const dep = { ...dependente, categoria: "adulto_infantil" as const, faixa: "azul" as const, graus: 2 };
    expect(prepararPedidoCadastro({ ...pedido, dependentes: [dep] }, hoje)).toEqual({
      ok: true, nif: contactos.nif, dependentes: [{ ...dep, categoria: "adulto", faixa: "branca", graus: 0 }],
    });
  });

  it("mantém a faixa e os graus quando a categoria já está correcta", () => {
    const dep = { ...dependente, categoria: "adulto" as const, faixa: "azul" as const, graus: 2 };
    expect(prepararPedidoCadastro({ ...pedido, dependentes: [dep] }, hoje)).toEqual({
      ok: true, nif: contactos.nif, dependentes: [dep],
    });
  });

  it("ignora dependentes no tipo aluno", () => {
    expect(prepararPedidoCadastro({
      ...pedido, tipo: "aluno", nif: "123456789", dependentes: [{ ...dependente, nif: null }],
    }, hoje)).toEqual({ ok: true, nif: "123456789", dependentes: [] });
  });
});

describe("classificarEmail", () => {
  it("estados", () => {
    expect(classificarEmail([{ email: "A@b.pt", email_confirmed_at: null }], " a@b.pt ")).toBe("por_confirmar");
    expect(classificarEmail([{ email: "A@b.pt", email_confirmed_at: "2026-01-01" }], " a@b.pt ")).toBe("confirmado");
    expect(classificarEmail([], "a@b.pt")).toBe("livre");
  });
});

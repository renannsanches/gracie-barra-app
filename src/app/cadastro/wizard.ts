// Lógica pura do wizard de cadastro: sem React nem APIs do browser
// (a server action importa `classificarEmail`).
import type { CategoriaFaixa, CorFaixa } from "../../lib/types";
import { REGRA_SENHA_TEXTO, senhaValida } from "../../lib/senha";
import { nifSemEspacos, nifValido } from "../../lib/nif";
import { telefoneParaE164 } from "../../lib/phone";
import type { concluirCadastro } from "./cadastro-actions";

export type TipoUsuario = "aluno" | "responsavel" | "aluno_responsavel";
export type PassoId =
  | "boas_vindas"
  | "quem"
  | "conta"
  | "codigo"
  | "dados"
  | "faixa"
  | `filho-${number}`
  | "contrato"
  | "rever";

export type Filho = {
  nome: string;
  dataNasc: string;
  nif: string;
  categoria: CategoriaFaixa;
  faixa: CorFaixa | "";
  graus: number;
};

export type EstadoWizard = {
  tipo: TipoUsuario | null;
  email: string;
  nome: string;
  telefone: string;
  dataNasc: string;
  nif: string;
  faixa: CorFaixa | "";
  graus: number;
  contactoEmergencia: string;
  filhos: Filho[];
  termoAceito: boolean;
};

export const ESTADO_VAZIO: EstadoWizard = {
  tipo: null,
  email: "",
  nome: "",
  telefone: "",
  dataNasc: "",
  nif: "",
  faixa: "branca",
  graus: 0,
  contactoEmergencia: "",
  filhos: [],
  termoAceito: false,
};

export function filhoVazio(): Filho {
  return { nome: "", dataNasc: "", nif: "", categoria: "infantil", faixa: "branca", graus: 0 };
}

export function mascaraData(valor: string): string {
  const nums = valor.replace(/\D/g, "").slice(0, 8);
  if (nums.length <= 2) return nums;
  if (nums.length <= 4) return `${nums.slice(0, 2)}/${nums.slice(2)}`;
  return `${nums.slice(0, 2)}/${nums.slice(2, 4)}/${nums.slice(4)}`;
}

// Data de nascimento válida: existe no calendário (o Date "corrige" 31/02 para
// março, por isso compara dia/mês de volta), ano >= 1900 e não é futura.
function lerData(ddmmaaaa: string, hoje: Date): { nasc: Date; iso: string } | null {
  const nums = ddmmaaaa.replace(/\D/g, "");
  if (nums.length !== 8) return null;
  const dia = parseInt(nums.slice(0, 2), 10);
  const mes = parseInt(nums.slice(2, 4), 10) - 1;
  const ano = parseInt(nums.slice(4, 8), 10);
  const nasc = new Date(ano, mes, dia);
  if (isNaN(nasc.getTime()) || nasc.getDate() !== dia || nasc.getMonth() !== mes) return null;
  if (ano < 1900 || nasc > hoje) return null;
  return { nasc, iso: `${nums.slice(4, 8)}-${nums.slice(2, 4)}-${nums.slice(0, 2)}` };
}

export function dataParaISO(ddmmaaaa: string, hoje: Date = new Date()): string | null {
  return lerData(ddmmaaaa, hoje)?.iso ?? null;
}

export function calcularIdade(ddmmaaaa: string, hoje: Date = new Date()): number | null {
  const d = lerData(ddmmaaaa, hoje);
  if (!d) return null;
  const nasc = d.nasc;
  let idade = hoje.getFullYear() - nasc.getFullYear();
  const aindaNaoFezAnos =
    hoje.getMonth() < nasc.getMonth() ||
    (hoje.getMonth() === nasc.getMonth() && hoje.getDate() < nasc.getDate());
  if (aindaNaoFezAnos) idade--;
  return idade;
}

export const treinaProprio = (tipo: TipoUsuario | null): boolean =>
  tipo === "aluno" || tipo === "aluno_responsavel";

export const temFilhos = (tipo: TipoUsuario | null): boolean =>
  tipo === "responsavel" || tipo === "aluno_responsavel";

export function passosPara(tipo: TipoUsuario | null, nFilhos: number): PassoId[] {
  const passos: PassoId[] = ["quem", "conta", "codigo", "dados"];
  if (treinaProprio(tipo)) passos.push("faixa");
  if (temFilhos(tipo)) for (let i = 0; i < nFilhos; i++) passos.push(`filho-${i}`);
  passos.push("contrato", "rever");
  return passos;
}

export function progresso(passos: PassoId[], atual: PassoId): { numero: number; total: number; pct: number } {
  const total = passos.length;
  const numero = passos.indexOf(atual) + 1;
  return { numero, total, pct: Math.round((numero / total) * 100) };
}

// Com sessão a conta já existe: não se volta a pedir email/código. Mas enquanto a senha que
// esta pessoa escreveu não estiver na conta (aguardaCodigo: código gasto, senha por definir),
// só o ecrã do código: a conta pode ter sido criada por outra pessoa com outra senha.
export function passoPermitido(id: PassoId, temSessao: boolean, aguardaCodigo: boolean): PassoId {
  if (temSessao && aguardaCodigo) return "codigo";
  return temSessao && (id === "boas_vindas" || id === "conta" || id === "codigo") ? "quem" : id;
}

export function resultadoVerificarCodigo(erro: string | null) {
  if (erro) return { erro };
  return { passo: "codigo", temSessao: true, aguardaCodigo: true } as const;
}

// Passo vindo do histórico/rascunho que já não existe (filho removido, tipo mudado) → o mais próximo.
export function passoExistente(id: PassoId, tipo: TipoUsuario | null, nFilhos: number): PassoId {
  if (id === "boas_vindas" || passosPara(tipo, nFilhos).includes(id)) return id;
  return temFilhos(tipo) && nFilhos > 0 ? `filho-${nFilhos - 1}` : "dados";
}

export function passoAposRemoverFilho(indiceRemovido: number): PassoId {
  return `filho-${Math.max(0, indiceRemovido - 1)}`;
}

export function categoriaPorIdade(ddmmaaaa: string, hoje: Date = new Date()): CategoriaFaixa {
  const idade = calcularIdade(ddmmaaaa, hoje);
  return idade !== null && idade >= 16 ? "adulto" : "infantil";
}

export function categoriaDoFilho(filho: Filho, hoje: Date = new Date()): Filho {
  if (!dataParaISO(filho.dataNasc, hoje)) return filho;
  const categoria = categoriaPorIdade(filho.dataNasc, hoje);
  return categoria === filho.categoria ? filho : { ...filho, categoria, faixa: "branca", graus: 0 };
}

export function categoriasDosFilhos(filhos: Filho[], hoje: Date): Filho[] {
  return filhos.map((filho) => categoriaDoFilho(filho, hoje));
}

export const ERRO_MENOR = "Menores de 17 anos inscrevem-se através de um pai ou mãe.";

const nomeValido = (n: string) => n.trim().split(/\s+/).filter(Boolean).length >= 2;
const emailValido = (e: string) => /^\S+@\S+\.\S+$/.test(e.trim());

function errosSenha(senha = "", confirmar = ""): Record<string, string> {
  if (!senhaValida(senha)) return { senha: REGRA_SENHA_TEXTO };
  return senha === confirmar ? {} : { confirmar: "As senhas não coincidem." };
}

function erroTelefone(telefone: string | null): string | undefined {
  if (!telefone?.trim()) return "Indica o telemóvel.";
  if (!telefoneParaE164(telefone)) return "Telemóvel inválido.";
}

function erroNif(nif: string | null): string | undefined {
  if (!nif?.trim()) return "Indica o NIF.";
  if (!nifValido(nif)) return "NIF inválido. Confirma os 9 dígitos.";
}

export function errosPasso(
  id: PassoId,
  e: EstadoWizard,
  extra: { senha?: string; confirmar?: string; hoje?: Date } = {},
): Record<string, string> {
  const erros: Record<string, string> = {};
  if (id === "quem") {
    if (!e.tipo) erros.tipo = "Escolhe uma opção para continuar.";
  } else if (id === "conta") {
    if (!emailValido(e.email)) erros.email = "Indica um email válido.";
    Object.assign(erros, errosSenha(extra.senha, extra.confirmar));
  } else if (id === "codigo") {
    // A senha vai para a conta depois do código (updateUser): as mesmas regras da conta.
    Object.assign(erros, errosSenha(extra.senha, extra.confirmar));
  } else if (id === "dados") {
    if (!nomeValido(e.nome)) erros.nome = "Insere nome e apelido.";
    const telefone = erroTelefone(e.telefone);
    if (telefone) erros.telefone = telefone;
    const nif = erroNif(e.nif);
    if (nif) erros.nif = nif;
    if (treinaProprio(e.tipo)) {
      const idade = calcularIdade(e.dataNasc, extra.hoje);
      if (idade === null) erros.dataNasc = "Indica a data de nascimento.";
      else if (idade <= 16) erros.dataNasc = ERRO_MENOR;
    }
  } else if (id.startsWith("filho-")) {
    const f = e.filhos[Number(id.slice(6))];
    if (!f || !nomeValido(f.nome)) erros.nome = "Insere nome e apelido do aluno.";
    if (!f || calcularIdade(f.dataNasc, extra.hoje) === null) erros.dataNasc = "Indica a data de nascimento.";
    const nif = erroNif(f?.nif ?? null);
    if (nif) erros.nif = nif;
  } else if (id === "contrato") {
    if (!e.termoAceito) erros.termo = "Tens de aceitar o contrato para continuar.";
  }
  return erros;
}

// Ecrãs de dados (depois do código) que ainda têm erros: o Rever não deixa concluir com eles.
export function passosPorPreencher(e: EstadoWizard, hoje?: Date): PassoId[] {
  if (!e.tipo) return ["quem"];
  const passos = passosPara(e.tipo, e.filhos.length);
  return passos.slice(passos.indexOf("dados")).filter((p) => Object.keys(errosPasso(p, e, { hoje })).length > 0);
}

export function filhoPorPreencher(e: EstadoWizard, hoje: Date = new Date()): number | null {
  const indice = e.filhos.findIndex((_, i) => Object.keys(errosPasso(`filho-${i}`, e, { hoje })).length > 0);
  return indice < 0 ? null : indice;
}

type PedidoCadastro = Parameters<typeof concluirCadastro>[0];

export function prepararPedidoCadastro(
  pedido: Pick<PedidoCadastro, "tipo" | "telefone" | "nif" | "dependentes">,
  hoje: Date,
): { ok: false; erro: string } | { ok: true; nif: string; dependentes: PedidoCadastro["dependentes"] } {
  const erro = erroTelefone(pedido.telefone) ?? erroNif(pedido.nif);
  if (erro) return { ok: false, erro };

  const dependentes: PedidoCadastro["dependentes"] = [];
  if (pedido.tipo !== "aluno") {
    for (const [i, dep] of pedido.dependentes.entries()) {
      const rotulo = `${i + 1}.º filho`;
      const nif = erroNif(dep.nif);
      if (nif) return { ok: false, erro: `${rotulo}: ${nif}` };
      const iso = dep.dataNasc ?? "";
      const nascimento = iso.split("-").reverse().join("/");
      if (dataParaISO(nascimento, hoje) !== iso) {
        return { ok: false, erro: `${rotulo}: Indica a data de nascimento.` };
      }
      const categoria = categoriaPorIdade(nascimento, hoje);
      const dados = { ...dep, nif: nifSemEspacos(dep.nif ?? "") };
      dependentes.push(categoria === dep.categoria ? dados : { ...dados, categoria, faixa: "branca", graus: 0 });
    }
  }
  return { ok: true, nif: nifSemEspacos(pedido.nif ?? ""), dependentes };
}

// Menor que começou como "Eu": os seus dados passam para o 1.º filho e o ecrã de dados
// fica para o pai ou mãe preencher.
export function paraInscricaoDeFilho(e: EstadoWizard, hoje: Date = new Date()): EstadoWizard {
  // Um 1.º filho já com nome fica: o menor entra à frente dele em vez de o substituir.
  const reaproveita = e.filhos[0] && !e.filhos[0].nome.trim();
  const filho: Filho = {
    ...(reaproveita ? e.filhos[0] : filhoVazio()),
    nome: e.nome,
    dataNasc: e.dataNasc,
    nif: e.nif,
    categoria: categoriaPorIdade(e.dataNasc, hoje),
  };
  const resto = reaproveita ? e.filhos.slice(1) : e.filhos;
  return { ...e, tipo: "responsavel", nome: "", dataNasc: "", nif: "", filhos: [filho, ...resto] };
}

// Pedido a concluirCadastro: só vai o que o tipo usa (faixa/data de quem treina, filhos de quem os tem).
export function paraConcluir(e: EstadoWizard, hoje: Date = new Date()): Parameters<typeof concluirCadastro>[0] {
  const treina = treinaProprio(e.tipo);
  return {
    email: e.email.trim().toLowerCase(),
    tipo: e.tipo ?? "aluno",
    nomeResponsavel: e.nome.trim(),
    telefone: e.telefone.trim() || null,
    contactoEmergencia: e.contactoEmergencia || null,
    nif: nifSemEspacos(e.nif) || null,
    dataNascimento: treina ? dataParaISO(e.dataNasc, hoje) : null,
    faixaAdulto: treina ? e.faixa || null : null,
    grausAdulto: treina ? e.graus : 0,
    categoriaAdulto: "adulto",
    dependentes: temFilhos(e.tipo)
      ? e.filhos.map((d) => ({
          nome: d.nome.trim(),
          dataNasc: dataParaISO(d.dataNasc, hoje),
          nif: nifSemEspacos(d.nif) || null,
          faixa: d.faixa || null,
          graus: d.graus,
          categoria: d.categoria,
        }))
      : [],
  };
}

export type EstadoEmail = "confirmado" | "por_confirmar" | "livre";

export function classificarEmail(
  users: { email?: string | null; email_confirmed_at?: string | null }[],
  email: string,
): EstadoEmail {
  const alvo = email.trim().toLowerCase();
  const u = users.find((x) => x.email?.trim().toLowerCase() === alvo);
  if (!u) return "livre";
  return u.email_confirmed_at ? "confirmado" : "por_confirmar";
}

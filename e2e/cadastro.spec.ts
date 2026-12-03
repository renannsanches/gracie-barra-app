import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

// This spec needs a fresh unauthenticated session — no stored state
test.use({ storageState: { cookies: [], origins: [] } });

const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

// Utilizadores descartáveis criados por este ficheiro: o afterAll apaga-os todos (mesmo com falhas)
const criados: string[] = [];

async function criarUtilizador(etiqueta: string) {
  const email = `e2e-cadastro-${etiqueta}-${Date.now()}@graciebarrafamalicao.app`;
  const password = `E2e!${randomUUID()}Aa1`;
  const db = admin();
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { onboarding: true },
  });
  if (error || !data.user) throw new Error(`Failed to create throwaway user: ${error?.message}`);
  criados.push(data.user.id);
  // Como o global-setup: utilizadores de teste fora do ranking
  await db.from("profiles").update({ ocultar_ranking: true }).eq("id", data.user.id);
  return { id: data.user.id, email, password };
}

// Falha alto se uma limpeza não correr (antes, erros ignorados deixaram perfis órfãos)
function ok<T extends { error: { message: string } | null }>(r: T, o_que: string): T {
  if (r.error) throw new Error(`Limpeza falhou (${o_que}): ${r.error.message}`);
  return r;
}

async function apagarUtilizador(id: string) {
  const db = admin();
  const { data: deps } = ok(await db.from("dependentes").select("dependente_id").eq("responsavel_id", id), "ler dependentes");
  const depIds = (deps ?? []).map((d) => d.dependente_id as string);
  const todos = [...depIds, id];
  ok(await db.from("mensalidades").delete().in("aluno_id", todos), "mensalidades");
  ok(await db.from("aluno_modalidades").delete().in("aluno_id", todos), "aluno_modalidades");
  ok(await db.from("dependentes").delete().eq("responsavel_id", id), "dependentes");
  // O perfil não cai com o utilizador (profiles sem FK para auth.users): apagar os dois
  if (depIds.length) ok(await db.from("profiles").delete().in("id", depIds), "perfis dos dependentes");
  ok(await db.from("profiles").delete().eq("id", id), "perfil");
  ok(await db.auth.admin.deleteUser(id), "utilizador do Auth");
}

async function entrar(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  // Middleware sees onboarding flag → forces /cadastro
  await expect(page).toHaveURL(/\/cadastro/, { timeout: 15_000 });
  // Sessão sem a marca deste dispositivo: primeiro a senha (a mesma serve: same_password = ok)
  await expect(page.getByRole("heading", { name: "Escolhe a tua senha" })).toBeVisible({ timeout: 10_000 });
  await page.getByLabel("Criar senha", { exact: true }).fill(password);
  await page.getByLabel("Confirmar senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Guardar senha" }).click();
  await expect(page.getByRole("heading", { name: "Quem vai treinar?" })).toBeVisible({ timeout: 10_000 });
}

const continuar = (page: Page) => page.getByRole("button", { name: "Continuar", exact: true }).click();

// Quem → "O meu filho / filha" → dados do responsável → ecrã do 1.º filho
async function ateAoPrimeiroFilho(page: Page) {
  await page.getByRole("button", { name: /O meu filho \/ filha/ }).click();
  await expect(page.getByRole("heading", { name: "Dados do responsável" })).toBeVisible();
  await page.getByLabel("Nome completo").fill("Maria Teste");
  await page.getByLabel("Telemóvel").fill("+351912345678");
  await expect(page.getByLabel("Telemóvel")).toHaveValue("+351 912 345 678");
  await page.getByLabel("NIF").fill("123456789");
  await continuar(page);
  await expect(page.getByRole("heading", { name: "Dados do 1.º filho" })).toBeVisible();
}

test.afterAll(async () => {
  for (const id of criados) {
    try {
      await apagarUtilizador(id);
    } catch (e) {
      console.error(`[cadastro.spec] limpeza falhou para ${id}:`, e);
    }
  }
});

test.describe("Autenticação — redirecionamentos", () => {
  test("unauthenticated user at /perfil → /login", async ({ page }) => {
    await page.goto("/perfil");
    await expect(page).toHaveURL(/\/login/, { timeout: 8_000 });
  });

  test("unauthenticated user at /admin → /login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/, { timeout: 8_000 });
  });
});

test.describe("Cadastro — fluxo de registo", () => {
  test("user with onboarding flag → redirected to /cadastro after login", async ({ page }) => {
    const u = await criarUtilizador("redirect");
    // entrar() já verifica o redirect para /cadastro e o ecrã "Quem vai treinar?"
    await entrar(page, u.email, u.password);
  });

  test("responsável inscreve filho", async ({ page }) => {
    // Concluir grava perfis, dependentes e mensalidades: só numa BD de teste com o schema de Famalicão
    // (hoje não há nenhuma; o luakxr… é do academia-app). Ligar com E2E_CONCLUIR=1.
    test.skip(process.env.E2E_CONCLUIR !== "1", "Concluir só com E2E_CONCLUIR=1 numa BD de teste de Famalicão");
    const u = await criarUtilizador("responsavel");
    await entrar(page, u.email, u.password);
    await ateAoPrimeiroFilho(page);

    await page.getByLabel("Nome completo").fill("Pedro Teste");
    await page.getByLabel("Data de nascimento").fill("01012016");
    await page.getByLabel("NIF").fill("123456789");
    await continuar(page);

    await expect(page.getByRole("heading", { name: "Emergência e contrato" })).toBeVisible();
    await page.getByLabel("Contacto de emergência").fill("Maria Teste · +351 912 345 678");
    await page.getByLabel(/Declaro que estou de acordo/).check();
    await continuar(page);

    await expect(page.getByRole("heading", { name: "Está tudo certo?" })).toBeVisible();
    await expect(page.getByText("Pedro Teste")).toBeVisible();
    await page.getByTestId("btn-concluir-cadastro").click();
    await expect(page.getByRole("heading", { name: /Tudo pronto/ })).toBeVisible({ timeout: 20_000 });

    const db = admin();
    const { data: perfil } = await db.from("profiles").select("perfil, telefone, nif").eq("id", u.id).single();
    expect(perfil).toMatchObject({ perfil: "responsavel", telefone: "+351912345678", nif: "123456789" });
    const { data: deps } = await db.from("dependentes").select("dependente_id").eq("responsavel_id", u.id);
    expect(deps).toHaveLength(1);
    // Dependente fora do ranking até o afterAll o apagar
    await db.from("profiles").update({ ocultar_ranking: true }).eq("id", deps![0].dependente_id);
  });

  test("categoria pela idade e não adiciona mais filhos enquanto o segundo estiver por preencher", async ({ page }) => {
    const u = await criarUtilizador("dois-filhos");
    await entrar(page, u.email, u.password);
    await ateAoPrimeiroFilho(page);

    const data = page.getByLabel("Data de nascimento");
    const nif = page.getByLabel("NIF");
    const adicionar = page.getByRole("button", { name: "+ Adicionar outro filho" });
    await expect(page.getByText("Categoria: definida pela data de nascimento")).toBeVisible();
    await expect(page.getByRole("button", { name: /^(Adulto|Infantil|Adulto e Infantil)$/ })).toHaveCount(0);
    await page.getByLabel("Nome completo").fill("Pedro Teste");
    const ano = new Date().getFullYear();
    await data.fill(`0101${ano - 10}`);
    await expect(page.getByText("Categoria: Infantil (menos de 16 anos)")).toBeVisible();
    await data.fill(`0101${ano - 20}`);
    await expect(page.getByText("Categoria: Adulto (16 anos ou mais)")).toBeVisible();
    await expect(adicionar).toBeDisabled();
    await nif.fill("123456780");
    await nif.blur();
    await expect(nif).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("NIF inválido. Confirma os 9 dígitos.")).toBeVisible();
    await nif.fill("123456789");
    // O App Router pode substituir os metadados do passo numa actualização em segundo plano.
    await page.evaluate(() => {
      const entrada = { ...window.history.state };
      delete entrada.passo;
      delete entrada.idx;
      window.history.replaceState(entrada, "");
    });
    await adicionar.click();

    const segundo = page.getByRole("heading", { name: "Dados do 2.º filho" });
    await expect(segundo).toBeVisible();
    await expect(page.getByRole("button", { name: "Remover este filho" })).toBeVisible();
    await page.getByRole("button", { name: "Voltar" }).click();
    await expect(page.getByRole("heading", { name: "Dados do 1.º filho" })).toBeVisible();
    await expect(adicionar).toBeDisabled();
    await expect(page.getByText("Preenche os dados do 2.º filho antes de adicionar outro.")).toBeVisible();
    await continuar(page);
    await expect(segundo).toBeVisible();
    await page.getByLabel("Nome completo").fill("Ana Teste");
    await data.fill(`0101${ano - 10}`);
    await nif.fill("123456789");
    await expect(adicionar).toBeEnabled();
  });

  test("reabre rascunho antigo no resumo com categoria corrigida e NIF pendente", async ({ page }) => {
    const u = await criarUtilizador("rascunho-antigo");
    await entrar(page, u.email, u.password);
    await ateAoPrimeiroFilho(page);
    await page.evaluate(() => {
      const chave = "cadastro-rascunho";
      const rascunho = JSON.parse(localStorage.getItem(chave)!);
      rascunho.passo = "rever";
      rascunho.estado.termoAceito = true;
      rascunho.estado.filhos = [{
        nome: "Pedro Teste", dataNasc: "01/01/2016", nif: "", categoria: "adulto", faixa: "azul", graus: 2,
      }];
      localStorage.setItem(chave, JSON.stringify(rascunho));
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Está tudo certo?" })).toBeVisible();
    await expect(page.getByText("Infantil", { exact: true })).toBeVisible();
    await expect(page.getByText("Falta preencher")).toBeVisible();
    await expect(page.getByTestId("btn-concluir-cadastro")).toBeDisabled();
  });

  test("sessão sem a marca da senha volta à senha; Sair e recomeçar sai da sessão", async ({ page }) => {
    const u = await criarUtilizador("marca");
    await entrar(page, u.email, u.password);
    // Como noutro dispositivo (ou com um rascunho velho): sem a marca não há ecrãs de dados
    await page.evaluate(() => localStorage.removeItem("cadastro-senha-definida"));
    await page.reload();
    await expect(page.getByRole("heading", { name: "Escolhe a tua senha" })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "Sair e recomeçar" }).click();
    await expect(page.getByRole("button", { name: "Criar conta" })).toBeVisible({ timeout: 10_000 }); // Boas-vindas, sem sessão
    // O rascunho antigo saiu (o ecrã novo grava logo um vazio) e a marca também
    const guardado = await page.evaluate(() => [localStorage.getItem("cadastro-rascunho"), localStorage.getItem("cadastro-senha-definida")]);
    expect(guardado[0] ? JSON.parse(guardado[0]).estado.email : "").toBe("");
    expect(guardado[1]).toBeNull();
    await page.goto("/perfil");
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });

  test("recarregar no meio retoma o mesmo ecrã", async ({ page }) => {
    const u = await criarUtilizador("reload");
    await entrar(page, u.email, u.password);
    await ateAoPrimeiroFilho(page);

    await page.getByLabel("Nome completo").fill("Pedro Teste");
    await page.reload();

    await expect(page.getByRole("heading", { name: "Dados do 1.º filho" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByLabel("Nome completo")).toHaveValue("Pedro Teste");
  });
});

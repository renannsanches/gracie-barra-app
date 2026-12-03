# Cadastro em wizard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o passo 3 monolítico do `/cadastro` por um wizard de ecrãs curtos que começa em "Quem vai treinar?", guarda rascunho e nunca deixa a pessoa presa no código do email.

**Architecture:** Lógica pura (passos, progresso, validação, retoma) em `src/app/cadastro/wizard.ts` e `rascunho.ts`, testada com vitest. Os ecrãs ficam em `src/app/cadastro/passos/*.tsx` com os primitivos em `ui.tsx`. O `CadastroForm.tsx` passa a orquestrador. `concluirCadastro` não muda.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind 3.4 (tokens de `tailwind.config.ts`), Supabase Auth (`signUp`/`verifyOtp`/`resend`), `input-otp` via `@/components/ui/input-otp`, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-cadastro-wizard-design.md`

## Global Constraints

- Safari/iOS ≥ 15: nada de `oklch()`. Variantes `has-*` só se o ecrã continuar usável sem elas.
- Texto ≥ 12px (`text-xs`); inputs ≥ 16px (`text-base`); alvos ≥ 44px.
- Cores só por tokens (`brand`, `ink`, `canvas`, `surface`, `subtle`, `fg`, `fg-muted`, `fg-subtle`, `line`, `line-strong`, `success`, `warning`, `destructive`). Sem hex nos ficheiros novos.
- Copy em português europeu, a tratar por "tu" (como hoje).
- A senha nunca entra no rascunho nem no `localStorage`.
- A assinatura de `concluirCadastro` em `cadastro-actions.ts` não muda.
- Nada de `window.confirm`/`alert`. Erros de validação inline; erros de servidor em `ErrorBanner`.
- Testes e2e e dev: não há BD de teste com o schema de Famalicão (o `luakxrtecetdkccoctzm` passou a ser do academia-app em 2026-11-13). O Concluir valida-se à mão depois do deploy.

## Review Focus

1. Recarregar no ecrã `codigo` antes de verificar → reabre `codigo` com o email. Teste: `passoInicial` com rascunho `aguardaCodigo` (Task 2).
2. Repetir o registo com um email por confirmar → código novo, sem "já cadastrado". Teste: `classificarEmail` → `"por_confirmar"` (Task 1).
3. Remover um filho do meio → a lista de passos encolhe e o passo actual continua válido. Teste: `passosPara` + `passoAposRemoverFilho` (Task 1).
4. Rascunho de outro email que não o da sessão → ignorado. Teste em `passoInicial` (Task 2).
5. "Voltar" do browser, com sessão, para `conta`/`codigo` → fica em `quem`. Teste: `passoPermitido` (Task 1).

---

### Task 1: `wizard.ts`, lógica pura do wizard

**Files:**
- Create: `src/app/cadastro/wizard.ts`
- Test: `src/app/cadastro/wizard.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type TipoUsuario = "aluno" | "responsavel" | "aluno_responsavel";
  export type PassoId = "boas_vindas" | "quem" | "conta" | "codigo" | "dados" | "faixa" | `filho-${number}` | "contrato" | "rever";
  export type Filho = { nome: string; dataNasc: string; nif: string; categoria: CategoriaFaixa; faixa: CorFaixa | ""; graus: number };
  export type EstadoWizard = { tipo: TipoUsuario | null; email: string; nome: string; telefone: string; dataNasc: string; nif: string; faixa: CorFaixa | ""; graus: number; contactoEmergencia: string; filhos: Filho[]; termoAceito: boolean };
  export const ESTADO_VAZIO: EstadoWizard;            // tipo null, faixa "branca", graus 0, filhos []
  export function filhoVazio(): Filho;                 // categoria "infantil", faixa "branca", graus 0
  export function mascaraData(v: string): string;      // movida de CadastroForm.tsx
  export function dataParaISO(ddmmaaaa: string): string | null;   // movida
  export function calcularIdade(ddmmaaaa: string, hoje?: Date): number | null;  // movida + `hoje` para testes
  export function treinaProprio(tipo: TipoUsuario | null): boolean;   // aluno | aluno_responsavel
  export function temFilhos(tipo: TipoUsuario | null): boolean;       // responsavel | aluno_responsavel
  export function passosPara(tipo: TipoUsuario | null, nFilhos: number): PassoId[];  // de "quem" a "rever"
  export function progresso(passos: PassoId[], atual: PassoId): { numero: number; total: number; pct: number };
  export function passoPermitido(id: PassoId, temSessao: boolean): PassoId;   // com sessão: boas_vindas|conta|codigo → "quem"
  export function passoAposRemoverFilho(indiceRemovido: number): PassoId;     // `filho-${max(0, i-1)}`
  export function categoriaPorIdade(ddmmaaaa: string, hoje?: Date): CategoriaFaixa;  // <16 ou sem data → "infantil"
  export function errosPasso(id: PassoId, e: EstadoWizard, extra?: { senha?: string; confirmar?: string; hoje?: Date }): Record<string, string>;
  export type EstadoEmail = "confirmado" | "por_confirmar" | "livre";
  export function classificarEmail(users: { email?: string | null; email_confirmed_at?: string | null }[], email: string): EstadoEmail;
  ```
  Os tipos `CategoriaFaixa`/`CorFaixa` vêm de `../../lib/types` (import relativo: o vitest não tem alias `@`). `senhaValida` vem de `../../lib/senha`.

- [ ] **Step 1: Escrever os testes que falham** em `wizard.test.ts`:
  - `passosPara("aluno", 0)` → `["quem","conta","codigo","dados","faixa","contrato","rever"]`
  - `passosPara("responsavel", 1)` → `["quem","conta","codigo","dados","filho-0","contrato","rever"]`
  - `passosPara("aluno_responsavel", 2)` → `[…,"dados","faixa","filho-0","filho-1","contrato","rever"]` (9 itens)
  - `passosPara(null, 0)` → `["quem","conta","codigo","dados","contrato","rever"]`
  - `progresso(passosPara("aluno",0), "rever")` → `{ numero: 7, total: 7, pct: 100 }`; `progresso(…, "quem").pct` → `14`
  - `passoPermitido("codigo", true)` → `"quem"`; `passoPermitido("codigo", false)` → `"codigo"`; `passoPermitido("dados", true)` → `"dados"`
  - `passoAposRemoverFilho(0)` → `"filho-0"`; `passoAposRemoverFilho(2)` → `"filho-1"`
  - `calcularIdade("15/06/2010", new Date(2026, 11, 2))` → `16`; `calcularIdade("15/06/20", hoje)` → `null`; `calcularIdade("31/02/2000", hoje)` → `null` (data impossível)
  - `categoriaPorIdade("01/01/2012", hoje)` → `"infantil"`; `"01/01/2000"` → `"adulto"`; `""` → `"infantil"`
  - `errosPasso("dados", {…tipo:"aluno", nome:"João"})` contém `nome: "Insere nome e apelido."`
  - `errosPasso("dados", {…tipo:"aluno", nome:"João Silva", dataNasc:""})` contém `dataNasc: "Indica a data de nascimento."`
  - `errosPasso("dados", {…tipo:"aluno", nome:"João Silva", dataNasc:"01/01/2012"}, {hoje})` contém `dataNasc: "Menores de 17 anos inscrevem-se através de um pai ou mãe."`
  - `errosPasso("dados", {…tipo:"responsavel", nome:"Maria Silva", dataNasc:""})` → `{}` (o responsável puro não precisa da data)
  - `errosPasso("filho-0", {…filhos:[{…filhoVazio(), nome:"Pedro"}]})` contém `nome: "Insere nome e apelido do aluno."` e `dataNasc: "Indica a data de nascimento."`
  - `errosPasso("conta", {…email:"a@b.pt"}, { senha:"abc", confirmar:"abc" })` contém `senha`; com `senha:"Abcdefg1", confirmar:"Abcdefg2"` contém `confirmar: "As senhas não coincidem."`
  - `errosPasso("contrato", {…termoAceito:false})` contém `termo`
  - `errosPasso("quem", {…tipo:null})` contém `tipo`
  - `classificarEmail([{email:"A@b.pt", email_confirmed_at:null}], " a@b.pt ")` → `"por_confirmar"`; com data → `"confirmado"`; lista vazia → `"livre"`

- [ ] **Step 2: Correr e ver falhar**
  Run: `npx vitest run src/app/cadastro/wizard.test.ts` · Expected: FAIL (módulo não existe)

- [ ] **Step 3: Implementar `wizard.ts`.** Copiar `mascaraData`/`dataParaISO`/`calcularIdade` de `CadastroForm.tsx` (linhas 78–111). `calcularIdade` rejeita datas que o `Date` "corrige" (31/02): compara dia/mês de volta. Nome válido = ≥ 2 palavras. Menor = `idade !== null && idade <= 16`, só quando `treinaProprio(tipo)`. `errosPasso` para `faixa`, `rever`, `boas_vindas` e `codigo` → `{}`.

- [ ] **Step 4: Correr e ver passar**
  Run: `npx vitest run src/app/cadastro/wizard.test.ts` · Expected: PASS

- [ ] **Step 5: Commit** `feat(cadastro): lógica pura do wizard (passos, progresso, validação)`

---

### Task 2: `rascunho.ts`, rascunho e retoma

**Files:**
- Create: `src/app/cadastro/rascunho.ts`
- Test: `src/app/cadastro/rascunho.test.ts`

**Interfaces:**
- Consumes: `EstadoWizard`, `ESTADO_VAZIO`, `PassoId`, `TipoUsuario` (Task 1).
- Produces:
  ```ts
  export const CHAVE_RASCUNHO = "cadastro-rascunho";
  export type Rascunho = { versao: 1; passo: PassoId; aguardaCodigo: boolean; estado: EstadoWizard };
  export function lerRascunho(s: Pick<Storage, "getItem">): Rascunho | null;   // JSON inválido ou versão ≠ 1 → null
  export function guardarRascunho(s: Pick<Storage, "setItem">, r: Rascunho): void;  // só grava as chaves de EstadoWizard
  export function apagarRascunho(s: Pick<Storage, "removeItem">): void;
  export function passoInicial(p: { sessao: { email: string; tipo: TipoUsuario | null } | null; rascunho: Rascunho | null }): { passo: PassoId; estado: EstadoWizard };
  ```

- [ ] **Step 1: Escrever os testes que falham** (com um `Storage` falso em `Map`):
  - `guardarRascunho` com um estado que traz `senha:"X"` a mais → o JSON gravado não contém `"senha"`
  - `lerRascunho` com `"{lixo"` → `null`; com `{versao:2,…}` → `null`; ida e volta → o mesmo objecto
  - `passoInicial({ sessao:null, rascunho:{…, passo:"codigo", aguardaCodigo:true, estado:{…email:"a@b.pt"}} })` → `passo "codigo"`, `estado.email "a@b.pt"`
  - `passoInicial({ sessao:null, rascunho:{…passo:"conta", aguardaCodigo:false} })` → `"conta"`; `rascunho:{…passo:"dados", aguardaCodigo:false}` → `"boas_vindas"`; sem rascunho → `"boas_vindas"`
  - `passoInicial({ sessao:{email:"a@b.pt", tipo:null}, rascunho:{…passo:"filho-0", estado:{…email:"a@b.pt", tipo:"responsavel"}} })` → `"filho-0"` com o estado do rascunho
  - mesma sessão, rascunho com `passo:"codigo"` → `"dados"`
  - `sessao:{email:"a@b.pt", tipo:"aluno"}`, rascunho com `email:"outro@x.pt"` → `"dados"`, `estado.tipo "aluno"`, `estado.email "a@b.pt"`, resto vazio
  - `sessao:{email:"a@b.pt", tipo:null}`, sem rascunho → `"quem"`

- [ ] **Step 2: Correr e ver falhar** · Run: `npx vitest run src/app/cadastro/rascunho.test.ts` · Expected: FAIL
- [ ] **Step 3: Implementar `rascunho.ts`** (puro, sem `window`: o orquestrador passa `window.localStorage`)
- [ ] **Step 4: Correr e ver passar** · Expected: PASS
- [ ] **Step 5: Commit** `feat(cadastro): rascunho no dispositivo e retoma do wizard`

---

### Task 3: primitivos e ecrãs antes da conta + orquestrador

**Files:**
- Create: `src/app/cadastro/ui.tsx`, `src/app/cadastro/passos/{Welcome,QuemTreina,Conta,Codigo}.tsx`
- Modify: `src/app/cadastro/CadastroForm.tsx` (orquestrador; o `StepDados` antigo fica ligado a `"dados"` só até à Task 4), `src/app/cadastro/cadastro-actions.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces (`ui.tsx`): `Shell`, `PrimaryBtn`, `Field` (`label`, `htmlFor`, `erro?`), `TextInput`, `ErrorBanner`, `BeltPicker`, `GrauPicker`, `CategoriaPicker` (migrados das linhas 113–1054, com tokens) e `CabecalhoPasso({ numero, total, pct, onVoltar?, titulo, subtitulo? })`. O `CabecalhoPasso` desenha o voltar, "Passo X de N", a barra e o `<h1 tabIndex={-1}>`, que recebe o foco quando o passo muda.
- Produces (`cadastro-actions.ts`): `estadoEmail(email: string): Promise<EstadoEmail>`, que substitui `verificarEmailExistente` (usa `classificarEmail`). Um erro de `listUsers` → `"livre"` (o `signUp` apanha os duplicados reais).
- Cada ecrã recebe `{ estado, onMudar(patch), onAvancar(), onVoltar(), erros }` e é um `<form onSubmit>`.

- [ ] **Step 1: `ui.tsx` + ecrãs.** `QuemTreina`: três `<button type="button" aria-pressed>` em cartão (ícone lucide `User`/`Baby`/`Users`, título e frase: "Eu treino" / "Só o meu filho ou filha treina" / "Eu e o meu filho treinamos"); escolher um avança logo. `Codigo`: `InputOTP maxLength={6}` com 6 `InputOTPSlot`, `onComplete` → verificar; ligações "Enganei-me no email" (volta a `conta`) e "Reenviar código" (60 s); dica "Não chegou? Vê a pasta Spam ou Promoções."
- [ ] **Step 2: Orquestrador.**
  - Estado: `EstadoWizard`, `passo`, `senha`/`confirmar` (só em memória), `aEditar`.
  - Arranque: `passoInicial` com `getUser()` (`user_metadata.onboarding`/`tipo_cadastro`) e `lerRascunho(localStorage)`.
  - `useEffect` → `guardarRascunho` a cada mudança.
  - `irPara(id)` → `history.pushState({ passo: id }, "")`; `popstate` → `setPasso(passoPermitido(e.state?.passo ?? "boas_vindas", temSessao))`. O voltar da UI → `history.back()`, ou, sem entrada anterior nossa, `irPara(anterior)` com `replaceState`.
  - `handleEnviarCodigo`: `estadoEmail` → `"confirmado"`: erro "Este email já tem conta. Inicia sessão para continuar." com link `/login`; `"por_confirmar"`: `auth.resend({type:"signup"})` → `codigo` com aviso "Já tinhas começado com este email: enviámos um código novo." (a senha deixou de ser "a da primeira vez": ver spec, "Senha depois do código"); `"livre"`: `signUp` com `data: { onboarding: true, tipo_cadastro: estado.tipo }`.
  - Rascunho com `aguardaCodigo: true` ao entrar em `codigo`; `false` depois do `verifyOtp` OK.
- [ ] **Step 3: Verificar.** Run: `npm run build` · Expected: sem erros de tipos. Depois, no browser em `npm run dev` (375×812): Boas-vindas → Quem → Conta → Código e recarregar no Código → volta ao Código com o email.
- [ ] **Step 4: Commit** `feat(cadastro): wizard — quem treina, conta e código com retoma`

---

### Task 4: ecrãs de dados, Rever e Pronto; apagar o passo 3 antigo

**Files:**
- Create: `src/app/cadastro/passos/{Dados,Faixa,Filho,Contrato,Rever,Pronto}.tsx`
- Modify: `src/app/cadastro/CadastroForm.tsx` (apagar `StepDados`, `StepPronto` e a paleta `C`), `src/lib/send-contract-email.ts` (exportar `URL_CONTRATO_PDF`, o URL que já lá está na linha 4)

**Interfaces:**
- Consumes: Tasks 1–3, `concluirCadastro` (inalterado), `PhoneInput` de `@/components/PhoneInput`.

- [ ] **Step 1: Ecrãs.**
  - `Dados`: título "Os teus dados" / "Dados do responsável" (tipo `responsavel`); nascimento só se `treinaProprio`. O erro de menor tem o botão "Mudar para inscrição de filho" → `irPara("quem")`.
  - `Faixa`: dois cartões "Estou a começar" (branca, 0 graus) / "Já treino" → `BeltPicker categoria="adulto"` + `GrauPicker`.
  - `Filho`: título "Dados do filho" ou "Dados do {primeiro nome}"; a categoria muda para `categoriaPorIdade` quando a data fica completa (só se a pessoa ainda não a mexeu à mão); botões "Continuar" + "+ Adicionar outro filho" (`filhos.push(filhoVazio())` → `filho-{n}`); "Remover este filho" a partir do índice 1 → `passoAposRemoverFilho`.
  - `Contrato`: o link vai para `URL_CONTRATO_PDF` (`target="_blank"`).
  - `Rever`: blocos Conta / Tu / A tua faixa / Filho N / Emergência, cada um com "Editar" → `aEditar = true; irPara(id)`. Com `aEditar`, o botão principal de cada ecrã diz "Guardar e voltar ao resumo" e vai para `rever`.
  - `Pronto`: "Entrar na app" → `router.push("/perfil")`.
- [ ] **Step 2: Ligar `handleConcluir`** ao estado novo: o mapeamento para `concluirCadastro` é o das linhas 1912–1930 actuais, com `categoriaAdulto: "adulto"`. Em caso de sucesso: `apagarRascunho` + `updateUser({ data: { onboarding: null, tipo_cadastro: null } })`.
- [ ] **Step 3: Verificar.** `npm test`, `npm run lint` (0 erros), `npm run build`. Expected: tudo verde; `CadastroForm.tsx` com menos de 350 linhas.
- [ ] **Step 4: Commit** `feat(cadastro): ecrãs de dados, faixa, filhos, contrato e revisão`

---

### Task 5: E2E, documentação e verificação final

**Files:**
- Modify: `e2e/cadastro.spec.ts`, `CLAUDE.md` (secção 6.5, `CadastroForm` na tabela da secção 13, `wizard.ts`/`rascunho.ts` na secção 9), `docs/CHANGELOG.md`

- [ ] **Step 1: E2E.**
  - O teste de redirect passa a esperar `getByRole("heading", { name: "Quem vai treinar?" })`.
  - Teste novo "responsável inscreve filho": login com o utilizador descartável → "Só o meu filho ou filha treina" → dados "Maria Teste" + NIF → filho "Pedro Teste", `01/01/2016` → contrato ✓ → no Rever vê "Pedro Teste" → **Concluir** → "Tudo pronto". Verificar pelo admin SDK: `profiles.perfil = "responsavel"` e 1 linha em `dependentes`. O `afterAll` apaga o dependente, as `mensalidades`/`aluno_modalidades` dele e o utilizador (staging).
  - Teste "recarregar no meio": no ecrã `filho-0`, `page.reload()` → continua em "Dados do filho" com o nome preenchido.
- [ ] **Step 2: Correr.** Run: `npm run test:e2e -- cadastro` · Expected: PASS. Run: `npm run test:e2e` · Expected: só as 2 falhas de referência do `financeiro.spec`.
- [ ] **Step 3: Browser (375×812).** "Eu" + 15 anos → o aviso aparece uma vez e o botão volta ao Quem; "Eu e o meu filho" com 2 filhos → "Passo 5 de 9" na faixa, e Editar no Rever volta ao Rever; o voltar do browser recua um ecrã; o mesmo email por confirmar → código novo.
- [ ] **Step 4: Docs + commit** `docs: cadastro em wizard (CLAUDE.md, CHANGELOG)`
- [ ] **Step 5: PR** para `master` em `renannsanches/gracie-barra-app`.

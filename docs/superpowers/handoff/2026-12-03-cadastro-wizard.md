# Cadastro em wizard — estado e passagem de testemunho

**Actualizado em 2026-12-04.** Este ficheiro existe nos dois repositórios (`gracie-barra-app` e `academia-app`). Serve para quem pega no trabalho a meio: o que foi feito, porquê, como, e o que falta. Ciclo de trabalho: **Claude planeia → Codex executa → Claude revê** (ver `AGENTS.md`).

Documentos de origem:
- Desenho: `docs/superpowers/specs/2026-12-02-cadastro-wizard-design.md` (nos dois repos).
- Plano de Famalicão: `docs/superpowers/plans/2026-12-02-cadastro-wizard.md` (só em `gracie-barra-app`).
- Diferenças para várias academias: `docs/superpowers/specs/2026-12-02-cadastro-wizard-academias.md` e `docs/superpowers/plans/2026-12-02-cadastro-wizard-academias.md` (só em `academia-app`).

---

## 1. Porquê

O `/cadastro` antigo gerava muita confusão. O dono confirmou três sintomas reais:

1. **Pais registados como aluno.** "Sou: Aluno / Responsável / Aluno e Resp." só aparecia no passo 3, a meio de um ecrã com 12+ campos, com "Aluno" pré-escolhido.
2. **Desistências a meio.** O passo 3 era um único ecrã enorme, e a barra de progresso já mostrava 100 % aí.
3. **Beco sem saída no código do email.** Se a página recarregasse antes de verificar o código, voltava às Boas-vindas sem nada. Ao tentar de novo, a verificação encontrava o utilizador por confirmar e respondia "E-mail já cadastrado". A pessoa ficava presa.

Abordagem escolhida pelo dono (opção A): **"Quem vai treinar?" antes do email**, um assunto por ecrã, rascunho guardado no dispositivo e progresso real.

Fora do âmbito: regras de negócio (idade, mensalidades, contrato), modo escuro no `/cadastro`, analytics.

## 2. O que foi feito

Fluxo novo (um ecrã por assunto):

Boas-vindas → **Quem vai treinar?** (Eu / O meu filho ou filha / Eu e o meu filho) → Conta (email + senha) → Código (6 dígitos) → Dados → Faixa (só quem treina) → um ecrã por filho (adicionar e remover) → Emergência e contrato → Rever ("Está tudo certo?", com Editar por bloco) → Pronto.

- "Passo X de N", com N calculado pelo tipo e pelo número de filhos. A barra só chega a 100 % no Rever.
- Cada ecrã é um `<form>`: Enter avança, erros inline com `aria-live`, foco no título ao mudar de ecrã, voltar do browser recua um ecrã (`history.pushState` / `popstate`).
- Menor de 17 anos que escolheu "Eu": um único aviso e um botão "Mudar para inscrição de filho", que passa os dados dele para o 1.º filho.
- Nome, telemóvel e NIF do titular são obrigatórios em todos os tipos. Cada filho precisa de nome, data de nascimento e NIF.
- Categoria do filho só de leitura, pela idade (< 16 → Infantil, a partir dos 16 → Adulto). Rascunhos antigos retomam com a categoria recalculada e o Rever assinala campos em falta.
- "Remover este filho" no topo a partir do segundo. "+ Adicionar outro filho" acima de "Continuar", activo só depois de preencher todos os filhos.
- O tipo de inscrição vai para `user_metadata.tipo_cadastro` no `signUp`, para se recuperar se o rascunho se perder.
- Rascunho em `localStorage["cadastro-rascunho"]`, **nunca com a senha**. Recarregar retoma o mesmo ecrã.
- Email já começado e por confirmar → código novo em vez de erro. Email confirmado → "já tem conta" com link para o login.
- `concluirCadastro` valida o telemóvel e os NIFs e recalcula a categoria dos dependentes antes de gravar.

## 3. Como foi feito

`CadastroForm.tsx` (~2000 linhas) foi partido:

| Ficheiro | Papel |
|----------|-------|
| `src/app/cadastro/wizard.ts` | Lógica pura: passos por tipo, progresso, validação por ecrã, idade, categoria, `paraConcluir`, `paraInscricaoDeFilho`, `classificarEmail` |
| `src/app/cadastro/rascunho.ts` | Rascunho no dispositivo, retoma (`passoInicial`) e a marca da senha (secção 4) |
| `src/app/cadastro/conta-auth.tsx` | Chamadas ao Supabase Auth: `enviarCodigo`, `verificarCodigo`, `reenviarCodigo`, `definirSenha`, `limparOnboarding` |
| `src/app/cadastro/ui.tsx` | Primitivos (`Shell`, `PrimaryBtn`, `Field`, `CabecalhoPasso`, pickers de faixa e graus) |
| `src/app/cadastro/passos/*.tsx` | Um ficheiro por ecrã |
| `src/app/cadastro/CadastroForm.tsx` | Só o orquestrador: estado, navegação, rascunho e handlers (~390 linhas) |
| `wizard.test.ts`, `rascunho.test.ts`, `conta-auth.test.ts` | vitest (imports relativos) |
| `e2e/cadastro.spec.ts` | Playwright |

Execução: TDD com subagentes por tarefa, revisão de cada tarefa e revisão final do ramo. Decisões tomadas a meio (R1–R8), registadas no plano de Famalicão: URL do contrato em `src/lib/contrato.ts`; textos de erro novos; título "Dados do 1.º filho"; confirmação antes de remover um filho; "Mudar para inscrição de filho" não escreve por cima de um filho já preenchido.

## 4. Segurança: a senha desta pessoa depois do código

**Achado da revisão (crítico), já corrigido nos dois repos, ainda não publicado.**

- **Problema:** para um email por confirmar, o wizard reenviava o código e a conta ficava com a senha do **primeiro** `signUp`. Um atacante podia registar o email de um pai com a sua senha e não confirmar. Quando o pai confirmasse pelo código e concluísse, o atacante entrava com a sua senha e via os dados do pai e dos filhos (nomes, datas, NIF).
- **Regra (invariante):** ninguém passa do ecrã do Código para os ecrãs de dados sem que a senha escrita **por esta pessoa, neste dispositivo** esteja na conta.
- **Como se cumpre:**
  1. Depois do `verifyOtp`, `definirSenha` faz `updateUser({ password })` (`same_password` conta como sucesso) e `signOut({ scope: "others" })`, que fecha as sessões abertas com a senha antiga.
  2. Só depois disso se escreve a marca `localStorage["cadastro-senha-definida"]` (email normalizado). É a única escrita da marca; gravar o rascunho nunca a cria.
  3. **Por defeito, nega:** qualquer sessão em onboarding sem a marca deste dispositivo (link do email, outro dispositivo, login a meio, armazenamento bloqueado, separador antigo) abre no ecrã da senha. O `user_metadata` não serve de prova (o cliente pode escrevê-lo).
  4. Se gravar a senha falhar depois de o código ser gasto, a pessoa fica no ecrã, com "Guardar senha" (sem pedir código novo) e "Sair e recomeçar" (`signOut`, apaga rascunho e marca).
  5. A marca sai ao concluir ou ao sair e recomeçar.
- **Provado contra o Supabase real** (BD de teste do academia-app, e2e, sem enviar email): `updateUser` logo depois do `verifyOtp` funciona; depois disso a senha antiga dá `invalid_credentials`, a sessão do "atacante" deixa de renovar e a da vítima continua válida.
- **Custo aceite:** quem continua o registo noutro dispositivo vê uma vez o ecrã da senha (pode escrever a mesma).

## 5. Diferenças no academia-app

| Tema | Famalicão | academia-app |
|------|-----------|--------------|
| Academia | fixa | `?academia=<slug>`; `academia_slug` no `signUp`; com sessão a meio do registo, manda sempre a academia da sessão (`page.tsx`), não o `?academia=` |
| Sessão a meio | `user_metadata.onboarding` | `registoPorConcluir(user)` (`src/lib/pendente.ts`) |
| Estado do email | `estadoEmail` na action | `estadoEmail(email, slug)` em `src/lib/academia.ts`: lê todas as páginas de `listUsers`; **falha fechado** (`"erro"` → não faz `signUp` nem reenvio); conta por confirmar de outra academia → `"outra_academia"` (erro, sem reenvio) |
| Idade | relógio do dispositivo | dia da academia (`hojeNoFuso`) |
| Faixas e graus | constantes | configuração da academia (`useFaixas`, `faixasDaCategoria`, `grausMaximos`); `faixaEfectiva` resolve "Estou a começar" |
| Categoria do filho | Adulto / Infantil, pela idade | Adulto / Infantil, pela idade. O staff pode depois escolher Adulto e Infantil na ficha |
| NIF | Obrigatório, com dígito de controlo português | Obrigatório, com dígito de controlo português quando o idioma é `pt-PT` |
| Marca e contrato | Gracie Barra, PDF fixo | `useMarca`, `LogoAcademia`; PDF de `academias.contrato_pdf_url` (sem PDF, texto sem link) |
| Pronto | → `/perfil` | `refreshSession`; com `cadastro_aprovacao` → `/aguardando`, senão `/perfil` |
| Sem academia | — | não chama `signUp` nem reenvio: "Pede o link de inscrição à tua academia." |

## 6. Onde estamos (2026-12-04)

| | Famalicão (`renannsanches/gracie-barra-app`) | academia-app (`renannsanches/academia-app`) |
|---|---|---|
| Ramo | `feat/cadastro-wizard` (worktree `.claude/worktrees/cadastro-wizard`) | `feat/cadastro-wizard` (worktree `.claude/worktrees/cadastro-wizard`) |
| Base | `df9cbc3` (`master` de produção, #82) | `ad38d22` (`origin/master`, #20) |
| Revisão de 04/12, por ordem (senha, faixa, NIF, idade) | `29ad91f`, `3a42fb1`, `6dc56c6`, `93082d3` | `8f14858`, `807a313`, `31948d0`, `8e72abd` |
| No GitHub | PR #83 aberto, com HEAD `0cbc715` (**versão vulnerável**, secção 4). Os 3 commits da correção (`0aecbdd`, `5ada238`, `b3b3957`) **ainda não têm push** | Sem push, sem PR |
| vitest | 219/219 | 454/454 |
| tsc / lint | ok / 0 erros, 31 avisos | ok / 0 erros, 24 avisos |
| E2E do cadastro | **não corrido** (Famalicão não tem BD de teste, ver secção 8) | 14/14 em 04/12 no Supabase de teste. Zero contas `e2e-cadastro-*` no Auth |
| Browser | percurso do Task 4 feito antes da correção da senha | página abre em 375×812; registo real a ser testado pelo dono |

Na corrida completa de 03/12, 42 testes passaram, três excederam o limite de tempo, cinco foram bloqueados pelo grupo em série de Configurações e um foi saltado por falta da referência de graduação. A repetição de Pendentes, Plataforma e Configurações passou 10 de 11.

Em 04/12, a Plataforma correu isolada no servidor local aquecido. Passaram 2 de 3 testes. No teste de criação de academia, o trace mostra que o clique chegou cerca de 200 ms antes de terminar o carregamento de `main-app.js`. O formulário fez um GET nativo sem chamar a ação de criação. O campo «Link de definir senha» não apareceu.

**Não fazer merge do PR #83** antes de o push da correção chegar ao PR.

Supabase de teste do academia-app (`luakxrtecetdkccoctzm`): o dono configurou em 2026-12-03 SMTP próprio (Gmail), o modelo "Confirm signup" com `{{ .Token }}` sem link, e "Email OTP Length" = 6. Antes disso o email trazia um link e o código tinha 8 dígitos. **Não verificado por um agente.** A configuração da produção de Famalicão também não foi verificada (o formulário antigo já usava código de 6 dígitos).

## 7. Próximos passos, por ordem

| # | O quê | Quem |
|---|-------|------|
| 1 | ✅ 2026-12-04: revisão da correcção da senha e dos ajustes do Codex. Achado (voltar durante a verificação saltava a senha) corrigido em `29ad91f` / `8f14858` e revisto; vitest, tsc e lint verdes nos dois | Claude |
| 2 | Push de `feat/cadastro-wizard` para o PR #83 | Agente, **só com OK do dono** |
| 3 | academia-app: o dono faz um registo real em `http://localhost:3000/cadastro?academia=demo`; percurso dos 3 tipos em 375×812 (ver o plano de Famalicão, "Verificação") | Dono + Claude |
| 4 | academia-app: juntar `7d9f9be` com `7546ad2` (não compila sozinho) ou fazer squash no merge; push e PR para `master` | Agente, **só com OK do dono** |
| 5 | Famalicão, depois do merge e do deploy: um registo real em produção para confirmar o Concluir; apagar essa conta só com backup verificado e confirmação do dono | Dono + agente |
| 5b | Rever os ajustes de campos obrigatórios, categoria pela idade e navegação entre filhos em commits locais. Plano: `docs/superpowers/plans/2026-12-03-cadastro-filhos-obrigatorios.md` | Claude revê após o porte |
| 6 | Famalicão: tirar dev, E2E e Previews da Vercel da BD do academia-app e dar a Famalicão uma BD de teste própria (opções e custos; nada na Vercel ou no Supabase sem OK) | Claude planeia |

## 8. Pendentes conhecidos

Decisões do dono:
- **academia-app, `outra_academia`:** um email começado e não confirmado numa academia não se consegue registar noutra (o formulário antigo também bloqueava). Desbloquear implica apagar a conta por confirmar no servidor: precisa de decisão e da regra do backup.

Débitos técnicos (não bloqueiam):
- `concluirCadastro` não verifica no servidor que a senha foi definida nem que o utilizador está em onboarding. A regra da secção 4 vive no cliente.
- Famalicão: uma conta criada sem `onboarding` no `user_metadata` sai do wizard pelo middleware se a gravação da senha falhar e a pessoa recarregar (Minor; o academia-app usa `registoPorConcluir`).
- `estadoEmail` é uma server action sem sessão: revela se um email existe e se está confirmado. Precisa de limite de pedidos.
- academia-app: `src/lib/academia.ts` importa de `src/app/cadastro/wizard.ts` (dependência na direcção errada); `estadoEmail` lê todos os utilizadores do Auth por páginas (trocar por uma função SQL por email quando crescer).
- Rascunho sem prazo: os dados pessoais ficam no dispositivo até concluir.
- Famalicão: `e2e/global-setup.ts` só recusa a produção; não confirma que a BD é de Famalicão.
- academia-app: telemóvel com país PT por defeito em vez da região da academia; Pronto com aprovação (`/aguardando`) não corrido em e2e (a Demo tem aprovação desligada).
- `CadastroForm.tsx` com ~390 linhas, acima do alvo de 350 (aceite: legibilidade primeiro).

## 9. Como verificar

```bash
npm test                 # vitest
npx tsc --noEmit
npm run lint             # 0 erros
npm run build            # Famalicão sem .env.local: passar as NEXT_PUBLIC_* públicas e chaves VAPID descartáveis na linha de comando
npx playwright test e2e/cadastro.spec.ts   # só academia-app; com o hook RTK usar `rtk proxy npx playwright …`
```

- **Famalicão: não correr `npm run dev` nem E2E** com um `.env.local` que aponte para `luakxrtecetdkccoctzm` (é a BD de outro produto) e nunca para a produção (`fjqiyilzxxyoyposqsfz`).
- academia-app: o `.env.local` do worktree aponta para `luakxrtecetdkccoctzm` (certo). Os testes só criam e apagam os seus utilizadores `e2e-cadastro-*`; confirmar no fim que não ficou nenhum.
- Pré-visualização: config `academia-wizard` em `Gracie Barra App/.claude/launch.json` (não versionado) arranca o worktree do academia-app na porta 3000.

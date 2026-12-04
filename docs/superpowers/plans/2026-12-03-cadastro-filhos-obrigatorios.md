# Plano — cadastro: campos obrigatórios, categoria pela idade e navegação entre filhos

**Para:** Codex (executa). **Revisão:** Claude. **Data:** 2026-12-03.
Pedido do dono, depois de testar o wizard em `localhost:3000/cadastro?academia=demo`. Contexto do wizard: `docs/superpowers/handoff/2026-12-03-cadastro-wizard.md` (ler primeiro).

Aplica-se **aos dois repos**, no ramo já existente `feat/cadastro-wizard` (worktree `.claude/worktrees/cadastro-wizard` de cada um). O código dos dois é quase igual; as diferenças estão na secção "Diferenças por repo". Fazer primeiro no academia-app (tem BD de teste e e2e), depois portar para Famalicão.

## 0. Regras para esta execução
- Não fazer push, PR nem merge. Commits locais pequenos, um por tarefa, mensagem terminada em `Co-Authored-By: …` do agente.
- TDD: o teste da regra pura primeiro (vitest, imports relativos), depois o código.
- Antes de cada commit: `npm test`, `npx tsc --noEmit`, `npm run lint` (0 erros).
- **Famalicão:** não correr `npm run dev` nem e2e (não há BD de teste; `luakxrtecetdkccoctzm` é de outro produto). **academia-app:** e2e só contra `luakxrtecetdkccoctzm` (confirmar o URL no `.env.local`), só com utilizadores descartáveis `e2e-cadastro-*`, e confirmar no fim que não ficou nenhum.
- Não tocar em `definirSenha`, na marca da senha nem no fluxo do Código (secção 4 do handoff).
- Ponto de dúvida (plano errado, regra ambígua) → parar e escrever a dúvida no relatório, não inventar.

## 1. O que o dono pediu e o que se decidiu

| # | Pedido | Decisão |
|---|--------|---------|
| 1 | "Dados do responsável": todos os campos obrigatórios | Nome, telemóvel e NIF obrigatórios no ecrã Dados, **em todos os tipos** ("Os teus dados" também; a data de nascimento de quem treina já era). Ver "Suposições" |
| 2 | "Dados do N.º filho": nome, data de nascimento e NIF obrigatórios | NIF do filho passa a obrigatório (nome e data já eram) |
| 3 | A categoria do filho sai da idade, mas pode ser mudada à mão | **Categoria só de leitura, sempre pela idade.** Melhor UX do que deixar escolher e depois recusar: não se mostra uma escolha que não se pode fazer. Texto em vez dos botões. O servidor também a recalcula |
| 4 | "+ Adicionar outro filho" está por baixo do Continuar | Passa para cima do Continuar |
| 5 | Voltar do 2.º para o 1.º filho e carregar em "Adicionar" cria o 3.º com o 2.º vazio | "Adicionar outro filho" só fica activo quando **todos** os filhos estão preenchidos; desactivado, diz qual falta. Continuar no 1.º leva ao 2.º (já é assim). Defesa extra no orquestrador |
| 6 | "Remover este filho" tem de estar mais acima | Passa para o topo do ecrã, logo a seguir ao título, antes dos campos |

## 2. Tarefas

### Tarefa 1 — Regras puras (`src/lib/nif.ts`, `src/app/cadastro/wizard.ts`)
1. `src/lib/nif.ts` + `nif.test.ts`: `nifValido(nif: string): boolean` para o NIF português: tira espaços, 9 dígitos, dígito de controlo (pesos 9..2 nos 8 primeiros; `r = soma % 11`; controlo = `r < 2 ? 0 : 11 - r`). Testes: `123456789` válido, `123456780` inválido, `12345678` inválido, `" 123 456 789 "` válido, letras inválido.
2. `errosPasso("dados", …)`, todos os tipos:
   - `telefone` vazio → "Indica o telemóvel."; preenchido mas inválido (usar `telefoneParaE164` de `src/lib/phone.ts`, que devolve `undefined` para números inválidos) → "Telemóvel inválido.".
   - `nif` vazio → "Indica o NIF."; inválido → "NIF inválido. Confirma os 9 dígitos." (academia-app: ver "Diferenças por repo").
3. `errosPasso("filho-N", …)`: as mesmas duas regras de NIF para `f.nif`.
4. `categoriaDoFilho(f, hoje)`: devolve o filho com `categoria = categoriaPorIdade(f.dataNasc, hoje)` quando a data é válida; se a categoria mudou, `faixa = ""` (Famalicão: a faixa por defeito da categoria) e `graus = 0`. Sem data válida, devolve o filho como está.
5. `filhoPorPreencher(e, hoje): number | null`: índice do primeiro filho com erros em `errosPasso("filho-i")`, ou `null`. "Adicionar outro filho" fica activo só com `null`.
6. Actualizar os testes existentes que usam NIFs inválidos (`"123"`) ou telemóvel vazio onde esperam sucesso (`wizard.test.ts`, `rascunho.test.ts`). `passosPorPreencher` passa a apanhar os novos erros sozinho (o Rever mostra "Falta preencher"): acrescentar um teste disso.

### Tarefa 2 — Ecrã Dados (`passos/Dados.tsx`)
- Mostrar os erros de telemóvel e NIF inline (`Field erro={t.erro(...)}`, `aria-invalid`, `aria-describedby`, marcar como tocado no blur), igual ao nome.
- O botão Continuar já fica desactivado com erros; não mudar isso.

### Tarefa 3 — Ecrã Filho (`passos/Filho.tsx`) e orquestrador
1. **Remover** o `CategoriaPicker`, o estado `categoriaManual` e `mudarCategoria`. Ao mudar a data, aplicar `categoriaDoFilho`.
2. No lugar do picker, uma linha só de leitura (não é botão; texto ≥ 12px, cores de token):
   - sem data válida: "Categoria: definida pela data de nascimento";
   - com data: "Categoria: Infantil (menos de 16 anos)" ou "Categoria: Adulto (16 anos ou mais)".
3. "Remover este filho" (só do 2.º em diante, com a confirmação que já existe): passa para logo abaixo do `CabecalhoPasso`, antes do campo Nome, alinhado à direita, estilo link destrutivo, alvo ≥ 44px.
4. Fundo do ecrã, por esta ordem: "+ Adicionar outro filho" (o botão tracejado de hoje) → espaço → Continuar.
5. "+ Adicionar outro filho": `disabled` quando `filhoPorPreencher(...) !== null`. Se o que falta é **outro** filho (não o do ecrã), mostrar por baixo do botão, com `aria-live="polite"`: "Preenche os dados do N.º filho antes de adicionar outro." Se é o do ecrã, sem texto (os erros dos campos já dizem o quê).
6. `CadastroForm.tsx`, `onAdicionar`: se `filhoPorPreencher` não for `null`, ir para esse filho (`irPara`) em vez de acrescentar. Só acrescenta quando todos estão preenchidos.
7. Ao arrancar (onde já se faz `comFilho(...)` sobre o rascunho), aplicar `categoriaDoFilho` a cada filho: rascunhos antigos podem ter uma categoria escolhida à mão.
8. Rever: a linha "Categoria" mostra a categoria do estado (já recalculada); sem mudanças de layout.

### Tarefa 4 — Servidor (`src/app/cadastro/cadastro-actions.ts`, `concluirCadastro`)
A regra do cliente não basta (fronteira de confiança). Antes de gravar seja o que for:
- Recusar com erro claro: telemóvel vazio ou inválido; NIF do titular vazio ou inválido; NIF de algum dependente vazio ou inválido.
- **Ignorar a categoria enviada para cada dependente** e recalculá-la pela data de nascimento (`categoriaPorIdade`; academia-app: no dia da academia). Fazer isto antes de `validarSelecaoFaixa` (academia-app), para a faixa ser validada contra a categoria certa.
- Manter a assinatura de `concluirCadastro`. Se der para extrair a validação para uma função pura testável (ex.: `errosPedidoCadastro(params, hoje)` em `wizard.ts`), fazê-lo e testar.

### Tarefa 5 — E2E e documentação
- `e2e/cadastro.spec.ts` (nos dois repos): preencher o NIF do filho (`123456789` é válido) e confirmar que o telemóvel e o NIF do responsável continuam preenchidos.
- Novo teste e2e (academia-app, correr; Famalicão, só escrever): 1.º filho preenchido → "+ Adicionar outro filho" → ecrã do 2.º → voltar → no 1.º, "Adicionar" desactivado com "Preenche os dados do 2.º filho antes de adicionar outro." → Continuar leva ao 2.º → preencher → "Adicionar" activo. Verificar também que não há botões de categoria e que a linha de categoria muda ao escrever uma data de 10 anos e depois de 20 anos.
- Correr `rtk proxy npx playwright test e2e/cadastro.spec.ts` no academia-app; depois a suite toda (referência no ramo: 47 ok, 1 saltado).
- Docs: `CLAUDE.md` §6.5 (campos obrigatórios, categoria só de leitura, ordem dos botões), `docs/CHANGELOG.md` (entrada no topo, ramo sem merge), `docs/superpowers/specs/2026-12-02-cadastro-wizard-design.md` (a categoria deixou de ser "editável") e o handoff (secções 2, 6 e 7).

## 3. Diferenças por repo
| | academia-app | Famalicão |
|---|---|---|
| Categorias | `CategoriaPicker` com Adulto / Infantil / Adulto e Infantil. Com a categoria pela idade, "Adulto e Infantil" deixa de se escolher no registo; o staff muda-a na ficha do aluno | Adulto / Infantil |
| Faixa ao mudar de categoria | `faixa = ""` e `faixaEfectiva` resolve a 1.ª da categoria | a faixa por defeito da categoria (ver como o `Filho.tsx` de Famalicão a define hoje) |
| "Hoje" | `hoje` no fuso da academia (`hojeNoFuso`), já passado aos passos | relógio do dispositivo; servidor em Lisboa |
| NIF | Validar o dígito de controlo português só quando a região da academia tem `idioma === "pt-PT"`; senão só obrigatório. Deixar o comentário `shortcut: só o NIF português tem verificação; acrescentar CPF quando houver academias no Brasil` | Sempre NIF português |
| E2E | correr | escrever, **não correr** |

## 4. Suposições (o dono pode vetar na revisão)
- "Todos os campos obrigatórios" vale para o ecrã Dados de todos os tipos, não só do responsável.
- O contacto de emergência (ecrã do contrato) continua opcional: não foi pedido.
- Filhos sem NIF deixam de se poder inscrever pelo registo; o staff pode criá-los no painel.

## 5. Critérios de aceitação
1. No ecrã Dados não se avança sem nome, telemóvel válido e NIF válido; cada campo diz o que falta.
2. No ecrã de cada filho não se avança sem nome, data e NIF válidos.
3. Não há forma de escolher a categoria do filho; ela segue a data, e o servidor ignora uma categoria enviada à mão.
4. "+ Adicionar outro filho" aparece acima do Continuar; "Remover este filho" aparece no topo.
5. Com um filho por preencher, não se cria outro: o botão está desactivado e diz qual falta; Continuar leva até ele.
6. Rascunhos antigos (categoria à mão, NIF vazio) abrem sem erro e o Rever mostra "Falta preencher".
7. `npm test`, `tsc`, `lint` verdes nos dois repos; e2e do cadastro verde no academia-app.

## 6. Relatório no fim (por repo)
Commits; números reais dos checks; como cada critério foi cumprido (`ficheiro:linha`); decisões tomadas; o que não foi verificado. Claude revê antes de qualquer push.

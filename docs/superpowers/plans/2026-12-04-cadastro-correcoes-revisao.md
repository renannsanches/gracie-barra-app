# Plano — correcções da revisão de 2026-12-04 (cadastro em wizard)

**Para:** Codex (executa). **Revisão:** Claude. Ramo `feat/cadastro-wizard` nos dois repos, worktree `.claude/worktrees/cadastro-wizard`. Regras da secção 0 de `2026-12-03-cadastro-filhos-obrigatorios.md` (sem push, TDD, checks antes de cada commit, Famalicão sem dev nem e2e). Fazer no academia-app e em Famalicão.

## 1. Importante — voltar durante a verificação do código salta a senha
- **Onde:** `src/app/cadastro/CadastroForm.tsx`, `handleVerificar`.
- **Problema:** enquanto o `verifyOtp` corre, `temSessao` é `false`; o voltar do browser passa, e o `popstate` põe `aguardaCodigo = false`. Com o código aceite, `setTemSessao(true)` não repõe `aguardaCodigo`. Se `definirSenha` falhar a seguir, a pessoa tem sessão sem o ecrã da senha forçado: Quem → Continuar salta para Dados e pode concluir com a senha do 1.º `signUp` (que pode ser de outra pessoa).
- **Correcção:** depois de `verificarCodigo` correr bem, `setAguardaCodigo(true)` ao lado de `setTemSessao(true)` (e garantir que o ecrã mostrado volta a ser o Código: o `switch` já força "codigo" com `temSessao && aguardaCodigo`).
- **Teste:** se houver forma de testar sem browser (extrair a decisão para uma função pura), fazê-lo; senão um teste e2e no academia-app: carregar em voltar durante a verificação não pode deixar sair do ecrã da senha quando `definirSenha` falha (simular a falha com `page.route` sobre o pedido `PUT …/auth/v1/user`).

## 2. Minor — faixa que não pertence à categoria recalculada no servidor
- **Onde:** `prepararPedidoCadastro` em `src/app/cadastro/wizard.ts`.
- **Correcção:** quando a categoria recalculada for diferente da enviada, repor faixa e graus como em `categoriaDoFilho` (Famalicão: `"branca"`, 0; academia-app: `""`/null conforme o que `validarSelecaoFaixa` aceita para "Estou a começar", 0). Teste vitest.

## 3. Minor — NIF gravado com espaços
- **Onde:** `paraConcluir` (cliente) e `prepararPedidoCadastro` (servidor).
- **Correcção:** gravar o NIF só com dígitos (`replace(/\s/g, "")`). Teste vitest.

## 4. Minor (só academia-app) — filho faz 16 anos com o formulário aberto
- **Onde:** `handleConcluir` em `CadastroForm.tsx`.
- **Correcção:** aplicar `categoriaDoFilho(f, hoje)` a cada filho antes de `paraConcluir`, para a categoria enviada bater com a que o servidor calcula. Aplicar também em Famalicão (o mesmo código, inofensivo).

## 5. Fecho
- `npm test`, `npx tsc --noEmit`, `npm run lint` nos dois; no academia-app `rtk proxy npx playwright test e2e/cadastro.spec.ts` (confirmar `.env.local` = `luakxrtecetdkccoctzm`; zero contas `e2e-cadastro-*` no fim).
- academia-app: repetir sozinho, com o servidor já aquecido, `e2e/plataforma*.spec.ts` (o "criar academia" falhou na suite completa; a revisão acha que é ambiente — campos preenchidos antes da hidratação). Se falhar outra vez, abrir o `trace.zip` e reportar a causa sem corrigir nada fora do cadastro.
- Actualizar o handoff (secção 6: commits e números) e o CHANGELOG.
- Relatório: commits, números reais, como cada ponto foi resolvido (`ficheiro:linha`), o que não foi verificado.

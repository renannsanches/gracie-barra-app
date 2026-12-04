# AGENTS.md — App GB Famalicão (`renannsanches/gracie-barra-app`)

Instruções para agentes (Codex e outros). O `CLAUDE.md` é a fonte de verdade do produto; este ficheiro diz **por onde começar**, **o que nunca fazer**, **como dividimos o trabalho** e **qual é o próximo passo**.

## 1. Ler primeiro (por esta ordem)
1. `CLAUDE.md` — §2 comandos e deploy, §4 variáveis e projectos Supabase, §6 arquitectura, §11 convenções, §12 regras aprendidas, §13 débitos.
2. `docs/superpowers/handoff/` — estado do trabalho em curso (hoje: `2026-12-03-cadastro-wizard.md`).
3. `docs/CHANGELOG.md` — como chegámos aqui, PR a PR.
4. O spec e o plano do item em curso, em `docs/superpowers/specs/` e `docs/superpowers/plans/`.

## 2. Regras que não se discutem
- **Isto é produção, com alunos reais.** Supabase `fjqiyilzxxyoyposqsfz`, Vercel `gracie-barra-app`. Nada de migrations, scripts, apagar dados ou deploys sem OK do dono caso a caso.
- **Nada se apaga em produção sem backup verificado e confirmação do dono no momento** (linhas, ficheiros do Storage, contas do Auth).
- **Famalicão não tem BD de teste.** O projecto `luakxrtecetdkccoctzm` é a BD do academia-app (outro produto) desde 2026-11-13. Não correr `npm run dev` nem E2E contra ele nem contra a produção.
- Publicar só em `renannsanches/gracie-barra-app`, ramo `master`, por ramo `feat/…`/`fix/…`/`docs/…` + PR. Nunca fazer push para `gb-famalicao/gb-famalicao-app`. **Push, PR e merge só com OK do dono.**
- Nunca imprimir nem commitar segredos ou `.env*`.
- Cada PR actualiza `CLAUDE.md` (se mudou algo que ele descreve) e `docs/CHANGELOG.md`.
- O roadmap comercial (multi-academia, cobrança, etc.) **não** se faz aqui: faz-se no repo `renannsanches/academia-app`. Aqui só correcções e melhorias pedidas pelo dono.
- Sem `oklch()`, `Object.hasOwn`, `structuredClone` ou `.at()` no cliente: o tablet da recepção é Safari 15.
- Interface em português europeu.

## 3. Como dividimos o trabalho
**Claude planeia → Codex executa → Claude revê.**

| Papel | Faz | Entrega |
|-------|-----|---------|
| Claude | Desenho (spec) e plano em tarefas pequenas, com teste primeiro | `docs/superpowers/specs/AAAA-MM-DD-<item>-design.md`, `docs/superpowers/plans/AAAA-MM-DD-<item>.md` |
| Codex | Executa o plano tarefa a tarefa, no ramo do item: TDD (vitest para regras puras, Playwright para fluxos), commits pequenos, `npm test` + `npx tsc --noEmit` + `npm run lint` antes de cada commit. Não faz push nem merge. Se o plano estiver errado ou ambíguo, pára e escreve a dúvida em vez de inventar | Commits locais + um relatório: o que fez, checks com números reais, decisões tomadas, o que não verificou |
| Claude | Revê o diff contra o spec (correcção, segurança, dados), pede correcções, actualiza o ficheiro de handoff | Achados, depois "pronto para push" |

O estado entre sessões fica em `docs/superpowers/handoff/AAAA-MM-DD-<item>.md`: quem pega no trabalho lê esse ficheiro primeiro e actualiza-o ao parar.

## 4. Armadilhas deste ambiente
- **Hook RTK:** `git log` esconde merges e `grep` varre `.claude/worktrees/`. Usar `rtk proxy git log …` / `rtk proxy grep …`.
- **vitest não tem alias `@`:** ficheiros importados por `*.test.ts` usam imports relativos.
- **Build sem `.env.local`:** passar na linha de comando as `NEXT_PUBLIC_*` públicas (§4 do `CLAUDE.md`) e chaves VAPID descartáveis.
- **Produção pode correr ramos não mergeados:** antes de mergear, comparar o SHA do último deploy `production` na Vercel com `master`.
- Worktrees em `.claude/worktrees/<ramo>`; não mexer no checkout principal se outro trabalho estiver lá.

## 5. Estado e próximo passo (2026-12-03)
- `master` de produção: `df9cbc3` (#82).
- **Em curso: cadastro em wizard (PR #83).** Ver `docs/superpowers/handoff/2026-12-03-cadastro-wizard.md`. O PR no GitHub ainda tem a versão com a falha de segurança da senha; a correção está só local (`0aecbdd`, `5ada238`, `b3b3957`). **Não fazer merge.** Próximo: revisão da correção → push com OK do dono.
- A seguir: BD de teste própria para Famalicão (secção 7 do handoff).

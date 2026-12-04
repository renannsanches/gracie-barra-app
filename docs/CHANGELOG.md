# CHANGELOG — Gracie Barra Famalicão App

Histórico das alterações em produção (`renannsanches/gracie-barra-app`, ramo `master`), do mais recente para o mais antigo. O estado **actual** do produto está em [`CLAUDE.md`](../CLAUDE.md); este ficheiro conta **como lá chegámos**.

**Como manter:** cada PR que muda comportamento, dados ou infra acrescenta aqui uma entrada no topo (data de merge, `#PR`, o que mudou para o utilizador, migração de BD se houver) e actualiza o `CLAUDE.md` se algo descrito lá mudou.

**Notas de leitura**
- Datas = dia do merge em `master`. Os números `#N` são PRs do repo de produção, excepto onde se diz "repo `gb-famalicao`" (esse repo tem numeração própria).
- A história git de produção começa em **2026-05-08** ("Initial commit"), mas as migrations vão de **2026-04-24** e as Fases 1–14 do `CLAUDE.md` (auth, QR, perfil, admin, financeiro, turmas, graduações, dashboard, avisos, galeria, dependentes, PWA) já existiam. Não há registo PR a PR dessas fases.
- Alguns commits entraram em `master` directamente, sem PR (marcados "sem PR").
- Até 2026-11-12 a BD de produção **não** era reproduzível a partir das migrations do repo; desde o T1 é, pela baseline (ver `CLAUDE.md` §7, "Migrations: baseline de produção"). Nas entradas anteriores, a coluna "Migração" indica o ficheiro incluído no PR (hoje em `supabase/migrations_arquivo/`), não que tenha sido aplicado por ele.

---

## Dezembro 2026

### 2026-12-04 (ramo local `feat/cadastro-wizard`)
- **Correções da revisão do cadastro.** Confirmar o código repõe o passo da senha mesmo se a pessoa voltar durante o pedido. O servidor repõe faixa e graus quando corrige a categoria do filho. O titular e os dependentes ficam com o NIF sem espaços. A categoria dos filhos é recalculada com o dia da submissão.

### 2026-12-03 (ajustes no ramo `feat/cadastro-wizard`, ainda sem merge)
- **Cadastro.** Telemóvel e NIF do titular e NIF dos filhos passam a obrigatórios, com verificação do dígito de controlo português. A categoria do filho segue a idade no ecrã e no servidor. Remover fica no topo e Adicionar acima de Continuar. Enquanto houver um filho por preencher, Adicionar fica desactivado. Rascunhos antigos retomam com a categoria corrigida e assinalam campos em falta no resumo.

### 2026-12-03
- **Docs para agentes (no ramo do #83).** Novo `AGENTS.md` (o que ler, regras, ciclo "Claude planeia → Codex executa → Claude revê", estado) e `docs/superpowers/handoff/2026-12-03-cadastro-wizard.md` (porquê, o que, como e onde está o cadastro em wizard, igual no academia-app). `CLAUDE.md`: cabeçalho com `master` = `df9cbc3` (#82), Famalicão sem BD de teste (o `luakxr…` é do academia-app; Previews da Vercel ainda apontam para lá), roadmap comercial feito no repo `academia-app`, lista de PRs abertos de 2026-12-03.

### 2026-12-02
- **#83 — Cadastro em wizard (ramo `feat/cadastro-wizard`).** Correcção de segurança da revisão: com um email por confirmar, a senha do 1.º `signUp` (que podia ser de outra pessoa) deixava de ficar na conta — depois do código, a senha escrita agora é posta na conta (`updateUser`) e as outras sessões fecham, antes de qualquer ecrã de dados; recarregar no Código pede a senha outra vez. Qualquer sessão em onboarding sem a marca da senha deste dispositivo (link do email, outro dispositivo, login a meio, armazenamento bloqueado) abre primeiro na senha; "Sair e recomeçar" para quem ficar preso. O `/cadastro` passa a ser um ecrã por assunto: Boas-vindas → **Quem vai treinar?** (Eu / O meu filho ou filha / Eu e o meu filho) → Conta → Código → Dados → Faixa (só quem treina) → um ecrã por filho (adicionar e remover) → Emergência e contrato → Rever ("Está tudo certo?", com Editar por bloco) → Pronto. Quem treina escolhe-se antes da conta, para só se pedirem os dados de quem treina; o tipo vai para `user_metadata.tipo_cadastro` no `signUp`. Rascunho no `localStorage["cadastro-rascunho"]` sem a password: recarregar ou voltar no mesmo dispositivo retoma o ecrã (antes da conta e no código sem sessão; depois do código, com a sessão iniciada). Email já começado e por confirmar → código novo em vez de erro; email confirmado → "já tem conta" com link para o login. Data de nascimento obrigatória para quem treina, menor de 17 anos que escolheu "Eu" passa para inscrição de filho num toque, faixa branca por defeito, categoria do filho pela idade. `CadastroForm.tsx` desce de ~2020 para ~350 linhas: ecrãs em `src/app/cadastro/passos/`, lógica pura em `wizard.ts` e `rascunho.ts` (testadas com vitest), URL do contrato em `src/lib/contrato.ts`. `e2e/cadastro.spec.ts`: redirect para "Quem vai treinar?", responsável inscreve um filho até "Tudo pronto" (só com `E2E_CONCLUIR=1`: não há BD de teste com o schema de Famalicão, o Concluir valida-se à mão depois do deploy) e recarregar no ecrã do filho retoma-o; utilizadores descartáveis apagados no fim com dependentes, mensalidades e `aluno_modalidades`. `concluirCadastro` sem alterações; `verificarEmailExistente` deu lugar a `estadoEmail` (confirmado / por confirmar / livre). Sem migração. Spec e plano em `docs/superpowers/`.

## Novembro 2026

### 2026-11-13
- **Limpeza em produção: 13 perfis órfãos do E2E antigo.** Apagados de `public.profiles` os 13 perfis `e2e-cadastro-…@graciebarrafamalicao.app` sem conta no Auth (criados entre 2026-09-30 e 2026-10-28; sem dados reais: 0 mensalidades, 0 presenças, 0 graduações) e, em cascata, 2 linhas de `aluno_modalidades`. Backup antes de apagar, verificado: tabelas `supabase_migrations.profiles_backup_20261113` (13) e `supabase_migrations.aluno_modalidades_backup_20261113` (2), md5 igual à origem, mais export em `supabase/backups/profiles_e2e_orfaos_2026-11-13.json` (13/13 iguais ao backup). Confirmação do dono no momento; o `delete` abortava se não fossem exactamente 13. Resultado: perfis 233 → 220, órfãos com login 13 → 0, Auth inalterado (140). Faltam os utilizadores de teste `test-aluno@…` e `test-admin@…`. Sem código nem migração.
- **T2: ambiente de teste separado.** Dev local, E2E e previews da Vercel passam a usar o projecto `gracie-barra-staging`: `.env.local` só com chaves do staging (sem `GMAIL_*`), ambiente Preview da Vercel com as 3 chaves do Supabase do staging (os previews deixam de dar 500). Novo `src/lib/ambiente.ts` (testado): `e2e/global-setup.ts` recusa correr com o URL de produção antes de qualquer escrita; `next.config.ts` tira o host do Supabase (imagens e service worker) do env em vez de o ter escrito à mão. Novo `supabase/seed-staging.sql`: 13 pessoas fictícias, 3 turmas, mensalidades de 3 meses e presenças de 13 semanas, idempotente e com guarda (só corre com o segredo `ambiente = staging` no Vault). `cadastro.spec.ts` passa a apagar o perfil do utilizador descartável — os 13 "perfis com login sem conta" da produção eram restos deste spec (ficam para limpar com backup). E2E no staging: **19/21** (as 2 falhas antigas de `financeiro.spec.ts`); produção sem alterações (140 utilizadores, 233 perfis antes e depois). Sem migração. Spec e plano em `docs/superpowers/`.

### 2026-11-12
- **T1: baseline de migrations fiel à produção.** `supabase/migrations/` passa a ter só `20261112180000_baseline_producao.sql` (`pg_dump --schema-only` de produção + trigger em `auth.users`, buckets `avatars`/`galeria`/`Contrato`/`feed`, policies de `storage.objects` e os `REVOKE` que a produção tem). As 61 migrations antigas foram para `supabase/migrations_arquivo/`. Novo `supabase/verificar-schema.sql` (impressão digital do schema em 11 tipos de objecto). Novo projecto Supabase `gracie-barra-staging` (grátis, eu-west-2) criado só com a baseline: **11/11 igual a produção**, advisors de segurança iguais. A 1.ª comparação apanhou que o staging ficava mais permissivo (o `pg_dump` não escreve `REVOKE` em relação aos privilégios por defeito do Supabase) — corrigido. Produção: o histórico `supabase_migrations.schema_migrations` passou de 61 linhas para só a baseline, com backup em `supabase_migrations.schema_migrations_backup_20261112` (61 linhas, md5 conferido; não apagar) e manifesto JSON no repo. Schema, dados e app de produção sem alterações. Nova regra em `CLAUDE.md` §11: nada se apaga em produção sem backup verificado e confirmação do dono. Spec e plano em `docs/superpowers/`.
- **Docs: roadmap comercial (tornar o app vendável).** Novo `docs/roadmap-saas.md` (Fase 0 gate — concluída, confirmado pelo dono; Fase 1 com 7 bloqueadores; Fase 2 com 8 itens de paridade; Fase 3 de operação; fora do escopo da v1) com coluna de estado por item, e os pré-requisitos técnicos T1 (reconciliar migrations com produção) e T2 (ambiente de teste separado). Novo plano mestre `docs/superpowers/plans/2026-11-12-roadmap-saas-mestre.md`: ciclo de skills por item, divisão em PRs e skills de domínio. `CLAUDE.md`: §13 com os débitos ligados aos itens do roadmap (e duas inconsistências novas: dia de vencimento por defeito e locale da moeda), §14 "Por implementar" passa a ser a lista do roadmap, §15 substitui os Horizontes 2 e 3 pelas fases, §16 passa a ser o inventário do item 1.3. Sem código nem migração.

### 2026-11-03
- **Presença manual por aula.** Na ficha do aluno, "Adicionar presença" abre um diálogo com calendário: escolhe-se o dia e as aulas desse dia em que o aluno treinou (várias por dia, várias datas de uma vez). Cada aula vira uma presença à hora de início da aula (Lisboa), por isso conta no ranking e nas medalhas; aulas que já têm presença (QR ou manual) aparecem como "Já registada" e não se repetem. Duas turmas à mesma hora (ex.: GB1 e Kids às 18:00) contam como uma: escolher uma tira a outra. Dias sem aulas no sistema (antes de maio/2026) aceitam "presença sem aula" (12:00 UTC, como antes). Antes só dava para escolher datas e no máximo uma presença por dia. Novos `src/lib/presenca-manual.ts` (testado), `presencas-actions.ts` e `AdicionarPresencasDialog.tsx`; saíram `adicionarPresenca`/`adicionarPresencas` de `mensalidades-actions.ts`. Sem migração.
- **Nova administração: contacto passa de Simone para Carlos.** O nome "Simone" nas mensagens da app (modal e banner de mensalidade em atraso, avisos de bloqueio no tablet e nas reservas, push de mensalidade, sino) passa a "Carlos", e o WhatsApp da academia muda de `+1 (407) 694-1856` para `+351 922 296 501` (`wa.me/351922296501`) nos 5 sítios. Sem migração de BD; os acessos da Simone mantêm-se por agora. O novo administrador é o perfil `1249eaa6-515f-46ef-b570-5718fcb200cb` (já tinha `perfil = admin`).

### 2026-11-02
- **Recuperar conta apagada do Auth.** O trigger `handle_new_user` passa a usar `ON CONFLICT (id) DO NOTHING`. Assim dá para recriar no Auth (`admin.createUser({ id })`) um utilizador apagado e voltar a ligá-lo ao perfil que ficou em `profiles`. Usado para recuperar `simonefazolato@hotmail.com` (id `466820c7…`, apagado do Auth a 2026-06-02; o perfil, 6 mensalidades e 2 presenças tinham ficado órfãos). A conta foi recriada sem password e com o email confirmado; a password define-se em `/esqueci-senha`. Migração `20261102121551_handle_new_user_on_conflict.sql` (já aplicada em produção). **Nota:** um pedido de reset para um email sem conta responde "ok" e não envia nada (o Supabase faz isto para não revelar que emails existem). Ainda há 13 perfis com login sem utilizador no Auth.

## Outubro 2026

### 2026-10-29
- **#72 — Reset de password à prova de dispositivo e de scanners de email.** `/nova-senha` com `?token_hash=&type=recovery` mostra um botão **Continuar**; só o clique faz o `verifyOtp` (server action `validarLinkRecuperacao`, com `Sentry.captureMessage` do código de erro). `/auth/callback` deixa de gastar o token num GET e reencaminha para essa página; falhas na recuperação vão para `/esqueci-senha?erro=link` em vez de `/login?erro=confirmacao`. Apagada a action morta `enviarResetSenha`. Spec `e2e/reset-senha.spec.ts`. Sem migração. **Configuração no Dashboard do Supabase (feita e testada no mesmo dia):** template "Reset Password" com o link `{{ .SiteURL }}/nova-senha?token_hash={{ .TokenHash }}&type=recovery` e Site URL corrigido de `http://localhost:3000` para o domínio de produção (ver `CLAUDE.md` §12). O PR #44 (só logging) foi fechado como superado.
- **#70 — Faixa de criança em alunos `adulto_infantil`.** `FaixaBJJ` procurava no mapa adulto, que não tem as faixas de criança, e o aluno aparecia sem faixa (ex.: `amarela_preta` no card "Aptos a graduar"). Agora usa o mapa infantil quando a faixa é de criança. Só `src/components/FaixaBJJ.tsx`.
- **#66 — Relatório de alunos.** Nova aba **Alunos** em `/admin/relatorios`: modal com mês, filtro Ativos / Inativos / Ativos e inativos e colunas escolhíveis (Nome fixo; Categoria, Vencimento, Valor, Plano, Alerta) → Excel/PDF, uma linha por aluno, alertas primeiro. Alertas: sem mensalidade, valor ≠ plano, kids (< 16 anos) com valor de adulto, vencimento diferente do habitual. Logo correcta nos PDFs (`public/logo-relatorio.jpg`). Regras em `src/lib/relatorio-alunos.ts` (testadas). *Esteve fora de produção por engano até hoje: o PR ficou sem merge enquanto o modo escuro seguia.*

### 2026-10-28
- **#69 — Modo escuro (PR 3 do feed).** Segue o sistema por defeito; interruptor em Minha conta › Preferências (`localStorage["tema"]`), sem flash no carregamento. Cobre as páginas do aluno, Minha conta e feed; `/admin` e `/tablet` ficam sempre claros. ~260 cores fixas passaram a tokens semânticos (`subtle`, `fg-subtle`, `line-strong`), com guarda em `tema-cores.test.ts`. `TemaScope`, `useTema`, `src/lib/tema.ts`. Sem migração.
- **#68 — Posts automáticos no feed (PR 2).** "X recebeu a faixa Y." ao registar graduação (só faixa nova que sobe, aluno visível no ranking, até 7 dias atrás) e **pódio do mês** (Top 3 Adultos/Kids) por cron `type=feed_podio`, com push. Cartões `PostGraduacao`/`PostPodio`. Migração `20261028120000_feed_dados.sql` (coluna `feed_posts.dados`).

### 2026-10-27
- **#67 — Feed da academia, Início novo e Minha conta (PR 1).** `/perfil` passa a ser o **Início** com pílulas Feed · Ranking · Conquistas · Galeria (`?tab=`); `/conta` é a nova **Minha conta**. Staff publica/edita/apaga (texto + até 10 fotos); aluno/responsável/professor põem gosto e comentam. Push de novo post e de comentário. Tabelas `feed_posts`, `feed_curtidas`, `feed_comentarios` + bucket `feed`. Migrações `20261026120000_feed.sql`, `20261027120000_feed_jpeg.sql`. Spec e planos em `docs/superpowers/`.

### 2026-10-16 — dia de recuperação e fecho de fases
- **#63 — UI: micro-interacções e consistência visual (Fase 15, partes 3–4).** Entrada de conteúdo discreta (`animar-entrada`/`animar-lista`), confirmação de presença com animação e vibração, 0 hex em classes, texto ≥ 12 px, logos em `next/image`. Fecha a Fase 15.
- **#62 — UI: toasts, diálogos e UI optimista (Fase 15, parte 2).** `sonner` para resultados, `ui/dialog` partilhado (center/sheet), `ConfirmDialog` em vez de `window.confirm()` (~37 usos), UI optimista nas listas.
- **#61 — UI: fundações e navegação instantânea (Fase 15, partes 0–1).** Tokens de cor em canais RGB, safe areas, zoom desbloqueado, `prefers-reduced-motion`, `loading.tsx`/skeletons, `BottomNav` e `PageHeader`.
- **#60 — Privacidade (RGPD).** A policy `profiles_select_all` deixava qualquer aluno ler IBAN, NIF, telefone e data de nascimento de todos. Passa a ler só o próprio, os dependentes e (staff) todos; dados de outras pessoas vêm do servidor. Migração `20261016120055_profiles_select_restrito.sql`.
- **#59 — Tablet: QR inválido/expirado/usado deixa de mostrar ecrã verde.** O RPC de produção devolve jsonb `{ sucesso, mensagem, alunos[] }` (diferente do repo); o tablet tratava qualquer resposta como sucesso. `src/app/tablet/resultado-qr.ts`.
- **#58 — Gamificação (Fase 17).** `/ranking` (mês/ano, Adultos/Kids, empates 1,1,3, ocultar-se), `/conquistas` (sequências semanais, medalhas de aulas/sequências/Mês perfeito/Top 3/anos), `NovaConquistaModal`, cron `type=conquistas`. Migração `20261016111817_gamificacao.sql` (+ as de modalidades que o #56 reintroduziu).
- **#57 — Segurança: aluno não pode alterar `perfil`, `status`, `faixa`…** Qualquer aluno podia fazer `update({perfil:"admin"})` no próprio perfil pela consola. Trigger `tg_profiles_proteger_colunas`: só `nome_completo`, `telefone`, `data_nascimento`, `foto_url`. Migração `20261016105957_profiles_proteger_colunas.sql`.
- **#56 — Repor modalidades, Colégio e descontos no `master`.** A produção corria um ramo (`feat/colegio-descontos`) deployado directamente em 08/10, nunca mergeado; o merge do #55 fez deploy do `master` e apagou essas funcionalidades. Este PR trouxe-as para o `master`. **Lição:** comparar o SHA do último deploy `production` com `master` antes de mergear (ver `CLAUDE.md` §2).
- **#54 — Colégio (13 €) e descontos.** Modalidade "Jiu-Jitsu · Colégio" com `desconta_noutro_local`; descontos mensais por aluno (`aluno_descontos`), local do aluno derivado das modalidades. Migração `20261008142639_locais_descontos.sql`.
- **#53 — Modalidades (Jiu-Jitsu, Capoeira…).** `/admin/modalidades`, mensalidade = soma das modalidades do aluno, composição em `mensalidades.itens`, `turmas.modalidade_id` filtra `/aulas`. Migração `20261008120018_modalidades.sql`.

### 2026-10-12
- **#55 — Aviso de aptos a graduar 2x por semana, por conta.** O controlo em `localStorage` fazia o modal aparecer quase em todos os logins; passa a `user_metadata.aviso_graduacao_janela` (segunda e quinta, hora de Lisboa).

### 2026-10-08
- **#51 — Grupos de alunos (Academia / Colégio).** `/admin/grupos`, filtro por grupo em Cadastros e Financeiro. Depois substituído na prática pelo local derivado das modalidades (`profiles.grupo_id` ficou obsoleto). Migrações `20261008093030_grupos_alunos.sql`, `20261008093605_grupos_alunos_staff.sql`.

### 2026-10-05
- **#50 — Modal de aptos a graduar: texto em 3 parágrafos** (inclui lembrete de registar graduações já feitas).
- **#49 — Modal semanal de alunos aptos a graduar (admin/professor)** — `GraduacaoAptosModal`.

### 2026-10-02
- **#48 — Docs: `CLAUDE.md`** com repositório de produção, lint e modal de atraso.
- **#47 — Repor `npm run lint`.** O Next 16 removeu `next lint`; novo `eslint.config.mjs` (ESLint 9 flat config), script `eslint .`.
- **#46 — Modal diário de mensalidade em atraso (≥ 2 dias)** — `MensalidadeAtrasoModal` com botão "Falar com Simone" (WhatsApp).

## Setembro 2026

### 2026-09-30
- **#45 — Login no iPad da recepção (Safari 15) + formulário sem JavaScript.** O tablet é um iPad Air em iPadOS 15. Login por route handler (`/api/auth/login`) + `window.location.assign()`, `.browserslistrc` com `safari >= 15`, `DebugConsole` (`?debug=1`). Trouxe para produção 4 commits que só existiam no repo `gb-famalicao`.

## Agosto 2026

### 2026-08-28 (merges do repo `gb-famalicao`, numeração própria)
- **repo gb-famalicao #4** — Reordena secções do formulário de novo aluno + política de senha; dependente sem login é sempre aluno (esconde o dropdown de perfil).
- **repo gb-famalicao #2** — Perfil **Responsável** no admin + telefone internacional em todos os formulários (`PhoneInput`, `src/lib/phone.ts`).
- **repo gb-famalicao #1** — Responsável puro deixa de poder marcar presença/reserva para si mesmo.

## Julho 2026

### 2026-07-31
- **#43 — Mensagens de erro específicas em vez de genéricas.** Varredura à app atrás do padrão "Tenta novamente" que escondia o erro real (cadastro distingue rate-limit de código errado/expirado, reenvio de código verifica erro, etc.).
- **#42 — Validação de senha do cadastro bate com a policy do Supabase.** O formulário aceitava 6+ caracteres; o Supabase exige 8+ com maiúscula, minúscula e número (erro `weak_password` escondido). `src/lib/senha.ts`.

### 2026-07-30
- **#41 — Reconciliar histórico de migrações local↔produção.** Traz para `supabase/migrations/` as versões que já existiam na tabela `schema_migrations` de produção (bookkeeping, **sem DDL**). Inclui, vindo do mesmo ramo, o **agendamento público de aula experimental** (`/aula-experimental`, tabela `agendamentos_experimental`, migração `20260720145247_aula_experimental_publica.sql`).

## Junho 2026

### 2026-06-11
- **#38 — Banner global de mensalidade vencida (≥ 5 dias).** Âmbar, fixo no topo das páginas do aluno, não fechável; desaparece quando o admin marca como pago. `MensalidadeVencidaBanner`.
- **#37 — `/perfil`: contagens e aptos a graduar.** Restaura Total / Esse mês / Último treino (a RLS bloqueava a contagem com a anon key → `createAdminClient()`); corrige contagem, ordem e layout dos aptos. Migração `20260611000001_grant_execute_rls_helpers.sql`.

### 2026-06-03
- **#33 — Restaurar modal de notificações e avatares de reservas em `/aulas`.** Dois commits do ramo `feat/notification-bell-modal` tinham sido promovidos a produção directamente na Vercel sem merge; o deploy seguinte (#32) apagou-os. (Mesmo padrão do #56.) Migrações incluídas: `20260520000001_bloqueio_financeiro.sql`, `20260530000001_notificacoes_mensalidade.sql`.
- *(sem PR)* **Módulo financeiro de lançamentos avulsos** — contas a pagar/receber com parcelamento (N parcelas, intervalo em dias), categorias hierárquicas ("Plano de contas"), formas de pagamento, fornecedores/clientes, filtros por mês/ano e período, aba Lançamentos nos relatórios (fluxo de caixa por categoria). Migrações `20260603000000_lancamentos_financeiros.sql`, `20260603000001_lancamentos_aluno_id.sql`.
- *(sem PR)* **Estado efectivo das mensalidades** — "atrasado" derivado do vencimento (`getEffectiveStatus`) e push com intervalos (30/05).

## Maio 2026

### 2026-05-28
- **#32 — Revisão geral: 11 bugs corrigidos.** Crítico: notificações de graduação partidas (coluna `dia_registro` pedida como `data`). Alto: mensalidades do cadastro iniciavam sempre no mês seguinte (agora regra dias 1–10 / 11+); reserva via `/turmas` não verificava bloqueio financeiro. (+ outros.)
- *(sem PR)* Docs: `CLAUDE.md` actualizado com as mudanças desde a Fase 16.

### 2026-05-26
- **#29 — Reset de password: tratar `token_hash` no callback.** `resetPasswordForEmail` gera links `token_hash + type=recovery` (OTP), não `code` (PKCE); o callback só tratava `code` e mandava para `/login?erro=confirmacao`. *Nota:* o template do email no Supabase continua por corrigir (ver `CLAUDE.md` §12).
- **#28 — Notificar responsáveis por mensalidades de dependentes** (dependentes `sem_login` não têm push próprio) + ignorar `worker-*.js` no git.

### 2026-05-25
- **#25 — `proxy.ts` + hidratação em `/perfil`.** Renomeou `middleware.ts` → `proxy.ts` (convenção do Next 16) e corrigiu o mismatch de hidratação (formatação de datas/moeda diferente entre Node e browser). O `proxy.ts` foi **revertido** no mesmo dia (a Vercel não o reconheceu) — ver commits sem PR abaixo.
- **#24 — Reset de password: códigos que caem em `/`** são reencaminhados para `/auth/callback`; detecção de origem do pedido melhorada.
- *(sem PR, mesmo dia)* revert `proxy.ts` → `middleware.ts`; `resetPasswordForEmail` passa ao cliente (cookie PKCE); correcções de estado em `/perfil`.

### 2026-05-20 (sem PR) — Fase 16
- **Notificações push + WhatsApp.** Web Push (VAPID), tabelas `push_subscriptions` e `notificacoes_graduacao_enviadas`, crons Vercel, push de avisos (incluindo professores), botão WhatsApp em mensalidade atrasada; `/api/push/send` pública no middleware.
- **Bloqueio por mensalidade em atraso ≥ 10 dias** em reservas e presenças.
- Card "Aptos a graduar" no `/perfil` para admin/professor; campo email (só leitura) na ficha do aluno.

### 2026-05-19
- **#19 — Etiquetas CSS nas turmas** (GB1, GB2, CMP, JNR…) em `/aulas` e `/turmas`. `turma-tags.ts`.
- **#16 — Elegibilidade automática para graduações.** `graduacao-rules.ts`: regras adulto/infantil, semanas qualificadas (≥ 2 presenças/semana desde a última graduação), idade e tempo mínimo; secção "Aptos a graduar" no dashboard.
- **#15 — Presenças em lote** na ficha do aluno (várias datas de uma vez).
- *(sem PR)* Sentry + testes E2E Playwright; edição do mês de referência e em lote de mensalidades; editar horário e excluir aula com reservas.

### 2026-05-18
- **#14 — Filtro por pessoa em `/presencas`** (responsável alterna entre si e cada dependente).
- *(sem PR)* Página de **relatórios** Excel e PDF; correcção de build em graduação.

### 2026-05-16
- **#13 — Criar a primeira mensalidade** quando o aluno não tem nenhuma.
- *(sem PR)* Cooldown de 30 min no QR e bloqueio de data futura no registo manual.

### 2026-05-15 (sem PR)
- **Cadastro com 3 tipos** (Aluno / Responsável / Aluno e Responsável), vários dependentes e 6 mensalidades automáticas; **email com PDF do contrato**.
- Categoria **`adulto_infantil`**; enum `responsavel`; edição inline de valor/vencimento e botão de apagar mensalidade.
- **Segurança:** `requireAdmin()`/`requireTablet()` em todas as Server Actions.

### 2026-05-14
- **#10, #8, #9 — Bloqueio do bypass a `/perfil` durante o cadastro** (`user_metadata.onboarding` em vez de query à BD no middleware) + caixa de aceitar termos + correcção de build.
- **#7 — Tablet:** câmara frontal por defeito, alternar frontal/traseira, presença manual sem QR.

### 2026-05-13
- **#6 — Validação de idade no cadastro** (< 17 anos não regista como Aluno; < 13 passa a Infantil; data de nascimento e telefone obrigatórios).
- **#5 — Campo NIF** no cadastro e no admin. Migração `20260513000001_add_nif.sql`.

### 2026-05-10
- **#4 — Correcção de build TypeScript em `/aulas`** (cast via `unknown`).
- **#3 — Responsável pode carregar fotos dos dependentes** (policies de Storage em `avatars/dependentes/{id}/` + `atualizarFotoDependente`).

### 2026-05-09
- **#2 — Navegação mobile do admin** (header em duas linhas, nav com scroll horizontal, "Voltar ao Perfil").
- *(sem PR)* Botão de apagar utilizador na lista de alunos; mensalidades dos dependentes no perfil do responsável; Next.js actualizado por vulnerabilidade e build forçado a `--webpack` no Next 16.

### 2026-05-08 (sem PR)
- Commit inicial da app (Next.js + Supabase) e correcções de utilitários de formatação PT.

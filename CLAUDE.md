# CLAUDE.md

> Este ficheiro serve dois públicos: **programadores** que vão trabalhar no código, e **estrategistas de produto/negócio** com literacia tecnológica que precisam entender o que está construído, o que falta, e para onde vai.
>
> **Estado:** `master` de produção = `df9cbc3` (#82), confirmado em 2026-12-03; nessa data revistas as secções 2, 4, 6.5, 7 e 14. O resto foi verificado em 2026-10-29 contra `2849e91` (#70). Agentes (Codex e outros): ler primeiro [`AGENTS.md`](AGENTS.md); trabalho em curso em [`docs/superpowers/handoff/`](docs/superpowers/handoff/). O histórico completo, PR a PR, está em [`docs/CHANGELOG.md`](docs/CHANGELOG.md). Este ficheiro descreve o estado **actual**; o CHANGELOG descreve **como lá chegámos**. Quem fechar um PR deve actualizar os dois.
>
> **Rumo comercial (2026-11-12):** o app vai ser vendido a outras academias. Roadmap em [`docs/roadmap-saas.md`](docs/roadmap-saas.md) (Fases 0–3; a Fase 0 já passou) e plano de execução com as skills por item em [`docs/superpowers/plans/2026-11-12-roadmap-saas-mestre.md`](docs/superpowers/plans/2026-11-12-roadmap-saas-mestre.md). Resumo nas secções 14–16.

---

## 1. O que é este produto

**Gracie Barra Famalicão App** é um sistema de gestão de academia de Jiu-Jitsu, construído como Progressive Web App (PWA) instalável em qualquer dispositivo. Resolve três problemas centrais de uma academia de artes marciais:

1. **Controlo de presença** — substituir a folha de papel por QR Code no telemóvel do aluno + tablet fixo na recepção
2. **Gestão administrativa** — CRUD de alunos, turmas, aulas, mensalidades, graduações e galeria num painel web
3. **Comunicação** — avisos, galeria de fotos e histórico de progresso visível pelo aluno

Hoje serve uma academia só. O plano é vendê-lo a outras academias (secção 15), com um nome comercial próprio, sem a marca "Gracie Barra" (por decidir no item 1.7 do roadmap).

### Quem usa e como

| Persona | Onde acede | O que faz |
|---------|------------|-----------|
| **Aluno** | `/perfil`, `/presenca`, `/aulas`, `/avisos`, `/galeria` | Gera QR para registar presença, reserva aulas, vê histórico, fotos e avisos |
| **Responsável (pai/mãe)** | `/perfil`, `/presenca` | Gera QR para si e para os filhos dependentes num único scan |
| **Tablet da academia** | `/tablet` | Câmera aberta permanentemente a ler QR Codes; confirma presença com foto e faixa do aluno |
| **Admin / Professor** | `/admin/*` | Gere alunos, turmas, mensalidades, graduações, avisos e galeria |

### Contexto de negócio
- Academia: **Gracie Barra Vila Nova de Famalicão**, Portugal
- Mensalidades: 62 €/mês (adultos), 55 €/mês (menores de 16 anos)
- Moeda: Euro (€) · Prefixo telefónico: +351 · Locale: pt-PT
- Contrato de prestação de serviços enviado por email automaticamente no cadastro

---

## 2. Comandos

### Repositório e deploy

| Repositório | Ramo | Papel |
|-------------|------|-------|
| **`renannsanches/gracie-barra-app`** | `master` | **Produção** — Vercel faz deploy automático (`gracie-barra-app.vercel.app`) |
| `gb-famalicao/gb-famalicao-app` | `main` | Cópia — **não fazer push aqui** (Claude não tem acesso de escrita, dá 403) |

Fluxo: ramo novo → PR para `master` em `renannsanches/gracie-barra-app` → preview Vercel verde → merge. **Cada PR actualiza este ficheiro (se mudou algo que ele descreve) e acrescenta uma entrada a `docs/CHANGELOG.md`.**

Atenção: o `master` de produção pode estar à frente do `main` do outro repositório, e já houve deploys de produção feitos directamente de ramos não mergeados. Antes de mergear, comparar o SHA do último deploy `production` na Vercel com `master`. Desde o T2 (2026-11-13) os previews da Vercel usam o **staging** (env do ambiente Preview = chaves do `gracie-barra-staging`): validar cada PR no preview com dados fictícios antes do merge; produção continua com rollback instantâneo na Vercel se preciso.

```bash
npm run dev      # servidor local em http://localhost:3000
npm run build    # `next build --webpack`: build de produção (verifica tipos TypeScript; o Next 16 já não corre lint)
npm run lint     # ESLint 9 (eslint.config.mjs) — 0 erros; avisos de código legado
npm test         # testes unitários (vitest) — lógica pura em src/**/*.test.ts

# Testes E2E (requer servidor a correr: npm run dev ou npm run start)
npm run test:e2e          # correr todos os testes E2E
npm run test:e2e:ui       # Playwright UI mode (interactivo, com browser visível)
npm run test:e2e:headed   # browser visível em modo terminal
npm run test:e2e:report   # ver relatório HTML do último run
```

### Testes E2E (Playwright)

**Pré-requisitos:**
1. `.env.local` com as variáveis `PLAYWRIGHT_*` e `SUPABASE_SERVICE_ROLE_KEY` (ver secção 4)
2. Supabase project com **password auth** habilitado (Settings → Auth → Providers → Email)
3. Servidor local a correr (`npm run dev`)

**Como funciona:**
- `e2e/global-setup.ts` cria/actualiza utilizadores de teste via Supabase Admin SDK (idempotente)
- Auth state guardado em `e2e/.auth/*.json` (gitignored — nunca commitar)
- Testes correm com sessão autenticada pré-estabelecida (sem necessidade de OTP)

**Fluxos testados:**
| Spec | Fluxo |
|------|-------|
| `cadastro.spec.ts` | Redirecionamentos de auth; com utilizadores descartáveis em onboarding (criados e apagados pelo spec, com dependentes, mensalidades e `aluno_modalidades`): login → "Quem vai treinar?", wizard do responsável que inscreve um filho até "Tudo pronto" (confere `perfil = responsavel` e 1 linha em `dependentes`) e recarregar no ecrã do filho retoma-o com o nome preenchido |
| `presenca.spec.ts` | Geração de QR Code + countdown + expiração |
| `financeiro.spec.ts` | Marcar mensalidade como paga + desmarcar (admin) |
| `gamificacao.spec.ts` | Pílulas do Início (/perfil), /conquistas, abas do /ranking (aluno de teste fica oculto do ranking) |
| `feed.spec.ts` | Corre como staff (projecto admin): publica, põe gosto, comenta e apaga (limpa os posts `e2e-feed-*` e os ficheiros); graduação pela ficha do aluno de teste → post "recebeu a faixa" no Início, que sai ao apagar a graduação e não aparece com `ocultar_ranking = true` (repõe faixa, graus, categoria e `ocultar_ranking` no fim) |
| `reset-senha.spec.ts` | Sem login, com tokens falsos: `/nova-senha?token_hash=…` mostra "Continuar" (e não o campo de senha), Continuar com token inválido mostra "link expirou", `/auth/callback` com `type=recovery` não verifica no GET, `/esqueci-senha?erro=link` |
| `tema.spec.ts` | Interruptor em Minha conta liga/desliga `dark`, persiste no reload, /admin fica sempre claro, segue o esquema do sistema em /perfil mas não em /admin/alunos |

Com o T2 (2026-11-13) a BD dos testes passou a ser o staging, que no mesmo dia se tornou a BD do academia-app: **hoje Famalicão não tem BD de teste** (ver a atenção abaixo). O `global-setup` recusa correr se `NEXT_PUBLIC_SUPABASE_URL` apontar para a produção (`exigirForaDeProducao` em `src/lib/ambiente.ts`), antes de qualquer escrita. Os utilizadores de teste ficam com `ocultar_ranking = true` porque o `gamificacao.spec.ts` testa esse estado. **Referência no staging: 19/21** — as 2 falhas são as antigas de `financeiro.spec.ts` (marcar/desmarcar pago). O servidor tem de ser o do checkout em teste (num worktree, `npm --prefix <worktree> run dev`).

> **Atenção (2026-12-02): não correr E2E nem `npm run dev` com o `.env.local` do T2.** O projecto `luakxrtecetdkccoctzm` passou a ser a BD do **academia-app** em 2026-11-13 (outro produto, com `academia_id` obrigatório): o código de Famalicão falha lá ("academia_id em falta") e os testes escrevem no outro produto. O `global-setup` só recusa a produção, não verifica que a BD é de Famalicão. Famalicão não tem BD de teste; as Previews da Vercel ainda apontam para o `luakxr…`.

**Troubleshooting:**
- `global-setup` falha: verificar que `.env.local` tem todos os `PLAYWRIGHT_*` vars
- Auth redireciona para `/login` mesmo com storageState: correr `DEBUG=pw:api npm run test:e2e`
- Supabase "email not confirmed": o `global-setup` já define `email_confirm: true` — verificar SERVICE_ROLE_KEY

---

## 3. Stack técnica

| Camada | Tecnologia |
|--------|-----------|
| Framework | Next.js **16.2** (App Router, build `--webpack`) + React 19.2 + TypeScript 5 |
| Styling | Tailwind CSS **3.4** (`tailwind.config.ts`; `tailwindcss-animate` + `tw-animate-css`) + shadcn/ui (pacote `radix-ui` + alguns `@radix-ui/react-*`) |
| Backend / DB | Supabase (Postgres + Auth + Storage + RLS) — `@supabase/supabase-js` + `@supabase/ssr` |
| QR — gerar | `qrcode` npm package |
| QR — ler | `@zxing/browser` (carregado via `dynamic(..., { ssr: false })`) |
| Email | Nodemailer + Gmail app password |
| PWA | `@ducanh2912/next-pwa` (Workbox) + handlers de push em `worker/index.ts` |
| Push | `web-push` (VAPID) — ver `src/lib/push-sender.ts` |
| Gráficos | Sem biblioteca: `src/app/admin/PresencasChart.tsx` desenha as barras à mão (Recharts **não** está instalado) |
| Relatórios | `xlsx` (Excel/CSV) + `jspdf` + `jspdf-autotable` (PDF) |
| Feedback UI | `sonner` (toasts), `lucide-react` (ícones), `input-otp`, `react-phone-number-input` |
| Imagens | Next.js Image (`sharp` só no servidor do Next). Compressão no cliente por canvas em `src/lib/comprimir-imagem.ts`: WebP, com queda para JPEG (Safari/iPhone) |
| Deploy | Vercel (produção automática no push para `master`) |
| Fonte | SF Pro Display (woff2 local em `public/fonts/`) → `system-ui`. O Geist é carregado no `layout.tsx` mas não está na pilha de fontes do Tailwind |
| Observabilidade | Sentry (`@sentry/nextjs` 10) — erros de cliente e servidor |
| Testes | Vitest 3 (unitários, `src/**/*.test.ts`) + Playwright (`@playwright/test`) para fluxos críticos |
| Lint | ESLint 9 (flat config) + `eslint-config-next` 16 |

---

## 4. Variáveis de ambiente

**Onde está cada projecto Supabase (T2, 2026-11-13):**

| Onde | Projecto | Notas |
|------|----------|-------|
| `.env.local` (dev e E2E) | staging `luakxrtecetdkccoctzm` (**desde 2026-11-13 é a BD do academia-app: não usar aqui**) | Sem `GMAIL_*` (o contrato não sai; `send-contract-email.ts` engole o erro). As chaves de produção **não** ficam na máquina |
| Vercel › Preview | staging (**ainda aponta para a BD do academia-app**: os previews de Famalicão não servem; corrigir com OK do dono) | Só as 3 do Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`); sem `GMAIL_*`, `VAPID_PRIVATE_KEY`, `CRON_SECRET` |
| Vercel › Production | produção `fjqiyilzxxyoyposqsfz` | Tudo o que está abaixo |

```bash
# Público (seguro no cliente) — valores de PRODUÇÃO; o staging tem os seus
NEXT_PUBLIC_SUPABASE_URL=https://fjqiyilzxxyoyposqsfz.supabase.co   # staging: https://luakxrtecetdkccoctzm.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_3wPqhs8SFm2_dvKrH_99Jw_8Nt2tIVR   # staging: sb_publishable_TukDUKToKvu4qBX8p7HxjA_Mjb7lWX0
# next.config.ts tira daqui o host das imagens e do service worker (hostSupabase/padraoSupabase)

# Secretas — NUNCA expor ao cliente, nunca commitar
SUPABASE_SERVICE_ROLE_KEY=<secret key do projecto: staging no .env.local, produção só na Vercel>
GMAIL_USER=graciebarrafamalicao@gmail.com   # só Production
GMAIL_APP_PASSWORD=<app password do Gmail>  # só Production

# Sentry — Monitorização de erros (free tier)
NEXT_PUBLIC_SENTRY_DSN=https://<key>@o<org>.ingest.sentry.io/<project>   # cliente (instrumentation-client.ts)
SENTRY_AUTH_TOKEN=sntrys_...   # build-time — NUNCA commitar, só em Vercel env vars
# O DSN do servidor/edge (sentry.server.config.ts, sentry.edge.config.ts) e o org/project do
# upload de source maps (next.config.ts) estão escritos nesses ficheiros — o código NÃO lê
# SENTRY_DSN, SENTRY_ORG nem SENTRY_PROJECT.

# Web Push (VAPID) — sem estas, o push não sai
VAPID_PUBLIC_KEY=<chave pública>            # servidor (push-sender.ts)
VAPID_PRIVATE_KEY=<chave privada>           # servidor — NUNCA expor
VAPID_SUBJECT=mailto:<email de contacto>    # servidor
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<chave pública> # cliente (usePushSubscription.ts) — a mesma que VAPID_PUBLIC_KEY
CRON_SECRET=<secret-aleatorio>              # valida o header Authorization dos crons em /api/push/send

# Fornecidas pela plataforma / CI (não configurar à mão)
VERCEL_ENV=production|preview|development   # a Vercel define; o push só sai com "production"
CI=true                                     # Playwright e next.config.ts

# Playwright E2E — credenciais de utilizadores de teste
BASE_URL=http://localhost:3000
PLAYWRIGHT_TEST_EMAIL=test-aluno@graciebarrafamalicao.app
PLAYWRIGHT_TEST_PASSWORD=<strong-random>
PLAYWRIGHT_ADMIN_EMAIL=test-admin@graciebarrafamalicao.app
PLAYWRIGHT_ADMIN_PASSWORD=<strong-random>
```

**Sentry em Vercel:** adicionar `NEXT_PUBLIC_SENTRY_DSN` e `SENTRY_AUTH_TOKEN` no dashboard do Vercel (Settings → Environment Variables) para produção + preview. O código está todo ligado (`instrumentation-client.ts`, `src/instrumentation.ts`, `sentry.*.config.ts`, `global-error.tsx`, `withSentryConfig` em `next.config.ts`); não foi possível verificar a partir do repo se as variáveis já estão definidas na Vercel.

**Cron jobs (Vercel):** `CRON_SECRET` tem de existir nas env vars da Vercel. O `/api/push/send` valida-o no header `Authorization: Bearer …` para aceitar chamadas dos crons configurados em `vercel.json`:

| `type=` | Hora (UTC) | O que faz |
|---------|-----------|-----------|
| `mensalidade` | 09:00 | Push de mensalidade (vence amanhã/hoje/em atraso) |
| `graduacao` | 09:00 | Push de aluno apto a graduar |
| `responsavel_aula` | 08:00 | Push a responsáveis sobre aulas dos dependentes |
| `conquistas` | 09:00 | Grava medalhas novas e notifica (`?dry=1` só conta) |
| `feed_podio` | 09:00 | Publica o pódio do mês anterior no feed (`?dry=1` só calcula e só com ele se aceita `&hoje=YYYY-MM-DD`; fora de produção corre sempre como dry, para não inserir o post real nem gastar o push do mês) |

As horas da Vercel são **UTC**: 09:00 UTC = 10:00 em Lisboa no verão (09:00 no inverno). A rota aceita ainda `type=aviso`, sem cron — é disparado a partir de `src/app/admin/avisos/avisos-actions.ts` ao publicar um aviso. `sendPushNovoPost` e `sendPushComentario` (feed) também não têm cron: saem das server actions em `src/app/(app)/perfil/feed/`.

---

## 5. Mapa de rotas

```
/                       → redireciona para /perfil ou /login
/login                  → autenticação (email + password, via route handler /api/auth/login)
/cadastro               → onboarding multi-step (3 tipos de perfil; email + password + código OTP de confirmação)
/esqueci-senha          → pedido de reset de password
/nova-senha             → nova password; com `?token_hash=&type=recovery` mostra primeiro "Continuar" (o clique gasta o token)
/aula-experimental      → PÚBLICA (sem login): agendamento de aula experimental → tabela agendamentos_experimental, depois abre WhatsApp
/perfil                 → Início: pílulas Feed · Ranking · Conquistas · Galeria (`?tab=`); staff vê no separador Feed o card recolhível de aptos a graduar e o compositor de publicações; aqui vivem os modais de medalhas novas e de aptos a graduar (o modal/banner de mensalidade em atraso vivem em `(app)/layout.tsx`)
/conta                  → Minha conta: dados, faixa, mensalidades, dependentes, Dashboard (staff), Sair
/presenca               → gera QR Code (self ou dependentes); polling até confirmação
/presencas              → histórico de presenças com calendário visual e filtro por mês
/aulas                  → vista semanal de aulas disponíveis; reservar/cancelar
/turmas                 → turmas em que o aluno está inscrito
/avisos                 → mural de avisos publicados pela academia
/galeria                → lista de álbuns de fotos
/galeria/[id]           → álbum com lightbox (prev/next, teclado, thumbnails)
/ranking                → ranking de aulas (mês e ano, Adultos/Kids); o aluno pode ocultar-se
/conquistas             → sequência semanal e medalhas (próprio e dependentes)
/offline                → página de fallback PWA sem rede

/tablet                 → scanner QR permanente (câmera aberta, frontal por defeito)
/tablet/login           → login exclusivo para conta tablet

/admin                  → dashboard: KPIs, gráfico, alunos ausentes, últimas graduações
/admin/alunos           → lista de alunos com filtros (grupo, perfil, faixa, categoria) e pesquisa; aceita ?grupo=<id>
/admin/alunos/novo      → formulário de novo aluno
/admin/alunos/[id]      → ficha completa: dados, fotos, mensalidades, presenças, graduações, dependentes
/admin/grupos           → locais de treino (Academia, Colégio…): criar, renomear, ativar/desativar; contagens vêm das modalidades
/admin/modalidades      → modalidades (Jiu-Jitsu, Capoeira…): valor sugerido adulto/menores de 16, ativar/desativar, apagar sem uso
/admin/turmas           → lista de turmas
/admin/turmas/nova      → criar turma
/admin/turmas/[id]      → editar turma + gerir aulas + ver reservas + marcar presenças
/admin/financeiro       → separador "Mensalidades": tabela com filtros (mês, status, aluno, grupo). Os outros separadores (`FinanceiroTabs.tsx`) ficam abaixo
/admin/financeiro/contas          → lançamentos avulsos (contas a pagar/receber) — tabela lancamentos_financeiros
/admin/financeiro/contas/novo     → novo lançamento
/admin/financeiro/contas/[id]     → editar lançamento
/admin/financeiro/fornecedores    → fornecedores/funcionários/outros (tabela fornecedores)
/admin/financeiro/clientes        → clientes (mesma tabela fornecedores, tipo "cliente")
/admin/financeiro/categorias      → "Plano de contas" (tabela categorias_financeiras, despesa/receita)
/admin/financeiro/formas-pagamento → formas de pagamento (tabela formas_pagamento)
/admin/avisos           → CRUD de avisos (criar, editar, fixar, publicar/arquivar)
/admin/relatorios       → exportar Excel/CSV e PDF de presenças, financeiro, lançamentos e relação de alunos (modal com colunas e alertas)
/admin/albuns           → gestão de álbuns de fotos
/admin/albuns/[id]/fotos → upload e gestão de fotos de um álbum

/auth/callback          → route handler: PKCE (`?code=`) e OTP recovery (`?token_hash=&type=recovery`) — ver 6.2
/api/auth/login         → POST: login por route handler (necessário para o Safari 15 do tablet)
/api/admin/delete-user  → POST: apagar utilizador (só staff)
/api/push/subscribe     → POST: guarda a push subscription do dispositivo
/api/push/send          → GET: crons e envio de push (valida CRON_SECRET) — ver secção 4
```

---

## 6. Arquitectura

### 6.1 Clientes Supabase — três variantes, regras rígidas

| Ficheiro | Quando usar | Contexto | RLS |
|----------|------------|----------|-----|
| `src/lib/supabase/client.ts` | Componentes `"use client"` | Browser | Respeitada |
| `src/lib/supabase/server.ts` | Server Components, Server Actions | Servidor | Respeitada |
| `src/lib/supabase/admin.ts` | Server Actions admin, API routes | Servidor | **Ignorada** |

`createAdminClient()` usa `service_role` — nunca deve aparecer em código cliente nem ser commitado.

### 6.2 Autenticação e guardas de rota

**Middleware** (`src/middleware.ts` → `src/lib/supabase/middleware.ts`):
- Paths públicos (9): `/login`, `/cadastro`, `/esqueci-senha`, `/nova-senha`, `/auth/callback`, `/tablet/login`, `/api/push/send`, `/api/auth/login`, `/aula-experimental`
- Resgate na raiz: `/?code=…` é reencaminhado para `/auth/callback?next=/nova-senha` antes da verificação de sessão (links de reset que caem em `/`)
- Não autenticado + path protegido → `/login` (ou `/tablet/login` se path começa com `/tablet`)
- Autenticado com `user_metadata.onboarding = true` → forçado para `/cadastro` até completar (isenta `/tablet*` e `/auth/callback`)
- Autenticado em `/login` ou `/cadastro` → `/perfil` (não se aplica a `/esqueci-senha` nem `/nova-senha`, nem a server actions)

**Auth callback** (`src/app/auth/callback/route.ts`): suporta dois fluxos distintos:
- `?code=...` — PKCE (login social, magic link)
- `?token_hash=...&type=recovery` — OTP recovery (reset de password via `resetPasswordForEmail`). **O GET não gasta o token**: reencaminha para `/nova-senha?token_hash=…&type=recovery`, onde o aluno carrega em "Continuar" e só então a server action `validarLinkRecuperacao` faz o `verifyOtp` (scanners de email não clicam). Falha com `next=/nova-senha` → `/esqueci-senha?erro=link`
- O `resetPasswordForEmail` usa o fluxo OTP, não PKCE — ambos têm de ser tratados no callback ou o link de reset quebra.

**Auth guard nas Server Actions** (`src/lib/auth-guard.ts`):
- `requireAdmin()` — verifica sessão + `perfil === "admin" | "professor"`; retorna `{ ok: false, erro }` se falhar
- `requireTablet()` — verifica sessão + `perfil === "tablet"`
- Todas as Server Actions admin e tablet chamam o respectivo guard como primeira instrução

**Layout admin** (`src/app/admin/layout.tsx`): verifica `perfil === "admin" | "professor"` server-side; redireciona para `/perfil` se não autorizado.

### 6.3 Padrão de página

```
page.tsx (Server Component)
  ↓ busca dados com createServerClient() ou createAdminClient()
  ↓ passa props
*View.tsx ou *Form.tsx (Client Component — "use client")
  ↓ interactividade, useTransition, estado local
*-actions.ts ("use server")
  ↓ requireAdmin() / requireTablet()
  ↓ mutation com createAdminClient()
  ↓ revalidatePath()
  ↓ return { ok: boolean; erro?: string; ...dados }
```

### 6.4 Fluxo de presença via QR Code

```
Aluno abre /presenca
  → selecciona para quem (self + dependentes)
  → cliente: supabase.rpc("gerar_qr_token", { p_aluno_ids }) (uuid[]) → { token, mensagem } válido 60s
  → QR renderizado no ecrã
  → polling tabela presencas a cada 2,5s

Tablet lê QR
  → @zxing/browser (dynamic import, ssr:false)
  → supabase.rpc("registrar_presenca_por_token", { p_token }) no cliente
    → RPC verifica: token existe? não usado? não expirado? (senão devolve sucesso=false)
    → RPC verifica: bloqueio financeiro? (verificar_bloqueio_financeiro ≥10 dias → RAISE 'mensalidade_bloqueada')
    → Marca o token como usado e insere uma presença por aluno do QR
    → Devolve jsonb { sucesso, mensagem, alunos: [{ aluno_nome, aluno_foto, aluno_faixa, aluno_graus }] }
    ⚠ A versão em produção NÃO verifica reserva nem cooldown (as migrations antigas
      em supabase/migrations_arquivo/ dizem o contrário; a baseline tem a versão real). O único intervalo é o do /presenca
      (30 min, no cliente). Ver a definição real com pg_get_functiondef.
    → Retorna nome, foto, faixa e graus de cada aluno (sem campo "aula"; ver src/app/tablet/resultado-qr.ts)
  → Tablet exibe confirmação verde 5s (erro/QR inválido: 3s)

Aluno recebe confirmação via polling
  → ecrã verde com check
```

**Regra de bloqueio financeiro:** sem mensalidade = permitir; atrasado <10 dias = permitir; atrasado ≥10 dias = bloquear. Aplica-se a QR, presença manual no tablet e reservas de aulas. **Onde é aplicada:** só o RPC de produção do QR chama `verificar_bloqueio_financeiro`; a presença manual (`src/app/tablet/tablet-actions.ts`) e as reservas (`src/app/(app)/aulas/aulas-actions.ts`) repetem a regra em JS. Helpers em `src/lib/mensalidade-status.ts`.

Presença manual pelo admin (ficha do aluno, `/admin/alunos/[id]` › Histórico de presenças › Adicionar presença): diálogo `AdicionarPresencasDialog` com calendário do mês; o staff escolhe o dia e as aulas desse dia (tabela `aulas`, turmas activas e não só experimentais; primeiro as da categoria do aluno). Grava **uma presença por aula, à hora de início da aula em Lisboa** (`presencas-actions.ts`), e pode haver várias no mesmo dia — o ranking conta cada uma. Sem `aula_id`: a ligação presença ↔ aula é pelo horário (horário mais próximo entre 60 min antes e 90 min depois; turmas à mesma hora — ex. GB1 e Kids às 18:00 — contam como uma só e excluem-se no diálogo; regras em `src/lib/presenca-manual.ts`, testadas), e aulas que já têm presença (QR incluído) aparecem como "Já registada". Dias sem aulas no sistema (antes de maio/2026) aceitam "presença sem aula", gravada às 12:00 UTC como antes. Depois de gravar corre `sincronizarConquistas` (`after`).

Fluxo manual no tablet (sem QR): pesquisa aluno por nome → selecciona aula disponível (hoje ±2h) → verificação financeira em JS + cooldown de 1 h. O `aulaId` escolhido **não é gravado** — o insert só escreve `aluno_id` e `registrado_em`.

**Intervalo mínimo entre presenças (cada caminho tem o seu):**

| Caminho | Intervalo | Onde |
|---------|-----------|------|
| QR (`/presenca`) | 30 min | cliente, `INTERVALO_MIN_MS` em `PresencaView.tsx` |
| Manual no tablet | 1 h | `tablet-actions.ts` |
| Manual pelo admin (ficha do aluno) | nenhum; não repete uma aula que já tenha presença | `admin/alunos/[id]/presencas-actions.ts` |
| RPC `registrar_presenca_por_token` (produção) | nenhum | — |

**Reservas (`/aulas`):** o componente `AulasView` busca lista de alunos bloqueados financeiramente e desabilita o botão de reserva com aviso âmbar.

### 6.5 Cadastro — wizard, um assunto por ecrã, 3 tipos de perfil

> Estado do trabalho (PR #83 por mergear, correcção da senha só local, próximos passos): [`docs/superpowers/handoff/2026-12-03-cadastro-wizard.md`](docs/superpowers/handoff/2026-12-03-cadastro-wizard.md).

O cadastro aceita 3 tipos de inscrição (ecrã "Quem vai treinar?"):
- **Eu** (`aluno`) — conta própria com login, perfil de aluno
- **O meu filho / filha** (`responsavel`) — conta própria com login, sem faixa, gere dependentes
- **Eu e o meu filho** (`aluno_responsavel`) — conta própria com login, tem perfil de aluno E dependentes

Ecrãs (`src/app/cadastro/passos/`, orquestrados por `CadastroForm.tsx`; ordem e validação em `wizard.ts`):
Boas-vindas → **Quem** → Conta (email + password, `signUp` com `user_metadata { onboarding: true, tipo_cadastro }`) → Código (OTP, `verifyOtp`) → Dados (nome, telemóvel, data de nascimento, NIF; "Dados do responsável" no tipo `responsavel`) → Faixa (só quem treina) → um ecrã por filho ("Dados do N.º filho", "+ Adicionar outro filho", "Remover este filho" a partir do 2.º) → Emergência e contrato → Rever ("Está tudo certo?", cada bloco com "Editar" que volta ao resumo) → Pronto.
- **Quem vem primeiro**, antes da conta, para só se pedirem os dados de quem treina. Com sessão em onboarding (ex.: login a meio) não há Boas-vindas nem Conta: primeiro a senha (ver "Senha depois do código"), depois Quem, ou Dados se `tipo_cadastro` já estiver na sessão
- **Rascunho** em `localStorage["cadastro-rascunho"]` (`rascunho.ts`), a cada mudança e **sem a password**; recarregar retoma o mesmo ecrã. O rascunho só se usa se o email bater com o da sessão; apaga-se ao concluir. O voltar do browser recua um ecrã (nunca para Conta/Código com sessão)
- **Email já usado:** a server action `estadoEmail` classifica-o (`classificarEmail`): `confirmado` → "Este email já tem conta" com link para `/login`; `por_confirmar` → reenvia o código (`auth.resend`); `livre` → `signUp`
- **Senha depois do código:** a conta por confirmar pode ter sido criada por outra pessoa com a senha dela, por isso depois do `verifyOtp` a senha escrita agora vai para a conta (`definirSenha` em `conta-auth.tsx`: `updateUser({ password })`, `same_password` = ok, e `signOut({ scope: "others" })`) antes de qualquer ecrã de dados. Qualquer sessão em onboarding sem a marca deste dispositivo (`localStorage["cadastro-senha-definida"]`, escrita só quando `definirSenha` corre bem, apagada ao concluir) abre no Código só com a senha — incluindo login a meio do registo, link do email ou outro dispositivo; o `user_metadata` não conta como prova. Recarregar no Código antes de verificar pede a senha outra vez; com o código gasto e a senha a falhar há "Guardar senha" (sem código novo) e "Sair e recomeçar"
- **Data de nascimento obrigatória para quem treina** (o próprio e cada filho). Quem escolhe "Eu" com 16 anos ou menos vê o aviso de menor e o botão "Mudar para inscrição de filho" (os dados passam para o 1.º filho e o tipo para `responsavel`)
- Nome, telemóvel e NIF são obrigatórios no ecrã Dados em todos os tipos. Cada filho precisa de nome, data de nascimento e NIF. O NIF valida o dígito de controlo português.
- **Faixa branca por defeito** ("Estou a começar" pré-escolhido; "Já treino" abre faixa e graus). A categoria do filho é só de leitura: Infantil até aos 15 anos e Adulto a partir dos 16.
- Em Filho N, "Remover este filho" aparece no topo a partir do segundo. "+ Adicionar outro filho" aparece antes de "Continuar" e fica desactivado enquanto houver um filho por preencher.
- Ao concluir, `user_metadata.onboarding` e `tipo_cadastro` são limpos (`limparOnboarding`); se isso falhar, o Pronto tenta outra vez antes de entrar, sem submeter de novo

Ao concluir cadastro (`src/app/cadastro/cadastro-actions.ts`):
- Antes de guardar, valida o telemóvel e os NIFs e calcula a categoria dos filhos pela data de nascimento com o dia de Lisboa.
- `user_metadata.onboarding` é limpo → middleware liberta o acesso
- 6 mensalidades geradas automaticamente, dia 5 (fim-de-semana passa para segunda: sábado → 7, domingo → 6). A primeira é a do mês corrente se o registo for nos dias 1–10, senão a do mês seguinte. Os dependentes recebem as suas 6; um responsável puro não recebe nenhuma
- O valor vem da modalidade padrão (Jiu-Jitsu Academia) e cria-se a linha em `aluno_modalidades`; 62 €/55 € são só o fallback quando não há modalidade padrão
- Email com PDF do contrato: é aguardado (`await`) mas nunca lança erro — `send-contract-email.ts` apanha as suas próprias falhas, portanto não bloqueia o registo
- Trigger Supabase cria row em `profiles` automaticamente no signup

---

## 7. Base de dados

### Tabelas

| Tabela | Descrição |
|--------|-----------|
| `profiles` | Perfil de cada utilizador (aluno, professor, admin, tablet, responsavel) |
| `presencas` | Registo de presença (`aluno_id`, `registrado_em`; **sem `aula_id`**). Pode haver 2 no mesmo dia (o índice único por dia foi removido). Intervalos mínimos: ver 6.4 |
| `qr_tokens` | Tokens temporários de 60s para validar presença. Em produção um token cobre vários alunos (`uuid[]`); a coluna `aluno_id` (o criador) mantém-se ao lado de `aluno_ids` |
| `mensalidades` | Mensalidades por aluno (mês referência, vencimento, valor, status, `itens` jsonb com a composição) |
| `turmas` | Definição de turmas (dia, hora, recorrência, lotação, categoria, professor, `modalidade_id`, `apenas_experimental`) |
| `aulas` | Instâncias específicas de aulas geradas a partir de turmas |
| `reservas` | Reservas de alunos para aulas específicas |
| `historico_graduacoes` | Registo de cada promoção de faixa/grau |
| `dependentes` | Relação pai/responsável → filho (responsavel_id → dependente_id) |
| `avisos` | Avisos publicados pela academia (fixado, publicado, timestamps) |
| `albuns` | Álbuns de fotos (título, capa, autor) |
| `fotos` | Fotos dentro de álbuns (URL no Storage, legenda) |
| `conquistas` | Medalhas ganhas (`codigo`, `referencia` = mês nas repetíveis, `conquistada_em`, `vista_em`, `notificada_em`). Só o servidor grava (service_role) |
| `feed_posts` | Publicações do feed (`autor_id` null = academia, `tipo` manual/graduacao/podio, `texto` ≤2000, `fotos` ≤10 URLs públicos completos de ficheiros do bucket `feed`, `referencia` única por tipo para os automáticos: id da graduação em `graduacao`, mês `YYYY-MM` em `podio`; `dados` jsonb com o conteúdo do cartão — `DadosGraduacao` (aluno, nome, faixa, graus, categoria) ou `DadosPodio` (Top 3 Adultos/Kids), null nos manuais). RLS ligada **sem policies** → só service_role |
| `feed_curtidas` | Gostos (post_id + user_id). Só service_role |
| `feed_comentarios` | Comentários (texto 1–300). Só service_role |
| `grupos_alunos` | Locais de treino (nome, ativo, padrao). Cada modalidade pertence a um local; o(s) local(is) do aluno são derivados das suas modalidades (`profiles.grupo_id` está obsoleto — não usar) |
| `modalidades` | Catálogo (nome, valor, valor_infantil, ativo, padrao, `grupo_id` = local, `desconta_noutro_local`). Nome único por local. Padrão (Jiu-Jitsu Academia) = registos da app |
| `aluno_modalidades` | "Plano" do aluno: modalidades + valor próprio + `cobrar` (false = pago diretamente no local, fora da app) |
| `aluno_descontos` | Descontos mensais do aluno (descricao, valor, `origem_modalidade_id` quando automático). Mensalidade = Σ linhas cobradas − Σ descontos |
| `push_subscriptions` | Subscrições Web Push por dispositivo (`/api/push/subscribe`) |
| `notificacoes_mensalidade_enviadas` | Deduplicação do push de mensalidade (aluno + mensalidade + tipo) |
| `notificacoes_graduacao_enviadas` | Deduplicação do push de aptos a graduar |
| `lancamentos_financeiros` | Contas a pagar/receber avulsas (`tipo` pagar/receber, `status` pendente/pago/atrasado/cancelado, `aluno_id` opcional) |
| `categorias_financeiras` | "Plano de contas" (`tipo` despesa/receita) |
| `formas_pagamento` | Formas de pagamento dos lançamentos |
| `fornecedores` | Fornecedores, clientes, funcionários e outros (`tipo`); `/admin/financeiro/clientes` lê a mesma tabela |
| `agendamentos_experimental` | Pedidos públicos de aula experimental (`/aula-experimental`) |
| `academias` | Criada para o Horizonte 2 (multi-tenant) mas **sem uso no código**: `academia_id` existe nullable em 12 tabelas, ninguém o lê nem escreve (ver secção 13) |

### Campos chave de `profiles`

```typescript
id: string                // UUID = auth.uid()
nome_completo: string
telefone: string | null
data_nascimento: string | null
perfil: "aluno" | "professor" | "admin" | "tablet" | "responsavel"
faixa: CorFaixa | null
graus: number             // graus na faixa actual (a UI usa 0–4; a BD aceita 0–6)
categoria: "adulto" | "infantil" | "adulto_infantil"
status: "ativo" | "inativo" | "trancado"
foto_url: string | null   // bucket avatars no Supabase Storage
contacto_emergencia: string | null
iban: string | null
nif: string | null
aulas_manual: number      // contador de presenças importadas manualmente (fichinhas físicas)
sem_login: boolean | null // true para dependentes (filhos sem conta de auth)
ocultar_ranking: boolean  // aluno fora do ranking (e do Top 3); muda por server action (ainda falta no tipo `Profile`)
grupo_id: string | null   // OBSOLETO — o local vem das modalidades (aluno_modalidades → modalidades.grupo_id)
academia_id: string | null // existe na BD (migração multi-tenant) mas ninguém o usa; não está no tipo `Profile`
data_inicio: string | null // existe na BD (schema inicial); não está no tipo `Profile`
```

O email **não** é coluna de `profiles`: vem do Auth (`admin.getUserById`).

### RPCs (funções Postgres)

| RPC | O que faz |
|-----|-----------|
| `gerar_qr_token(p_aluno_ids uuid[])` | Cria token UUID válido 60s na tabela `qr_tokens` (um token para vários alunos). Chamado pelo cliente em `PresencaView`; devolve `{ token, mensagem }` |
| `registrar_presenca_por_token(p_token)` | **Produção:** devolve jsonb `{ sucesso, mensagem, alunos[] }`; valida token (existe/não usado/não expirado) e bloqueio financeiro e insere uma presença por aluno. **Não** verifica reserva nem cooldown. (As migrations arquivadas descrevem uma versão antiga em TABLE com cooldown de 1 h; a baseline tem a de produção) |
| `verificar_bloqueio_financeiro(p_aluno_id)` | Helper que retorna `true` se aluno tem mensalidade atrasada ≥10 dias. Só o RPC do QR o chama; presença manual e reservas repetem a regra em JS (`src/lib/mensalidade-status.ts`). EXECUTE revogado a `authenticated` |
| `gerar_aulas(p_turma_id, p_semanas)` | Gera as instâncias de `aulas` a partir de uma turma (`turma-actions.ts`, `turmas/nova/actions.ts`) |
| `limpar_tokens_expirados()` | Remove tokens expirados — **nada a chama hoje** (sem cron nem `.rpc`) |
| `is_staff()`, `is_admin()`, `is_tablet()`, `e_meu_dependente()` | Helpers das policies RLS |
| `handle_new_user`, `proteger_colunas_profiles`, `set_updated_at`, `set_atualizado_em`, `sync_dia_registro` | Funções de trigger (criar `profiles` no signup, proteger colunas, timestamps) |
| `dias_treino_alunos(p_aluno_ids)` | Datas (Lisboa) de cada aula por aluno, 1 linha por aluno — só service_role |
| `ranking_presencas(p_inicio, p_fim)` | Aulas por aluno activo num período, sem os ocultos — só service_role |
| `semanas_com_treino()` | Segundas-feiras com alguma presença na academia (semanas de pausa não quebram sequências) — só service_role |

**Trigger `tg_profiles_proteger_colunas`:** um aluno (role `authenticated`, não staff) só pode alterar `nome_completo`, `telefone`, `data_nascimento` e `foto_url` do próprio perfil. Tudo o resto passa por server actions com o admin client.

### Storage (Supabase)

| Bucket | Uso |
|--------|-----|
| `avatars` | Fotos de perfil dos alunos |
| `galeria` | Fotos dos álbuns |
| `Contrato` | PDF do contrato de prestação de serviços |
| `feed` | Fotos do feed — público, 5 MB, `image/webp` e `image/jpeg` (JPEG porque o Safari/iPhone não gera WebP a partir do canvas; `comprimirFoto` em `src/lib/comprimir-imagem.ts` cai para JPEG) |

### Migrations: baseline de produção (T1, 2026-11-12)

`supabase/migrations/` tem **uma só** migration, `20261112180000_baseline_producao.sql`, gerada com `pg_dump --schema-only` da produção (mais o trigger em `auth.users`, os buckets `avatars`/`galeria`/`Contrato`/`feed`, as policies de `storage.objects` e os `REVOKE` que a produção tem). Aplicada a um projecto Supabase vazio, dá o mesmo schema que produção. As 61 migrations antigas estão em `supabase/migrations_arquivo/` (só histórico; não reproduziam a BD). O histórico de produção (`supabase_migrations.schema_migrations`) lista só a baseline; as 61 linhas antigas estão em `supabase_migrations.schema_migrations_backup_20261112` (**não apagar**) e no manifesto JSON em `migrations_arquivo/`.

- **Provar que dois projectos têm o mesmo schema:** correr `supabase/verificar-schema.sql` em ambos (MCP `execute_sql`) e comparar as 11 linhas (md5 por tipo de objecto). Ignora `\r` nos corpos das funções e a ordem das ACL; exclui os buckets vazios `comprovativos` e `Gracie Barra Famalicao`, que só existem em produção.
- **Staging (histórico):** desde 2026-11-13 este projecto é a BD do academia-app, com `academia_id` obrigatório; já não reproduz o schema de Famalicão. Projecto `gracie-barra-staging` (`luakxrtecetdkccoctzm`, eu-west-2, plano grátis) criado só com a baseline; 11/11 igual a produção (2026-11-12 e de novo a 2026-11-13, depois do seed). Usado por dev local, E2E e previews da Vercel (T2). Histórico de migrations = só a baseline.
- **Seed do staging:** `supabase/seed-staging.sql` — 13 pessoas fictícias (`sem_login`, ids `5eed0000-…`), local e modalidade padrão com os ids da baseline, 3 turmas + aulas, mensalidades de 3 meses (Diogo bloqueado por atraso ≥10 dias), presenças das últimas 13 semanas, 1 aviso, 1 álbum. Idempotente e sem `delete`: re-correr com o MCP (`execute_sql` no `luakxrtecetdkccoctzm`) para acrescentar semanas/meses novos. Só corre se existir o segredo `ambiente = staging` no Vault do projecto (o Supabase não deixa o `postgres` gravar GUCs próprios); em produção aborta no primeiro bloco.
- **Auth do staging:** Site URL `http://localhost:3000`; Redirect URLs `http://localhost:3000/**` e `https://gracie-barra-*-renannsanches.vercel.app/**`. Templates de email = os de série (o plano grátis só os edita com SMTP próprio): registo e reset feitos à mão no staging não usam o código OTP — criar utilizadores em Authentication › Users › Add user com "Auto Confirm". O SMTP de série só entrega a membros da organização.
- **Migrations novas:** ficheiro novo em `supabase/migrations/`; depois de aplicar, correr `verificar-schema.sql` em produção e no staging. Migrations aplicadas pelo MCP ficam com a versão = hora da aplicação; o ficheiro do repo deve ser renomeado para essa versão.
- **Grants:** o `pg_dump` só escreve `GRANT`. Os privilégios por defeito do Supabase dão tudo a `anon`/`authenticated` em objectos novos, por isso cada função ou tabela que não deva ser pública precisa de `REVOKE` explícito na migration (ver secção 4 da baseline).
- Defaults de `modalidades.grupo_id` e `turmas.modalidade_id` são UUIDs de linhas de produção; num projecto vazio, o seed tem de criar essas linhas com esses ids.

---

## 8. Tipos TypeScript (`src/lib/types.ts`)

```typescript
PerfilUsuario    = "aluno" | "professor" | "admin" | "tablet" | "responsavel"
StatusAluno      = "ativo" | "inativo" | "trancado"
StatusMensalidade = "pendente" | "pago" | "atrasado"
StatusAula       = "agendada" | "cancelada" | "concluida"
StatusReserva    = "confirmada" | "cancelada" | "presente"
RecorrenciaTurma = "semanal" | "quinzenal" | "mensal" | "diario" | "personalizado"

// Sistema de faixas BJJ (adulto + infantil)
CategoriaFaixa = "adulto" | "infantil" | "adulto_infantil"
CorFaixa = "branca" | "cinza_branca" | "cinza" | "cinza_preta" |
           "amarela_branca" | "amarela" | "amarela_preta" |
           "laranja_branca" | "laranja" | "laranja_preta" |
           "verde_branca" | "verde" | "verde_preta" |
           "azul" | "roxa" | "marrom" | "preta" | "coral" | "vermelha"

// Financeiro avulso (lançamentos)
TipoCategoriaFinanceira = "despesa" | "receita"
TipoFornecedor          = "fornecedor" | "cliente" | "funcionario" | "outro"
TipoLancamento          = "pagar" | "receber"
StatusLancamento        = "pendente" | "pago" | "atrasado" | "cancelado"

ActionResult = { ok: boolean; erro?: string }  // retorno padrão de Server Actions (interface)
```

Interfaces também em `types.ts`: `Profile`, `Mensalidade`, `ItemMensalidade`, `Modalidade`, `AlunoModalidade`, `AlunoDesconto`, `GrupoAluno`, `Turma`, `Aula`, `Reserva`, `HistoricoGraduacao`, `Dependente(Perfil)`, `Aviso`, `Album`, `Foto`, `CategoriaFinanceira`, `FormaPagamento`, `Fornecedor`, `LancamentoFinanceiro`, `AlunoCombo`. Os tipos do feed (`TipoPost`, `DadosGraduacao`, `DadosPodio`) vivem em `src/lib/feed.ts`, não em `types.ts`.

---

## 9. Componentes de domínio

| Componente | Descrição |
|-----------|-----------|
| `FaixaBJJ` | Renderiza imagem `.webp` da faixa com graus (pastas `/img/adulto/` e `/img/infantil/`) |
| `FaixaBelt` | Variante visual alternativa da faixa — **código morto**: nada a importa; apagar ou reutilizar |
| `GBLogo` | Logo Gracie Barra SVG |
| `DebugConsole` | Consola dentro da página, activa com `?debug=1` no URL (montada no `layout.tsx` raiz). Existe para diagnosticar o iPad da recepção (Safari 15), onde não há Web Inspector sem Mac |
| `GrupoPicker` | Selector de local de treino (usado em modalidades e turmas) |
| `ModalidadesEditor` | Editor do plano do aluno: modalidades, valor por aluno, "pago no local" (`cobrar`) e descontos; usado em `NovoAlunoForm` e `AlunoEditView` |
| `ValorMensalidade` | Mostra o valor da mensalidade com o detalhe da composição ("JJ 50 € · Capoeira 20 €") |
| `PhoneInput` | Campo de telefone (`react-phone-number-input`, prefixo +351 por defeito; regras em `src/lib/phone.ts`) |
| `ui/*` | Primitivos shadcn: `button`, `input`, `label`, `badge`, `card`, `dialog`, `skeleton`, `switch` (interruptores: modo escuro, ranking, grupos, modalidades), `euro-input` (valores em €), `input-otp` |
| `PresencasCalendario` | Calendário visual com dias de treino marcados |
| `AvisosMarkRead` | Marca avisos como lidos via localStorage |
| `InstallPrompt` | Banner PWA de instalação (respeita `pwa-install-dismissed` no localStorage) |
| `ServiceWorkerUpdater` | Recarrega página quando novo SW disponível (desactivado em dev) |
| `MensalidadeVencidaBanner` | Client component: banner âmbar fixo no topo quando mensalidade (própria ou de dependente) está atrasada ≥5 dias; publica a sua altura em `--banner-h` (as pílulas do Início prendem-se por baixo dela) |
| `MensalidadeAtrasoModal` | Modal central 1x/dia (localStorage) quando atraso ≥2 dias; botão "Falar com Carlos" abre WhatsApp com mensagem pré-preenchida |
| `Medalha` | Medalha redonda (bronze/prata/ouro) — número nos marcos de aulas e sequências, ícone nas especiais |
| `NovaConquistaModal` | Modal em `/perfil` com medalhas ainda não vistas (próprio + dependentes); não aparece com o aviso de graduação nem com mensalidade ≥2 dias em atraso |
| `GraduacaoAptosModal` | Modal 2x por semana (1º acesso a partir de segunda e a partir de quinta, hora de Lisboa) para admin/professor quando há ≥1 aluno apto a graduar; janela vista guardada em `user_metadata.aviso_graduacao_janela` (por conta, não por dispositivo); renderizado em `/perfil` |
| `BottomNav` | Barra inferior do grupo `(app)`: Início · Aulas · Presença (centro) · Histórico · Avisos; ponto de avisos por ler (compara o último aviso publicado com `localStorage.avisos_last_seen`) |
| `PageHeader` | Header escuro das páginas do aluno (título, ícone, voltar opcional, safe area). Tabs da barra inferior não têm "voltar" |
| `skeletons` + `ui/skeleton` | Blocos para os `loading.tsx` — `AppPageSkeleton`, `CardListSkeleton`, `AdminPageSkeleton` |
| `ui/dialog` | Diálogo Radix partilhado (`variant="center"` ou `"sheet"` = bottom sheet no telemóvel). Usar em vez de `fixed inset-0` à mão |
| `ConfirmDialog` | `await confirmar({ titulo, descricao?, destrutivo? })` — substitui `window.confirm()` |
| `InicioView` | Início em `/perfil`: pílulas Feed · Ranking · Conquistas · Galeria (`?tab=`, o voltar do browser percorre os separadores), faixa e acesso a Minha conta |
| `AptosGraduarCard` | Card recolhível (fechado por defeito) com os alunos aptos a graduar; staff, no separador Feed do Início, acima de "Nova publicação". Se o cálculo falhar o card não aparece e o feed carrega na mesma |
| `FeedLista` / `PostCard` | Feed paginado (10 posts por página) e cartão de publicação com gosto, comentários e (staff) editar/apagar |
| `FotosCarrossel` | Carrossel de fotos de um post (até 10) |
| `CurtidasSheet` / `ComentariosSheet` | Bottom sheets com quem deu gosto e com os comentários (máx. 300 caracteres) |
| `PostComposer` | Compositor de publicações (staff): texto ≤2000, até 10 fotos comprimidas no cliente, 4 MB no total por envio (limite do body na Vercel) |
| `ContaView` | Minha conta em `/conta` (antiga `PerfilView`): dados, faixa, mensalidades, dependentes, Dashboard (staff); `BottomNav` marca Início também em `/conta`; secção Preferências com o interruptor "Modo escuro" |
| `FeedbackHosts` | `<Toaster>` (sonner, topo) + host do `confirmar()`; montado nos layouts `(app)` e `admin`; o tema do Toaster segue o tema activo |
| `TemaScope` | Em `(app)/layout.tsx`: põe/tira `dark` no `<html>` conforme a rota (só as do aluno, `ROTAS_COM_TEMA` em `src/lib/tema.ts`), a preferência (`localStorage["tema"]` = claro/escuro; vazio = segue o sistema) e o `prefers-color-scheme`; tira-o ao sair (ex.: para /admin). O script sem flash está no `<head>` do layout raiz (`scriptTema()`) e actualiza o `theme-color` |
| `useTemaAtivo` / `usePreferenciaTema` | Hooks em `src/components/useTema.ts`: tema aplicado agora (`claro`/`escuro`) e preferência guardada (`null` = sistema); reagem ao evento `tema-mudou` |
| `usePushSubscription` | Hook em `src/hooks/`: subscreve o dispositivo ao Web Push em silêncio quando o Início monta (`InicioView`) |

**Componentes que vivem junto da rota** (não em `src/components/`): `PostGraduacao` e `PostPodio` (cartões automáticos do feed), `NotificacoesModal` (sino, `(app)/perfil`), `DependenteModal` (`(app)/conta`), `AdminSidebar`, `PresencasChart` e `FinanceiroTabs` (`admin/`), `TabletScanner` / `TabletScannerWrapper` (`tablet/`), `AulaExperimentalForm` (`aula-experimental/`), `NovoLancamentoForm` e `LancamentoEditView` (`admin/financeiro/contas/`).

### Bibliotecas de domínio (`src/lib/`)

| Ficheiro | O que tem |
|----------|-----------|
| `types.ts` | Tipos partilhados (secção 8) |
| `auth-guard.ts` | `requireAdmin()` / `requireTablet()` |
| `supabase/` | Os três clientes (6.1) + middleware |
| `graduacao-rules.ts` | Ordem das faixas, próxima promoção, semanas exigidas, datas de início de faixa/último grau e elegibilidade (adulto e infantil) |
| `aptos-graduar.ts` | `calcularAptosGraduar` — lista de alunos aptos (card e modal) |
| `aviso-graduacao.ts` | Janela do aviso 2x por semana (segunda e quinta, hora de Lisboa) |
| `mensalidade-status.ts` | `getEffectiveStatus`, `getDiasAtraso`, `isBloqueadoFinanceiramente` — o status "atrasado" é derivado do vencimento, não só gravado |
| `modalidades.ts` / `grupos.ts` | Plano do aluno, composição da mensalidade, locais derivados das modalidades |
| `gamificacao.ts` / `conquistas-sync.ts` | Regras puras (testadas) e gravação das medalhas |
| `feed.ts` / `feed-automatico.ts` / `feed-servidor.ts` | Regras do feed, regras dos posts automáticos (testadas) e gravação no servidor |
| `inicio.ts` | Separadores do Início (`?tab=`) |
| `push-sender.ts` / `push-ativo.ts` | Envio de push (mensalidade, aviso, responsável, graduação, conquistas, feed) e gate `VERCEL_ENV=production` |
| `relatorio-alunos.ts` | Regras do relatório de alunos (alertas; testadas) |
| `fetch-all-presencas.ts` | `fetchAllPresencasDias` — lê todas as presenças por páginas (um `select` simples não traz tudo) |
| `turma-tags.ts` | Etiquetas visuais das turmas (GB1/GB2…) |
| `comprimir-imagem.ts` | Compressão de fotos no cliente (WebP → JPEG) |
| `tema.ts` | Regras puras do modo escuro (`ROTAS_COM_TEMA`, `scriptTema()`) |
| `senha.ts` / `login-client.ts` | Regra de password (8+ caracteres com maiúscula, minúscula e número — tem de bater com a policy do Supabase Auth) e login pelo route handler |
| `send-contract-email.ts` / `mailer.ts` | Email do contrato (Nodemailer/Gmail) |
| `contrato.ts` | `URL_CONTRATO_PDF` — o PDF do contrato (link no `/cadastro` e anexo do email) |
| `phone.ts` / `utils.ts` | Formatação de telefone; `cn()` e utilitários |

O cadastro tem a lógica pura ao lado da rota, não em `src/lib/`: `src/app/cadastro/wizard.ts` (ecrãs por tipo, progresso, validação por ecrã, datas e idade, passagem de menor para filho, pedido a `concluirCadastro`, `classificarEmail`) e `rascunho.ts` (rascunho no `localStorage` e ecrã de retoma), ambos testados com vitest; `ui.tsx` tem os primitivos dos ecrãs e `conta-auth.tsx` as chamadas ao Supabase Auth.

A lógica dos lançamentos financeiros e da aula experimental não tem biblioteca própria: está em `src/app/admin/financeiro/contas/actions.ts` e `src/app/aula-experimental/actions.ts`.

---

## 10. Cores e design

Tokens em `src/app/globals.css` como canais RGB (`--brand: 204 0 0`) → o Tailwind gera `bg-brand/10` etc. **Nada de `oklch()`**: o tablet é Safari 15 (só suporta a partir do 15.4).

```javascript
// tailwind.config.ts — preferir os semânticos em código novo
brand / brand-dark / brand-light   // #CC0000 / #990000 / #E31E24
ink        // #0A0A0A — headers escuros
canvas     // #F5F5F5 — fundo das páginas
surface    // #FFFFFF — cards
success / warning / destructive
whatsapp / whatsapp-dark          // botões "Falar com o Carlos"
fg / fg-muted / line              // texto principal / secundário / bordas (--fg, --fg-muted, --line em globals.css)
subtle / fg-subtle / line-strong     // fundo de blocos, texto terciário, borda forte (têm valor próprio em `.dark`)
// gb-blue, gb-black, gb-gray… continuam como aliases (gb-blue é o vermelho, nome histórico)
```

Utilitários: `pt-header` (40px ou notch + 16px), `pt-safe`, `pb-safe`, `pb-sheet`, `pb-bottom-nav`; `duration-fast`/`duration-base` + `ease-out-expo`; `animar-entrada` / `animar-lista` (entrada de conteúdo). Texto nunca abaixo de 12px (`text-xs`). Avatares de utilizador em `<img>` (URL sobrescrito no upload), logos em `next/image`. O viewport usa `viewportFit: "cover"` e **não bloqueia o zoom** — em ecrãs táteis os campos ficam ≥16px para o iOS não fazer zoom ao focar.

**Modo escuro:** classe `dark` no `<html>`, só nas rotas do aluno (`/admin` e `/tablet` ficam sempre claros — o tablet é Safari 15). Os ficheiros do aluno usam só tokens semânticos (`bg-surface`, `bg-canvas`, `bg-subtle`, `text-fg*`, `border-line*`…); cores fixas de propósito (ex.: caixa branca do QR) levam o comentário `tema: fixo` na mesma linha ou na anterior. O guarda `src/lib/tema-cores.test.ts` falha com `bg-white`, `text-gray-N`, `text-ink`… Canais RGB em `.dark` de `globals.css`, nunca `oklch()`.

**Theme color PWA:** `#ED1C24` · **Fonte principal:** SF Pro Display (local woff2) + Geist · **Locale:** pt-PT · **Interface:** português europeu · **Código:** inglês · **Mobile-first**

---

## 11. Padrões e convenções

- **Nada se apaga em produção sem backup** (regra do dono, 2026-11-12): antes de qualquer `delete`/`drop`/`truncate`, remoção no Storage ou alteração destrutiva em produção, fazer backup verificado (tabela `<tabela>_backup_AAAAMMDD` em produção + export para o repo, contagens conferidas) e pedir confirmação ao dono no momento. As tabelas de backup não se apagam. Dev e E2E usam o staging desde o T2; a regra vale para tudo o que corra contra a produção (MCP, SQL Editor, scripts)
- `createAdminClient()` para queries no dashboard e mutations admin (contorna RLS)
- `Promise.all()` para queries paralelas em Server Components
- `dynamic(() => import(...), { ssr: false })` — **apenas em Client Components** para `@zxing/browser`
- Server Actions retornam `{ ok: boolean; erro?: string }` e chamam `revalidatePath()` após mutations
- Imagens de upload comprimidas no cliente (WebP, ou JPEG quando o browser não gera WebP) antes do upload
- Rotas do aluno (`(app)`) e `admin/` têm `loading.tsx` com skeleton do formato real (header com o título já conhecido); as sub-rotas de `admin/` herdam o de `admin/` (só `admin/alunos/[id]` tem o seu). Rota nova do aluno = `loading.tsx` novo; as páginas públicas não têm
- Navegação interna com `<Link>` (prefetch); `router.push` só para redirecionar depois de uma acção (ainda há ~22 em 10 ficheiros, ex. `NovoAlunoForm`, `AlunoEditView`, `TurmaEditView`)
- Plano da Fase 15 (concluída) em `docs/plano-fluidez-ui.md`; desenho e planos do feed/modo escuro em `docs/superpowers/` (specs e plans, todos implementados); histórico PR a PR em `docs/CHANGELOG.md`
- Confirmações: `confirmar()` de `@/components/ConfirmDialog` — nunca `window.confirm()`/`alert()`
- Resultado de acções (apagar, guardar, reservar): `toast.success` / `toast.error` do `sonner`. Erros de validação de formulário ficam inline, junto ao campo
- Modais: `<Dialog>` de `@/components/ui/dialog`; conteúdo que lê um objecto (ex.: `deleteTarget.x`) fica dentro de `{obj && (<DialogContent>…)}` para não rebentar na animação de saída

---

## 12. Regras críticas aprendidas em produção

| Problema | Solução |
|----------|---------|
| Queries admin retornam vazio | Usar `createAdminClient()` — RLS bloqueia com anon key |
| Aluno não vê nome/foto de outro aluno ou do professor | RLS de `profiles` só deixa ler o próprio, os dependentes e (staff) todos — protege IBAN/NIF/telefone. Dados de outras pessoas vêm do servidor com `createAdminClient()` e só as colunas necessárias (ex.: ranking, reservas em `/aulas`, professor no histórico de graduações) |
| Câmera não funciona no tablet | HTTPS obrigatório; HTTP bloqueia API de câmera |
| `@zxing/browser` quebra SSR | `dynamic(..., { ssr: false })` só em Client Components |
| `pgcrypto` indisponível | Habilitar extensão explicitamente no Supabase |
| UIDs em SQL sem aspas | Sempre aspas simples corretas nos UUIDs |
| Middleware redireciona actions | Detectar header `next-action` antes de redirecionar |
| Perfil incompleto bypassa onboarding | Usar `user_metadata.onboarding` (não query ao DB — zero round-trips) |
| Enum `responsavel` em falta no DB | Adicionar ao enum Postgres antes de usar no código |
| Índice único em `aulas` incompleto | Incluir `horario` — mesmo dia com horas diferentes gerava conflito |
| Link de reset de password vai para `/login?erro=confirmacao` | `resetPasswordForEmail` usa fluxo OTP (`token_hash+type=recovery`), não PKCE — o callback tem de tratar ambos os casos com `verifyOtp` |
| Dev/e2e a enviar push a alunos reais | Dev e e2e usam o staging desde o T2, mas as chaves VAPID continuam as mesmas da produção. Push só sai com `VERCEL_ENV=production` (`pushAtivo` em `src/lib/push-ativo.ts`); fora de produção as escritas de deduplicação (`notificacoes_*_enviadas`, `conquistas.notificada_em`) também são saltadas, para não gastar o "já notificado" |
| Push de mensalidade não chega a dependentes | Dependentes (`sem_login=true`) não têm push subscription própria — buscar na tabela `dependentes` e substituir pelos IDs dos responsáveis antes de consultar `push_subscriptions` |
| `/api/push/send` bloqueada pelo middleware | Adicionar à lista de paths públicos — é chamada pelo Vercel Cron sem sessão de utilizador |
| Pódio do feed a notificar duas vezes | O cron `feed_podio` corre todos os dias mas só publica nos dias 1 a 3 do mês (Lisboa; `dry` ignora a janela), para um post apagado não ressuscitar com novo push; é idempotente por mês (`referencia` única). Só manda push quem **insere** o post: se já existia ou o insert dá 23505 (outro pedido ganhou), não há push |
| `proxy.ts` não suportado no Vercel | Usar `middleware.ts` (hoje `src/middleware.ts`) — em 2026-05 o Vercel não reconheceu `proxy.ts` como middleware. O Next 16 renomeou oficialmente o ficheiro para `proxy.ts` e deixou `middleware` deprecated; **não migrar sem testar** em produção com rollback à mão |
| Reset de password abre "link inválido ou expirado" | O template "Reset Password" do Supabase é o `{{ .ConfirmationURL }}` por defeito (fluxo PKCE: só funciona no mesmo browser que pediu o reset). **Resolvido em 2026-10-29.** Código no PR #72 (página `/nova-senha` com botão "Continuar", ver 6.2) + configuração no Dashboard do Supabase, já aplicada e testada (pedido no PC, link aberto no telemóvel): Authentication → Email Templates → Reset Password usa o link `{{ .SiteURL }}/nova-senha?token_hash={{ .TokenHash }}&type=recovery`, e o **Site URL** (Authentication → URL Configuration) passou de `http://localhost:3000` para `https://gracie-barra-app.vercel.app` (as Redirect URLs `http://localhost:3000/**` e `https://gracie-barra-app.vercel.app/**` mantêm-se). Se o Site URL voltar a `localhost`, os links dos emails quebram. Rollback do template: `{{ .ConfirmationURL }}`; o código serve os dois formatos |
| Login do tablet/iPad (Safari 15) falha em silêncio | O tablet da recepção é um iPad Air em iPadOS 15. Manter `.browserslistrc` com `safari >= 15` / `ios_saf >= 15`; autenticar por route handler (`/api/auth/login`) + `window.location.assign()`, não Server Action + `router.push()`; diagnosticar com `?debug=1` (`DebugConsole`). Sem `oklch()` nas cores |
| Migration do repo diverge da BD | Resolvido no T1 (2026-11-12) com a baseline — ver "Migrations: baseline de produção" na secção 7. Não voltar a correr SQL de schema à mão no Dashboard: fazer sempre migration no repo e confirmar com `verificar-schema.sql` |
| Função colada no Dashboard a partir do Windows | Fica com fins de linha CRLF no corpo (`gerar_qr_token`, `registrar_presenca_por_token`). Inofensivo, mas muda o md5; `verificar-schema.sql` ignora `\r` |
| "Esqueci a senha" diz que enviou, mas o email não chega | Pode não haver conta no Auth com esse email: o Supabase responde "ok" a `/recover` mesmo assim, para não revelar que emails existem. Ver `auth.users` e `auth.audit_log_entries` (`user_deleted`). Apagar um utilizador do Auth deixa o perfil em `profiles` sem conta. Para o recuperar: `admin.createUser({ id: <id do perfil>, email, email_confirm: true })`, sem password (o trigger `handle_new_user` faz `ON CONFLICT DO NOTHING` desde 2026-11-02); depois a pessoa usa `/esqueci-senha` |
| Hook RTK (se o utilizador o tiver) esconde merges no `git log` e faz `grep` varrer `.claude/worktrees/` | Usar `rtk proxy git log …` / `rtk proxy grep …`, ou as ferramentas Grep/Glob |

---

## 13. Débitos técnicos conhecidos

| Débito | Impacto | Prioridade |
|--------|---------|------------|
| **Multi-tenancy "fantasma"** | `academias` e `academia_id` (12 tabelas, nullable, sem default) existem mas **nada no código os usa** (confirmado em 2026-10-29): as RLS filtram só por `perfil`, as páginas admin usam `createAdminClient()` com `select("*")`; numa análise de 2026-07-23 o RPC do QR e `/api/admin/delete-user` também não verificavam tenant. **Bloqueio duro para vender a uma 2.ª academia** — resolve-se no item **1.1** do roadmap (secção 15) | Alta |
| Valores da academia e regras de negócio escritos no código | ~50 sítios com o nome da academia, WhatsApp e "Carlos" em textos, bloqueio de 10 dias copiado em 5 ficheiros — inventário na secção 16; resolve-se no item **1.3** | Alta (só para comercialização) |
| Dia de vencimento por defeito inconsistente | `/cadastro` gera mensalidades no dia 5 (`cadastro-actions.ts`), mas `NovoAlunoForm.tsx` sugere dia 10 | Baixa |
| Locale misturado na moeda | `FinanceiroView.tsx` formata EUR com `pt-BR`; o resto da app usa `pt-PT` | Baixa |
| Testes E2E cobrem 7 fluxos (`cadastro`, `presenca`, `financeiro`, `gamificacao`, `feed`, `tema`, `reset-senha`); `financeiro.spec.ts` tem 2 testes que falham na árvore limpa ("marks mensalidade as pago" / "unmarks"): **19/21 no staging é o estado de referência** (era "7/9" quando se contava só a produção); o `cadastro.spec.ts` cobre o wizard (+2 testes em 2026-12-02, ainda por correr: o projecto `luakxrtecetdkccoctzm` passou a ser a BD do academia-app em 2026-11-13 e não há BD de teste com o schema de Famalicão; o teste do Concluir só corre com `E2E_CONCLUIR=1`). Testes unitários (12 ficheiros) para a lógica pura de `src/lib` (gamificação, feed, Início, push, tema, relatório de alunos, ambiente, presença manual) e do wizard de cadastro (`src/app/cadastro/wizard.ts`, `rascunho.ts`) | Risco em refactors; não culpar a mudança em curso pelas 2 falhas sem confirmar | Média |
| Restos do E2E em produção | Os E2E correram na produção até ao T2. **Feito em 2026-11-13:** os 13 perfis órfãos `e2e-cadastro-…@graciebarrafamalicao.app` (o spec apagava o utilizador e deixava o perfil; corrigido no T2) foram apagados de `public.profiles` com 2 linhas de `aluno_modalidades`; backup em `supabase_migrations.profiles_backup_20261113` e `supabase_migrations.aluno_modalidades_backup_20261113` (**não apagar**) e em `supabase/backups/profiles_e2e_orfaos_2026-11-13.json`. **Falta:** os utilizadores de teste `test-aluno@…` e `test-admin@…` (ocultos do ranking) com os seus perfis e dados de E2E — apagar do Auth só com backup + confirmação do dono (§11) | Baixa |
| Cadastro sem rollback transaccional | Perfis parciais se mensalidades falharem | Média |
| Uploads de Storage não atómicos | Ficheiros órfãos se DB falhar a seguir | Média |
| Race condition na capacidade de aulas | Exceder lotação com utilizadores simultâneos | Baixa (academia pequena) |
| Componentes com 900+ linhas | `AlunoEditView.tsx` (~1580), `ContaView.tsx` (~910, ainda a crescer) — difíceis de manter. O `CadastroForm.tsx` (era ~2020) passou a ~350 linhas com o wizard: os ecrãs estão em `src/app/cadastro/passos/` | Baixa |
| ~36 avisos de lint em código legado | 0 erros. 23 vêm de regras rebaixadas a aviso em `eslint.config.mjs` (`no-explicit-any` 11, `set-state-in-effect` 9, `purity` 3); os outros 13 são `no-unused-vars` 7, `no-img-element` 5, `exhaustive-deps` 1. Voltar a erro depois de corrigidos | Baixa |
| Código/ficheiros mortos | `src/components/FaixaBelt.tsx` (ninguém importa); `@radix-ui/react-toast`, `react-avatar`, `react-separator` instalados sem uso; `public/fonts/* - Copia.woff2` duplicados; `img_2303.jpeg_…jpg` solto na raiz | Baixa |
| `router.push` em vez de `<Link>` e overlays `fixed inset-0` à mão | ~22 `router.push` (a maioria redirecciona após acção); `GaleriaAlbumView.tsx` (lightbox) e `TabletScanner.tsx` ainda não usam `ui/dialog` | Baixa |
| Número de WhatsApp fixo no código | `wa.me/351922296501` (+351 922 296 501, Carlos) em 5 sítios — ver secção 16; sai no item 1.3 | Média |

---

## 14. Estado actual das funcionalidades

### ✅ Implementado e em produção

| Fase | Funcionalidade | Notas |
|------|---------------|-------|
| 1 | Auth + Perfil | Login por email + password (route handler), cadastro com código OTP de confirmação, reset de password, perfil completo |
| 2 | QR Code base | Rotas `/presenca`, `/tablet`, `/tablet/login` |
| 3 | Fluxo QR completo | Geração, leitura, polling, confirmação, bloqueio financeiro |
| 4 | Perfil do aluno | Upload de foto, edição de dados, calendário de presenças |
| 5 | Painel admin | CRUD de alunos, filtros, busca, visualizar presenças |
| 6 | Gestão financeira | Mensalidades, status automático, marcar pago/pendente, edição inline, eliminar, editar mês de referência em lote |
| 7 | Turmas e reservas | CRUD turmas, editar horário, excluir aula com reservas, geração de aulas, reservar/cancelar, etiquetas visuais por turma (`turma-tags.ts`), lista de quem reservou cada aula com avatares expansíveis. Em produção o QR **não** exige reserva (ver 6.4) |
| 8 | Graduações | Registo de promoções, timeline visual, faixas adulto + infantil, elegibilidade automática por requisitos |
| 9 | Dashboard admin | KPIs, gráfico de presenças (`PresencasChart`, SVG/div à mão), alunos ausentes, últimas graduações |
| 10 | Relatórios | Excel/CSV de presenças e financeiro, PDF com logo Gracie Barra, página admin `/admin/relatorios` (ver também "Relatório de alunos") |
| 11 | Avisos | CRUD admin, publicar/fixar, badge de não lidos |
| 12 | Galeria de fotos | Álbuns, upload múltiplo, lightbox com teclado |
| 13 | Dependentes | 3 tipos de cadastro, QR multi-aluno, pai vê filhos |
| 14 | PWA | Manifest, service worker, splash screens iOS, install prompt, offline |
| — | Tablet melhorado | Câmera frontal/traseira toggle, presença manual sem QR, batch manual entry |
| — | Importação histórica | Admin selecciona dias em calendário para importar presenças antigas |
| — | Frequência semanal | Painel de semanas com 0/1/2/3+ treinos no perfil admin do aluno |
| — | Categoria adulto_infantil | Alunos que treinam nos dois grupos vêem turmas de ambas as categorias |
| — | Email de contrato | Enviado automaticamente no cadastro (aguardado, mas nunca bloqueia o registo — ver 6.5) |
| — | **Aula experimental pública** | `/aula-experimental` sem login: o visitante escolhe uma turma marcada `apenas_experimental`/disponível e fica registado em `agendamentos_experimental`; depois abre o WhatsApp da academia. Migração `20260720145247_aula_experimental_publica.sql` |
| — | **Financeiro: contas a pagar/receber** | Submódulo `/admin/financeiro/*` além das mensalidades: lançamentos avulsos (`lancamentos_financeiros`, com `aluno_id` opcional) com parcelamento (N parcelas, intervalo em dias; apagar "só esta" ou "todo o parcelamento"), fornecedores, clientes, plano de contas hierárquico, formas de pagamento, filtros por mês/ano e período, KPI "A receber" que inclui mensalidades pendentes. Mensalidades: o status "atrasado" é derivado do vencimento (`getEffectiveStatus`), não só gravado. Entra nos relatórios |
| — | **Modal de notificações (sino)** | Sino no Início abre `NotificacoesModal` com os avisos e alertas recentes |
| — | **Privacidade de `profiles` e colunas protegidas** | RLS restrita (aluno só lê o próprio, dependentes; staff todos) + trigger `tg_profiles_proteger_colunas` — ver secções 7 e 12 |
| — | Auth guard nas actions | `requireAdmin()` / `requireTablet()` em todas as Server Actions |
| — | Histórico filtro pessoa | Alunos filtram histórico de presenças por pessoa (self ou dependentes) |
| — | Monitorização erros | Sentry (`@sentry/nextjs`) integrado, mapeamento de source maps em Vercel |
| 16 | **Notificações push + WhatsApp** | Web Push via `web-push` + VAPID keys; tabelas `push_subscriptions`, `notificacoes_graduacao_enviadas` e `notificacoes_mensalidade_enviadas`; Vercel Cron (UTC, ver tabela na secção 4); push de aviso fire-and-forget em `avisos-actions.ts`; o push de mensalidade (vence amanhã/hoje/atraso) abre `/conta`, onde Mensalidades começa aberta se houver alguma por pagar; botão WhatsApp em `/conta` › Mensalidades quando mensalidade atrasada |
| — | **Bloqueio financeiro em reservas** | Mensalidade atrasada ≥10 dias bloqueia QR, presença manual e reservas de aulas; helper RPC `verificar_bloqueio_financeiro`; `AulasView` mostra botão desabilitado com aviso âmbar |
| — | **Card "aptos a graduar" no Início** | Admin e professor vêem no Início (`/perfil`, separador Feed, acima de "Nova publicação") um card recolhível, fechado por defeito, com alunos que cumprem requisitos de graduação |
| — | **Email no card do aluno** | `AlunoEditView` mostra campo email (read-only) buscado via `admin.getUserById`; ocultado para dependentes (`sem_login=true`) |
| — | **Push para dependentes via responsável** | `push-sender` faz lookup em `dependentes` para substituir IDs de dependentes pelos dos responsáveis antes de buscar subscriptions |
| — | **Push de avisos inclui professores** | Notificações de avisos publicados enviadas a alunos E professores |
| — | **Modal de mensalidade em atraso** | Atraso ≥2 dias (próprio ou de dependente) → modal 1x/dia no layout `(app)` com WhatsApp do Carlos; some quando a mensalidade é paga |
| — | **Modal de aptos a graduar (2x/semana)** | Admin/professor vêem em `/perfil`, no 1º acesso a partir de segunda e de quinta, aviso de que há alunos aptos (só se houver ≥1); controlo por conta em `user_metadata` |
| — | **Grupos de alunos** | `/admin/grupos` (CRUD inline); campo Grupo em novo aluno e ficha (todos os perfis menos responsável); filtro por grupo em Cadastros e Financeiro (totais seguem o filtro); `/cadastro` atribui o grupo padrão |
| — | **Modalidades** | `/admin/modalidades`; card Modalidades na ficha (valor por aluno, total, "Atualizar pendentes" quando muda); `mensalidades.itens` (jsonb) guarda a composição e `valor` continua a ser o total; detalhe "JJ 50 € · Capoeira 20 €" no Financeiro, ficha, perfil do aluno e relatórios; `turmas.modalidade_id` filtra `/aulas` e é validado em `reservar` |
| — | **Colégio e descontos** | Modalidade "Jiu-Jitsu · Colégio" 13 € com `desconta_noutro_local`: ao juntar uma modalidade de outro local, o editor passa o Colégio a "pago no colégio" (`cobrar=false`) e cria "Desconto aluno do Colégio −13 €" (editável); ao sair, reverte. Ficha mostra "Onde treina"; filtros de grupo (Cadastros, Financeiro) usam locais derivados; descontos manuais no editor |
| 17 | **Gamificação** | `/ranking` (mês/ano, Adultos/Kids pela regra da graduação, empates 1,1,3, opção de ocultar); `/conquistas` (sequência = semanas seg–dom com ≥2 aulas, semana sem ninguém na academia é pausa; medalhas de aulas 10–500, sequências 4–52, Mês perfeito, Top 3 do mês desde 2026-10, 1/2/3 anos). Regras em `src/lib/gamificacao.ts` (testadas com vitest); gravação em `src/lib/conquistas-sync.ts` — depois do QR (ecrã de confirmação), na presença manual do tablet (`after`) e no cron diário `type=conquistas` (`?dry=1` só conta). Push agrupado por pessoa; backfill antigo não gera push |
| — | **Relatório de alunos** | Aba "Alunos" em `/admin/relatorios`: modal com mês, filtro Ativos / Inativos / Ativos e inativos (inativos = status ≠ ativo; com inativos entra a coluna Status) e colunas (Nome fixo; Categoria, Vencimento, Valor, Plano, Alerta pré-marcadas e desmarcáveis) → Excel/PDF, uma linha por aluno, alertas primeiro. Alertas: sem mensalidade (só ativos; salvo plano a 0 €), valor ≠ plano, kids (< 16 anos) com valor de adulto, vencimento diferente do habitual do aluno (segunda-feira +1/+2 = dia empurrado do fim de semana). Regras em `src/lib/relatorio-alunos.ts` (testadas com vitest) |
| 18 | **Feed da academia (PR 1)** | `/perfil` é o Início com pílulas Feed · Ranking · Conquistas · Galeria; `/conta` = Minha conta. Staff publica/edita/apaga (texto + até 10 fotos); aluno/responsável/professor põem gosto e comentam. Tabelas `feed_*` + bucket `feed` (migrações `20261026120000_feed.sql` e `20261027120000_feed_jpeg.sql`, já aplicadas em produção). Push: novo post → alunos/responsáveis/professores activos (menos o autor); comentário → só o autor do post; gostos não notificam. Regras puras em `src/lib/feed.ts` (testadas); loaders partilhados `dados.ts` em ranking/conquistas/galeria. Desvio ao spec §5.2: sem linha "Notificações" em Minha conta (não existe toggle de push); a linha "Modo escuro" veio no PR 3 |
| 18 | **Feed (PR 2) — posts automáticos** | Autor "Gracie Barra Famalicão" (`autor_id` null); staff pode editá-los e juntar fotos. **Graduação**: `registrarGraduacao` publica "X recebeu a faixa Y." só com faixa nova que **sobe** (não só graus, nem o primeiro registo, nem correcções/descidas; ordem de `graduacao-rules`, infantis abaixo das de adulto), aluno visível no ranking e `data_graduacao` entre hoje e 7 dias atrás (Lisboa); nome como no ranking; sem push; `excluirGraduacao` apaga o post e as fotos. **Pódio**: cron diário `type=feed_podio` publica o Top 3 Adultos e Kids do mês anterior (regras do `/ranking`, mínimo 4 aulas, desde 2026-10 → o primeiro sai a 1 de novembro) com push a alunos, responsáveis e professores activos. Regras em `src/lib/feed-automatico.ts` (testadas), gravação em `src/lib/feed-servidor.ts`, cartões `PostGraduacao`/`PostPodio`. Migração `20261028120000_feed_dados.sql` (coluna `dados`) já aplicada |
| 18 | **Modo escuro (PR 3)** | Segue o sistema por defeito; interruptor em Minha conta › Preferências guarda a escolha por dispositivo (`localStorage["tema"]`), sem flash no carregamento (script no `<head>`). Cobre as páginas do aluno (grupo `(app)`), Minha conta e feed; `/admin` e `/tablet` ficam sempre claros. ~260 cores fixas passaram a tokens semânticos (`subtle`, `fg-subtle`, `line-strong` novos) com guarda em vitest; `theme-color` e Toaster seguem o tema. Regras puras em `src/lib/tema.ts` (testadas), `TemaScope` + `useTema`. Sem migração de BD |

### ❌ Por implementar

Tudo o que falta vem do roadmap comercial ([`docs/roadmap-saas.md`](docs/roadmap-saas.md)); a coluna **Estado** desse ficheiro é a fonte de verdade. Ordem e skills: secção 15 e plano mestre.

> **Desde 2026-11-13 o roadmap comercial (1.1 em diante) faz-se no repo `renannsanches/academia-app`**, um produto separado; este repo só recebe correcções e melhorias pedidas pelo dono. No academia-app já estão feitos o 1.1 (multi-academia) e o 1.3 (configuração por academia), e o 1.2a (Stripe) está planeado. Os "Por fazer" abaixo referem-se a esta app.

| # | Funcionalidade | Esforço | Estado |
|---|---------------|---------|--------|
| T1 | Reconciliar migrations do repo com a BD de produção | M | ✅ Feito (2026-11-12): baseline + `verificar-schema.sql` + staging 11/11 igual |
| T2 | Ambiente de teste separado (Supabase branch/staging + Preview da Vercel) | M | ✅ Feito (2026-11-13): dev, E2E e previews no staging com seed; E2E recusa a produção |
| 1.1 | **Multi-academia**: `academia_id` em todas as tabelas, RLS por academia, papéis por academia, criar academia, teste de isolamento | G | Por fazer |
| 1.2 | **Cobrança automática**: Stripe Connect (cartão, SEPA, Apple/Google Pay), Asaas (Pix, boleto), webhooks, nova tentativa, baixa automática, reembolso; pagamento manual mantém-se | G | Por fazer |
| 1.3 | **Configuração por academia** no lugar dos valores fixos (secção 16) | M | Por fazer |
| 1.4 | **Entrada e migração**: assistente de configuração, importar CSV, exportar tudo | M | Por fazer |
| 1.5 | **Cobrança do SaaS**: planos por alunos activos, teste de 30 dias, suspensão, painel super-admin | M | Por fazer |
| 1.6 | **Privacidade e menores**: consentimento parental, foto de menor só com autorização, exportar/apagar dados, textos legais, barreira <13 anos (EUA) | G | Por fazer |
| 1.7 | **Fiscal e marca** (decisões): exportação para software certificado AT, NF no Brasil, nome comercial | P | Por fazer |
| 2.1–2.8 | **Paridade** (por pedido dos pilotos): idiomas, videoteca por faixa (Bunny Stream — era o "vídeo no feed"), lembrete por email/WhatsApp, funil de aula experimental, alerta de evasão, assinatura digital, relatórios de negócio, totem configurável | P–M | Por fazer |
| Fase 3 | **Operação**: testes dos fluxos críticos, alertas de erro e backup testado, email com SPF/DKIM, limite e custo por academia, demo com dados fictícios, central de ajuda, páginas de venda | — | Por fazer |

**Fora do escopo da v1:** catraca e leitor facial, presença por foto com IA, loja e estoque, comissão de instrutores, integração com campeonatos, visão de várias filiais. App nas lojas só se os pilotos pedirem.

Fase 15 (UI/UX Polishing) está feita (PRs #61–#63); opcional: Barlow Condensed nos números (`docs/plano-fluidez-ui.md`).

### 🔀 PRs abertos em `renannsanches/gracie-barra-app` (não estão em produção)

Verificado em 2026-12-03 (`gh pr list`): além da tabela, estão abertos os antigos #11, #12, #17, #18, #20–#23, provavelmente todos obsoletos. Antes de os mergear, rebasear/reconciliar com `master` e ver se ainda fazem sentido; confirmar sempre com `gh pr list`.

| PR | Ramo | O que é | Nota |
|----|------|---------|------|
| #83 | `feat/cadastro-wizard` | Cadastro em wizard ("Quem vai treinar?" primeiro) | **Não mergear ainda**: o GitHub tem a versão com a falha da senha; a correção está só local. Ver `docs/superpowers/handoff/2026-12-03-cadastro-wizard.md` |
| #76 | `feat/ranking-periodo` | Ranking: escolher qualquer mês do ano ou o ano todo | Aberto desde 2026-11-02; por rever |
| #74 | `ccr-19d55bdd-hx374p` | Push: badge monocromático no ícone pequeno da notificação | Aberto desde 2026-11-01; por rever |
| #65 | `feat/home-compacta` | Home compacta por perfil + `/perfil/conta` | **Rascunho** ("validar antes do merge"). Anterior ao Início novo do feed (#67) e a `/conta` — provável conflito; talvez superado |
| #64 | `fix/aptos-graduar-noah-segundo` | Põe um aluno específico em 2.º na lista de aptos a graduar | Ajuste pontual de ordem. Em 2026-10-16 a produção chegou a correr este ramo antes do merge — comparar sempre o SHA do deploy |
| #52 | `fix/grupos-criar-ativo` | Botão "Criar grupo" sempre activo | Pequeno; verificar se `/admin/grupos` ainda tem o problema |
| #40 | `feat/push-lembrete-vencimento` | Push de lembrete de vencimento (dia 5) + cron mensal | Funcionalidade nova, por rever |
| #39 | `feat/mensagens-erro-auth` | Mensagens de erro de auth em PT-PT | Pode estar parcialmente superado por #42/#43 |
| #36 | `claude/graduation-list-display-5helk4` | Layout do card "Aptos a Graduar" (faixa grande cortava o nome) | Provável obsoleto: o card foi refeito (#37, depois Início/feed) |
| #34 | `claude/qr-device-inactive-classes-k8vGl` | Ocultar turmas inactivas na presença manual do tablet | Por rever |
| #31 | `feat/notification-bell-modal` | Modal de notificações no sino | **Obsoleto**: reposto em produção pelo #33 |
| #30 | `claude/dashboard-card-visibility-gEqJ3` | Nome completo no card Aptos a Graduar do dashboard | Provável obsoleto (ver #36) |
| #27 | `fix/mensalidades-duplicate-key-error` | Trata erro de chave duplicada em `gerarProximoMes` | Por rever; pode ainda ser um bug real |
| #26 | `claude/relaxed-ride-ezJWT` | Fluxo de redefinição de senha | **Obsoleto**: resolvido por #24/#29 |

---

## 15. Roadmap de produto — visão estratégica

Desde 2026-11-12 o rumo é **vender o app a outras academias**. O roadmap completo, com critérios de "pronto" e fontes, está em [`docs/roadmap-saas.md`](docs/roadmap-saas.md); a divisão em PRs e as skills a usar em cada item estão no plano mestre [`docs/superpowers/plans/2026-11-12-roadmap-saas-mestre.md`](docs/superpowers/plans/2026-11-12-roadmap-saas-mestre.md). Este resumo substitui os antigos Horizontes 2 (rede Gracie Barra) e 3 (white-label): o novo roadmap junta os dois.

### Horizonte 1 — Estabilização Famalicão *(concluído)*
Relatórios (Fase 10), testes E2E dos fluxos críticos, Sentry, push (Fase 16), UI polishing (Fase 15), gamificação (Fase 17), feed e modo escuro (Fase 18) — todos em produção. Ficou em aberto: o destino dos PRs abertos (secção 14). A reconciliação das migrations foi feita no T1 (2026-11-12).

### Fases do roadmap comercial

| Fase | Objetivo | Pronto quando | Estado |
|------|----------|---------------|--------|
| 0. Gate | Saber se alguém paga e de quem é o app | 3 de 15 donos dispostos a pagar; titularidade acordada por escrito | ✅ Concluída (confirmado pelo dono em 2026-11-12) |
| T. Pré-requisitos | Migrations fiéis à produção (T1) e ambiente de teste separado (T2) | Branch Supabase igual à produção; E2E e previews sem tocar na BD real | ✅ T1 (2026-11-12) e T2 (2026-11-13) |
| 1. Bloqueadores | Poder cobrar de uma segunda academia com segurança (1.1–1.7) | 3 academias-piloto a operar sem mexer no código | Por fazer |
| 2. Paridade | Fechar o que os concorrentes já têm (2.1–2.8), por pedido dos pilotos | Pilotos não citam falta de recurso ao cancelar | Por fazer |
| 3. Operação | Suporte e escala sem apagar incêndios | Erros monitorados, backup testado, ajuda publicada | Por fazer |

Lista de itens e estado: secção 14.

### Ordem de execução
1. **T1 → T2.** O 1.1 reescreve a RLS e o acesso a dados de todas as tabelas; sem migrations fiéis e ambiente de teste, isso seria testado em produção. Feitos a 2026-11-12/13: o 1.1 testa-se no staging.
2. **1.1 Multi-academia → 1.3 Configuração.** Quase tudo depende deles.
3. **1.2 Cobrança automática.** Só faz sentido com cada academia isolada.
4. **1.6 Privacidade e menores.** Antes de entrarem dados de academias de terceiros.
5. **1.4 Entrada e migração → 1.5 Cobrança do SaaS.**
6. **1.7 Fiscal e marca** em paralelo e cedo: o nome comercial define domínio e textos do 1.3.
7. **Piloto com 3 academias** (uma Gracie Barra, uma independente em Portugal, uma no Brasil).
8. **Fases 2 e 3** pela ordem do que os pilotos pedirem.

### Como se executa cada item
Ciclo de skills (detalhe no plano mestre, secção A): `superpowers:brainstorming` (spec em `docs/superpowers/specs/`) → `superpowers:writing-plans` → `superpowers:using-git-worktrees` → `superpowers:test-driven-development` + `superpowers:subagent-driven-development` → `code-review` (+ `security-review` em dados, RLS e pagamentos) → `superpowers:verification-before-completion` → `superpowers:finishing-a-development-branch`. Cada item tem ainda as suas skills de domínio (ex.: `database-design:postgresql-table-design` no 1.1, `payment-processing:stripe-integration` no 1.2 e 1.5, `legal:compliance-check` no 1.6).

### Decisões técnicas já tomadas
- `academia_id NOT NULL` em **todas** as tabelas (incluindo as que ainda não têm a coluna), papel por academia numa tabela de membros, tenant no JWT (`app_metadata`), RLS com `is_staff_of(academia)`.
- Como `createAdminClient()` ignora a RLS, todo o acesso por ele tem de filtrar `academia_id` explicitamente; RPCs, crons, Storage e `/api/admin/delete-user` também.
- Faixas e tempos por faixa/grau passam para configuração por academia (`graduacoes_config`), no lugar das constantes de `graduacao-rules.ts`.
- Pagamento manual (dinheiro, transferência) continua disponível ao lado do Stripe/Asaas.

### Decisões em aberto
Resolução do tenant (subdomínio vs academia do utilizador), `profiles.perfil` global vs papel só por academia, Stripe Connect Standard vs Express, nome comercial e domínio. Ver plano mestre, secção F.

---

## 16. Valores hardcoded a migrar para config (item 1.3)

Checklist do item 1.3 do roadmap: tudo isto passa para a configuração da academia. Pronto quando uma busca em `src/` não encontra o nome da academia nem `351922296501` (guarda em vitest prevista). Inventário de 2026-11-12.

| Valor | Localização actual |
|-------|--------------------|
| Nome da academia ("Gracie Barra", "Famalicão") — ~50 ocorrências | `alt="Gracie Barra"` em ~14 logos (`login/page.tsx`, `TabletScanner.tsx`, `InstallPrompt.tsx`…); cabeçalhos em `login`, `esqueci-senha`, `nova-senha`, `aula-experimental`, `GBLogo.tsx`, `AdminSidebar.tsx`, `InicioView.tsx`, `PageHeader.tsx`; 8 cabeçalhos de PDF em `RelatoriosView.tsx`; `CadastroForm.tsx`; metadata em `layout.tsx`; autor dos posts automáticos em `src/lib/feed.ts`; texto do push em `src/lib/push-sender.ts` |
| Email, contrato e logo do email | `src/lib/send-contract-email.ts`: remetente `graciebarrafamalicao@gmail.com` (e `GMAIL_USER` em env), URL do PDF do contrato e do projecto Supabase escritos à mão, assunto, HTML e nome do anexo |
| WhatsApp da academia (`351922296501`) | `AulaExperimentalForm.tsx` (`WHATSAPP_NUMERO`), `MensalidadeAtrasoModal.tsx`, `MensalidadeVencidaBanner.tsx`, `ContaView.tsx`, `send-contract-email.ts` |
| Nome do contacto ("Carlos") em textos | `(app)/layout.tsx`, `MensalidadeAtrasoModal.tsx`, `ContaView.tsx`, `NotificacoesModal.tsx`, `push-sender.ts`, `tablet-actions.ts`, `resultado-qr.ts`, `turmas-actions.ts`, `aulas-actions.ts`, `AulasView.tsx` |
| Dia de vencimento (5) | `cadastro-actions.ts` (`new Date(y, m, 5)`), `AlunoEditView.tsx` (`…-05`); `NovoAlunoForm.tsx` sugere 10 (secção 13) |
| Bloqueio por atraso (10 dias) | `src/lib/mensalidade-status.ts` (`isBloqueadoFinanceiramente`) **e** cópias em `(app)/aulas/page.tsx`, `aulas-actions.ts`, `turmas-actions.ts`, `tablet-actions.ts`; RPC `verificar_bloqueio_financeiro`; escalões 3/7/10 dias do push em `push-sender.ts` |
| Avisos de atraso (2 e 5 dias) | `(app)/layout.tsx` (`MODAL_THRESHOLD_DIAS`, `THRESHOLD_DIAS`) |
| Intervalos de presença (30 min, 1 h) e margem de aula (±2 h) | `PresencaView.tsx` (`INTERVALO_MIN_MS`, só no cliente); `tablet-actions.ts` (1 h e 120 min); janela 60/90 min da presença manual em `src/lib/presenca-manual.ts` |
| Sequência mínima (2 aulas/semana) e outras regras de gamificação | `src/lib/gamificacao.ts` (`META_SEMANAL`, `MIN_AULAS_TOP3`, `DIAS_SEM_PUSH`); outro "2" solto em `graduacao-rules.ts`; `JANELA_GRADUACAO_DIAS` em `feed-automatico.ts`; `SEMANAS_JANELA` em `aula-experimental/page.tsx` |
| Faixas e tempo por faixa/grau | Constantes em `src/lib/graduacao-rules.ts` (`ADULTO_MESES`, `ADULTO_MIN_MESES_FAIXA`, `INFANTIL_SEQUENCIA`, idades mínimas…); união `CorFaixa` em `src/lib/types.ts` |
| Preços de fallback (62 €/55 €) | `cadastro-actions.ts`; o valor normal já vem da modalidade padrão (tabela `modalidades`) |
| Moeda, fuso e locale | `formatarMoeda` (`src/lib/utils.ts`) e `formatarEuro` (`src/lib/modalidades.ts`) com " €"; `currency: "EUR"` em `RelatoriosView.tsx` e nas páginas de contas; `"Europe/Lisbon"` em `gamificacao.ts`, `presenca-manual.ts`, `feed.ts`, `aviso-graduacao.ts`; `pt-PT` em ~15 sítios (incluindo `<html lang>`) |
| Org/project do Sentry e DSN do servidor | `next.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts` (configuração da plataforma, não da academia — fica fixo) |

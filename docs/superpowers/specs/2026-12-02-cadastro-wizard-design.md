# Cadastro em wizard — "Quem vai treinar?" primeiro

Aprovado pelo dono em 2026-12-02.

## Porquê

O `/cadastro` gera muita confusão. O dono confirmou três sintomas reais:

1. **Pais registados como aluno.** A escolha "Sou: Aluno / Responsável / Aluno e Resp." só aparece no passo 3, a meio de um ecrã com 12+ campos, e vem com "Aluno" pré-escolhido.
2. **Desistem a meio.** O passo 3 é um único ecrã enorme, e a barra de progresso já mostra 100 % aí.
3. **Código do email.** A pessoa sai para o Mail e volta. Se a página recarregou antes de verificar, volta às Boas-vindas sem nada. Ao tentar de novo, `verificarEmailExistente` encontra o utilizador **por confirmar** e responde "E-mail já cadastrado". Não há saída.

(O dono **não** apontou "dados errados" como problema.)

**Objectivo:** menos pais mal registados, menos desistências e nenhum beco sem saída no código.
**Não-objectivos:** mudar regras de negócio (limiar de idade, mensalidades, contrato), modo escuro (`/cadastro` não está em `ROTAS_COM_TEMA`), multi-academia e analytics.
**Anti-objectivo:** um wizard mais bonito que obrigue quem já tinha começado a recomeçar do zero.

## Abordagens consideradas

- **A. "Quem vai treinar?" primeiro, um tema por ecrã.** Rascunho guardado e progresso real. **Escolhida.** Resolve os três sintomas e mantém a conta antes dos dados (o middleware e `concluirCadastro` já assumem isso).
- B. Igual ao A, com a conta e o código no fim. Menos desistência no início, mas um código que falhe no fim custa mais, e obrigava a mexer no fluxo de sessão/`onboarding`.
- C. Mínimo: só partir o passo 3. A escolha do tipo continuava a vir depois do email e do código.

## Fluxo

| Ecrã (`PassoId`) | Quem vê | Conteúdo |
|------------------|---------|----------|
| `boas_vindas` | todos | como hoje |
| `quem` | todos | 3 cartões: **Eu** (`aluno`) · **O meu filho / filha** (`responsavel`) · **Eu e o meu filho** (`aluno_responsavel`) |
| `conta` | todos | email + senha + confirmar |
| `codigo` | todos | `InputOTP` (colar, `autocomplete="one-time-code"`), email visível + "Enganei-me no email", dica Spam/Promoções, reenvio a 60 s |
| `dados` | todos | nome, telemóvel e NIF obrigatórios. Data de nascimento obrigatória para quem treina. Título: "Os teus dados" / "Dados do responsável" |
| `faixa` | `aluno`, `aluno_responsavel` | "Estou a começar (branca)" pré-escolhido, ou "Já treino" → faixa e graus de adulto. Sem selector de categoria: quem treina por si é `adulto` |
| `filho-N` | `responsavel`, `aluno_responsavel` | um ecrã por filho: nome, nascimento e NIF obrigatórios, categoria calculada, faixa e graus. "Remover este filho" no topo a partir do 2.º. "+ Adicionar outro filho" antes de "Continuar" |
| `contrato` | todos | contacto de emergência, nota de privacidade, checkbox com link para o PDF real do contrato |
| `rever` | todos | resumo por blocos com "Editar" → **Concluir inscrição** |
| pronto | todos | "Tudo pronto" → **Entrar na app** (`/perfil`, a sessão já existe) |

Regras de UX:
- "Passo X de N" conta de `quem` a `rever`. N depende do tipo e do número de filhos, e só o `rever` chega a 100 %.
- Cada ecrã é um `<form>`: Enter avança. O botão principal fica desactivado até o ecrã estar válido, e os erros aparecem inline com `aria-live`.
- Ao mudar de ecrã, o foco vai para o `<h1>`. O "voltar" do browser/Android recua um ecrã. Com sessão, nunca recua para `conta`/`codigo`/`boas_vindas`: fica em `quem`.
- "Editar" no Rever abre o ecrã. O botão principal diz "Guardar e voltar ao resumo" e volta ao `rever`.
- Menor como "Eu" (≤16 anos): **um** aviso, "Menores de 17 anos inscrevem-se através de um pai ou mãe.", com um botão que leva ao `quem`.

## Retoma e rascunho

- O rascunho fica em `localStorage["cadastro-rascunho"]` (passo, se está à espera do código, estado do formulário). **Nunca guarda a senha.** Apaga-se ao concluir.
- O `signUp` grava `tipo_cadastro` em `user_metadata` junto de `onboarding: true`.
- No arranque:
  - com sessão `onboarding`: **sem a marca da senha deste dispositivo** (ver abaixo) vai sempre a `codigo`, só com os campos da senha; com ela, vai ao rascunho se o email bater (`conta`/`codigo` passam a `dados`), senão a `dados`, com o tipo vindo do metadata, ou a `quem` se não houver tipo;
  - sem sessão, com um rascunho à espera do código, vai a `codigo`; com um rascunho antes da conta, vai a esse passo; em qualquer outro caso, `boas_vindas`.
- Email por confirmar: em vez de "já cadastrado", reenvia o código ("Já tinhas começado com este email: enviámos um código novo."). Email confirmado: "Este email já tem conta. Inicia sessão para continuar.", com link para `/login` (o middleware leva quem ainda está em `onboarding` de volta ao `/cadastro`).

## Decisões do construtor (calls)

- A data de nascimento passa a ser **obrigatória** para quem treina (o próprio e os filhos). Sem ela, o aviso de menor não funciona e um filho levava o preço de adulto (`calcularIdade(null)` devolve 99 em `cadastro-actions.ts`).
- A faixa por defeito é `branca` com 0 graus (hoje é `null`).
- A categoria de um filho é só de leitura: < 16 → `infantil`, a partir dos 16 → `adulto`. O servidor aplica a mesma regra pela data de nascimento.
- "+ Adicionar outro filho" fica disponível quando todos os filhos estão preenchidos. Se faltar preencher outro filho, o ecrã indica qual.
- Os ecrãs passam a Tailwind com os tokens. O aspecto mantém-se: botões redondos de 56px, títulos grandes, Boas-vindas e Pronto escuros.

## O que fica igual

`concluirCadastro` (assinatura e efeitos), o middleware, a regra de senha (`src/lib/senha.ts`) e o email do contrato.

## Senha depois do código (revisão de segurança)

- Uma conta por confirmar pode ter sido criada por outra pessoa, com a senha dela (`signUp` com o email da vítima). O código só prova o email; por isso, **depois do `verifyOtp` a senha que esta pessoa escreveu vai para a conta** (`updateUser({ password })`, `same_password` conta como sucesso) e as outras sessões são fechadas (`signOut({ scope: "others" })`). Só então se passa aos dados. Vale para todos os caminhos (`signUp` novo ou reenvio).
- A senha só vive em memória. Recarregar no `codigo` antes de verificar pede a senha outra vez (criar + confirmar, regras de `senha.ts`) antes de verificar.
- Se a senha falhar depois de o código ser aceite (código já gasto), fica-se no `codigo`, só com os campos da senha e "Guardar senha", sem pedir código novo, e "Sair e recomeçar" (`signOut`, apaga rascunho e marca, volta às Boas-vindas) para ninguém ficar preso.
- **Marca da senha:** `localStorage["cadastro-senha-definida"]` = email, escrita **só** quando `definirSenha` corre bem (chave à parte do rascunho, por isso um rascunho velho ou outro separador nunca a cria) e apagada com o rascunho (concluir, sair e recomeçar). Uma sessão `onboarding` sem ela vai sempre à senha: link de confirmação do email, outro dispositivo, armazenamento bloqueado, senha que falhou. O `user_metadata` não serve de prova (o cliente escreve-o). `passoPermitido` e o render só deixam o `codigo` enquanto a senha não estiver definida nesta sessão (nem pelo voltar do browser). Quem entra por `/login` a meio do registo passa também por este ecrã (pode escrever a mesma senha).

# 07 — Plano de Sprints do MVP

**Status:** Planejamento
**Estrutura do repositório:** monorepo (`frontend/`, `backend/`, `docs/`, `CLAUDE.md` na raiz)

> Este documento substitui qualquer versão anterior do plano de sprints. As tarefas abaixo já refletem as decisões registradas em `05-decisoes-tecnicas.md` — em especial: **não existe entidade `Bank`** e **`status` de transação é sempre derivado, nunca uma coluna gravada**.

## Como usar este documento

Cada sprint é uma etapa pequena e verificável. **Não pedir ao Claude Code para construir o projeto inteiro de uma vez.**

Para cada sprint:

1. Leia o objetivo da sprint abaixo.
2. Peça ao Claude Code para ler `CLAUDE.md` + os arquivos relevantes de `/docs`.
3. Peça a análise/plano da sprint — **sem implementar ainda** (Plan Mode).
4. Entenda os conceitos envolvidos; tire dúvidas antes de aprovar.
5. Confirme e peça a implementação, restrita ao escopo da sprint.
6. Revise o código produzido (diff).
7. Rode testes manuais e automatizados.
8. Pergunte por que a solução foi construída daquela forma.
9. Só avance para a próxima sprint quando compreender o resultado.

O Claude Code é tratado como **pair programmer**, não substituto do estudo.

---

# Sprint 00 — Preparação do projeto (monorepo)

### Objetivo

Criar a base do repositório único, com `frontend/` e `backend/` como subpastas.

### Tarefas

- [x] Inicializar repositório Git na raiz (`FinControl/`), já contendo `CLAUDE.md` e `docs/`.
- [x] **Você cria** o repositório remoto no GitHub (vazio, sem README/`.gitignore`) e conecta com `git remote add origin` + `git push` — não delegar essa parte ao Claude Code.
- [x] Criar estrutura de pastas `frontend/` e `backend/`.
- [x] Configurar `.gitignore` na raiz, cobrindo os dois lados (`node_modules`, `.env`, `dist/`, `build/`).
- [x] Criar `.env.example` em `backend/` (`DATABASE_URL`, `JWT_SECRET` como placeholder, `PORT`) e em `frontend/` (`VITE_API_URL`).
- [x] Definir padrão de commits: Conventional Commits em inglês, com escopo `frontend`/`backend` quando a sprint tocar os dois lados.
- [x] Configurar lint (ESLint) e formatter (Prettier) — uma configuração em cada subpasta.
- [x] Criar `README.md` inicial na raiz.
- [x] Definir estratégia de branches: `main` protegida, uma branch por sprint (`feature/sprint-XX-nome`), merge via PR.

### Estudo

Git, variáveis de ambiente, organização de monorepo, linting, formatação.

### Critério de conclusão

O projeto inicia localmente com estrutura limpa; o Claude Code, ao abrir na raiz, carrega `CLAUDE.md` e enxerga `docs/`, `frontend/` e `backend/` na mesma sessão.

---

# Sprint 01 — Arquitetura e stack

### Objetivo

Confirmar, em código de configuração, as decisões já registradas em `04-arquitetura.md`.

### Tarefas

- [x] Inicializar projeto Vite + React em `frontend/`.
- [x] Inicializar projeto Node + Express em `backend/`.
- [x] Instalar e configurar Prisma em `backend/` (sem gerar schema ainda).
- [x] Configurar conexão inicial com PostgreSQL local.
- [x] Registrar em `05-decisoes-tecnicas.md` qualquer decisão nova tomada nesta sprint (ex: versão exata de dependências).

### Estudo

Arquitetura cliente/servidor, REST, HTTP, ORM, PostgreSQL.

### Critério

Toda escolha possui justificativa documentada.

---

# Sprint 02 — Banco de dados

### Objetivo

Modelar fisicamente o domínio já definido em `03-modelo-de-dados.md`.

### Tarefas

- [x] Modelar `User`.
- [x] Modelar `Account` (sem entidade `Bank` — `bankName` e `bankImg` como campos da própria `Account`).
- [x] Modelar `Category`.
- [x] Modelar `Transaction` (sem coluna `status` — programada/realizada é sempre derivado comparando `date` com a data atual).
- [x] Modelar relações (`User 1:N Account`, `Account 1:N Transaction`, `Category 1:N Transaction`).
- [x] Definir enums necessários (`Category.type`: `INCOME`/`EXPENSE`; `Transaction.direction`: `IN`/`OUT`).
- [x] Definir tipo decimal exato para valores monetários (`NUMERIC`, com precisão/escala a decidir).
- [x] Definir estratégia de ID não sequencial.
- [x] Definir índices e constraints (`amount > 0`, `initialBalance >= 0`, `categoryId XOR transferId`, foreign keys).
- [x] Criar schema Prisma e migrations.
- [x] Criar seed de categorias pré-definidas (INCOME e EXPENSE) — **sem seed de bancos**.

### Estudo

Modelagem relacional, PK/FK, índices, constraints, normalização, migrations, transações de banco.

### Critério

O modelo representa corretamente as regras de `02-regras-de-negocio.md`.

---

# Sprint 03 — Backend base

### Objetivo

Criar a infraestrutura da API.

### Tarefas

- [x] Criar servidor Express.
- [x] Configurar conexão com PostgreSQL via Prisma.
- [x] Criar estrutura de módulos (routes, controllers, services).
- [x] Criar tratamento global de erros.
- [x] Criar validação de entrada.
- [x] Padronizar formato das respostas da API.
- [x] Criar health check.
- [x] Criar logging básico.

### Estudo

Middleware, controllers, services, HTTP status codes, tratamento de erros.

---

# Sprint 04 — Cadastro e autenticação

### Objetivo

Permitir que usuários criem e acessem suas contas.

### Tarefas

- [x] Cadastro com hash seguro de senha.
- [x] Login e logout.
- [x] Sessão/credencial (estratégia exata a decidir — ver decisões pendentes em `05-decisoes-tecnicas.md`).
- [x] Middleware de autenticação.
- [x] Verificação de e-mail.
- [x] Recuperação de senha.
- [x] Expiração de credenciais.
- [x] Proteção de endpoints (autorização — ver `06-seguranca.md`).

### Estudo

Hashing, sessões, tokens, cookies, autenticação, autorização, ataques comuns.

### Critério

Um usuário autenticado não consegue acessar dados de outro (RN12).

---

# Sprint 05 — Contas bancárias

### Objetivo

Permitir que o usuário controle suas contas.

### Tarefas

- [x] Listar contas.
- [x] Criar conta (`bankName`, `bankImg`, `initialBalance`).
- [x] Editar conta.
- [x] Inativar conta (soft delete via `deletedAt`).
- [x] Calcular saldo atual (RN02) — nunca editável diretamente.

### Estudo

CRUD, relacionamentos, autorização por recurso, agregações SQL.

---

# Sprint 06 — Receitas e despesas

### Objetivo

Implementar o núcleo financeiro.

### Tarefas

- [x] Criar receita e despesa (`categoryId` obrigatório, `transferId` nulo — RN06).
- [x] Validar `amount` sempre positivo + `direction` (RN07).
- [x] Validar compatibilidade entre `Category.type` e o tipo de movimentação (RN05).
- [x] Editar (RN10).
- [x] Excluir com soft delete e recálculo de saldo (RN11).
- [x] Validar valores monetários (sem float — `NUMERIC`).

### Estudo

Regras de negócio, precisão monetária, validação, consistência de dados.

---

# Sprint 07 — Transferências

### Objetivo

Permitir movimentação entre contas próprias.

### Tarefas

- [x] Criar transferência como duas `Transaction`s ligadas por `transferId` (RN08).
- [x] Validar conta de origem ≠ conta de destino (RN04).
- [x] Garantir atomicidade via transação de banco de dados (rollback se uma parte falhar).
- [x] Garantir que transferência não entra no resultado financeiro global (RN03).
- [x] Editar e excluir mantendo as duas `Transaction`s consistentes entre si.

### Estudo

Transações de banco de dados, atomicidade, consistência, regras de integridade.

### Critério

Nunca ocorre `OUT` salvo sem `IN` correspondente, ou vice-versa.

---

# Sprint 08 — Transações programadas

### Objetivo

Permitir movimentações futuras sem alterar prematuramente o saldo atual (RN09).

### Tarefas

- [x] Criar transação com `date` futura.
- [x] Calcular dinamicamente se uma transação é "programada" ou "realizada" (comparando `date` com a data atual — **não gravar campo `status`**).
- [x] Exibir próximas movimentações programadas.
- [x] Garantir que transação futura não entra no cálculo de saldo até a data chegar.
- [x] Testar a virada automática (mudança de data) via consulta, não via job.

### Estudo

Datas, timezone, estados derivados vs. estados armazenados.

### Atenção

Definir claramente o timezone utilizado pelo sistema antes da implementação.

---

# Sprint 09 — Frontend base

### Objetivo

Construir a experiência visual principal.

### Tarefas

- [x] Layout principal e navegação.
- [x] Página de login e cadastro.
- [x] Dashboard (estrutura, sem dados ainda).
- [x] Tela de contas.
- [x] Tela de movimentações.
- [x] Modal de movimentação (receita/despesa/transferência).
- [x] Estados de loading, vazio e erro.

### Estudo

Componentes, estado, formulários, acessibilidade, responsividade, UX.

---

# Sprint 10 — Dashboard

### Objetivo

Transformar os dados financeiros em uma visão útil.

### Tarefas

- [x] Saldo total e por conta.
- [x] Receitas e despesas do período.
- [x] Resultado do período.
- [x] Últimas movimentações.
- [x] Próximas movimentações programadas.
- [x] Estado visual de saldo negativo (RN07 do produto: permitido e deve ser claro).

### Estudo

Agregações, consultas, performance, apresentação de dados.

---

# Sprint 11 — Histórico e filtros

### Objetivo

Criar uma experiência completa de consulta.

### Tarefas

- [x] Histórico com filtros: período, tipo, categoria, conta.
- [x] Ordenação e paginação.
- [x] Edição e exclusão a partir do histórico.
- [x] Confirmação de ações destrutivas.

---

# Sprint 12 — Segurança e hardening

### Objetivo

Revisar o projeto como uma aplicação real (ver `06-seguranca.md` por completo).

### Tarefas

- [x] Revisar autorização em todos os endpoints.
- [x] Revisar validações de entrada.
- [x] Revisar exposição de IDs.
- [x] Configurar rate limiting (IP + usuário + endpoint + janela — não só por IP).
- [x] Revisar cookies/tokens.
- [x] Revisar CORS e headers de segurança.
- [x] Revisar logs (sem dados sensíveis).
- [x] Revisar variáveis de ambiente.

### Estudo

OWASP, rate limiting, XSS, CSRF, CORS, SQL injection, gestão de segredos.

---

# Sprint 13 — Testes

### Objetivo

Garantir confiança nas regras financeiras.

### Testes críticos

- [x] Receita aumenta saldo; despesa reduz saldo.
- [x] Transferência move valor e não gera receita/despesa (RN03).
- [x] Exclusão desfaz impacto no saldo (RN11).
- [x] Transação futura não altera saldo antes da data (RN09).
- [x] Transação futura passa a afetar saldo na data correta.
- [x] Saldo negativo é permitido e calculado corretamente (RN07 do produto).
- [x] Usuário A não acessa dados do usuário B (RN12).

---

# Sprint 14 — UX e refinamento visual

### Objetivo

Aplicar a direção visual definida: **minimalista + premium + funcional**.

### Tarefas

- [x] Refinar tipografia, espaçamentos, componentes, modal, cards.
- [x] Refinar estados vazios e feedbacks.
- [x] Microinterações pontuais, só onde melhoram compreensão.
- [x] Revisar mobile e acessibilidade.

### Ampliações acordadas durante a sprint

Não estavam nas tarefas acima; entraram por decisão explícita do desenvolvedor e estão
justificadas em `05-decisoes-tecnicas.md`.

- [x] **Criar conta pela interface.** O botão "Nova conta" existia desde a Sprint 09 sem
      fazer nada, e nenhuma sprint previa o CRUD de contas no frontend (a Sprint 05 foi só
      backend). Sem isso, quem acabava de se cadastrar não tinha caminho para sair do zero —
      e o roteiro da Sprint 18 abaixo já assume que isso funciona pela tela.
- [x] **Tema escuro** (claro / escuro / sistema, com persistência). O bloco `.dark` existia
      desde a Sprint 09, mas nada aplicava a classe.
- [x] **Dependência nova: `sonner`**, para confirmação de sucesso das ações de escrita.
- [x] **`.strict()` em `createAccountSchema`.** Completa a decisão da Sprint 05 (`bankImg`
      deixa de ser recebido do cliente): antes o campo era descartado em silêncio e a
      requisição respondia 201; agora responde 400.

### Fica para a V1.1 (não é MVP)

- [ ] **Editar e inativar conta pela interface.** Não está nos Objetivos do MVP
      (`01-visao-e-escopo.md`) nem no roteiro da Sprint 18. Atenção ao implementar: inativar
      uma conta é soft delete e as consultas filtram `account: { deletedAt: null }` — as
      movimentações daquela conta somem do histórico e do saldo total, e a confirmação
      precisa dizer isso. Ver `05-decisoes-tecnicas.md`, Sprint 14.

### Regra

Não adicionar elementos apenas para "deixar bonito" — toda decisão visual deve melhorar compreensão ou experiência.

---

# Sprint 15 — Performance e qualidade

### Objetivo

Preparar a aplicação para produção.

### Tarefas

- [x] Revisar consultas SQL e índices.
- [x] Revisar chamadas da API e bundle do frontend.
- [x] Revisar paginação e cache (se necessário).
- [x] Revisar logs.

### Resultado (ver `05-decisoes-tecnicas.md`, seção Sprint 15)

O resultado mais importante desta sprint é **o que não foi feito**, e foi medido para
poder não ser feito:

- **Nenhum índice novo.** Três candidatos foram criados, medidos com `EXPLAIN ANALYZE`
  em 20 mil e 200 mil movimentações, e removidos: o planejador ignorou os três. As duas
  consultas em `Seq Scan` leem 85–95% da tabela por natureza, e índice não acelera quem
  precisa ler quase tudo.
- **Nenhuma camada de cache.** A duplicação real (dashboard) foi removida por construção:
  5 requisições → **3**, 14 consultas SQL → **11**.
- **Teto de 10.000 em `page`**, pelo número medido: `OFFSET` cresce linearmente, de
  0,65 ms na página 1 a 92 ms na página 9.501.
- **Bundle**: 1 chunk de 656 kB → 12 chunks. Ganho concentrado nas telas de entrada
  (`/login` −23% gzip); telas internas −4% a −9%, porque compartilham quase tudo.

---

# Sprint 16 — Deploy

### Objetivo

Publicar o MVP.

> A sprint tem duas metades que **não** se resolvem no mesmo lugar. O repositório
> ficou pronto para produção; a configuração das plataformas é manual, feita pelo
> desenvolvedor nos painéis da Vercel, do Render e do Supabase. Um checklist único
> esconderia essa diferença, então eles estão separados abaixo.

### Feito no repositório

- [x] **Backend passa a iniciar fora do localhost.** Quatro defeitos que só se
      manifestariam em produção: `npm start` com `--env-file=.env` (arquivo que não
      existe lá, e o Node aborta), Prisma Client gitignorado e nunca gerado, versão do
      Node não pinada (o `require` de um `.ts` depende dela), e `prisma`/`dotenv` em
      `devDependencies` — que `NODE_ENV=production` faria o `npm ci` pular.
- [x] **Provedor de e-mail real (Resend)** no lugar do stub, com `fetch` nativo e sem
      dependência nova. Remove o bloqueador registrado desde a Sprint 04.
- [x] **Seed idempotente**, porque em produção ele é disparado à mão.
- [x] **Cookie de refresh em `sameSite=lax`**, possível agora que `app.` e `api.`
      dividem o mesmo domínio registrável. Revisa a Sprint 12.
- [x] **Logs de requisição em JSON**, fechando o gatilho das Sprints 03 e 15.
- [x] **Rewrite SPA** (`frontend/vercel.json`) — sem ele, `/contas` direto ou F5 dá 404.
- [x] **CI no GitHub Actions**: lint e os 27 testes contra um Postgres 16 efêmero.

### A fazer nos painéis (manual)

- [ ] Supabase: projeto na mesma região AWS do serviço do Render; copiar a string do
      **Session pooler** (a *Direct connection* é IPv6, e o Render não tem saída IPv6).
- [ ] Render: Web Service free, root directory `backend`; build
      `npm ci && npx prisma migrate deploy` (o plano free não tem pre-deploy command);
      start `npm start`; health check `/health`; variáveis (com `TRUST_PROXY_HOPS=3` —
      valor medido, não presumido; ver `05-decisoes-tecnicas.md`);
      auto-deploy "after CI checks pass", se o painel oferecer.
- [ ] Vercel: root directory `frontend/`; variável `VITE_API_URL`.
- [ ] Resend: verificar o domínio de envio (SPF + DKIM).
- [x] DNS: `fincontrol.rossosoftware.com` → Vercel,
      `fincontrol-api.rossosoftware.com` → Render. (O plano original era
      `app.`/`api.renzodev.com.br`; ver a atualização em `05-decisoes-tecnicas.md`.)
- [ ] Commitar o `.gitignore` **antes** de criar `backend/.env.production.local`; então rodar o
      seed de categorias **uma vez**, da máquina local (comando em `05-decisoes-tecnicas.md`).
- [ ] UptimeRobot free (5 min) apontando para `https://fincontrol-api.rossosoftware.com/health`.
- [ ] Verificar `TRUST_PROXY_HOPS` com os dois testes de `05-decisoes-tecnicas.md`.
- [ ] Testar produção — roteiro de 9 passos em `05-decisoes-tecnicas.md`, Sprint 16.

### Ampliações acordadas durante a sprint

Não estavam nas tarefas originais; entraram por decisão explícita do desenvolvedor,
como as da Sprint 14, e estão justificadas em `05-decisoes-tecnicas.md`.

- [x] **Telas `/verificar-email`, `/esqueci-senha` e `/redefinir-senha`.** Os quatro
      endpoints existiam desde a Sprint 04, mas nenhuma sprint previu a interface: o
      e-mail levava o token cru e não havia onde colá-lo. Sem isso, "cadastro →
      confirmação de e-mail" da Sprint 18 não teria como ser exercitado.
- [x] **Entrega de e-mail como *best effort*.** Consequência direta de o mailer deixar
      de ser stub — ver a justificativa em `05-decisoes-tecnicas.md`.

---

# Sprint 17 — Documentação final (pública)

### Objetivo

Transformar o projeto em um projeto de portfólio profissional.

> Esta é a **documentação pública** (README, guia de uso) — diferente de `/docs`, que é o contexto interno de desenvolvimento.

### Tarefas

- [ ] README completo.
- [ ] Documento de arquitetura (resumo, não o `04-arquitetura.md` interno).
- [ ] Documentação da API.
- [ ] Guia de instalação e desenvolvimento.
- [ ] Decisões arquiteturais relevantes (resumidas).
- [ ] Limitações do MVP e roadmap.
- [ ] Screenshots e demonstração.

---

# Sprint 18 — Revisão final do MVP

### Objetivo

Validar o produto como usuário e como desenvolvedor.

### Tarefas

- [ ] Fluxo completo: cadastro → confirmação de e-mail → contas → receitas → despesas → transferências → transações futuras → edição → exclusão.
- [ ] Verificar saldo e saldo negativo.
- [ ] Testar filtros, segurança, responsividade e produção.

---

# Regra para trabalhar com Claude Code

Para cada sprint, o prompt deve seguir aproximadamente:

> "Estamos trabalhando na Sprint X do FinControl. Leia o CLAUDE.md e os arquivos relevantes de docs/. Antes de implementar, analise o estado atual do projeto e explique o que precisa ser feito. Não implemente ainda. Aponte decisões técnicas, riscos e arquivos que serão afetados. Depois que eu confirmar, implemente somente o escopo desta sprint."

Após a análise:

> "Pode implementar a Sprint X. Não implemente funcionalidades de sprints futuras. Ao terminar, explique as decisões tomadas, os arquivos alterados, como testar e quais conceitos eu devo estudar."

---

# Regra de aprendizado

Depois de cada sprint, o desenvolvedor deve conseguir explicar:

1. O que foi implementado?
2. Por que foi implementado dessa maneira?
3. Quais alternativas existiam?
4. Quais riscos existem?
5. Como testar?
6. O que aconteceria com 10x mais usuários?

Se não conseguir responder, a sprint ainda não terminou do ponto de vista de aprendizado.

---

# Resultado esperado

Ao final das sprints, o FinControl deve ser: funcional, seguro, documentado, testado, publicado, visualmente refinado, simples o suficiente para ser compreendido, e estruturado o suficiente para evoluir.

> O objetivo não é produzir o maior sistema possível. É produzir um sistema pequeno, correto e profissional.
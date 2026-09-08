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

- [ ] Inicializar repositório Git na raiz (`FinControl/`), já contendo `CLAUDE.md` e `docs/`.
- [ ] **Você cria** o repositório remoto no GitHub (vazio, sem README/`.gitignore`) e conecta com `git remote add origin` + `git push` — não delegar essa parte ao Claude Code.
- [ ] Criar estrutura de pastas `frontend/` e `backend/`.
- [ ] Configurar `.gitignore` na raiz, cobrindo os dois lados (`node_modules`, `.env`, `dist/`, `build/`).
- [ ] Criar `.env.example` em `backend/` (`DATABASE_URL`, `JWT_SECRET` como placeholder, `PORT`) e em `frontend/` (`VITE_API_URL`).
- [ ] Definir padrão de commits: Conventional Commits em inglês, com escopo `frontend`/`backend` quando a sprint tocar os dois lados.
- [ ] Configurar lint (ESLint) e formatter (Prettier) — uma configuração em cada subpasta.
- [ ] Criar `README.md` inicial na raiz.
- [ ] Definir estratégia de branches: `main` protegida, uma branch por sprint (`feature/sprint-XX-nome`), merge via PR.

### Estudo

Git, variáveis de ambiente, organização de monorepo, linting, formatação.

### Critério de conclusão

O projeto inicia localmente com estrutura limpa; o Claude Code, ao abrir na raiz, carrega `CLAUDE.md` e enxerga `docs/`, `frontend/` e `backend/` na mesma sessão.

---

# Sprint 01 — Arquitetura e stack

### Objetivo

Confirmar, em código de configuração, as decisões já registradas em `04-arquitetura.md`.

### Tarefas

- [ ] Inicializar projeto Vite + React em `frontend/`.
- [ ] Inicializar projeto Node + Express em `backend/`.
- [ ] Instalar e configurar Prisma em `backend/` (sem gerar schema ainda).
- [ ] Configurar conexão inicial com PostgreSQL local.
- [ ] Registrar em `05-decisoes-tecnicas.md` qualquer decisão nova tomada nesta sprint (ex: versão exata de dependências).

### Estudo

Arquitetura cliente/servidor, REST, HTTP, ORM, PostgreSQL.

### Critério

Toda escolha possui justificativa documentada.

---

# Sprint 02 — Banco de dados

### Objetivo

Modelar fisicamente o domínio já definido em `03-modelo-de-dados.md`.

### Tarefas

- [ ] Modelar `User`.
- [ ] Modelar `Account` (sem entidade `Bank` — `bankName` e `bankImg` como campos da própria `Account`).
- [ ] Modelar `Category`.
- [ ] Modelar `Transaction` (sem coluna `status` — programada/realizada é sempre derivado comparando `date` com a data atual).
- [ ] Modelar relações (`User 1:N Account`, `Account 1:N Transaction`, `Category 1:N Transaction`).
- [ ] Definir enums necessários (`Category.type`: `INCOME`/`EXPENSE`; `Transaction.direction`: `IN`/`OUT`).
- [ ] Definir tipo decimal exato para valores monetários (`NUMERIC`, com precisão/escala a decidir).
- [ ] Definir estratégia de ID não sequencial.
- [ ] Definir índices e constraints (`amount > 0`, `initialBalance >= 0`, `categoryId XOR transferId`, foreign keys).
- [ ] Criar schema Prisma e migrations.
- [ ] Criar seed de categorias pré-definidas (INCOME e EXPENSE) — **sem seed de bancos**.

### Estudo

Modelagem relacional, PK/FK, índices, constraints, normalização, migrations, transações de banco.

### Critério

O modelo representa corretamente as regras de `02-regras-de-negocio.md`.

---

# Sprint 03 — Backend base

### Objetivo

Criar a infraestrutura da API.

### Tarefas

- [ ] Criar servidor Express.
- [ ] Configurar conexão com PostgreSQL via Prisma.
- [ ] Criar estrutura de módulos (routes, controllers, services).
- [ ] Criar tratamento global de erros.
- [ ] Criar validação de entrada.
- [ ] Padronizar formato das respostas da API.
- [ ] Criar health check.
- [ ] Criar logging básico.

### Estudo

Middleware, controllers, services, HTTP status codes, tratamento de erros.

---

# Sprint 04 — Cadastro e autenticação

### Objetivo

Permitir que usuários criem e acessem suas contas.

### Tarefas

- [ ] Cadastro com hash seguro de senha.
- [ ] Login e logout.
- [ ] Sessão/credencial (estratégia exata a decidir — ver decisões pendentes em `05-decisoes-tecnicas.md`).
- [ ] Middleware de autenticação.
- [ ] Verificação de e-mail.
- [ ] Recuperação de senha.
- [ ] Expiração de credenciais.
- [ ] Proteção de endpoints (autorização — ver `06-seguranca.md`).

### Estudo

Hashing, sessões, tokens, cookies, autenticação, autorização, ataques comuns.

### Critério

Um usuário autenticado não consegue acessar dados de outro (RN12).

---

# Sprint 05 — Contas bancárias

### Objetivo

Permitir que o usuário controle suas contas.

### Tarefas

- [ ] Listar contas.
- [ ] Criar conta (`bankName`, `bankImg`, `initialBalance`).
- [ ] Editar conta.
- [ ] Inativar conta (soft delete via `deletedAt`).
- [ ] Calcular saldo atual (RN02) — nunca editável diretamente.

### Estudo

CRUD, relacionamentos, autorização por recurso, agregações SQL.

---

# Sprint 06 — Receitas e despesas

### Objetivo

Implementar o núcleo financeiro.

### Tarefas

- [ ] Criar receita e despesa (`categoryId` obrigatório, `transferId` nulo — RN06).
- [ ] Validar `amount` sempre positivo + `direction` (RN07).
- [ ] Validar compatibilidade entre `Category.type` e o tipo de movimentação (RN05).
- [ ] Editar (RN10).
- [ ] Excluir com soft delete e recálculo de saldo (RN11).
- [ ] Validar valores monetários (sem float — `NUMERIC`).

### Estudo

Regras de negócio, precisão monetária, validação, consistência de dados.

---

# Sprint 07 — Transferências

### Objetivo

Permitir movimentação entre contas próprias.

### Tarefas

- [ ] Criar transferência como duas `Transaction`s ligadas por `transferId` (RN08).
- [ ] Validar conta de origem ≠ conta de destino (RN04).
- [ ] Garantir atomicidade via transação de banco de dados (rollback se uma parte falhar).
- [ ] Garantir que transferência não entra no resultado financeiro global (RN03).
- [ ] Editar e excluir mantendo as duas `Transaction`s consistentes entre si.

### Estudo

Transações de banco de dados, atomicidade, consistência, regras de integridade.

### Critério

Nunca ocorre `OUT` salvo sem `IN` correspondente, ou vice-versa.

---

# Sprint 08 — Transações programadas

### Objetivo

Permitir movimentações futuras sem alterar prematuramente o saldo atual (RN09).

### Tarefas

- [ ] Criar transação com `date` futura.
- [ ] Calcular dinamicamente se uma transação é "programada" ou "realizada" (comparando `date` com a data atual — **não gravar campo `status`**).
- [ ] Exibir próximas movimentações programadas.
- [ ] Garantir que transação futura não entra no cálculo de saldo até a data chegar.
- [ ] Testar a virada automática (mudança de data) via consulta, não via job.

### Estudo

Datas, timezone, estados derivados vs. estados armazenados.

### Atenção

Definir claramente o timezone utilizado pelo sistema antes da implementação.

---

# Sprint 09 — Frontend base

### Objetivo

Construir a experiência visual principal.

### Tarefas

- [ ] Layout principal e navegação.
- [ ] Página de login e cadastro.
- [ ] Dashboard (estrutura, sem dados ainda).
- [ ] Tela de contas.
- [ ] Tela de movimentações.
- [ ] Modal de movimentação (receita/despesa/transferência).
- [ ] Estados de loading, vazio e erro.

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

- [ ] Histórico com filtros: período, tipo, categoria, conta.
- [ ] Ordenação e paginação.
- [ ] Edição e exclusão a partir do histórico.
- [ ] Confirmação de ações destrutivas.

---

# Sprint 12 — Segurança e hardening

### Objetivo

Revisar o projeto como uma aplicação real (ver `06-seguranca.md` por completo).

### Tarefas

- [ ] Revisar autorização em todos os endpoints.
- [ ] Revisar validações de entrada.
- [ ] Revisar exposição de IDs.
- [ ] Configurar rate limiting (IP + usuário + endpoint + janela — não só por IP).
- [ ] Revisar cookies/tokens.
- [ ] Revisar CORS e headers de segurança.
- [ ] Revisar logs (sem dados sensíveis).
- [ ] Revisar variáveis de ambiente.

### Estudo

OWASP, rate limiting, XSS, CSRF, CORS, SQL injection, gestão de segredos.

---

# Sprint 13 — Testes

### Objetivo

Garantir confiança nas regras financeiras.

### Testes críticos

- [ ] Receita aumenta saldo; despesa reduz saldo.
- [ ] Transferência move valor e não gera receita/despesa (RN03).
- [ ] Exclusão desfaz impacto no saldo (RN11).
- [ ] Transação futura não altera saldo antes da data (RN09).
- [ ] Transação futura passa a afetar saldo na data correta.
- [ ] Saldo negativo é permitido e calculado corretamente (RN07 do produto).
- [ ] Usuário A não acessa dados do usuário B (RN12).

---

# Sprint 14 — UX e refinamento visual

### Objetivo

Aplicar a direção visual definida: **minimalista + premium + funcional**.

### Tarefas

- [ ] Refinar tipografia, espaçamentos, componentes, modal, cards.
- [ ] Refinar estados vazios e feedbacks.
- [ ] Microinterações pontuais, só onde melhoram compreensão.
- [ ] Revisar mobile e acessibilidade.

### Regra

Não adicionar elementos apenas para "deixar bonito" — toda decisão visual deve melhorar compreensão ou experiência.

---

# Sprint 15 — Performance e qualidade

### Objetivo

Preparar a aplicação para produção.

### Tarefas

- [ ] Revisar consultas SQL e índices.
- [ ] Revisar chamadas da API e bundle do frontend.
- [ ] Revisar paginação e cache (se necessário).
- [ ] Revisar logs.

---

# Sprint 16 — Deploy

### Objetivo

Publicar o MVP.

### Tarefas

- [ ] Configurar ambiente de produção (Vercel para `frontend/`, Railway para `backend/` — root directory apontando para cada subpasta do monorepo).
- [ ] Configurar banco de produção e variáveis de ambiente.
- [ ] Configurar HTTPS e domínio.
- [ ] Configurar migrations em produção.
- [ ] Configurar CI/CD.
- [ ] Configurar monitoramento básico.
- [ ] Testar produção.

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
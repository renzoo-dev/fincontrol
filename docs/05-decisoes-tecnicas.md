# 05 — Decisões Técnicas

> Registro de decisões já tomadas (com justificativa) e decisões ainda pendentes. **Não inventar decisões pendentes sem discutir com o desenvolvedor** — apresentar opções e esperar confirmação.

## Decisões resolvidas

### Sem entidade `Bank`

**Decisão:** não criar uma entidade `Bank` no MVP. `Account` mantém `bankName` (texto) e `bankImg` (ícone vindo de biblioteca externa).

**Por quê:** a biblioteca de ícones já fornece o recurso visual necessário; não há, hoje, necessidade real de uma tabela de bancos controlada pelo sistema. Evita abstração/tabela sem benefício comprovado no estágio atual.

**Nota:** um rascunho anterior de planejamento (Especificação do Produto v0.1, seção 4.4) havia sugerido um catálogo de bancos com entidade própria — essa direção foi avaliada e **descartada**. Se o Plano de Sprints ou qualquer outro documento mencionar "modelar Bank" ou "seed de bancos", isso está desatualizado; ignorar.

### Status de transação: derivado, não gravado

**Decisão:** não existe coluna `status` em `Transaction`. "Programada" vs "realizada" é calculado comparando `date` com a data atual no momento da consulta; "ativo/inativo" já é resolvido por `deletedAt`.

**Por quê:** gravar `status` como coluna criaria duas fontes de verdade para a mesma informação (a coluna e a comparação de data), que podem dessincronizar caso algum processo de atualização falhe silenciosamente. Calcular dinamicamente é sempre consistente e evita um mecanismo de atualização (job/cron) que não é estritamente necessário no MVP.

**Trade-off aceito:** se o volume de dados crescer muito, calcular na query pode custar mais que ler uma coluna indexada. Isso pode ser revisitado depois, com dados reais de performance — não antecipar agora.

### Sem entidade `Transfer`

**Decisão:** transferência é representada por duas `Transaction`s ligadas por `transferId`, não por uma entidade própria.

**Por quê:** evita duplicar conceitos — a transferência já é modelável como duas movimentações relacionadas, com todas as regras de atomicidade e consistência tratadas no Service (RN08).

### Sem camada Repository

Ver `04-arquitetura.md`.

### Estrutura de repositório: monorepo

**Decisão:** um único repositório Git para o projeto, com `frontend/` e `backend/` como subpastas, e `CLAUDE.md` + `docs/` na raiz.

```
FinControl/                ← repositório único
├── CLAUDE.md
├── docs/
├── frontend/
└── backend/
```

**Por quê:** mesmo padrão usado no MP Kicks (projeto anterior do desenvolvedor). Simplifica o fluxo — um histórico Git só, uma branch por sprint (mesmo quando a sprint toca frontend e backend juntos), um PR por sprint. `CLAUDE.md` e `docs/` já nascem acessíveis na raiz para qualquer sessão do Claude Code aberta ali, sem necessidade de duplicar documentação em múltiplos repositórios.

**Como fica o deploy:** Vercel (frontend) e Railway (backend) continuam funcionando normalmente — cada plataforma é configurada com "root directory" apontando para `frontend/` ou `backend/`, respectivamente, dentro do mesmo repositório.

**Convenção de commit:** como frontend e backend vivem no mesmo repositório, commits que tocam os dois devem deixar isso explícito no escopo (ex: `feat(frontend): ...` e `feat(backend): ...` como commits separados, mesmo dentro da mesma branch/PR).

### Sprint 01 — versões exatas e decisões de tooling

**Express 5.2.1** (não 4.x). Versão atual, com encaminhamento automático de
erros lançados/rejeitados em handlers `async` para o middleware de erro
(relevante já na Sprint 03) e sintaxe de rotas mais estrita
(`path-to-regexp` v8, parâmetros opcionais mudaram de forma).

**Frontend: Vite 8.2.2 + @vitejs/plugin-react 6.1.1 + React/ReactDOM 19.2.8**,
template JavaScript (`.jsx`), não TypeScript — coerente com a decisão de
aprender TS de forma incremental, não como pré-requisito.

**Prisma 6.19.3 (não 7.x), CLI e `@prisma/client` sempre na mesma versão.**
Ao rodar `prisma init` com a versão mais recente publicada (`7.10.0`), o
Prisma gerou um `prisma7.config.ts` e **instalou sozinho pastas de "skills"
para agentes de IA** (`.claude/skills/`, `.windsurf/skills/`, `.agents/skills/`,
`skills-lock.json`) dentro de `backend/` — nada disso tem relação com o
projeto, e foi removido. Por isso a versão foi fixada em `6.19.3` (a última
antes dessa mudança de comportamento do `init`), evitando esse ruído.

**Mesmo na 6.19.3, `prisma init` gera um `prisma.config.ts` (TypeScript).**
Isso é uma decisão da própria ferramenta Prisma a partir dessa versão, não
uma escolha nossa de adotar TypeScript no projeto: é um arquivo de
configuração só para os comandos da **CLI** do Prisma (`generate`,
`migrate`, `studio`, `db execute` etc.), não para o código da aplicação —
o desenvolvedor não precisa escrever TypeScript por causa dele.

**`dotenv` foi adicionado como devDependency, só por causa desse arquivo.**
O `prisma.config.ts` importa `dotenv/config` para que a CLI do Prisma
consiga ler o `DATABASE_URL` do `.env` quando rodada diretamente
(`npx prisma ...`). Isso é diferente do runtime da aplicação: o servidor
Express continua carregando o `.env` nativamente via `node --env-file=.env`,
sem depender de `dotenv` em tempo de execução.

**Sem `nodemon`.** O Node 24 (instalado no ambiente de desenvolvimento) já
suporta `node --watch` (reinício automático ao salvar) nativamente, cobrindo
a mesma necessidade sem dependência extra.

**Vulnerabilidade aceita (`npm audit` no backend):** o pacote `prisma`
depende de `@prisma/config`, que por sua vez depende de uma versão
vulnerável de `deepmerge-ts` (`GHSA-ggr8-5vv4-36mx`, stack exhaustion ao
mesclar objetos recursivos). O `npm audit fix --force` sugerido rebaixaria
o Prisma para `6.12.0`. Avaliado e **não aplicado**: é uma dependência da
CLI de desenvolvimento, usada só para mesclar a configuração local que nós
mesmos escrevemos — não há input de usuário/atacante alcançando esse
código no MVP. Revisitar se o Prisma publicar um patch dentro da 6.19.x ou
se o `npm audit` mudar de avaliação.

### IDs não sequenciais

**Decisão:** identificadores não devem ser previsíveis (ex: 1, 2, 3, 4). Usar identificadores aleatórios/fortes.

**Importante:** isso reduz a previsibilidade dos IDs expostos pela API, mas **não substitui autorização**. Mesmo com ID aleatório, o backend sempre valida se o recurso pertence ao usuário autenticado (ver `06-seguranca.md`).

### Sprint 02 — modelagem física

**Estratégia de ID: UUID v7.** Campo `@id @default(uuid(7)) @db.Uuid` em todas as tabelas.

**Por quê:** UUID v7 é aleatório (não é sequência previsível como 1, 2, 3), mas embute um componente de tempo que faz os IDs ficarem ordenáveis por criação — isso melhora a localidade dos índices B-tree (inserções "no final" da árvore, menos fragmentação) em comparação a UUID v4 puro.

**Trade-off aceito:** por embutir tempo, o próprio ID revela a ordem/momento aproximado de criação do registro (ex: dá para saber que uma conta foi criada antes de outra, ou aproximadamente quando). Isso não compromete a regra de autorização (RN12 / `06-seguranca.md` — o backend sempre valida posse do recurso, independente do ID), mas é uma pequena perda de opacidade em troca de performance de índice. Avaliado e aceito para o MVP.

**Precisão monetária: `NUMERIC(14,2)`** para `Account.initialBalance` e `Transaction.amount`. Suporta valores até ~999 bilhões com 2 casas decimais — margem ampla para uso pessoal, sem exagero desnecessário.

**Check constraints via SQL manual na migration.** O Prisma **não tem suporte declarativo a CHECK constraint** no `schema.prisma` (não existe `@@check`). As regras que `02-regras-de-negocio.md` deixa explicitamente a cargo do Postgres foram adicionadas escrevendo o `ALTER TABLE ... ADD CONSTRAINT ... CHECK (...)` diretamente no arquivo de migration gerado, após o Prisma criar as tabelas:

- `Account`: `initialBalance >= 0` (RN01).
- `Transaction`: `amount > 0` (RN07).
- `Transaction`: XOR entre `categoryId` e `transferId` (RN06) — exatamente um dos dois preenchido.

**Risco a monitorar:** essas constraints não existem no `schema.prisma`, só no banco (documentado também como comentário acima de cada model no schema). Se uma migration futura recriar essas tabelas (ex: via `prisma migrate reset` seguido de `prisma migrate dev` puro, sem repetir o SQL manual), os CHECKs seriam perdidos silenciosamente. Toda migration futura que alterar `Account` ou `Transaction` deve reconferir se os CHECKs continuam presentes.

**Índices:** um `@@index` simples por FK (`Account.userId`, `Transaction.accountId`, `Transaction.categoryId`, `Transaction.transferId`) e em `Transaction.date`. Não foram usados índices parciais (`WHERE deletedAt IS NULL`) — também exigiriam SQL manual (Prisma não suporta declarativamente) e não se justificam no volume de dados do MVP; revisitar se performance de consultas filtradas por `deletedAt` se tornar um problema real.

**Geração do Prisma Client em CommonJS.** O generator `prisma-client` (novo, substituto do `prisma-client-js`) gera por padrão arquivos `.ts` pensados para ESM. Como o backend usa CommonJS (`require`) e a decisão do projeto é não introduzir TypeScript no código da aplicação, foi adicionado `moduleFormat = "cjs"` ao bloco `generator client`. Mesmo assim, o client gerado continua sendo `.ts` com sintaxe de `import`/`export` — funciona porque o Node 24 detecta e reinterpreta esses arquivos automaticamente ao serem `require()`-ados (com um aviso de performance no console, sem impacto real na escala do MVP). Não foi adicionado build step (`tsc`) nem mudança para ESM no projeto — isso seria uma mudança arquitetural maior, fora do escopo desta sprint.

### Sprint 03 — infraestrutura da API

**Validação de entrada: `zod`.**

**Por quê:** schema-first, com parsing e coerção de tipos embutidos (o dado já sai validado e no tipo certo, pronto para uso no Service), zero dependências externas, e migração natural caso o projeto passe a adotar TypeScript de forma incremental no futuro (decisão já registrada em `04-arquitetura.md`).

**Alternativas avaliadas:** `joi` (maduro, muito usado com Express, mas sem coerção de tipos tão direta) e `express-validator` (idiomático ao Express, porém tende a espalhar validação em chains por rota em vez de schemas centralizados e reutilizáveis — mais difícil de reaproveitar em payloads aninhados, como o de uma transferência).

**Como é usado:** `middlewares/validate.js` expõe uma factory `validate(schema, source)` que roda `schema.safeParse` sobre `req.body`/`req.query`/`req.params`, substitui o campo pelo dado já validado e delega falhas ao `errorHandler` global. Nesta sprint a infraestrutura foi criada sem nenhum schema real associado — os primeiros schemas de negócio aparecem a partir da Sprint 04.

**Logging básico: `console` nativo (sem biblioteca).**

**Por quê:** a tarefa da sprint pede logging "básico" (método, path, status, tempo de resposta), e o projeto evita adicionar dependências sem necessidade real comprovada (`04-arquitetura.md`). `console.log`/`console.error` cobrem esse requisito sem custo extra.

**Alternativas avaliadas:** `morgan` (cobriria só o log de requisição HTTP, com integração de uma linha) e `pino` (logs estruturados em JSON, mais robusto para produção, mas com configuração e dependência maiores do que o pedido "básico" justifica agora). **Gatilho de revisão (definido na Sprint 15):** a padronização de formato acontece quando existir **destino real de agregação** — ou seja, na Sprint 16, junto da escolha de hospedagem e monitoramento. Antes disso, decidir entre texto e JSON seria escolher sem saber quem vai ler.

**Formato padronizado de resposta da API: `{ success, data, error }`.**

```json
// sucesso
{ "success": true, "data": { "status": "ok" } }

// erro
{ "success": false, "error": { "message": "Erro de validação", "details": [ ... ] } }
```

**Por quê:** simples de consumir no frontend (`if (res.success)`), fácil de estender depois com um campo `meta` (ex.: paginação, na Sprint 11), sem a verbosidade de adotar uma especificação formal (ex.: JSON:API) pela metade.

**Alternativa avaliada:** formato inspirado em JSON:API (`{ data }` / `{ errors: [] }`) — suporta múltiplos erros nativamente, mas a especificação completa exige `links`, `type`, `included`, que não fariam sentido adotar parcialmente; viraria um "quase padrão" inconsistente para uma API interna consumida só pelo próprio frontend.

**Onde é aplicado:** `utils/response.js` (`sendSuccess`/`sendError`) é o único lugar que monta esse JSON — controllers e o `errorHandler` global sempre passam por ali, nunca formatam a resposta manualmente.

### Sprint 04 — cadastro e autenticação

**Estratégia de sessão/credencial: JWT access + refresh token.**

- Access token: JWT assinado (HS256, `jsonwebtoken`), payload mínimo (`sub` = user id), expira em 15 min (`JWT_ACCESS_EXPIRES_IN`). Verificado sem consulta ao banco (stateless), no middleware `middlewares/authenticate.js`.
- Refresh token: string aleatória opaca de alta entropia (`crypto.randomBytes`, não é um JWT), expira em 7 dias (`JWT_REFRESH_EXPIRES_IN`). Armazenada **hasheada** (SHA-256, `utils/crypto.js`) na tabela `RefreshToken` — nunca em texto puro, assim como senha — para permitir revogação (logout, reset de senha).
- Rotação: a cada `POST /auth/refresh`, o refresh token usado é revogado (`revokedAt`) e um novo é emitido (rotação single-use). Reduz o risco de reuso de um token roubado.
- Transporte: refresh token em cookie `httpOnly`, `sameSite=lax`, `secure` só em produção, restrito a `path=/auth`. Access token no corpo da resposta, para o frontend enviar via header `Authorization: Bearer`.

**Por quê:** decisão tomada com o desenvolvedor priorizando aprendizado do padrão mais próximo do usado em produção (access/refresh), aceitando a complexidade extra de gerenciar duas peças em troca de revogação real (logout efetivo) e tokens de vida curta.

**Atenção a CORS/cookie:** frontend (Vite, porta `5173`) e backend (porta `3000`) são origens diferentes mesmo em localhost. `app.js` usa `cors({ origin: process.env.FRONTEND_URL, credentials: true })` — obrigatório para o navegador enviar/receber o cookie `httpOnly` entre portas diferentes. `sameSite=lax` funciona em dev porque portas diferentes do mesmo host ainda contam como "mesmo site"; ao fazer deploy com domínios diferentes (Vercel/Railway), revisitar para `sameSite=none` + `secure=true`.

**Alternativas avaliadas:** sessão em cookie com store no banco (mais simples de revogar, mas dependeria de consulta ao banco em toda requisição autenticada) e JWT único sem refresh (mais simples, mas logout não invalida o token de fato). Descartadas em favor do padrão access+refresh.

**Hash de senha: `bcrypt`.**

**Por quê:** biblioteca mais madura e usada, API simples, amplamente documentada — preferida pelo desenvolvedor por ser o exemplo mais comum em material de estudo sobre autenticação. Alternativa avaliada: `argon2id` (mais moderno, recomendado atualmente pela OWASP, mas com menos tutoriais/exemplos difundidos).

**Envio de e-mail (verificação de cadastro e recuperação de senha): stub, sem provedor real.**

`utils/mailer.js` só loga o token no console (`sendEmail`), e lança erro se chamado com `NODE_ENV=production` — torna o bloqueio explícito em runtime, não só em comentário.

**Por quê:** o provedor de e-mail ainda não foi escolhido (ver decisões pendentes abaixo) e integrá-lo agora adicionaria escopo (conta em serviço externo, variáveis de ambiente, dependência nova) a uma sprint que já é grande. O fluxo de negócio completo (geração de token, expiração, confirmação) é entregue; só o envio real fica pendente.

**Bloqueador para a Sprint 16 (Deploy):** `utils/mailer.js` precisa ser substituído por um provedor real antes de qualquer deploy em produção — o stub lança erro em `NODE_ENV=production` justamente para impedir que isso passe despercebido.

### Sprint 05 — lista fixa de bancos (sem entidade `Bank`)

**Decisão:** `bankName` é validado contra uma lista fixa definida em código
(`backend/src/constants/banks.js`), não texto livre nem uma tabela `Bank`
no banco (reafirma a decisão "Sem entidade `Bank`" acima). `bankImg` deixa
de ser recebido do cliente — é sempre derivado automaticamente pelo
backend a partir do `bankName` escolhido, usando essa mesma constante.

**Por quê:** com bankName e bankImg como campos independentes recebidos do
cliente, nada impedia uma inconsistência (ex: bankName="Nubank" com bankImg
de outro banco). Derivar bankImg a partir de bankName no backend elimina
essa classe de erro por construção, sem precisar de uma tabela/entidade
`Bank` — a lista continua sendo um detalhe de código, não de modelo de
dados.

**Fonte dos slugs de ícone:** os valores de `bankImg` são os slugs
esperados pelo parâmetro `nome` da função `svgBanco()` da biblioteca
`@edusites/bancos-brasil`, que será instalada no frontend na Sprint 09.
Usar os mesmos slugs desde já evita um remapeamento quando a lib for
integrada.

**Lista inicial (9 bancos + "Outro"):** Nubank, Itaú, Banco do Brasil,
Bradesco, Santander, Caixa Econômica Federal, Inter, C6 Bank, PicPay, e a
opção fixa "Outro" (ícone genérico, sem nome livre). Lista pequena e fácil
de expandir depois editando só o arquivo de constantes — sem migration.

**Trade-off aceito:** um usuário cujo banco não está nos 9 listados só
pode cadastrar a conta como "Outro" (não digita o nome real do banco).
Avaliado e aceito para o MVP; se isso se mostrar uma limitação real,
revisitar com uma coluna adicional (nome livre quando bankName="Outro")
— não antecipado agora.

### Sprint 06 — `direction` derivado de `Category.type`

**Decisão:** `Transaction.direction` (`IN`/`OUT`) não é recebido do cliente em `POST /transactions` nem em `PATCH /transactions/:id`. O service busca a `Category` informada (`categoryId`) e deriva `direction` a partir de `Category.type` (`INCOME` → `IN`, `EXPENSE` → `OUT`). Os schemas Zod (`createTransactionSchema`/`updateTransactionSchema`) usam `.strict()` para rejeitar explicitamente qualquer tentativa de enviar `direction` no corpo da requisição.

**Por quê:** mesmo princípio já aplicado na decisão "Status de transação: derivado, não gravado" acima — se `direction` fosse um campo independente enviado pelo cliente, existiriam duas fontes de verdade para a mesma informação (o `direction` enviado e o `Category.type` da categoria escolhida), que poderiam divergir (ex: `categoryId` de uma categoria `EXPENSE` com `direction: "IN"`). RN05 exige compatibilidade entre `Category.type` e o tipo de movimentação, e RN07 exige validar `direction` — derivar `direction` em vez de recebê-lo satisfaz as duas regras por construção: não há como haver incompatibilidade quando existe uma única fonte de verdade (`Category.type`).

**Onde é aplicado:** `backend/src/services/transaction.service.js`, em `createTransaction` e `updateTransaction` (neste último, apenas quando `categoryId` é alterado, recalculando `direction` a partir da nova categoria).

### `GET /categories` — adicionado fora do escopo original da Sprint 06

**Decisão:** foi criado um endpoint `GET /categories` (lista categorias ativas, com filtro opcional `?type=INCOME|EXPENSE`), seguindo o mesmo padrão de camadas de accounts/transactions (`routes` → `controller` → `service`, sem Repository). Esse endpoint **não estava** nas tarefas listadas para a Sprint 06 em `07-plano-de-sprints.md`.

**Por quê:** identificado durante o teste manual do CRUD de transações que não existia nenhuma forma de o frontend obter a lista de categorias (necessária para popular o formulário de receita/despesa, ex: o "Modal de movimentação" previsto na Sprint 09) — `Category` só era consultada internamente em `transaction.service.js` para validar `categoryId`. Nenhuma sprint do plano previa esse endpoint (buscado em todo o arquivo). Por ser uma rota simples, somente leitura, sem regra de negócio nova e sem risco de escopo, foi adicionada de imediato em vez de registrada como pendência para uma sprint futura.

**Onde é aplicado:** `backend/src/routes/category.routes.js`, `backend/src/controllers/category.controller.js`, `backend/src/services/category.service.js`, `backend/src/schemas/category.schema.js`.

### Limitação conhecida: `validate.js` não consegue substituir `req.query` no Express 5

**Problema:** `middlewares/validate.js` faz `req[source] = result.data` depois do `schema.safeParse`. Isso funciona para `body` e `params`, mas não para `query`: no Express 5, `req.query` é definido como getter sem setter (`Object.defineProperty`, sem `set`, em `request.js` do próprio Express). Atribuir a `req.query` não lança erro (o código deste projeto roda em modo não-estrito), mas também não tem efeito nenhum — `req.query` continua sendo o resultado bruto do parsing da query string, e o `result.data` (já validado/coagido pelo Zod) é descartado silenciosamente.

**Por que ainda não quebrou nada:** o único uso atual de `validate(schema, 'query')` é `GET /categories`, cujo schema (`type: z.enum([...]).optional()`) não faz nenhuma coerção — o valor validado é idêntico ao valor bruto (ambos strings). A rejeição de valor inválido (400) continua funcionando normalmente, porque ela acontece antes da tentativa (frustrada) de reatribuição. O problema só aparece quando o schema **transforma** o valor (`z.coerce.number()`, `z.coerce.date()`, `.transform()`): nesse caso o controller receberia a string bruta da query, não o valor já convertido.

**Onde isso vai doer:** Sprint 11 (Histórico e filtros) — paginação (`page`/`limit` como número) e filtro por período (datas) em query params exigem exatamente esse tipo de coerção.

**Correção conhecida (sugestão, ainda não implementada):** não tentar sobrescrever `req.query`. Guardar o resultado validado numa propriedade própria (ex: `req.validatedQuery`) quando `source === 'query'`, e fazer os controllers que dependem de query validada lerem dessa propriedade em vez de `req.query` diretamente. É a correção mais comum adotada pela comunidade para essa limitação do Express 5 — não é peculiaridade do Zod, qualquer lib de validação que tente reatribuir `req.query` inteiro esbarra nela.

**Status:** **resolvido na Sprint 11** — `validate.js` grava o resultado em
`req.validatedQuery` quando `source === 'query'`, e os controllers dessas rotas
(`transaction.controller.js`, `category.controller.js`) leem de lá. Ver "Sprint 11"
abaixo.

### Coleção Bruno como ferramenta de apoio ao teste manual

**Decisão:** criada uma coleção Bruno (`backend/bruno/*.bru`, sem instalar `@usebruno/cli`) cobrindo as rotas já implementadas de auth, accounts, transactions e categories, organizada em pastas por recurso na ordem de dependência de teste (`1-auth` → `2-accounts` → `3-transactions` → `4-categories`). Uso via interface desktop do Bruno. A pasta `5-transfers` foi adicionada na Sprint 07, com as variáveis de ambiente `destinationAccountId` e `transferId`.

**Por quê:** até aqui os testes manuais eram feitos de forma ad hoc (sem ferramenta registrada); a coleção reduz o retrabalho de montar requisições na mão a cada sessão de teste, principalmente o fluxo de autenticação (`accessToken` é capturado automaticamente da resposta do Login por um script e guardado como variável de ambiente `secret`, para não ficar em texto puro no arquivo).

**Não é** uma decisão de estratégia de testes automatizados — isso continua pendente (ver abaixo). IDs de recursos (`accountId`, `destinationAccountId`, `categoryId`, `transactionId`, `transferId`) e tokens de e-mail (`verifyEmailToken`, `resetPasswordToken`) ficam como variáveis de ambiente vazias, preenchidas manualmente pelo desenvolvedor durante o teste — nenhum dado de exemplo fixo foi criado.

> **Atualização (30/12/2026, repositório público):** e-mail e senha de teste saíram das requisições e viraram as variáveis `testEmail`, `testPassword` e `testNewPassword`. Só `environments/Example.bru` é versionado, com valores fictícios; os ambientes reais (`Local.bru`, `Production.bru`) passaram a ser ignorados pelo git. Ver `backend/bruno/README.md`.

### Sprint 07 — Transferências

**Decisão: recurso próprio `/transfers`, não uma ação dentro de `/transactions`.** `backend/src/routes/transfer.routes.js`, `transfer.controller.js`, `transfer.service.js` e `transfer.schema.js` seguem o mesmo padrão de camadas já usado por accounts/transactions/categories (routes → controller → service, sem Repository).

**Por quê:** `POST /transactions` já tem um schema `.strict()` com `categoryId` obrigatório; misturar os dois formatos de payload (receita/despesa vs. transferência) na mesma rota exigiria uma união condicional no schema e no controller. Um recurso próprio mantém cada schema simples e reflete RN10 ("transferência é tratada como operação única na edição/exclusão").

**Decisão: a resposta de `POST`/`GET`/`PATCH /transfers` é um array com as duas `Transaction`s** (perna `OUT` e perna `IN`), reaproveitando `sanitizeTransaction` (agora exportada por `transaction.service.js`). Não se cria nenhum objeto composto que simule uma entidade `Transfer`.

**Por quê:** coerente com a decisão já registrada acima ("Sem entidade `Transfer`") — se essa entidade não existe no modelo de dados, também não deveria existir só na camada HTTP como uma forma sintética. É também o mesmo formato que o cliente já recebe em `GET /transactions` para cada perna individualmente.

**Decisão: `PATCH /transfers/:transferId` aceita trocar `fromAccountId`/`toAccountId`**, além de `amount`/`description`/`date` — não é necessário excluir e recriar a transferência para corrigir a conta envolvida. `transfer.service.js#updateTransfer` recalcula `fromAccountId`/`toAccountId` efetivos (valor novo do payload ou o atual da perna), revalida RN04 (origem ≠ destino) contra o valor final, valida posse (RN12) de qualquer conta nova informada, e reescreve as duas pernas juntas dentro de `prisma.$transaction([...])` mesmo que só uma delas tenha mudado de conta — evita que a perna não alterada fique com um par inconsistente.

**Decisão: `GET /transfers/:transferId` foi adicionado**, fora das tarefas literais da Sprint 07 em `07-plano-de-sprints.md`. Mesmo raciocínio já usado para o `GET /categories` da Sprint 06: leitura simples, sem regra de negócio nova, resolve a necessidade real de buscar os dados atuais de uma transferência antes de editar.

**Decisão: `transferId` é gerado com `crypto.randomUUID()` (UUID v4), não com o `uuid(7)` usado nas primary keys.** `transferId` não é chave primária de nenhuma tabela — é só um valor de correlação repetido nas duas linhas. A ordenação temporal que o UUID v7 otimiza (localidade de índice B-tree para inserção) já é resolvida pelos próprios `id`s (PK) de cada `Transaction`; não há necessidade real de v7 aqui, e `crypto.randomUUID()` já está disponível nativamente, sem nova dependência.

**Decisão: `money`/`description`/`date` foram extraídos de `transaction.schema.js` para `backend/src/schemas/common.schema.js`**, reaproveitados por `transfer.schema.js`. `transaction.schema.js` passou a importar os três em vez de defini-los localmente, sem mudança de comportamento.

**Por quê:** é duplicação real (mesmo regex de dinheiro, mesmo limite de descrição, mesma coerção de data) surgindo pela 2ª vez — não é abstração especulativa. `categoryId`, específico de receita/despesa, permanece local a `transaction.schema.js`. O `money` de `account.schema.js` (que aceita `0`, diferente do de `common.schema.js`, que exige `> 0`) não foi tocado — são regras diferentes (RN01 vs. RN07), não a mesma duplicação.

**Atomicidade (RN08):** implementada com `prisma.$transaction([...])` na forma array, mesmo padrão já usado em `auth.service.js` (`verifyEmail`, `resetPassword`) — não foi necessário introduzir a forma "interativa" (`async (tx) => {}`), porque as duas pernas de uma transferência não dependem uma da outra para serem escritas (só dependem das validações de conta feitas antes, fora da transação). Testado manualmente forçando uma violação de foreign key na segunda escrita do array (accountId inexistente) e confirmando que a primeira também não persiste.

**Risco conhecido:** `errorHandler.js` não mapeia violação de CHECK constraint do Postgres nem `P2025`/`P2003` (só mapeia `P2002`, único — TODO já existente no arquivo, anterior a esta sprint). Mitigado por validar tudo (posse das contas, RN04) antes de montar o array do `$transaction` — a única forma de falha dentro da transação passa a ser uma queda de conexão real com o banco, e um 500 genérico é aceitável nesse caso. Não corrigido nesta sprint (fora de escopo).

**Onde é aplicado:** `backend/src/services/transfer.service.js`, `backend/src/controllers/transfer.controller.js`, `backend/src/routes/transfer.routes.js`, `backend/src/schemas/transfer.schema.js`, `backend/src/schemas/common.schema.js`. Sem mudança em `schema.prisma`, sem migration nova (campo `transferId` e CHECK constraints já existiam desde a Sprint 02), sem mudança em `account.service.js` (o cálculo de saldo — `getBalancesByAccountId` — já soma/subtrai `IN`/`OUT` de qualquer `Transaction`, incluindo pernas de transferência, sem precisar distinguir `categoryId`/`transferId`).

### Sprint 08 — Transações programadas

**Decisão: o fuso horário do sistema é `America/Sao_Paulo`, fixo e explícito** (`APP_TIMEZONE` no `.env`, com esse valor como padrão em `backend/src/utils/date.js`).

**Por quê:** o corte "programada vs. realizada" precisa de uma noção de "hoje", e essa noção não pode depender do relógio do servidor (produção roda em UTC) nem do fuso do cliente. Sem isso, o mesmo dado responderia coisas diferentes dependendo de onde a aplicação está hospedada.

**Decisão: `Transaction.date` passou de `TIMESTAMP(3)` para `DATE`** (migration `20260905181023_transaction_date_as_date`), e o schema Zod passou a aceitar **apenas** `"YYYY-MM-DD"` (`z.iso.date()` em `common.schema.js`, convertendo para meia-noite UTC), rejeitando timestamp completo.

**Por quê — o bug que isso corrige:** `date` é a *data financeira do evento* (RN09), um dia do calendário, não um instante. Como `TIMESTAMP` comparado com `new Date()`, uma transação enviada como `"2026-09-15"` era gravada em `2026-09-15T00:00:00Z` e passava a contar como realizada assim que o **instante** UTC a alcançasse — ou seja, a partir das 21h do dia 14 no horário de Brasília. Um usuário que programasse uma despesa para amanhã, à noite, via o saldo cair no mesmo dia. Erro de um dia inteiro, exatamente no cálculo de saldo.

**Alternativas avaliadas:** (a) manter `TIMESTAMP` e mover o corte para o fim do dia local — sem migration, mas o valor gravado continuaria ambíguo (o cliente ainda poderia enviar hora, e registros antigos ficariam em meia-noite UTC); (b) assumir UTC como fuso do sistema e documentar — nenhuma mudança de código, mas mantém o erro de borda, inaceitável num app financeiro pessoal brasileiro.

**Trade-off aceito:** não é possível registrar a hora de uma movimentação. Não há regra de negócio que precise disso hoje — RN09 fala em dia, e o extrato é organizado por dia. Se surgir necessidade real (ex: duas transações no mesmo dia cuja ordem importa), `createdAt` já registra o instante do cadastro.

**Decisão: `status` (`SCHEDULED` | `COMPLETED`) é derivado na leitura, dentro de `sanitizeTransaction`.** Nomes em inglês/maiúsculas como os enums já existentes (`INCOME`/`EXPENSE`, `IN`/`OUT`); mensagens de erro seguem em português. `sanitizeTransaction(transaction, today = getToday())` recebe `today` como parâmetro com valor padrão: a listagem passa uma única referência para a resposta inteira (todas as linhas avaliadas contra o mesmo dia), e os pontos de chamada de `transfer.service.js` não precisaram mudar.

**Decisão: `backend/src/utils/date.js` é a única implementação do corte.** Expõe `getToday()` (dia atual no fuso do sistema, como `Date` em meia-noite UTC) e `toDateString()` (`Date` → `"YYYY-MM-DD"`), usando `Intl.DateTimeFormat` nativo — **sem biblioteca nova** (`date-fns-tz`, `luxon` etc. não foram necessárias).

**Por quê como módulo próprio:** a mesma regra é consumida por três lugares — o cálculo de saldo (`account.service.js#getBalancesByAccountId`, que trocou `date: { lte: new Date() }` por `date: { lte: getToday() }`), a derivação de `status` e o filtro da listagem. Se essas três divergissem, o saldo e o `status` exposto na API passariam a discordar entre si (uma transação apareceria como realizada e ainda assim fora do saldo). Não é abstração especulativa: é duplicação real de uma regra crítica, mesmo critério já aplicado em `common.schema.js` na Sprint 07.

**Decisão: filtro `GET /transactions?status=SCHEDULED|COMPLETED`, não uma rota `/transactions/upcoming`.** O service traduz o filtro para uma condição sobre `date` (`gt today` / `lte today`) — nunca para uma coluna. Programadas saem em ordem **ascendente** (a mais próxima primeiro, que é o que "próximas movimentações" significa); o resto continua `desc`.

**Por quê:** não cria rota nova, não conflita com `GET /:id` (que precisaria vir depois de um `/upcoming` literal), e a Sprint 10 consome o mesmo endpoint para o bloco "próximas movimentações programadas" do dashboard.

**`listTransactionsQuerySchema` não faz coerção de propósito.** A limitação conhecida do Express 5 (`req.query` não é sobrescrevível — ver acima) só quebra quando o schema **transforma** o valor; um `z.enum` devolve a mesma string que já estava em `req.query`. A rejeição de valor inválido (400) continua funcionando normalmente. A correção do `validate.js` permanece como pendência para antes da Sprint 11.

**Sobre a migration:** o SQL foi escrito à mão (`ALTER TABLE "Transaction" ALTER COLUMN "date" SET DATA TYPE DATE`) e aplicado com `prisma migrate deploy`, porque o usuário `fincontrol` do Postgres local não tem permissão para criar o *shadow database* que o `prisma migrate dev` exige (erro `P3014`). `ALTER COLUMN` (em vez de recriar a tabela) preserva os CHECK constraints que só existem no banco — verificado depois de aplicar: `Transaction_amount_check` e `Transaction_category_xor_transfer_check` continuam presentes.

**Pendência de ambiente:** para voltar a usar `prisma migrate dev` normalmente nas próximas sprints, o papel do Postgres precisa de permissão para criar bancos (`ALTER ROLE fincontrol CREATEDB`, rodado por um superusuário). Enquanto isso não for feito, toda migration terá que ser escrita à mão e aplicada com `migrate deploy`.

**Onde é aplicado:** `backend/src/utils/date.js` (novo), `backend/src/schemas/common.schema.js`, `backend/src/schemas/transaction.schema.js`, `backend/src/services/transaction.service.js`, `backend/src/services/account.service.js`, `backend/src/controllers/transaction.controller.js`, `backend/src/routes/transaction.routes.js`, `backend/prisma/schema.prisma` + migration, `backend/.env.example`. Sem mudança em `transfer.service.js` (herda `status` e o novo formato de data via `sanitizeTransaction` e `common.schema.js`).

### Sprint 09 — Frontend base

**Estilo: Tailwind CSS v4 + shadcn/ui (`style: radix-vega`, preset Custom, base Radix).**

**Por quê:** o shadcn não é dependência opaca — o CLI **copia o código-fonte** de cada componente para `frontend/src/components/ui/`, versionado e editável. Radix foi escolhido entre as três bases oferecidas (`base`, `radix`, `aria`) por ter material de estudo muito mais abundante, o que importa mais aqui do que diferenças técnicas marginais entre elas.

**Consequências de configuração:** Tailwind v4 não tem `tailwind.config.js` — a configuração é CSS-first (`@import 'tailwindcss'` + `@theme` em `src/index.css`). O alias `@ → ./src` existe em dois lugares com finalidades diferentes: `resolve.alias` no `vite.config.js` (resolve em build/runtime) e `jsconfig.json` (editor e detecção de projeto JS pelo CLI do shadcn). A fonte Inter é auto-hospedada via `@fontsource-variable/inter`, sem CDN externa.

**Tema neutro de propósito.** Os tokens gerados são todos sem croma (`oklch(x 0 0)`), exceto `--destructive`. A paleta e a tipografia expressivas são decisão da **Sprint 14**; aqui só existe a camada de tokens correta para não ser jogada fora depois.

**`react/prop-types` desligado no ESLint.** A regra vem no preset do `eslint-plugin-react` e dispara em todo componente que recebe props. Instalar o pacote `prop-types` só para silenciá-la seria dependência de runtime sem problema real a resolver.

**`form` não existe no registro `radix-vega` — o equivalente é `field`.** O CLI sai em silêncio (sem erro) ao pedir um item inexistente. `field` expõe `Field`, `FieldLabel`, `FieldError`, `FieldGroup` etc., sem embutir o `Controller` do react-hook-form: a ligação com o RHF fica explícita no nosso código, via `register()`.

---

**Sessão: access token só em memória; refresh via cookie `httpOnly`.**

Fecha a lacuna que `06-seguranca.md` deixara aberta ("forma de armazenamento no cliente" — a definir). O token vive numa variável de escopo de módulo em `frontend/src/lib/api.js`, não em `localStorage` (legível por qualquer script, roubável via XSS) e nem em state do React (ele muda a cada 15 min e nada na tela depende do seu valor; quem é state é o `user`). A sessão sobrevive ao reload porque o `AuthContext` faz bootstrap com `POST /auth/refresh` no mount.

**Renovação com *single-flight* (coalescência de requisições) — obrigatória, não otimização.**

`auth.service.js#refresh` faz rotação single-use: revoga o refresh token **antes** de emitir o novo. Um mesmo token só pode ser trocado uma vez. Se N requisições expirarem juntas e cada uma chamar `/auth/refresh`, todas mandam o mesmo cookie: a primeira troca, as outras N−1 levam 401 e derrubam a sessão do usuário — de forma **intermitente**, porque é uma corrida.

A correção é guardar a Promise do refresh em voo (`refreshPromise`) e devolvê-la aos chamadores seguintes em vez de disparar uma chamada nova. Uma Promise já é, por construção, "um cálculo com vários interessados"; reaproveitar a referência *é* a fila. O `finally` que zera a variável é essencial — sem ele a expiração seguinte reusaria um resultado velho e a sessão nunca mais renovaria.

Isso também resolve o `<StrictMode>`, que em desenvolvimento executa os efeitos duas vezes e faria o bootstrap chamar `/auth/refresh` duas vezes, deslogando a cada reload — um bug que só apareceria em dev e pareceria culpa do backend.

**`skipAuthRefresh` em `login`/`register`/`logout`.** Um 401 nessas rotas é "credenciais inválidas", não token expirado. Sem a exceção, o cliente tentaria renovar, o refresh falharia (usuário anônimo) e o formulário exibiria "Sessão inválida ou expirada" em vez da mensagem correta.

**Formulários: `react-hook-form` + `zod` + `@hookform/resolvers`.** Mesmo major de `zod` do backend (`^4.5.4`), então os schemas do cliente espelham os de `auth.schema.js` sem divergência de sintaxe. A validação do cliente é conveniência; a que vale continua sendo a do backend (`06-seguranca.md`).

**Data fetching: `fetch` + hooks próprios, sem TanStack Query.** Escolhido para o desenvolvedor entender o caminho requisição→estado→tela por inteiro. **Consequência aceita:** cache, revalidação e invalidação após mutação ficam manuais — revisitar na Sprint 10/11 se virar problema real.

---

**Ícones de banco: 9 ícones extraídos, sem instalar `@edusites/bancos-brasil`.**

**Isto revisa a decisão da Sprint 05**, que registrava a instalação da lib no frontend nesta sprint. Motivos apurados no código-fonte do pacote (versão 1.2.0):

- `src/index.js` reexporta estaticamente `src/SvgBanco.js`, que faz `import { defineComponent, ref, watchEffect, h } from 'vue'` — e o `package.json` da lib **não declara `vue`** em `dependencies` nem `peerDependencies`. Importar o pacote num projeto React exige resolver Vue.
- O escape natural (importar `src/core.js`, que não toca em Vue) está bloqueado pelo mapa `exports: { ".": "./src/index.js" }`.
- `core.js` importa estaticamente `icones.js`: **111 KB** com os 41 bancos num único objeto, sem tree-shaking possível. Usamos 9.

**O que continua válido da Sprint 05:** os slugs. Os 9 de `backend/src/constants/banks.js` existem todos na lib, e `outro` de fato não existe — como o comentário do próprio arquivo já antecipava. **Nenhuma mudança no backend.**

**Correção de premissa:** `svgBanco()` é **síncrona**. O README mostra `await`/`.then()`, mas a função retorna string diretamente. Portanto o `BankIcon` não precisa de `useState`/`useEffect`.

**Como ficou:** `frontend/src/lib/bankIcons.js` guarda, por banco, as cores de marca e os caminhos SVG (21 `path`s, 27 KB de dados — 75,7% menos que os 111 KB da lib). `frontend/src/components/BankIcon.jsx` reproduz a composição original em **JSX real** (fundo arredondado em 15% do lado + glifo a 70%, centralizado), sem `dangerouslySetInnerHTML`, e com o tamanho controlado por `className` em vez de uma prop em pixels. Slug desconhecido e `"outro"` caem num ícone genérico do Lucide sobre tokens do tema.

**Licença:** a lib é MIT, que exige reproduzir o aviso de copyright **e** o aviso de permissão em cópias ou partes substanciais. O cabeçalho de `bankIcons.js` traz o `LICENSE` do pacote na íntegra (conferido por `diff` contra o original), mais a procedência e a lista de modificações.

---

**Formatação (`frontend/src/lib/format.js`):**

- `formatCurrency` passa a **string** do backend direto ao `Intl.NumberFormat` (que aceita string desde o Intl v3), sem converter para `Number` — mesma disciplina do `NUMERIC(14,2)` do banco. O frontend só formata; soma e subtração são do backend (RN02).
- `formatDate` quebra `"YYYY-MM-DD"` à mão. `new Date("2026-01-01")` é lido como meia-noite **UTC** e, exibido em Brasília, vira **31/12/2025** — o mesmo erro de um dia que a Sprint 08 corrigiu no backend, voltando pela porta do frontend. Verificado: nossa versão dá 01/01/2026.

---

#### Etapa 4 — layout e telas

**`AppShell` escrito à mão, sem o componente `sidebar` do shadcn.**

**Por quê:** o `sidebar` do registro traz provider de contexto, persistência do estado colapsado em cookie, atalho de teclado e variantes de comportamento — nada disso é exercido por três itens de menu fixos. Uma `<aside>` com flex mais o `sheet` no mobile são ~110 linhas legíveis de ponta a ponta, coerente com "não adicionar abstração sem problema real" (`04-arquitetura.md`). A lista de itens (`NAV`) é declarada uma vez e servida aos dois modos, então desktop e mobile não podem divergir com o tempo.

**Detalhe:** o menu móvel fecha via `useEffect` em `location.pathname`. Sem isso o painel fica aberto por cima da tela recém-pedida.

**`Controller` do react-hook-form nos selects; `register` nos inputs.**

**Por quê:** o `Select` do Radix não é um `<input>` — não aceita `ref`, não emite evento `change` nativo, e expõe `value`/`onValueChange`. O `register()` do RHF depende justamente de `ref` + eventos nativos, então não funciona ali. O `Controller` é a ponte entre o estado do formulário e um componente controlado. Os campos de texto continuam em `register`, que é mais barato (não re-renderiza a cada tecla).

**`direction` não existe no formulário.** As abas Receita/Despesa apenas filtram quais categorias aparecem; o backend deriva `IN`/`OUT` de `Category.type` (decisão da Sprint 06) e o schema de lá é `.strict()` — enviar `direction` resultaria em 400. O payload montado carrega só `accountId`, `categoryId`, `amount`, `date`, `description`.

**`useId()` nos campos do modal.** Os mesmos campos (valor, data, descrição, contas) são renderizados por três formulários. Hoje o Radix desmonta a aba inativa e os `id`s não colidem, mas depender disso é frágil: `id` repetido quebra a associação `<label for>` e o clique no rótulo focaria o campo errado.

**`todayISO()` usa `America/Sao_Paulo`, não o fuso do navegador.**

**Por quê:** a Sprint 08 fixou esse fuso como a noção de "hoje" do sistema (`backend/src/utils/date.js`). Se o valor padrão do formulário viesse do relógio local, um navegador em outro fuso sugeriria um dia que o backend não considera hoje — e a movimentação nasceria classificada como programada (ou realizada) ao contrário do esperado. Implementado com `Intl.DateTimeFormat('en-CA', { timeZone })`, sem biblioteca de datas.

**Normalização de valor monetário — e um bug encontrado no teste.**

> **Substituído pelo `MoneyInput` (entrada bancária, pós-Sprint 16).** `normalizeMoney` foi
> removido; o registro abaixo fica como histórico do problema que motivou a troca. Ver
> "MoneyInput — entrada de valor estilo banco", no fim das decisões resolvidas.

`frontend/src/lib/transactionSchemas.js` normaliza o que o usuário digita para o formato canônico que a API aceita (`"1234.56"`), antes de validar. Isso permite que o regex seja **literalmente o mesmo** do backend, sem afrouxá-lo para acomodar vírgula.

**O bug:** a primeira implementação removia *todos* os pontos (`replace(/\./g, '')`), assumindo que ponto é sempre separador de milhar. Correto para `"1.234,56"` → `"1234.56"`; **catastrófico** para `"100.50"`, que virava `"10050"` — R$ 100,50 enviado como R$ 10.050,00. Erro de 100x, sem nenhum sinal na interface. Detectado ao exercitar o schema isoladamente, não pela tela.

**A correção:** o ponto só é tratado como separador de milhar **quando existe vírgula na string**. Sem vírgula, o ponto é decimal e a string passa intacta.

**Ambiguidade deliberadamente não resolvida:** `"1.234"` sem vírgula pode ser mil duzentos e trinta e quatro ou 1,234. Optou-se por **não adivinhar** — sem vírgula o ponto é decimal, então a string tem 3 casas e é recusada pelo regex com mensagem clara. Falhar em voz alta é preferível a converter errado em silêncio, ainda mais em valor monetário.

**Dados falsos concentrados em `frontend/src/lib/placeholder.js`.** A Sprint 09 entrega estrutura; o consumo da API é Sprint 10. Um arquivo único (com `VIEW_STATE` para inspecionar os três estados, mais contas e categorias de exemplo) garante que a remoção seja um `rm`, e que o `npm run build` aponte cada lugar que ainda dependia dele.

**Pendência de performance:** o bundle passou de 500 kB (595 kB, 193 kB gzip) e o Vite já emite o aviso de tamanho de chunk. *Code splitting* por rota é assunto da **Sprint 15**; registrado aqui para não virar surpresa.

#### Etapa 5 — qualidade

**Login e cadastro migrados para os componentes reais.** Até a Etapa 4 essas duas telas ainda usavam `<input className="border p-2">` cru, herdado da Etapa 2 — **sem anel de foco**. Como são as únicas telas que um visitante não autenticado vê, a lacuna de foco de teclado estava exatamente na porta de entrada. Passaram a usar `Card`, `Field`/`FieldLabel`/`FieldError`, `Input` e `Button`, que já trazem `focus-visible:ring-3` e o tratamento de `aria-invalid`.

**`prefers-reduced-motion` tratado em `src/index.css`, não componente a componente.**

As animações vêm de duas fontes que não consultam a preferência do sistema sozinhas: o `tw-animate-css` (entrada/saída de diálogo e sheet — fade, zoom e slide) e o `animate-pulse` dos skeletons. Tratar na folha global cobre inclusive componentes shadcn que forem adicionados depois.

**Movimento reduzido não é ausência de retorno visual.** O que incomoda quem tem sensibilidade vestibular é deslocamento e escala, não mudança de opacidade. Por isso as transições não são zeradas: são encurtadas para quase instantâneas, e o deslocamento/zoom é anulado com `transform: none` nos slots de overlay. O elemento continua aparecendo e sumindo, só que sem viajar pela tela. O pulsar do skeleton — oscilação lenta e contínua, o tipo de movimento que a WCAG pede para evitar — simplesmente para; a forma cinza já comunica "carregando", e o `role="status"` continua sendo anunciado.

**Limitação da verificação desta etapa:** a responsividade foi auditada estaticamente (contêineres com `overflow-x-auto`, `min-w-0` nos filhos flex, grids com breakpoint, ausência de largura fixa fora de breakpoint), **não conferida visualmente** — o ambiente de desenvolvimento não tem navegador nem Playwright instalados. A conferência em viewport real ficou a cargo do desenvolvedor.

### Sprint 10 — Dashboard

**Decisão: agregação em recurso próprio `GET /dashboard/summary`**, com o mesmo padrão de
camadas de accounts/transactions (`routes` → `controller` → `service`, sem Repository).

**Por quê:** o alternativo era somar no frontend, a partir de `GET /accounts` e
`GET /transactions`. Isso quebraria duas disciplinas já registradas: dinheiro viraria
`Number` (ponto flutuante) no cliente, exatamente o que o `NUMERIC(14,2)` existe para
evitar; e RN03 (transferência não é receita nem despesa) passaria a ser aplicada na
camada de apresentação, onde regra de negócio não mora (`04-arquitetura.md`). A terceira
opção avaliada — acrescentar os totais na resposta de `GET /accounts` — misturaria
agregação de período num endpoint que é CRUD de conta.

**Decisão: "período" é o mês corrente, fixo, e o endpoint não recebe nenhuma entrada.**
Nem corpo, nem params, nem query. O intervalo é calculado no servidor a partir de
`APP_TIMEZONE`.

**Por quê:** um seletor de datas exigiria query params com coerção de data, que é
precisamente o caso que a "Limitação conhecida: `validate.js` não consegue substituir
`req.query` no Express 5" (registrada acima) quebra em silêncio. Essa correção continua
sendo pendência para antes da Sprint 11 — a Sprint 10 foi desenhada para não depender
dela. Alternativa avaliada: janela móvel de 30 dias; descartada porque controle
financeiro pessoal é raciocinado em mês fechado (salário, contas).

**Decisão: receitas/despesas do período contam apenas movimentações já realizadas**
(`date <= hoje`), o mesmo corte que o saldo usa — não o mês inteiro.

**Por quê:** é o que faz "Resultado do período" reconciliar com "Saldo total" na mesma
tela. Se uma despesa programada para o dia 20 entrasse no total do mês, os quatro cards
do topo passariam a discordar entre si em qualquer dia que não fosse o último do mês, e
isso pareceria bug (não há como o usuário deduzir a diferença olhando a tela). As futuras
aparecem no bloco "Próximas movimentações programadas", que é onde elas informam algo.

**`period.to` na resposta é `hoje`, não o fim do mês** — é o intervalo que de fato foi
somado. O rótulo do mês exibido na tela é derivado de `period.from`.

**Decisão: `getStartOfMonth()` mora em `backend/src/utils/date.js`**, junto de `getToday()`.

**Por quê:** mesma razão registrada na Sprint 08 para `getToday()` — se cada consumidor
calculasse a sua própria noção de "quando estamos", o total do período poderia discordar
do saldo. Reaproveita o `dayFormatter` já existente e troca só o dia por `01`, evitando
tratar virada de mês/ano à mão. Sem biblioteca nova.

**Decisão: `sanitizeTransaction` passa a expor `account` e `category` como objetos**
(`{ id, bankName, bankImg }` e `{ id, name, type }`, este último `null` numa perna de
transferência — RN06), além dos ids planos, que continuam sendo o que os formulários de
edição enviam de volta.

**Por quê:** as listas do dashboard e a tabela de Movimentações precisam do nome da
categoria e da conta. A alternativa (frontend cruzar por id, com um `Map` montado a partir
de `GET /categories`) custaria uma requisição a mais e falharia justamente no caso de uma
categoria inativada (`deletedAt`), que não viria na lista e deixaria movimentações antigas
sem rótulo. `transactionInclude` é exportado por `transaction.service.js` e usado também
por `transfer.service.js`, para existir um lugar só a mudar.

**`sanitizeTransaction` lança se `transaction.account` vier `undefined`.** É o sintoma de
uma query que esqueceu o `include`. Sem isso, a falha apareceria como coluna em branco na
tela — silenciosa. Mesmo princípio de "falhar em voz alta" já aplicado à normalização de
valor monetário na Sprint 09.

**Correção de premissa:** `Transactions.jsx` (Sprint 09) lia `transaction.categoryName` e
`transaction.accountName`. Esses campos **nunca existiram** na API — a tela renderizaria
as duas colunas vazias. Passaram a ser `transaction.category?.name` e
`transaction.account.bankName`.

**Sobre a escala dos valores monetários na resposta:** `Prisma.Decimal` serializa cortando
zeros à direita, então a API devolve `"1000"` e não `"1000.00"`. Isso **já era** o
comportamento de `GET /accounts` desde a Sprint 05; o dashboard apenas o mantém, em vez de
introduzir um formato diferente só nesse endpoint. Não há perda: `formatCurrency` passa a
string ao `Intl`, que produz "R$ 1.000,00" nos dois casos.

---

**Frontend — `useApiQuery`, o hook que faltava.**

A Sprint 09 decidiu `fetch` + hooks próprios (sem TanStack Query) mas não chegou a criar
nenhum. `frontend/src/hooks/useApiQuery.js` devolve `{ data, loading, error, refetch }`.

**Recebe uma string, não uma função.** Uma função literal seria recriada a cada render e,
como dependência do `useEffect`, dispararia uma requisição nova a cada render — laço
infinito. Uma string é comparada por valor.

**`loading` significa "requisição em voo", inclusive num refetch**, e os dados anteriores
são preservados. As telas decidem com `loading && !data` quando mostrar skeleton — sem
isso, a tela inteira piscaria para esqueleto toda vez que uma movimentação fosse criada.

**Flag `active` no cleanup:** impede que a resposta atrasada de uma requisição antiga
sobrescreva uma mais nova, e é o que faz o `<StrictMode>` (que roda o efeito duas vezes em
desenvolvimento) não aparecer como piscada.

**Invalidação é manual e explícita** — consequência aceita de não ter TanStack Query. Após
um POST do modal, a tela chama o `refetch` das consultas afetadas. No dashboard, as
categorias ficam de fora de propósito: criar uma movimentação não muda a lista de
categorias.

**`TransactionModal` passou a enviar de verdade** (`POST /transactions`, `POST /transfers`),
com o botão desabilitado durante o envio — sem isso, dois cliques criam duas movimentações,
e a segunda não teria como ser desfeita. O bloco de pré-visualização do payload foi
removido. Erros do backend entram no formulário por `applyApiErrorToForm`, que já existia.

**A tela de Movimentações entrou no escopo por consequência, não por ampliação.** Ela
renderiza o mesmo modal; mantê-la com `PLACEHOLDER_ACCOUNTS` faria o formulário mandar
`accountId` inexistente para a API real e devolver "Conta não encontrada" para quem apenas
preencheu os campos. Filtros, ordenação, paginação e edição/exclusão a partir da tabela
continuam sendo Sprint 11. `frontend/src/lib/placeholder.js` foi apagado.

**`formatMonthLabel` em `frontend/src/lib/format.js`.** Mesmo cuidado de `formatDate`:
`new Date("2026-09-01")` é meia-noite UTC e, lido em Brasília, cai em 31/08 — o rótulo
mostraria "agosto" no dia 1º de setembro (verificado). As duas pontas ficam em UTC
(`Date.UTC` na entrada, `timeZone: 'UTC'` no formatador).

**`TransactionRow` não exibe a situação (Programada/Realizada).** As duas listas do
dashboard já são filtradas por `status`, então o selo seria a mesma palavra em todas as
linhas do bloco. Ele continua na tabela de Movimentações, onde a lista é mista.

**Despesas do período é exibida positiva e sem sinal:** é magnitude, não saldo. Quem
carrega o sinal — e a cor de alerta do componente `Amount` — é o resultado do período e os
saldos (RN02: saldo negativo é estado válido e deve ficar claro).

**Pendência de performance registrada:** o dashboard faz 5 requisições em paralelo
(`/dashboard/summary`, `/accounts`, `/categories`, e as duas listagens de transações), e o
bundle subiu de 595 kB para 602 kB. Consolidação e *code splitting* são assunto da Sprint
15; "estratégia de cache" já consta como decisão pendente abaixo.

**Onde é aplicado:** `backend/src/utils/date.js`, `backend/src/services/dashboard.service.js`
(novo), `backend/src/controllers/dashboard.controller.js` (novo),
`backend/src/routes/dashboard.routes.js` (novo), `backend/src/routes/index.js`,
`backend/src/services/transaction.service.js`, `backend/src/services/transfer.service.js`,
`backend/bruno/6-dashboard/`; `frontend/src/hooks/useApiQuery.js` (novo),
`frontend/src/components/transaction/TransactionRow.jsx` (novo),
`frontend/src/components/transaction/TransactionModal.jsx`, `frontend/src/pages/Dashboard.jsx`,
`frontend/src/pages/Accounts.jsx`, `frontend/src/pages/Transactions.jsx`,
`frontend/src/lib/format.js`, `frontend/src/lib/placeholder.js` (removido).
**Sem migration** — nenhuma mudança em `schema.prisma`.

### Sprint 11 — Histórico e filtros

**Decisão: `validate.js` grava a query validada em `req.validatedQuery`.** Fecha a
"Limitação conhecida" registrada acima, que era pendência bloqueante desta sprint.
`body` e `params` continuam sendo substituídos no lugar; só `query` ganha propriedade
própria. Consumidores: `transaction.controller.js` e `category.controller.js`.

**Por quê:** era a correção que a própria doc já apontava como a mais comum na
comunidade. A alternativa avaliada — redefinir o getter com
`Object.defineProperty(req, 'query', ...)` — não exigiria mudar controller nenhum, mas
depende de um detalhe interno da implementação do Express; se ele mudar de novo, o
problema volta em silêncio, que é exatamente o modo de falha que estamos corrigindo.

**Consequência imediata:** `page`/`limit` chegam ao service como número e `from`/`to`
como `Date`. Antes desta correção, um `z.coerce` no schema de query era descartado sem
erro nenhum e o controller recebia a string bruta.

---

**Decisão: paginação vai em `meta`, irmão de `data`** —
`{ success, data, meta: { page, limit, total, totalPages } }`. `utils/response.js`
ganhou um 4º parâmetro, e a chave só entra no JSON quando existe, então toda resposta
que não pagina continua com a forma de antes (verificado em `/accounts`, `/auth/me`,
`/categories` e `/dashboard/summary`).

**Por quê:** é o que a Sprint 03 já previa ao escolher o formato `{ success, data, error }`
("fácil de estender depois com um campo `meta` (ex.: paginação, na Sprint 11)"). `meta` é
informação *sobre* a resposta, não o recurso — e mantê-lo fora de `data` deixa
`/transactions` com a mesma forma de `data` que os outros endpoints de lista.

**Consequência no cliente, que era o ponto não óbvio:** `parseResponse` em
`frontend/src/lib/api.js` fazia `return body?.data ?? null` — qualquer campo irmão de
`data` era descartado antes de virar tela. Não bastava o backend mandar `meta`. `request()`
passou a devolver `{ data, meta }`, e todos os pontos de chamada foram varridos: 7 no
total, dos quais 4 usam o retorno (`doRefresh` no próprio `api.js`, `AuthContext` no
bootstrap e no login, e `useApiQuery`) e 3 o descartam (register, logout e os dois envios
do `TransactionModal`). O `register` do `AuthContext` foi ajustado para continuar
devolvendo o usuário criado, não o envelope.

**Alternativa avaliada:** paginação dentro de `data` (`{ items, page, total }`). Não
mexeria em `api.js`, mas contradiz o plano da Sprint 03 e deixaria `/transactions` com
uma forma de `data` diferente de todos os outros endpoints de lista.

---

**Decisão: o filtro "tipo" é `INCOME | EXPENSE | TRANSFER`, derivado no service.**

```
INCOME   -> transferId: null,        direction: 'IN'
EXPENSE  -> transferId: null,        direction: 'OUT'
TRANSFER -> transferId: { not: null }
```

**Por quê:** `direction` sozinho não serve como filtro de tipo — a perna `IN` de uma
transferência tem `direction: 'IN'` igual a um salário, e RN03 diz que transferência não
é receita nem despesa. Quem separa é o XOR `categoryId`/`transferId` (RN06). É o mesmo
princípio de "estado derivado, nunca gravado" já aplicado a `status` (Sprint 08) e a
`direction` (Sprint 06): não existe, e não deve passar a existir, uma coluna `type`.

**Verificado:** `?type=INCOME` devolve o salário e **não** a perna recebida da
transferência; `?type=TRANSFER` devolve as duas pernas, ambas com `category: null`.

---

**Decisão: os filtros de data entram como lista de condições num `AND`, não como um
objeto `{ date: {...} }`.**

`status` (RN09) e `from`/`to` restringem a mesma coluna. Montados num único objeto, um
sobrescreveria o outro em silêncio — `?status=COMPLETED&to=2026-12-31` passaria a
incluir movimentações futuras, porque o `lte: to` substituiria o `lte: hoje`. Empilhar as
condições resolve sem precisar calcular mínimo/máximo à mão, e o Postgres combina os
predicados normalmente.

**Verificado:** com uma transação programada para 25/12, a consulta
`?status=COMPLETED&from=2026-09-01&to=2026-12-31` corretamente não a retorna.

---

**Decisão: toda ordenação termina em `createdAt desc, id desc`.**
`orderBy: [{ [sort]: order }, { createdAt: 'desc' }, { id: 'desc' }]`.

**Por quê — o bug que isso evita:** `Transaction.date` é coluna `DATE` pura desde a
Sprint 08, então todas as movimentações do mesmo dia empatam. Com um `orderBy` de critério
único, a ordem entre elas não é garantida pelo Postgres, e paginação sobre ordem instável
faz uma mesma linha aparecer em duas páginas — ou em nenhuma. `id` é único, então fecha o
desempate de forma determinística.

**Verificado** com três despesas na mesma data: percorrer 4 páginas de 2 devolve os 8 ids
sem repetição nem falta, na mesma ordem de uma consulta única, e a ordem se repete
igual numa segunda passada.

**Custo aceito:** não existe índice em `createdAt`. No volume do MVP isso não pesa;
revisitar na Sprint 15 se a listagem crescer.

---

**Decisão: `order` não tem `.default()` no schema Zod.** O service resolve
`order ?? (status === 'SCHEDULED' ? 'asc' : 'desc')`.

**Por quê:** um `.default('desc')` tornaria impossível distinguir "o cliente não escolheu"
de "o cliente pediu desc", e a Sprint 08 definiu que programadas saem em ordem ascendente
(a mais próxima primeiro — é o que "próximas movimentações" significa). Sem essa
distinção, o bloco "Próximas movimentações programadas" do dashboard passaria a mostrar a
data mais distante no topo. `sort`, `page` e `limit` têm default normalmente, porque nada
depende de saber se vieram do cliente.

**`limit` tem teto de 100**, para um cliente não conseguir pedir a base inteira numa
requisição.

---

**Decisão: `accountId` passou a ser editável em `PATCH /transactions/:id`**, com validação
de posse via `getAccountOwned` (RN12).

**Por quê:** `PATCH /transfers` já aceita trocar as contas desde a Sprint 07; manter a
assimetria significaria que corrigir uma receita lançada na conta errada exigiria excluir
e recriar. RN10 lista "valor, categoria, descrição, data", mas não proíbe a conta — e a
edição pelo histórico é onde essa correção passa a ser pedida.

**Verificado:** trocar a conta de uma despesa de R$ 100 devolveu +100 à conta antiga e
tirou 100 da nova; uma conta de outro usuário devolve 404 ("Conta não encontrada").

---

**Decisão: `description` aceita `null` nos dois schemas de PATCH** (`updateTransactionSchema`,
`updateTransferSchema`), e o frontend envia `null` quando o campo é esvaziado.

**Por quê — o bug que isso corrige:** o Prisma **ignora** campos `undefined` num update. Com
`description` apenas `.optional()`, apagar a descrição de uma movimentação não fazia nada:
o campo ficava vazio na tela e a descrição antiga voltava no carregamento seguinte. RN10
diz que a descrição é editável, e apagar é uma forma de editar. Os schemas de criação
seguem sem `.nullable()` — lá a ausência já significa "sem descrição".

---

**Decisão: `direction` continua recalculado a partir da `Category.type` da categoria
final, também na edição.** Nenhuma mudança de código — é o comportamento da Sprint 06 —
mas registrado aqui porque a Sprint 11 é o que o expõe: até agora não havia caminho na
interface para trocar a categoria de uma movimentação existente.

**Verificado com números:** uma despesa de R$ 100 trocada para uma categoria `INCOME`
volta com `direction: "IN"` e o saldo da conta sobe **R$ 200** (desfaz os −100 e aplica
+100). No sentido inverso, −R$ 200.

---

#### Frontend

**Decisão: o estado dos filtros mora na URL (`useSearchParams`), não em `useState`.**

**Por quê:** existe uma fonte de verdade só — a query string é ao mesmo tempo o que a tela
mostra e o que vai para a API, e o path passado ao `useApiQuery` é derivado dela. Recarregar
a página e o botão voltar do navegador funcionam sem código extra, e o link fica
compartilhável. É a mesma disciplina de "derivar em vez de duplicar" que o backend já
aplica a `status` e `direction`. `react-router` já estava instalado; sem dependência nova.

**Detalhe que evita um bug de tela vazia:** toda mudança de filtro ou de ordenação apaga o
parâmetro `page`. Sem isso, filtrar estando na página 7 deixaria a tela vazia sem
explicação. Um `useEffect` também recua a página quando `meta.page > meta.totalPages` —
o caso de excluir o último item de uma página.

---

**Correção de rumo em relação ao plano aprovado: na edição, o select de categoria mostra
as duas listas (Receitas e Despesas) agrupadas, em vez de só as do tipo atual.**

O plano dizia "esconde as abas". As abas continuam escondidas na edição — uma receita não
vira transferência, porque isso mudaria as regras do próprio registro (RN06). Mas filtrar
as categorias pelo tipo atual tornaria **impossível pela interface** trocar uma despesa
para uma categoria de receita — que é uma edição válida, prevista por RN05/RN10, suportada
pelo backend desde a Sprint 06, e exatamente o caso de teste exigido na verificação desta
sprint. Quem errasse o tipo teria que excluir e recriar. Na criação nada muda: a aba já
disse se é receita ou despesa, e a lista continua filtrada.

---

**Decisão: editar uma transferência busca `GET /transfers/:transferId` antes de montar o
formulário.**

A linha clicada no histórico conhece só a própria perna: uma perna `OUT` sabe a conta de
origem, não a de destino. A perna irmã pode estar em qualquer outra página da listagem
paginada, então cruzar na lista já carregada não é confiável. O formulário só monta
depois dos dados chegarem, porque `defaultValues` do react-hook-form é lido uma única vez,
na montagem.

O PATCH vai sempre para `/transfers/:transferId`, nunca para `/transactions/:id` de uma
perna — é o service que reescreve as duas juntas dentro de uma transação (RN08/RN10).
O mesmo vale para a exclusão.

---

**Decisão: `alert-dialog.jsx` foi escrito à mão, não pelo `shadcn add`.**

O CLI parou num prompt interativo pedindo para **sobrescrever `button.tsx`** — arquivo que
nem existe neste projeto, que é JavaScript. Em vez de arriscar sobrescrever componentes já
ajustados, o arquivo foi escrito no mesmo padrão de `dialog.jsx` (mesmos tokens, mesmas
animações, mesmos `data-slot`). O primitivo vem do pacote `radix-ui` unificado, já
instalado desde a Sprint 09 — **sem dependência nova**.

**Por que AlertDialog e não Dialog:** `role="alertdialog"`, não fecha por clique fora e o
foco inicial vai para o Cancelar. Exclusão não tem desfazer. O `AlertDialogAction` usa
`event.preventDefault()` no clique: sem isso o Radix fecha o diálogo antes da requisição
terminar, e um erro do backend não teria onde aparecer.

---

**Detalhe: o dashboard passou a pedir `&limit=5`.** `PREVIEW_SIZE` deixou de ser um corte
no cliente (`slice`) e virou o `limit` da consulta — o mesmo número nos dois lugares, sem
como divergirem. Não é otimização especulativa: a listagem agora é paginada, então trazer
o extrato inteiro para exibir 5 linhas seria desperdício introduzido nesta sprint.

**Onde é aplicado:** `backend/src/middlewares/validate.js`,
`backend/src/schemas/transaction.schema.js`, `backend/src/schemas/transfer.schema.js`,
`backend/src/services/transaction.service.js`, `backend/src/controllers/transaction.controller.js`,
`backend/src/controllers/category.controller.js`, `backend/src/utils/response.js`,
`backend/bruno/3-transactions/`; `frontend/src/lib/api.js`, `frontend/src/hooks/useApiQuery.js`,
`frontend/src/auth/AuthContext.jsx`, `frontend/src/pages/Transactions.jsx`,
`frontend/src/pages/Dashboard.jsx`, `frontend/src/components/transaction/TransactionModal.jsx`,
`frontend/src/components/ui/alert-dialog.jsx` (novo).
**Sem migration** — nenhuma mudança em `schema.prisma`.

### Sprint 12 — Segurança e hardening

**Decisão: rate limiting com `express-rate-limit`, store em memória.** Fecha a decisão
pendente "estratégia de rate limiting (mecanismo/lib específica)". Oito limitadores
independentes em `backend/src/middlewares/rateLimit.js`:

| Limitador | Rotas | Janela | Limite | Chave |
|---|---|---|---|---|
| `loginLimiter` | `POST /auth/login` | 15 min | 5 | IP + impressão digital do e-mail |
| `registerLimiter` | `POST /auth/register` | 1 h | 5 | IP |
| `passwordResetLimiter` | `POST /auth/forgot-password` | 1 h | 3 | IP + impressão digital do e-mail |
| `tokenLimiter` | `POST /auth/verify-email`, `/auth/reset-password` | 1 h | 10 | IP |
| `refreshLimiter` | `POST /auth/refresh` | 15 min | 30 | IP |
| `logoutLimiter` | `POST /auth/logout` | 15 min | 20 | IP |
| `writeLimiter` | escritas de `/accounts`, `/transactions`, `/transfers` | 15 min | 100 | `req.user.id` |
| `apiLimiter` | todo o resto autenticado | 15 min | 300 | `req.user.id` |

**Por quê:** `06-seguranca.md` exige explicitamente que a estratégia **não** seja "uma
requisição por IP" — deve considerar IP, usuário, endpoint e janela. Um único limite
global trataria igual dois abusos de formato oposto: força bruta de senha é pouca
requisição contra o mesmo alvo, enquanto raspar o histórico é muita leitura de um usuário
já autenticado.

**Por que o e-mail entra na chave do login:** corta os dois lados de uma vez. Um atacante
num único IP não consegue varrer muitas contas gastando uma cota compartilhada, e uma
conta sob ataque não bloqueia os outros usuários que saem pelo mesmo IP (NAT corporativo,
operadora móvel). Verificado: esgotado o limite de um alvo, outro e-mail do mesmo IP
continua recebendo 401, não 429.

**Alternativas avaliadas:** middleware próprio com `Map` em memória (zero dependência,
mas reimplementaria headers `RateLimit-*`, limpeza de entradas velhas e normalização de
IPv6 — justamente onde implementações caseiras erram) e `express-rate-limit` + Redis
(contadores sobreviveriam a restart e a múltiplas réplicas, mas exigiria provisionar uma
infra nova antes de existir o problema que ela resolve).

**Limitação aceita conscientemente:** o store em memória zera a cada restart do backend e
não é compartilhado entre réplicas. Serve o MVP (uma instância no Railway); trocar por
Redis é substituir a opção `store` de `createLimiter`.

**`trust proxy` é um número, nunca `true`.** `app.set('trust proxy', env.TRUST_PROXY_HOPS)`
— `0` em desenvolvimento, `1` atrás do proxy do Railway. Esta é a parte que erra em
silêncio: sem `trust proxy`, todo mundo atrás do proxy compartilha um IP e o limitador por
IP vira global; com `trust proxy: true` (o valor que a maioria dos tutoriais mostra), o
cliente forja `X-Forwarded-For` e escapa de qualquer limite por IP. Nenhum dos dois erros
gera erro visível.

---

**Decisão: os limites são multiplicados em desenvolvimento, não desabilitados.**
`RATE_LIMIT_MULTIPLIER` vale 20 em `development` e 1 em `production`/`test`, e pode ser
sobrescrito por variável de ambiente.

**Por quê:** o ciclo normal de teste manual (cadastrar, logar e relogar várias vezes na
mesma sessão) esbarraria nos limites de produção o tempo todo. Multiplicar resolve isso
mantendo os limitadores **montados** — desligá-los em dev esconderia justamente os
defeitos que só aparecem quando o middleware roda (um `keyGenerator` que lança, uma ordem
errada em relação ao `authenticate`), e eles estreariam em produção. `test` fica em 1 para
que testes automatizados (Sprint 13) exercitem os limites reais.

Para exercitar os limites reais localmente: `RATE_LIMIT_MULTIPLIER=1 npm run dev`.

---

**Decisão: headers de segurança escritos à mão, sem `helmet`.**
`backend/src/middlewares/securityHeaders.js` define cinco headers, mais
`app.disable('x-powered-by')`.

| Header | Por quê |
|---|---|
| `X-Content-Type-Options: nosniff` | Impede o navegador de reinterpretar JSON com texto do usuário (ex.: descrição de movimentação) como HTML |
| `Referrer-Policy: no-referrer` | Os paths carregam ids de recursos (`/transactions/<uuid>`); nenhum deve vazar como Referer |
| `X-Frame-Options: DENY` | Clickjacking, sem exigir uma política CSP completa só por `frame-ancestors` |
| `Cross-Origin-Resource-Policy: same-origin` | Impede outra origem de embutir as respostas como recurso — caminho que o CORS sozinho não fecha |
| `Strict-Transport-Security` (só em produção) | Em dev gravaria HSTS para `localhost`, forçando https inclusive em outros projetos na mesma porta |

**Por quê não helmet:** esta API responde exclusivamente JSON e nunca renderiza HTML, então
a maior parte do que o helmet configura (CSP, COEP, Origin-Agent-Cluster, controle de DNS
prefetch) não tem superfície para agir. Cinco headers explícitos e comentados são menos
código total que a configuração de ajuste do helmet, sem dependência nova, e cada um fica
justificado — que é o objetivo de aprendizado da sprint.

---

**Decisão: eventos de segurança em log JSON no console (`backend/src/utils/securityLog.js`).**
Eventos registrados: `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILURE`, `AUTH_REGISTER`,
`AUTH_EMAIL_VERIFIED`, `AUTH_PASSWORD_RESET_REQUESTED`, `AUTH_PASSWORD_RESET`,
`AUTH_REFRESH_REJECTED`, `RATE_LIMIT_EXCEEDED`.

Campos permitidos: `event`, `timestamp`, `userId`, `ip`, `emailFingerprint`, `reason`.
**Nunca** senha, token, corpo de requisição ou e-mail em texto puro — a assinatura de
`logSecurityEvent` é o ponto de controle, então acrescentar um campo novo exige passar por
uma decisão consciente ali, não no ponto de chamada.

**O problema que a impressão digital resolve:** `AUTH_LOGIN_FAILURE` contra um e-mail que
não corresponde a nenhum usuário não tem `userId` para agrupar. Sem identificar o alvo, o
log não distingue "300 tentativas contra 300 contas diferentes" (varredura de credenciais
vazadas) de "300 tentativas contra 1 conta" (força bruta dirigida) — que pedem respostas
operacionais diferentes.

**Por que HMAC e não SHA-256 puro:** o espaço de e-mails é pequeno e enumerável, então um
hash sem chave seria revertido por dicionário em segundos por quem obtivesse os logs — o
que devolveria ao log exatamente o dado que se queria manter fora dele. A chave é
**derivada** de `JWT_ACCESS_SECRET` com um rótulo próprio (`fincontrol:log-fingerprint:v1`),
em vez de usar o segredo direto: separação de domínio, e nenhuma variável de ambiente nova.
Truncado em 16 hex (64 bits). **Limitação:** a impressão digital muda se
`JWT_ACCESS_SECRET` for rotacionado — a correlação vale dentro de uma geração de segredo.

**`reason` distingue `usuario_inexistente` de `senha_incorreta`.** A resposta ao cliente
continua idêntica nos dois casos (não revelar se o e-mail existe), mas o log distingue,
porque a resposta operacional é diferente.

**Higiene dos logs existentes:** `errorHandler` fazia `console.error(err)` para tudo,
inclusive 4xx — um "e-mail inválido" imprimia dezenas de linhas de stack e afogava no
ruído o 500 que de fato importa. Agora stack completo só em 5xx; 4xx vira uma linha
`[aviso]`. `requestLogger` continua registrando `originalUrl` com query string: hoje nenhum
token trafega em query, e **isso passa a ser regra** — nenhuma rota futura deve aceitar
token ou segredo por query string.

**Por que só console:** o destino de agregação é decisão pendente (observabilidade). JSON
em vez de texto livre porque um coletor futuro indexa campos sem parser próprio, e porque
nenhum valor com espaço quebra a linha em colunas erradas.

---

**Decisão: validação das variáveis de ambiente no boot (`backend/src/config/env.js`).**
Schema Zod validado antes do `listen`; o processo morre com a lista do que falta. Passa a
ser a única fonte de configuração — nada mais no backend lê `process.env`.

**Por quê:** os dois erros mais prováveis de configuração se manifestavam tarde e de forma
enganosa. `JWT_ACCESS_SECRET` ausente: o servidor subia e só quebrava com 500 na primeira
tentativa de login. `FRONTEND_URL` ausente: `cors({ origin: undefined })` cai no default
permissivo do pacote — combinado com `credentials: true`, qualquer site poderia chamar a
API com o cookie de refresh do usuário.

Validações não óbvias: `JWT_ACCESS_SECRET` com mínimo de 32 caracteres e recusa do
placeholder do `.env.example` quando `NODE_ENV=production`; `*_EXPIRES_IN` no formato
`^\d+[smhd]$`, o mesmo que `auth.service.js#parseDurationMs` sabe interpretar — sem isso um
valor como `15min` só apareceria como `NaN` na expiração de um token já emitido.

---

**Decisão: `sameSite` do cookie de refresh varia por ambiente.** Produção usa
`sameSite: 'none'` + `secure: true`; desenvolvimento continua `lax`. Fecha o "revisitar ao
fazer deploy" registrado na Sprint 04.

**Por quê:** em produção o frontend (Vercel) e a API (Railway) ficam em domínios
diferentes — sites diferentes para o navegador. Com `lax`, o cookie de refresh
simplesmente não seria enviado e a sessão morreria a cada reload.

**`clearCookie` recebe os mesmos atributos.** Sem `path`/`sameSite`/`secure` batendo com os
do cookie original, o navegador entende que é outro cookie e o antigo continua gravado — o
logout pareceria funcionar sem ter apagado nada.

**Trade-off aceito e registrado:** `sameSite: 'none'` abre mão da proteção CSRF implícita
que o `lax` dava ao `POST /auth/refresh`. O impacto real é baixo: a resposta não é legível
cross-origin (o CORS libera uma origem só) e a rotação single-use faz um refresh forjado
apenas derrubar a sessão da vítima, sem entregar token ao atacante. Token CSRF dedicado
fica fora do MVP.

---

**Decisão: parâmetros de rota validados (`backend/src/schemas/param.schema.js`).**
`:id` e `:transferId` passam por `validate(schema, 'params')` — o middleware já existia
desde a Sprint 03 e não precisou mudar (`req.params` é gravável no Express 5.2.1,
verificado).

**Por que não era só falta de rigor:** como todo id é UUID v7 em coluna `@db.Uuid`, um
valor malformado não resulta em "não encontrado" — o Postgres recusa o cast, o Prisma lança
**P2023**, e a requisição virava **500**, com a mensagem do Prisma e o stack no corpo fora
de produção. Verificado antes e depois: `GET /accounts/nao-e-uuid` era 500, agora é 400.

**Junto:** `errorHandler` passou a mapear os códigos do Prisma que o próprio arquivo já
marcava como TODO — P2002 → 409, P2003 → 409, P2023 → 400, P2025 → 404 — como rede de
proteção para ids que chegam por outro caminho. E `express.json({ limit: '100kb' })` ficou
explícito, em vez de depender do default implícito da lib.

---

**Correção de integridade: `/transactions/:id` recusa pernas de transferência.**
`PATCH` e `DELETE` devolvem 400 apontando `/transfers/:transferId`; `GET` continua liberado.

**O furo:** `getTransactionOwned` não filtrava `transferId`, então era possível editar o
valor, a data ou a conta de **um** lado de uma transferência, ou soft-deletar só um lado —
deixando um `IN` órfão sem `OUT`, exatamente o que o critério de conclusão da Sprint 07
proíbe. Pior: como `updateTransactionSchema` aceita `categoryId`, dava para tentar pôr
categoria numa perna, o que bate no CHECK XOR do banco (RN06) e virava 500.

**Por que `GET` fica liberado:** ler uma perna não quebra invariante nenhum, e o histórico
já as lista normalmente desde a Sprint 11.

---

**Detalhe: as issues do Zod são enxugadas antes de sair
(`backend/src/utils/validationIssues.js`).** Uma issue crua carrega o regex compilado de um
`z.uuid()`, o tipo esperado e a origem — detalhes internos que descrevem o funcionamento da
API para quem só mandou um campo errado. O cliente recebe `path`, `message` e `code`;
`frontend/src/lib/formErrors.js` usa exclusivamente `path` e `message`, então nada quebrou.

---

**Detalhe: `qs` atualizado de 6.15.3 para 6.16.0.** `npm audit` acusou duas falhas
(bypass do array-limit e negação de serviço via `isBuffer`) num pacote que está no caminho
de runtime do Express — é ele que analisa a query string de toda requisição, inclusive os
filtros da Sprint 11. Resolvido com `npm audit fix` (não-quebrante), e a regressão dos
filtros confirma que a análise de query continua correta.

**Não corrigido, conscientemente:** restam 3 alertas em `deepmerge-ts`, que chega via
`@prisma/config` → `prisma`. É **devDependency** (só o CLI de migrations, nunca o runtime da
API), e o "conserto" que o npm oferece é um downgrade do Prisma para 6.12.0 — mudança
quebrante para evitar uma exaustão de pilha só alcançável por arquivos de configuração que
nós mesmos escrevemos. Revisitar quando o Prisma publicar uma versão com a dependência
atualizada.

---

**Confirmado sem alteração** (as tarefas da sprint que a auditoria fechou como já corretas):

- **Autorização por recurso (RN12):** toda rota de recurso tem `router.use(authenticate)` e
  todo service escopa por `userId` — `getAccountOwned`, `getTransactionOwned`,
  `getTransferLegsOwned`, e o `where` de listagem com `account: { userId }`. Nenhum endpoint
  confia só no id recebido. Verificado com dois usuários: 404 em `GET`, `PATCH` e `DELETE`
  cruzados, e lista vazia (nunca dado alheio) ao filtrar por id de outro usuário.
- **Exposição de ids:** UUID v7 + whitelist nas funções `sanitize*` — `userId`,
  `passwordHash` e `deletedAt` nunca saem na resposta.
- **Validação de corpo:** Zod com `.strict()` em todos os schemas de escrita. As issues do
  Zod v4 **não** ecoam o valor recebido, então não havia vazamento de senha em `details`.
- **SQL injection:** todo acesso é Prisma parametrizado; o único `$queryRaw` é o `SELECT 1`
  literal do health check.
- **Segredos:** nenhum `.env` versionado, verificado também no histórico do Git.
- **Frontend:** nenhum `dangerouslySetInnerHTML`, `innerHTML` ou `eval`.

---

**Decisões de produto levantadas e deliberadamente FORA desta sprint** (mudam contrato ou
UX, não são hardening):

1. **`POST /auth/register` permite enumerar e-mails** — devolve 409 quando o e-mail já tem
   conta, enquanto `forgot-password` foi escrito para não vazar isso. Esconder exigiria
   responder 201 genérico e mandar um e-mail "você já tem conta".
2. **Login não exige `emailVerified`** — o fluxo de verificação existe e funciona, mas nada
   bloqueia o acesso de quem não verificou. `06-seguranca.md` não diz que deve bloquear.
3. **Sem detecção de reuso de refresh token** — a rotação revoga o antigo, mas um token
   roubado e já usado apenas recebe 401; não dispara revogação de toda a família.
4. **Access token continua válido até 15 min após logout ou reset de senha** — inerente ao
   JWT stateless escolhido na Sprint 04. O refresh é revogado na hora; o access não.

**Onde é aplicado:** `backend/src/config/env.js` (novo),
`backend/src/middlewares/rateLimit.js` (novo), `backend/src/middlewares/securityHeaders.js`
(novo), `backend/src/schemas/param.schema.js` (novo), `backend/src/utils/securityLog.js`
(novo), `backend/src/utils/validationIssues.js` (novo); `backend/src/app.js`,
`backend/src/index.js`, `backend/src/middlewares/errorHandler.js`,
`backend/src/middlewares/validate.js`, `backend/src/middlewares/authenticate.js`,
`backend/src/routes/` (as 6 rotas), `backend/src/controllers/auth.controller.js`,
`backend/src/services/auth.service.js`, `backend/src/services/transaction.service.js`,
`backend/src/utils/date.js`, `backend/src/utils/mailer.js`, `backend/package.json`,
`backend/.env.example`.
**Sem migration** — nenhuma mudança em `schema.prisma`. **Sem alteração no frontend** —
`api.js` já propaga `error.message`, então o 429 aparece com a mensagem correta.

### Sprint 13 — Estratégia de testes automatizados

Até aqui o projeto não tinha nenhum teste automatizado, e "estratégia de testes" era uma
decisão pendente registrada abaixo. Ela foi tomada nesta sprint.

---

**Decisão: runner `node:test` nativo, sem dependência nova.**

**Por quê:** o Node 24 já traz runner, `describe`/`test`, asserts (`node:assert/strict`) e
mock de timers. Vitest e Jest dariam uma DX melhor (watch, mensagens de erro mais
amigáveis), mas ao custo de mais uma ferramenta e mais uma configuração para manter e
entender — e o projeto tem como regra não adicionar biblioteca sem problema real. Como os
testes usam `require('node:test')` em vez de globais, a configuração do ESLint não precisou
de nenhuma mudança.

---

**Decisão: os testes são de integração, via HTTP, contra um Postgres de verdade.**

Cada teste faz uma requisição real (`fetch` nativo) contra o `src/app.js` subido numa porta
efêmera (`app.listen(0)`), atravessando rota → middleware → controller → service → Prisma →
Postgres.

**Por quê:** quase toda a regra financeira do FinControl **mora dentro de uma consulta** — o
`groupBy`/`_sum` que calcula o saldo (RN02), o `NUMERIC(14,2)` que impede dinheiro em ponto
flutuante, os CHECK constraints (`amount > 0`, XOR categoryId/transferId) e o
`prisma.$transaction` que dá atomicidade à transferência (RN08). Com o Prisma mockado, o
saldo passaria a ser conferido contra um mock escrito por nós, e nada disso teria cobertura:
o teste ficaria verde exatamente nos casos que ele existe para pegar. Testar pelo HTTP
também é o único nível em que o isolamento entre usuários (RN12) é provado de verdade, com
o `authenticate` no caminho.

**Custo aceito:** a suíte exige um Postgres local rodando e é mais lenta que testes com
mock. Sem `supertest` — o `fetch` nativo já faz a requisição.

---

**Decisão: banco `fincontrol_test` separado, com `TRUNCATE` + re-seed antes de CADA teste.**

**Por que não rollback por teste** (abrir uma transação e desfazê-la no fim, que seria mais
rápido): não funciona neste projeto, por três motivos.

1. Os testes são HTTP: o handler da requisição usa o singleton `prisma` de `src/lib/prisma.js`,
   e não veria o client `tx` aberto pelo teste. O `INSERT` aconteceria fora da transação e o
   rollback não desfaria nada. Fazer funcionar exigiria injetar o `tx` em todos os services
   (AsyncLocalStorage ou extension do Prisma client) — abstração nova no código de produção
   existindo só para servir ao teste.
2. `transfer.service.js` abre a própria `prisma.$transaction([...])` (RN08). O Prisma não
   aninha transações: a interna abriria uma transação nova em vez de um savepoint dentro da
   externa, e o teste mais importante da sprint seria o primeiro a perder o sentido.
3. Transação interativa do Prisma tem timeout padrão de 5s — uma suíte inteira vivendo dentro
   de uma é frágil por construção.

`TRUNCATE ... RESTART IDENTITY CASCADE` em 6 tabelas pequenas custa poucos milissegundos,
irrelevante perto do round-trip HTTP. Fazê-lo no `beforeEach` (e não uma vez por arquivo) dá
isolamento real: cada teste monta o próprio cenário, a ordem não importa e uma falha não
contamina as seguintes.

**Guarda de segurança:** `tests/helpers/db.js` recusa carregar se o nome do banco em
`DATABASE_URL` não terminar em `_test`. Sem isso, um `DATABASE_URL` errado apagaria o banco
de desenvolvimento sem aviso.

**`--test-concurrency=1` é obrigatório:** `TRUNCATE` toma lock `ACCESS EXCLUSIVE`, e dois
arquivos de teste em paralelo contra o mesmo banco se atropelariam.

---

**Decisão: a autenticação dos testes assina o token direto, sem passar por `POST /auth/login`.**

Em `NODE_ENV=test` o `RATE_LIMIT_MULTIPLIER` é 1 — decisão registrada na Sprint 12,
justamente para os testes exercitarem os limites reais. O `loginLimiter` aceita 5 tentativas
por 15 minutos, então logar em cada teste faria a suíte falhar com 429 de forma intermitente
à medida que crescesse.

O helper **reutiliza `signAccessToken`, agora exportado de `auth.service.js`**, em vez de
reimplementar `jwt.sign`. Com duas fontes de verdade para a assinatura do token, uma mudança
no payload ou na expiração deixaria a suíte verde justamente quando ela deveria falhar — o
mesmo raciocínio que levou `money`/`date`/`description` para `common.schema.js`. Esta é a
**única** alteração em `src/` nesta sprint.

---

**Decisão: datas relativas a hoje na integração; relógio congelado só no teste unitário de
`utils/date.js`.**

O mock de `Date` do `node:test` é global: no mesmo processo ele atingiria também o driver do
Postgres, o `expiresIn` do JWT e o bcrypt, com falhas difíceis de diagnosticar. Por isso
`tests/date.test.js` é o único arquivo que congela o tempo, e ele não importa nem o Prisma
nem o app — testa só a função pura de "que dia é hoje no fuso do sistema", incluindo o caso
que justifica o `APP_TIMEZONE`: às 22h de 31/12 em São Paulo o servidor em UTC já está em
01/01, e o corte da RN09 tem que continuar dizendo 31/12.

Os testes de integração usam ontem/hoje/amanhã derivados de `utils/date.js#getToday` — a
mesma função que o backend usa, para não existir uma segunda noção de "hoje" no projeto.
**Risco aceito:** uma execução exatamente na virada da meia-noite poderia oscilar. A
alternativa (congelar `Date` com o Prisma no processo) troca um risco raro por um pior.

---

**Escopo:** exatamente os 7 testes críticos listados em `07-plano-de-sprints.md`. Nada de
testes de frontend e nada de CI (continua pendente, Sprint 16).

**Onde é aplicado:** `backend/tests/helpers/db.js`, `backend/tests/helpers/server.js`,
`backend/tests/helpers/factories.js`, `backend/tests/helpers/money.js`,
`backend/tests/balance.test.js`, `backend/tests/transfer.test.js`,
`backend/tests/scheduled.test.js`, `backend/tests/isolation.test.js`,
`backend/tests/date.test.js`, `backend/.env.test` (ignorado pelo git) e
`backend/.env.test.example` (todos novos); `backend/package.json` (scripts `test` e
`test:db`), `backend/src/services/auth.service.js` (exporta `signAccessToken`), `.gitignore`
e `README.md`.
**Sem migration** e **sem alteração no frontend**.


### Sprint 14 — UX e refinamento visual

**Escopo real da sprint.** As tarefas literais em `07-plano-de-sprints.md` eram quatro
(tipografia/espaçamento/componentes, estados vazios e feedbacks, microinterações, mobile e
acessibilidade). Foram acrescentadas três coisas, com decisão explícita do desenvolvedor e
registro aqui para os documentos continuarem sendo fonte de verdade: **criar conta pela
interface**, **tema escuro** e a dependência **`sonner`**. Editar e inativar conta ficaram
**fora**, registradas como V1.1 no plano de sprints.

---

**Decisão: paleta = um acento de marca (verde) + duas cores semânticas. O resto continua neutro.**

Fecha o que a Sprint 09 deixou explicitamente em aberto ("a paleta e a tipografia expressivas são
decisão da Sprint 14"). Os tokens novos ficam em `frontend/src/index.css`; `--positive` também é
declarado no bloco `@theme inline` como `--color-positive`, senão o Tailwind v4 não gera a classe
`text-positive`.

**A regra de uso importa mais do que os valores** — é ela que impede a interface de virar um app
colorido:

| Token | Onde pode aparecer |
|---|---|
| `--primary` | ação primária, item ativo da navegação, anel de foco |
| `--positive` | **só** valores de receita, em lista e tabela |
| `--destructive` | valores de despesa, erro, ação destrutiva |

**Saldos ficam neutros.** Saldo positivo é o estado normal; colorir tudo de verde tiraria o
destaque de quem precisa dele. Saldo negativo continua vermelho, porque RN02 exige que esse estado
fique claro.

**Pernas de transferência ficam neutras, com o sinal apenas.** RN03 diz que transferência não é
receita nem despesa — pintá-la de verde ou vermelho contradiria a regra na própria tela. Quem
decide isso é `toneForTransaction()`, em `frontend/src/components/Amount.jsx`, a partir de
`transferId` (RN06) e não de `direction`: a perna que entra numa transferência tem
`direction: 'IN'` igual a um salário.

**Contraste foi conferido numericamente, não no olho** (WCAG 2.x, 4.5:1 para texto normal),
convertendo cada `oklch` para sRGB linear e calculando a razão:

| Par | Claro | Escuro |
|---|---|---|
| `--positive` sobre o fundo | 5.20:1 | 9.08:1 |
| `--positive` sobre `--muted` / `--card` | 4.77:1 | 8.22:1 |
| `--primary` sobre o fundo | 6.18:1 | 8.44:1 |
| `--primary-foreground` sobre `--primary` (botão) | 5.92:1 | 8.44:1 |

Os verdes escolhidos estão dentro do gamut sRGB. Os valores de `--destructive` herdados do shadcn
**não estão** (o navegador os aproxima) — não foram alterados, só registrados.

**Escala tipográfica de quatro níveis**, documentada no cabeçalho do `index.css`: título de página,
título de seção, corpo, apoio. Os títulos de seção do dashboard eram `text-sm font-medium`, quase
indistinguíveis do corpo; passaram a `text-base font-semibold tracking-tight`. **Escala de
espaçamento:** `mb-8` depois do `PageHeader`, `gap-6` entre blocos, `gap-4` em grid de cards,
`gap-3` dentro de lista.

---

**Decisão: tema escuro com três estados (claro / escuro / sistema), em `frontend/src/lib/theme.js`.**

O bloco `.dark` existia completo desde a Sprint 09, mas nada aplicava a classe — era código morto.
A escolha é persistida em `localStorage` e, no modo `system`, um listener de
`matchMedia('(prefers-color-scheme: dark)')` acompanha a troca sem recarregar.

**A parte não óbvia é o script inline no `<head>` do `index.html`.** O React só roda depois do
primeiro paint: sem ele, quem escolheu o tema escuro veria a tela acender branca e escurecer a cada
carregamento. Um módulo não serve, porque `type="module"` é adiado até depois do parse do
documento. A chave e a regra ficam duplicadas ali — duplicação consciente, porque a alternativa
(esperar o React) é exatamente o defeito que o bloco existe para evitar.

**O alternador é um botão que cicla, não um menu.** Três estados cabem num clique; um `DropdownMenu`
exigiria instalar um componente novo. Ele mora no `UserFooter` do `AppShell`, que já é servido tanto
pela barra lateral quanto pelo menu móvel — assim desktop e celular não podem divergir.

**`useTheme()` devolve `theme` (a escolha) e `resolvedTheme` (o que está na tela).** A distinção
existe por causa do `sonner`: ele tem a própria noção de `'system'` e consultaria o sistema por
conta própria, discordando da nossa quando a pessoa escolheu um tema explicitamente. Passar o tema
já resolvido mantém uma fonte de verdade só — a mesma disciplina aplicada a `status` e `direction`
no backend.

---

**Decisão: `sonner` para confirmação de sucesso — dependência nova, justificada.**

Até aqui, salvar uma movimentação apenas fechava o modal: não havia nenhuma confirmação de que a
ação deu certo. `04-arquitetura.md` exige que toda biblioteca resolva um problema real; este existe.
**Alternativa avaliada:** um componente próprio com região `aria-live` (~60 linhas, zero
dependência) — descartada pelo desenvolvedor em favor do padrão do ecossistema shadcn (fila,
empilhamento, acessibilidade já resolvidas).

`components/ui/sonner.jsx` foi **escrito à mão**, não pelo `shadcn add`: o CLI já travou num prompt
pedindo para sobrescrever `button.tsx` — arquivo que não existe neste projeto, que é JavaScript (o
mesmo problema documentado na Sprint 11 para o `alert-dialog`).

**Só sucesso vira toast.** Erro continua no campo do formulário ou no `ErrorState`: um toast some
sozinho, e uma falha precisa ficar na tela junto do que falhou até ser resolvida. O `toast.success`
é disparado dentro do `onSubmit` de cada formulário, onde se sabe o que de fato aconteceu, e não no
componente que fecha o modal.

**Custo:** o bundle foi de 602 kB para **656 kB** (210 kB gzip). *Code splitting* continua sendo
assunto da Sprint 15.

---

**Decisão: `GET /banks`, rota de leitura sem service.**

O formulário de nova conta precisa oferecer exatamente os `bankName` que `account.schema.js` aceita.
Essa lista é `backend/src/constants/banks.js` e nunca havia sido exposta;
`frontend/src/lib/bankIcons.js` é indexado por *slug* (`bankImg`), não por nome, então não serve.
Duplicar a lista no cliente criaria uma segunda fonte de verdade — um banco novo no backend nunca
apareceria na tela.

**Sem service — e isso é uma exceção pontual, não um padrão novo.** A rota devolve uma constante de
código: não há consulta ao banco, não há regra de negócio, não há nada para um service fazer além de
repassar o array. Uma camada vazia aqui seria simetria, não necessidade (`04-arquitetura.md`).

**O critério para repetir a exceção é estreito:** só vale para rota **estática** (o dado é uma
constante do próprio código) e **somente leitura**. Qualquer rota futura que toque o Prisma ou tenha
regra de negócio continua obrigada ao caminho `routes → controller → service` — inclusive esta, se um
dia a lista de bancos virar dado no banco. Não usar service **não** é o padrão do projeto; é o que se
faz quando não existe service a escrever.

**Rate limiting confirmado (Sprint 12, "todo o resto autenticado").** `bank.routes.js` monta
`router.use(authenticate, apiLimiter)` — exatamente como accounts, transactions, categories,
transfers e dashboard. Não existe limitador global em `app.js`, então a montagem por router é o único
mecanismo, e `/banks` segue a mesma. A ordem importa e está correta: o `apiLimiter` vem **depois** do
`authenticate`, que é o que faz a chave ser `api:${req.user.id}` em vez do IP.

**Verificado com as requisições, não só lendo o código:** `GET /banks` responde com
`RateLimit-Policy: 300;w=900` e `RateLimit: limit=300, remaining=299, reset=900`; depois de 5
chamadas do usuário A o restante dele é 295 enquanto o usuário B começa em 299 (contadores
independentes por usuário); e um `GET /categories` do usuário A leva o restante dele a 294 — ou
seja, `/banks` divide o mesmo balde `api` das demais leituras daquele usuário, que é o desenho
pretendido pela Sprint 12.

**A rota é autenticada** como todas as outras: a lista não é segredo, mas manter uma rota aberta a
mais amplia a superfície exposta sem ganho nenhum.

---

**Decisão: criar conta pela interface — só criação.**

Sem ela, quem acabava de se cadastrar não tinha caminho nenhum para sair do zero: o botão "Nova
conta" existia desde a Sprint 09 e não fazia nada. `01-visao-e-escopo.md` lista "cadastro de
múltiplas contas bancárias, com saldo inicial" nos Objetivos do MVP, e o roteiro da Sprint 18 passa
por "contas" antes de receitas e despesas.

`frontend/src/components/account/AccountModal.jsx` segue o molde do `TransactionModal`: `Dialog`,
`react-hook-form` + `zodResolver`, `Controller` no `Select` (o `Select` do Radix não funciona com
`register`), `applyApiErrorToForm` no catch, botão desabilitado durante o envio.

**A consulta de bancos mora dentro do modal, não na tela de Contas.** O Radix desmonta o conteúdo do
`Dialog` enquanto ele está fechado, então `GET /banks` só sai quando alguém realmente abre o
formulário — em vez de a cada carregamento da tela. Mesmo padrão do `TransferEditLoader`.

**`normalizeMoney` saiu de `transactionSchemas.js` para `frontend/src/lib/money.js`.** É a mesma
regra (incluindo a armadilha do `"100.50"` documentada na Sprint 09) surgindo pela 2ª vez, agora no
saldo inicial — mesmo critério que levou `money`/`date`/`description` para `common.schema.js` no
backend na Sprint 07. O schema do saldo inicial **não** tem `.refine(> 0)`: zero é válido numa conta
que começa zerada (RN01), diferente do `amount` de uma movimentação (RN07).

> **Substituído:** `normalizeMoney` foi removido com a entrada bancária (`MoneyInput`) — ver
> "MoneyInput — entrada de valor estilo banco". A distinção RN01 × RN07 continua valendo.

**Decisão: `createAccountSchema` passou a ser `.strict()`, como `updateAccountSchema` já era.**

Encontrado ao verificar esta sprint: só o schema de atualização era estrito. Um `bankImg` enviado
pelo cliente **não** dava 400 — o Zod o descartava em silêncio. O valor gravado continuava correto
(o service sempre deriva de `bankName`; verificado: `bankName: "Itaú"` com `bankImg: "nubank"`
gravava `itau`), então nunca houve brecha de integridade. O problema era outro: quem enviasse o
campo recebia 201 e sairia acreditando que ele tinha sido aceito.

**Por que isso não é ampliação de escopo:** a Sprint 05 já havia decidido que "`bankImg` deixa de
ser recebido do cliente". Recusar o campo é o que completa essa decisão; aceitá-lo calado era a
decisão pela metade. É também o mesmo princípio de "falhar em voz alta" já aplicado à normalização
de valor monetário (Sprint 09) e ao `sanitizeTransaction` sem `include` (Sprint 10).

**Verificado:** `POST /accounts` com `bankImg` no corpo devolve **400**
(`unrecognized_keys`, `path: []` — vira erro de formulário, não de campo, o que é correto porque
nenhum campo da tela corresponde a ele). A suíte da Sprint 13 continua em **27/27**: nenhum teste
dependia do comportamento anterior, porque a criação de conta nos testes vai direto pelo Prisma
(`tests/helpers/factories.js`) e a API só é exercitada em leitura (`GET /accounts`).

**Ficou para V1.1: editar e inativar conta pela interface.** Registro para quem for implementar:
`DELETE /accounts/:id` é soft delete, e `listAccounts`, `listTransactions` e `dashboard.service`
filtram `account: { deletedAt: null }` — inativar uma conta **também tira as movimentações dela do
histórico e do saldo total**. A tela que fizer isso precisa de um texto de confirmação honesto sobre
esse efeito, não de um "a conta some da lista".

---

#### Componentes, mobile e acessibilidade

**`TransactionRow` passou a servir as duas telas.** No celular a tabela de Movimentações tem sete
colunas e rolava na horizontal: ler uma linha exigia arrastar para os lados. Abaixo de `sm` a tabela
some e entra a mesma lista em cartões, reaproveitando o componente que o dashboard já usava, com as
props novas `showStatus` e `actions`. Um componente só para os dois formatos — se cada tela montasse
a própria linha, a mesma movimentação poderia aparecer com rótulos diferentes conforme a largura da
janela. A ordenação por coluna continua só na tabela; no celular quem filtra são os campos acima.

**`StatusBadge` virou componente próprio** (`frontend/src/components/StatusBadge.jsx`), porque agora
é usado pela tabela e pelo cartão. A diferença entre programada e realizada é de **peso** (contorno
vs. preenchido), não de matiz: o selo diz respeito ao tempo, não a dinheiro, e usar verde/vermelho
ali competiria com o valor da linha, que é quem carrega a cor semântica.

**Link "pular para o conteúdo"** no `AppShell`, invisível até receber foco. Sem ele, quem navega por
teclado atravessava a navegação inteira de novo a cada troca de página. O `<main>` recebeu
`tabIndex={-1}`: sem isso o foco não pousa nele ao seguir o atalho, e o leitor de tela continuaria
lendo a partir da navegação.

**Alvo de toque de 44px** nos botões de editar/excluir do cartão (contra os 32px do `icon-sm`, que
só são confortáveis com ponteiro). O `cn` resolve o conflito entre as duas classes de tamanho, então
quem chama passa apenas `size-11`.

**Estado vazio de contas no dashboard ganhou saída.** Antes dizia "cadastre uma conta" sem dizer
onde; agora leva para `/contas`.

**Onde é aplicado:** `frontend/src/index.css`, `frontend/index.html`,
`frontend/src/lib/theme.js` (novo), `frontend/src/lib/money.js` (novo),
`frontend/src/lib/accountSchemas.js` (novo), `frontend/src/lib/transactionSchemas.js`,
`frontend/src/components/ui/sonner.jsx` (novo), `frontend/src/components/StatusBadge.jsx` (novo),
`frontend/src/components/account/AccountModal.jsx` (novo), `frontend/src/components/Amount.jsx`,
`frontend/src/components/layout/AppShell.jsx`, `frontend/src/components/layout/PageHeader.jsx`,
`frontend/src/components/transaction/TransactionRow.jsx`,
`frontend/src/components/transaction/TransactionModal.jsx`, `frontend/src/pages/Dashboard.jsx`,
`frontend/src/pages/Accounts.jsx`, `frontend/src/pages/Transactions.jsx`,
`frontend/package.json`; `backend/src/routes/bank.routes.js` (novo),
`backend/src/controllers/bank.controller.js` (novo), `backend/src/routes/index.js`,
`backend/src/schemas/account.schema.js`.
**Sem migration** e **sem mudança em regra de negócio ou cálculo de saldo** — a suíte da Sprint 13
(27 testes) continua passando sem alteração.


### Sprint 15 — Performance e qualidade

Esta sprint mediu antes de mexer. O resultado mais importante dela é **o que não foi
feito**: nenhum índice novo, nenhuma camada de cache. As duas coisas foram testadas com
números, não descartadas por preferência.

---

#### Instrumentação: `PRISMA_LOG_QUERIES` e `scripts/seed-perf.js`

**Decisão: `log: ['query']` no Prisma Client sob variável de ambiente**
(`PRISMA_LOG_QUERIES=1`, desligada por padrão), e `config/env.js` **recusa o boot** se ela
vier ligada com `NODE_ENV=production` — mesma disciplina em runtime do stub de e-mail,
porque o SQL logado inclui os valores dos parâmetros (inclusive o hash de senha num INSERT
de usuário).

**Por quê:** sem isso não havia como *contar* consultas, só inferir lendo os services. A
sprint inteira depende de medir.

**Decisão: `backend/scripts/seed-perf.js` é versionado** (não descartável), com a **mesma
guarda de `tests/helpers/db.js`** — recusa rodar se o banco em `DATABASE_URL` não terminar
em `_test`. Exposto como `npm run perf:seed` / `npm run perf:clean`.

**Por quê versionado:** ele é a evidência por trás das medições abaixo. Um plano de
execução anotado que ninguém consegue refazer é afirmação, não medição.

**Distribuição deliberadamente desigual** entre as contas (70/15/8/5/2%). Com 5 contas de
tamanho igual, qualquer busca por conta já descartaria 80% da tabela e todo índice por
`accountId` pareceria excelente — o número mediria a distribuição artificial, não o índice.
Semente fixa (xorshift32, não `Math.random()`) para duas execuções serem comparáveis.

**Comando exato das medições abaixo:**

```bash
cd backend
npm run perf:seed -- --count=200000     # ou 20000
node --env-file=.env.test -e "..."      # EXPLAIN (ANALYZE, BUFFERS) das consultas
npm run perf:clean
```

---

#### Índices: **nenhum criado** — medido, não suposto

Candidatos testados (criados, `ANALYZE`, medidos e removidos):
`(accountId, date)`; `(accountId, date) INCLUDE (amount, direction) WHERE deletedAt IS NULL`;
`(date) WHERE deletedAt IS NULL`.

**Resultado: o planejador ignorou os três, com 20.000 e com 200.000 movimentações.** Todo
plano permaneceu `Seq Scan` (`Parallel Seq Scan` em 200 mil), e as diferenças de tempo
ficaram dentro do ruído de medição (±3 ms).

| Consulta | 20 mil | 200 mil | Plano |
|---|---|---|---|
| Saldo por conta (`getBalancesByAccountId`) | 3,6 ms | 19,0 ms | Seq Scan |
| Totais do período (`getPeriodTotals`) | 0,2 ms | — | **Bitmap Index Scan** em `Transaction_date_idx` |
| Listagem paginada, página 1 | 0,065 ms | — | **Index Scan Backward** em `Transaction_date_idx` |
| `count` da listagem | 3,2 ms | 16,6 ms | Seq Scan |

**Por que índice não resolve, e isso é estrutural — não questão de volume:** as duas
consultas em `Seq Scan` são **não-seletivas por natureza**. O saldo de um usuário precisa
somar 85% da tabela (16.992 de 20.000 linhas); o `count` da listagem conta 95% dela
(19.005). Nenhum índice acelera uma consulta que tem de ler quase tudo — percorrer o índice
e depois buscar cada linha no heap é estritamente mais trabalho do que ler a tabela em
sequência, e o planejador do Postgres sabe disso. Multiplicar o volume por 10 não mudou a
proporção, e é a proporção que decide.

As duas consultas que **são** seletivas (período do mês, primeira página do extrato) já usam
`Transaction_date_idx`, que existe desde a Sprint 02. O índice certo já estava lá.

**Fica registrado para não ser reproposto no escuro:** `Transaction.deletedAt` sem índice,
`(accountId, date)` composto e `createdAt` (o desempate da Sprint 11, `:648`) foram os três
candidatos e **os três foram medidos**. Revisitar só com dados reais de produção mostrando
consulta lenta — e repetindo estas medições, não substituindo-as por intuição.

---

#### Paginação: teto em `page`, com o número que a medição deu

`limit` já tinha teto (100); `page` não tinha nenhum. É `page` que custa caro: `OFFSET` faz
o Postgres percorrer e descartar todas as linhas anteriores.

Medido com 200.000 movimentações — crescimento **linear**, sem degrau:

| Página | `OFFSET` | Tempo |
|---|---|---|
| 1 | 0 | 0,65 ms |
| 101 | 2.000 | 2,5 ms |
| 1.001 | 20.000 | 14,2 ms |
| 5.001 | 100.000 | 69,4 ms |
| 9.501 | 190.000 | 92,3 ms |

**Teto adotado: 10.000.** Com `limit` máximo de 100, alcança 1.000.000 de movimentações —
muito além de qualquer uso pessoal, então nenhum usuário legítimo esbarra. O que ele impede
é `?page=999999999` custar uma varredura por requisição.

**Não foi adotada paginação por cursor.** Resolveria o `OFFSET` de vez, mas a tela precisa
de "página 7 de 12" (`meta.totalPages`, Sprint 11), que cursor não dá — e o problema medido
só existe em páginas que ninguém alcança navegando.

---

#### Cache: **nenhuma camada** — a duplicação some por construção

Fecha a decisão pendente "estratégia de cache" como **avaliada e adiada**.

**Decisão: `GET /dashboard/summary` passa a devolver `accounts`.** `getSummary` já chamava
`listAccounts` para somar o `totalBalance` e **descartava a lista**; o dashboard pedia
`GET /accounts` logo depois só para obtê-la, repetindo duas consultas que o servidor
acabara de fazer.

**Decisão: `categories` virou prop opcional do `TransactionModal`.** Ausente, o modal busca
sozinho — e só ao abrir, porque o Radix desmonta o conteúdo do `Dialog` fechado (mesmo
motivo do `BankLoader`, Sprint 14). O Dashboard omite a prop; a tela de Movimentações
**continua passando a sua**, porque lá a lista já alimenta o select de filtro, visível na
tela. Buscá-la de novo por dentro do modal criaria uma duplicação nova em vez de remover
uma — que é o oposto do objetivo da sprint.

`categories={[]}` e `categories` ausente são coisas diferentes de propósito: a lista vazia é
uma resposta, a ausência é um pedido de busca.

**Medido** (`PRISMA_LOG_QUERIES=1`, requisições HTTP reais contra o app):

| | Requisições HTTP | Consultas SQL |
|---|---|---|
| Antes | 5 | 14 |
| Depois | **3** | **11** |

**Verificado que não nasceu uma segunda forma de "conta" na API:** `summary.accounts` e a
resposta de `GET /accounts` são byte a byte idênticos — saem da mesma `listAccounts` e do
mesmo `sanitizeAccount`. `GET /accounts` **não mudou** e a tela de Contas não foi tocada.

**Efeito colateral tratado:** com as duas metades do dashboard dependendo da mesma
requisição, exibir erro nos dois lugares mostraria a mesma falha duas vezes, com dois botões
"tentar de novo". `AccountBalances` deixou de renderizar erro; quem comunica a falha é o
`ErrorState` do topo, uma vez só.

**Gatilho para revisitar cache** (registrado para a decisão não ficar em aberto por
esquecimento): **múltiplos usuários simultâneos reais** — o MVP é de uso pessoal — **ou**
agregações genuinamente caras, mais pesadas que a `groupBy` atual. Antes disso, cache seria
memória para guardar algo que custa 3 ms.

---

#### `select` no lugar de `include`

`transactionInclude` virou `transactionSelect`, com `select` aninhado em `account` e
`category`. O `include` trazia a linha inteira das duas relações; `sanitizeTransaction` usa
três campos de cada. Além dos bytes, `Account.userId` e `Account.deletedAt` deixam de ser
lidos — campos que a disciplina de `sanitize*` existe para nunca deixar escapar.

**Descoberta que muda a expectativa:** `include`/`select` de relação **não vira JOIN** no
Prisma. Verificado com `PRISMA_LOG_QUERIES=1`: cada relação sai numa consulta separada
(`SELECT ... FROM "Account" WHERE id IN (...)`). Por isso `GET /transactions` custa **4**
consultas, não 2 — findMany + Account + Category + count. A troca reduz o tamanho de cada
consulta, **não a quantidade**.

---

#### `await`s independentes em paralelo

`createTransaction` buscava posse da conta e existência da categoria em sequência, sendo
independentes; `updateTransfer` fazia o mesmo com as duas contas novas. Viraram
`Promise.all`. Sem mudança observável de comportamento: cada verificação continua devolvendo
o próprio 400/404, e com as duas inválidas o `Promise.all` rejeita com a primeira a falhar.

---

#### Code splitting por rota — ganho real, e menor do que o número de manchete sugere

`routes.jsx` usa a propriedade `lazy` do `react-router` (não `React.lazy` + `<Suspense>`):
o router resolve o módulo **antes** de trocar a tela, então a página atual continua visível
durante o download — não há pisca. `HydrateFallback` cobre o único caso sem tela anterior,
o primeiro carregamento. O helper `page()` adapta `export default` para o `Component` que o
router espera, num lugar só, sem renomear o export das cinco páginas.

De **1 chunk de 656 kB** para **12 chunks**, entrada de 393 kB (125,7 kB gzip). O aviso de
500 kB do Vite sumiu.

**Mas o número honesto é por rota, não o da entrada** — as telas autenticadas compartilham
quase tudo (Radix, zod, react-hook-form, lucide):

| Rota | Antes (gzip) | Depois (gzip) | |
|---|---|---|---|
| `/login`, `/cadastro` | 210 kB | **161 kB** | −23% |
| `/movimentacoes` | 210 kB | 192 kB | −9% |
| `/contas` | 210 kB | 196 kB | −7% |
| `/` (dashboard) | 210 kB | 202 kB | −4% |

O ganho está concentrado em quem ainda não entrou — que é justamente a primeira impressão do
produto. Para as telas internas o ganho é marginal, e reduzi-lo mais exigiria mexer nas
dependências compartilhadas, não em rotas.

---

#### Fonte Inter: dois subconjuntos em vez de sete

`@import "@fontsource-variable/inter"` trazia os sete subconjuntos (cirílico, grego,
vietnamita…). O `dist/` saía com 218 kB de fontes em 7 arquivos; agora são **133 kB em 2**.

**Honestidade sobre o ganho: é de artefato de build, não de tempo de carregamento.** O
navegador só baixa o arquivo cujo `unicode-range` casa com o texto da página, então os cinco
extras nunca eram baixados por ninguém. Nenhum usuário fica com a tela mais rápida por causa
disto.

**Custo assumido:** o pacote não expõe um CSS por subconjunto, então as duas regras
`@font-face` são cópia literal do `wght.css` dele, dentro de `src/index.css`. Os `.woff2`
continuam vindo do pacote. Se o pacote for atualizado, conferir se os `unicode-range`
mudaram.

---

#### Logs: mudança mínima, padronização adiada com gatilho

`requestLogger` deixou de escrever em dois casos: `NODE_ENV=test` (a suíte fazia uma
requisição HTTP por teste, e 27 linhas de log poluíam o relatório do runner) e a rota
`/health` (chamada em laço por monitoramento de uptime a partir da Sprint 16 — uma linha por
checagem seria ruído permanente, e ruído é o que faz alguém parar de ler o log).

**Precisão sobre o mecanismo, porque a analogia com o rate limiting engana:** `/health`
também não tem limitador, mas por outro motivo — lá os limitadores são montados por router e
`health.routes.js` nunca montou nenhum; não existe limitador global em `app.js`. No logger o
middleware **é** global, então a exclusão precisou ser escrita.

**A padronização de formato (texto vs. JSON) foi adiada de propósito** — ver o gatilho
agora registrado na seção da Sprint 03: acontece quando existir destino real de agregação,
na Sprint 16.

**Registrado como pendência de segurança:** `utils/mailer.js` imprime o e-mail em texto puro
e o token de verificação/recuperação **cru** no stdout. É o stub da Sprint 04 e ele lança
erro em produção, então não há vazamento em produção — mas é o único ponto do backend que
contraria a regra "nenhum log carrega token" (`06-seguranca.md`). Substituí-lo continua
bloqueador da Sprint 16.

---

#### Fora de escopo, conscientemente

- **`AbortController`** nas requisições em voo: `useApiQuery` já ignora respostas obsoletas
  pela flag `active`. Abortar de verdade economiza rede, não corrige tela, e não há problema
  observado.
- **Memoização** (`useMemo`/`React.memo`): não existe lista longa nem lentidão medida.
- **Compressão de resposta no backend** (`compression`): dependência nova, e o proxy da
  Railway pode já resolver — pertence à Sprint 16, quando houver produção para medir.
- **Renderizar só tabela ou só cartões** conforme a largura: trocaria CSS por medição de
  viewport em JS e reintroduziria o risco que a Sprint 14 fechou (as duas visões divergirem).

---

**`shadcn` movido para `devDependencies`.** É CLI e folha de estilo de build, consumida como
`@import "shadcn/tailwind.css"`; nunca é importada em JS de runtime.

**Onde é aplicado:** `backend/src/config/env.js`, `backend/src/lib/prisma.js`,
`backend/src/services/transaction.service.js`, `backend/src/services/transfer.service.js`,
`backend/src/services/dashboard.service.js`, `backend/src/schemas/transaction.schema.js`,
`backend/src/middlewares/requestLogger.js`, `backend/scripts/seed-perf.js` (novo),
`backend/package.json`, `backend/.env.example`, `backend/.env.test.example`,
`backend/bruno/6-dashboard/1-get-summary.bru`; `frontend/src/routes.jsx`,
`frontend/src/index.css`, `frontend/src/pages/Dashboard.jsx`,
`frontend/src/components/transaction/TransactionModal.jsx`, `frontend/package.json`.
**Sem migration** — nenhum índice criado, nenhuma mudança em `schema.prisma`. **Sem mudança
em regra de negócio**: a suíte da Sprint 13 continua **27/27** sem alteração.

### Sprint 16 — Deploy

Fecha quatro das cinco decisões pendentes listadas abaixo, mais o gatilho de formato de
log registrado nas Sprints 03 e 15.

---

#### Hospedagem: Vercel (frontend) + Render (backend) + Supabase (Postgres)

Confirma a direção que a decisão de monorepo já antecipava: cada plataforma com *root
directory* apontando para uma subpasta. **Isso é configuração de painel, não de código** —
nenhum arquivo do repositório define root directory, e o `vercel.json` é lido de *dentro*
dele.

**A Railway foi a primeira escolha e foi descartada por custo.** Ela não tem mais tier
gratuito permanente: são US$5 de crédito por 30 dias e depois cobrança. O Render tem plano
free de verdade, sem cartão; o Supabase tem free permanente para o Postgres. A Vercel Hobby
continua gratuita para uso não comercial.

**O que a troca custou — e por que o custo some na prática.** Uma instância free do Render
dorme após 15 min sem tráfego e leva ~30–60 s para responder na primeira requisição depois
disso. O trade-off foi aceito para portfólio e uso pessoal. Mas a decisão de monitoramento
(abaixo) usa o UptimeRobot batendo em `/health` a cada 5 min, e isso **mantém o serviço
acordado**, então na prática o cold start não acontece. É importante que a documentação diga
isso, senão descreve um comportamento que não existe.

**Banco e backend passaram a ser plataformas diferentes.** Antes o Postgres seria provisionado
na mesma plataforma do backend. Agora a `DATABASE_URL` aponta para fora, e isso traz três
consequências concretas:

- **Usar o *Session pooler* do Supabase, nunca a *Direct connection*.** O host direto
  (`db.<ref>.supabase.co`) resolve **só para IPv6** no plano free, e **o Render não tem saída
  IPv6** — a conexão falha com `ENETUNREACH`. O pooler (`aws-0-<região>.pooler.supabase.com`,
  porta 5432, usuário `postgres.<ref>`) atende por IPv4. É o erro mais comum dessa combinação,
  e ele aparece só em produção.
- **Uma `DATABASE_URL` só, sem `directUrl`.** A documentação do Supabase recomenda *session
  mode* para servidor persistente: ele aceita prepared statements e advisory locks, então serve
  ao mesmo tempo para a aplicação e para o `prisma migrate deploy`. O `directUrl` do
  `schema.prisma` só seria necessário com o *transaction pooler* (porta 6543), que é para
  serverless. **Nada mudou em `schema.prisma`.**
- **`connection_limit` pequeno na URL (ex.: 5) e `sslmode=require`.** O pool do Prisma é
  dimensionado pelas CPUs que o host reporta; numa máquina compartilhada isso pode estourar o
  limite de clientes do pooler no plano free. E `sslmode=require` faz a conexão falhar
  explicitamente em vez de aceitar tráfego sem TLS.

**Região:** o Render não tem região na América do Sul. O Supabase deve ser criado na **mesma
região AWS** do serviço no Render (ex.: Render *Virginia* + Supabase *us-east-1*). O que
importa é a distância entre backend e banco, não entre banco e usuário: uma tela dispara
várias consultas — o dashboard sozinho faz quatro —, e cada salto extra é multiplicado por
elas.

**Nenhuma variável nova além da `DATABASE_URL`.** O projeto usa o Supabase só como Postgres;
não há SDK, nem chave `anon`, nem `service_role`. E nada no código era específico da Railway —
não havia nenhuma referência a variáveis `RAILWAY_*`.

---

#### Migrations no *build command*, porque o Render free não tem *pre-deploy*

`prisma migrate deploy` continua sendo o mecanismo — trocar de plataforma e de banco não muda
isso. O que muda é **onde** ele roda: o *pre-deploy command* do Render é exclusivo dos planos
pagos, então o comando passou para o **build command**: `npm ci && npx prisma migrate deploy`.

**Alternativas descartadas:** no *start command*, rodaria de novo a cada restart do serviço,
somando tempo a cada partida; manual, da máquina local, perderia a automação e abriria a
janela "código novo no ar com schema velho".

**O que a documentação do Render garante** (sem exceção declarada para o plano free): se o
build falha, *"Render cancels the deploy, and your original service instance continues running
without interruption"*; se a instância nova não passa no health check, *"Render cancels the
entire deploy and reverts to instances running the previous version"*. O `&&` garante que uma
migration com erro derrube o build.

**Onde essa proteção não alcança — dois casos que precisam ser sabidos de antemão:**

1. **Migration aplicada e deploy cancelado depois** (o start quebra, ou `/health` falha): o
   Render reverte o **código**, não o **banco**. A versão antiga volta a servir com o schema
   novo. Daí a regra: **toda migration precisa ser compatível com o código anterior** —
   adicionar numa migration, remover só numa posterior. O *pre-deploy* pago teria exatamente o
   mesmo buraco; não é uma perda da troca de plataforma.
2. **Migration que falha no meio.** No Postgres os comandos de uma migration rodam em transação
   e são desfeitos, mas o Prisma registra a falha em `_prisma_migrations` e **todo
   `migrate deploy` seguinte para com o erro P3009**. Ou seja: o deploy que falhou é seguro, mas
   os próximos ficam travados até alguém rodar `prisma migrate resolve --rolled-back <nome>`
   contra o banco de produção, pela máquina local, com o mesmo cuidado descrito no seed.

---

#### Quatro defeitos que só apareceriam em produção

Nenhum deles se manifesta em desenvolvimento, e é por isso que valem registro.

**1. `npm start` abortava.** O script era `node --env-file=.env src/index.js`. Em produção
não existe `.env` (a plataforma injeta no processo) e o **Node aborta se o arquivo passado
para `--env-file` não existir** — não é um aviso, é falha de boot. `start` passou a ser
`node src/index.js`; `dev` e `test` continuam com `--env-file`, que é onde o arquivo existe.
Mesmo defeito no comando de `seed` de `prisma.config.ts`.

**2. O Prisma Client não existiria no container.** `src/generated/prisma/` é ignorado pelo
git e `src/lib/prisma.js` faz `require('../generated/prisma/client.ts')`. Sem um passo que
gere o client, o primeiro `require` quebra. Resolvido com `"postinstall": "prisma generate"`
— que também conserta clone novo em máquina nova.

**3. A versão do Node não estava pinada.** Aquele `require` é de um arquivo **`.ts`**, e só
funciona por causa do type stripping nativo (Node ≥ 22.18 / 23.6 — ver Sprint 02). Sem
`engines.node`, a plataforma poderia escolher uma major em que a aplicação não sobe, e o
erro pareceria do Prisma. `"engines": { "node": "24.x" }` nos dois `package.json`.

**4. `prisma` e `dotenv` foram movidos de `devDependencies` para `dependencies`.**

**Por quê, e por que não é preferência:** as variáveis de serviço do Render valem para build
**e** runtime, então `NODE_ENV=production` faz o `npm ci` pular devDependencies. Sem o CLI
do `prisma`, o `postinstall` falha; sem `dotenv`, o CLI não consegue nem carregar
`prisma.config.ts`, que o importa na primeira linha. E o CLI é executado em produção de
qualquer forma — no Render, **dentro do próprio build**, que é onde `prisma generate` e
`prisma migrate deploy` rodam. O argumento vale igual em qualquer plataforma que injete
`NODE_ENV=production` no build; só o nome mudou.

As duas versões ficaram **exatas** (`6.19.3` e `16.4.5`), não com caret. O `npm install`
tinha afrouxado o Prisma para `^6.19.3`, o que contraria a decisão da Sprint 01 de manter
CLI e `@prisma/client` sempre na mesma versão — com caret, o CLI poderia subir para 6.20
enquanto o client fica em 6.19.3.

---

#### Provedor de e-mail: Resend, com `fetch` nativo

Fecha a pendência "Provedor de serviço de e-mail" e remove o bloqueador registrado na
Sprint 04 (`utils/mailer.js` lançava erro em produção, então `POST /auth/register` devolvia
500).

**Sem SDK e sem dependência nova.** O pacote `resend` só embrulharia um POST HTTP; o
`fetch` nativo faz a mesma chamada, e `04-arquitetura.md` pede para não adicionar biblioteca
sem problema real. Fora de produção o stub de console continua — o teste manual não gasta
cota, não exige rede e não precisa de chave.

**Alternativas avaliadas:** Brevo (300/dia, aceita remetente verificado sem DNS — útil só se
não houvesse domínio próprio, que passou a existir) e Amazon SES (mais barato em escala e
melhor entregabilidade, mas a conta nasce em sandbox e a assinatura SigV4 exigiria o SDK da
AWS como dependência nova — desproporcional ao volume de um MVP pessoal).

**`RESEND_API_KEY` e `MAIL_FROM` são exigidas apenas em produção**, com o mesmo mecanismo
que `env.js` já usava para o placeholder do `JWT_ACCESS_SECRET`: opcionais no schema Zod e
checadas depois, contra `isProduction`.

**O erro de entrega carrega só status HTTP e código do Resend.** `EmailDeliveryError` não
expõe destinatário, corpo, nem o campo `message` devolvido pela API — `to` é e-mail em texto
puro, o corpo contém o token cru, e o `message` do Resend costuma ecoar o valor recusado.
Quem trata o erro acaba logando a mensagem, e `06-seguranca.md` proíbe as duas coisas.

**Timeout de 10s** (`AbortSignal.timeout`): um provedor que para de responder não pode
segurar a requisição do usuário até o timeout padrão do sistema.

---

#### Entrega de e-mail é *best effort* — e isso é uma correção de segurança

`auth.service.js` ganhou `sendEmailBestEffort`: uma falha de entrega vira uma linha de log e
**não** derruba o fluxo de negócio. Enquanto o mailer era stub isso não fazia diferença
(ele nunca falhava); com uma chamada de rede a um terceiro, cada ponto de chamada ganhou um
modo de falha novo.

- **`register`:** o usuário **já foi criado** quando o e-mail é enviado. Deixar o erro subir
  devolveria 500 depois de gravar a conta — e a tentativa seguinte bateria em 409 ("e-mail já
  cadastrado"). O usuário ficaria sem conseguir cadastrar e sem entender por quê.
- **`forgotPassword`:** a rota responde igual para e-mail existente e inexistente, de
  propósito, para não revelar quem tem conta. Um 500 apenas no caso "usuário existe"
  reintroduziria exatamente essa revelação — **um oráculo de enumeração de contas**, criado
  sem querer ao tornar o mailer real. Este é o argumento mais forte dos dois.

O log usa `type: 'error'` e `event: 'EMAIL_DELIVERY_FAILED'`, com `userId`, `status` e
`code`. Sem destinatário e sem corpo.

**Não passa por `securityLog.js` de propósito:** falha de entrega é evento operacional, não
de segurança, e `06-seguranca.md` trata a assinatura de `logSecurityEvent` como ponto de
controle — diluir a lista de eventos enfraqueceria isso.

---

#### E-mail com link, não token cru

Os corpos passaram a levar `${FRONTEND_URL}/verificar-email?token=...` e
`/redefinir-senha?token=...`. Antes era `Token de verificação: <hex>`, só utilizável colado
no Bruno.

**Isto fecha a exceção registrada em `06-seguranca.md`:** o stub era o único ponto do backend
que imprimia e-mail em texto puro e token cru no stdout.

**O token continua fora da query string da API.** As três telas leem o token da URL do
**frontend** e o enviam no **corpo** do POST, como os schemas de `auth.schema.js` já exigiam.
A regra "nenhuma rota aceita token por query string" — da qual `requestLogger` depende, por
registrar `originalUrl` inteira — segue valendo.

**As telas limpam a URL com `history.replaceState` assim que leem o token**, porque ele
continua válido até ser consumido e uma URL com token sobrevive no histórico do navegador.

---

#### Ampliação de escopo: as três telas do fluxo de e-mail

`/verificar-email`, `/esqueci-senha` e `/redefinir-senha` **não estavam em nenhuma sprint**.
Os quatro endpoints existiam desde a Sprint 04 e `routes.jsx` tinha só login, cadastro e as
três telas internas — ou seja, o fluxo de confirmação de e-mail nunca teve interface.

Entrou por decisão explícita do desenvolvedor, com o mesmo critério das ampliações da
Sprint 14: sem isso, o item "cadastro → confirmação de e-mail" da Sprint 18 não teria como
ser exercitado, e "recuperação de senha" não existiria de fato para o usuário final.

**Detalhes que valem registro:**

- **`VerifyEmail` tem uma trava contra o `<StrictMode>`.** O efeito roda duas vezes em
  desenvolvimento; como o backend consome o token na primeira chamada, a segunda responderia
  "token inválido ou expirado" e a tela mostraria erro num fluxo que deu certo. Mesma classe
  de problema que o *single-flight* do refresh resolveu na Sprint 09.
- **`ResetPassword` confirma na própria tela, não com `toast`.** O `<Toaster>` do sonner é
  montado dentro do `AppShell`, que só envolve rotas autenticadas — um toast disparado de uma
  tela pública não teria onde aparecer.
- **`confirmPassword` só existe no cliente.** Não é enviado ao backend; existe porque quem
  erra a nova senha sem perceber fica trancado fora da conta, e o caminho de volta é
  justamente este fluxo.
- **A confirmação do "esqueci minha senha" é deliberadamente vaga e igual nos dois casos**
  ("se existir uma conta com esse endereço..."), para não desfazer na apresentação o que o
  backend protege.

---

#### Cookie de refresh: `sameSite` volta para `lax`

**Revisa a decisão da Sprint 12**, que usava `none` + `secure` em produção.

Na época a premissa era frontend em `*.vercel.app` e API em `*.up.railway.app` — sites
diferentes para o navegador, onde `lax` não enviaria o cookie e a sessão morreria a cada
reload. Com o domínio próprio, os dois passaram a ser `app.renzodev.com.br` e
`api.renzodev.com.br`.

**`sameSite=lax` funciona porque `app.renzodev.com.br` e `api.renzodev.com.br` compartilham
o mesmo domínio registrável (mesmo eTLD+1).** Se o domínio de produção mudar no futuro —
frontend ou backend saindo desse domínio —, esse valor precisa ser revisitado. **Não é
configurável por variável de ambiente hoje** porque seria complexidade antecipada para um
cenário que não existe.

**Atualização pós-Sprint 16: troca de domínio.** Frontend e backend saíram de
`renzodev.com.br` para `rossosoftware.com` — o frontend em `fincontrol.rossosoftware.com` e o
backend em `fincontrol-api.rossosoftware.com`. Os dois mudaram **juntos, de propósito**: é
exatamente o cenário descrito acima, e mover só um quebraria o `lax`. Como continuam
compartilhando o eTLD+1 (agora `rossosoftware.com`), a premissa desta decisão se mantém e o
código não precisou mudar. Verificado ponta a ponta em produção: cadastro, login e refresh.
As menções a `app.`/`api.renzodev.com.br` nesta seção ficam como registro do momento da decisão.

**O que se ganha:** volta a proteção CSRF implícita do `POST /auth/refresh` que a Sprint 12
registrou ter aberto mão, e o cookie deixa de ser cookie de terceiros — que Safari (ITP) e
Brave bloqueiam por padrão, o que faria a sessão morrer no reload **sem nenhum erro visível**.

**Não dispensa CORS.** *Same-site* compara o domínio registrável e decide se o navegador
**anexa** o cookie; *same-origin* compara esquema + host + porta e decide se o navegador
**entrega a resposta** ao JS. `app.` e `api.` são o mesmo site e origens diferentes, então
`cors({ credentials: true })` em `app.js` e `credentials: 'include'` em `lib/api.js`
continuam necessários.

`secure` continua variando por ambiente — não há https em localhost. `clearCookie` já
reaproveitava a mesma constante, então não houve risco de os dois divergirem.

---

#### Logs de requisição em JSON

Fecha o gatilho registrado nas Sprints 03 e 15: o formato só seria decidido quando existisse
**destino real de agregação**, e agora existe — o log explorer do Render, que recebe o stdout
do serviço e permite filtrar sobre ele.

**A justificativa não depende da plataforma, e é bom que não dependa:** o motivo que sustenta
o formato é a consistência com o `securityLog.js`, que já emitia JSON desde a Sprint 12. Uma
linha JSON é indexável por qualquer coletor; o contrário — texto livre — exigiria parser
próprio em qualquer destino. Quanto tempo o Render guarda esses logs e o que ele consegue
filtrar é coisa a **conferir no painel**, não a presumir.

`requestLogger` emite `{ type: 'request', timestamp, method, url, status, durationMs }`.
**Os nomes seguem o padrão que `securityLog.js` já estabeleceu** (`type` como discriminador,
`timestamp` em ISO): um padrão só, não duas convenções JSON convivendo no mesmo stdout.
`url` continua sendo `originalUrl`, como no formato de texto.

**Trade-off aceito:** JSON em todos os ambientes, inclusive desenvolvimento, é menos legível
no terminal. Dois formatos por ambiente significaria depurar em produção um formato que
nunca se leu. As duas exclusões continuam: `NODE_ENV=test` e `/health`.

---

#### Monitoramento: plataforma + uptime externo, sem dependência nova

Fecha a pendência "Estratégia de monitoramento/observabilidade". Logs e métricas do Render e da
Vercel, mais **UptimeRobot free batendo em `GET /health` a cada 5 min** — exatamente o
consumidor que a Sprint 15 previu ao excluir essa rota do logger.

**O monitor deixou de ser opcional, e por dois motivos que não existiam antes:**

- **Ele impede o Supabase de pausar.** Um projeto free é pausado depois de ~7 dias com pouca
  atividade de banco. `/health` executa `SELECT 1`, então a checagem conta como atividade.
  Visitar o painel não conta.
- **Ele mantém o Render acordado**, eliminando o cold start de 30–60 s. O intervalo de 5 min é
  fixo no plano free do UptimeRobot, e é menor que os 15 min de inatividade que fazem o serviço
  dormir.

**Custo disso, com gatilho de revisão:** um serviço acordado o mês inteiro consome ~730 h das
**750 h/mês** gratuitas. A cota é **da conta, não do serviço**. Se um segundo serviço free for
hospedado na mesma conta do Render, a cota passa a ser dividida e o FinControl volta a dormir
quando ela acabar — revisitar esta decisão nesse momento. Vale conferir a projeção de horas na
página de uso do Render nos primeiros dias.

**Sentry foi avaliado e ficou fora:** duas dependências novas (`@sentry/node` e
`@sentry/react`) e configuração de filtragem de dados sensíveis, que aqui não é detalhe dado
o rigor da seção "Logs" de `06-seguranca.md`. Revisitar se aparecer erro de produção que os
logs não expliquem.

---

#### CI/CD: CD nativo das plataformas, Actions só para CI

Fecha a pendência "CI/CD". Render e Vercel publicam sozinhas a cada push na `main` — isso
já é o CD, sem pipeline para manter e **sem token de deploy guardado como secret no GitHub**.
O `.github/workflows/ci.yml` roda lint e os 27 testes em cada PR.

**A `main` não tem branch protection** (decisão desta sprint: repositório privado, um único
desenvolvedor). O CI é informativo, não um portão — a regra "merge via PR" da Sprint 00 segue
sendo disciplina, não imposição do GitHub. **Compensação no Render:** se o painel oferecer
*auto-deploy* condicionado a *"After CI checks pass"*, usar essa opção; é o que impede um
commit vermelho na `main` de virar deploy, que é justamente o que a branch protection faria.

> **Atualização (30/12/2026, repositório público):** a `main` agora tem ruleset — PR obrigatório,
> histórico linear, só *rebase merge*, sem force push nem exclusão. O CI **não** é check
> obrigatório nesse ruleset, então continua informativo e a compensação no Render segue valendo.

**O Postgres do CI é `postgres:16`**, mesma major do ambiente de desenvolvimento (16.15). Os
testes são de integração contra um banco real, então a versão importa: `NUMERIC`,
`TRUNCATE ... CASCADE` e os CHECK constraints precisam se comportar como em dev e produção.
O service container é provisionado com **`POSTGRES_DB=fincontrol_test`** — não é cosmético:
`tests/helpers/db.js` recusa rodar se o nome do banco não terminar em `_test`.

O job aplica as migrations (`npm run test:db`) antes da suíte; sem isso os 27 testes
falhariam por falta de schema, não por erro real. E o `npm ci` dispara o `postinstall`, sem o
qual o Prisma Client não existiria no runner.

**`.env.test` é escrito pelo workflow**, com valores descartáveis — o banco é efêmero e o
segredo é de teste, então **nenhum GitHub Secret é necessário**.

**Defeito corrigido na primeira execução do CI: `DATABASE_URL` precisa estar no *ambiente* do
job.** O `npm ci` dispara o `postinstall` (`prisma generate`), o CLI carrega o
`prisma.config.ts` e esse arquivo avalia `env('DATABASE_URL')` na hora — sem a variável, falha
com `PrismaConfigEnvError` antes de gerar o client. **Escrever o `.env.test` antes do `npm ci`
não resolve**, e isso é a parte contraintuitiva: o `dotenv/config` importado no
`prisma.config.ts` lê **`.env`**, não `.env.test`, e `.env` não existe no runner. A correção é
um bloco `env:` no job, do qual o `.env.test` passa a ser escrito — uma definição só, para as
duas não divergirem.

**Por que só apareceu no CI:** na máquina do desenvolvedor sempre existe um `backend/.env`, e o
`dotenv` o encontra. O runner é o primeiro ambiente sem esse arquivo — a mesma classe dos quatro
defeitos de produção registrados acima, e pelo mesmo motivo: *ausência* de arquivo não é testada
por quem sempre o tem.

**Minutos do Actions, a monitorar:** o repositório é privado hoje, onde vale o teto de
**2.000 min/mês** do plano gratuito. Uma execução leva ~3–4 min, o que dá margem para ~500
por mês — folgado para o volume atual, mas vale revisitar se a frequência de commits subir
muito. O `concurrency` com `cancel-in-progress` já evita gastar minutos com execuções
superadas. **Quando o repositório virar público** (o projeto é de portfólio, e a Sprint 17 é
a documentação pública), os minutos passam a ser ilimitados e esse teto deixa de existir.

> **Atualização (30/12/2026):** o repositório é público. Runners padrão são gratuitos e o teto
> acima não se aplica mais.

**Sem filtro de `paths`** para pular o job do lado não alterado. Um job que não roda aparece
como pendente, e um PR de frontend ficaria sem sinal nenhum do backend — sem branch protection
isso não trava nada, mas torna o resultado do CI ambíguo justamente onde ele deveria ser a
única evidência. Se a `main` ganhar proteção no futuro, o filtro passa a travar o PR de vez, e
aí a decisão vira obrigatória em vez de preferível.

---

#### Seed idempotente

`prisma/seed.js` sai sem fazer nada se já existirem categorias. `Category` não tem unique
constraint em `(name, type)`, então um segundo disparo duplicaria as dezesseis categorias
globais — e, diferente de um erro, isso não avisa: aparece como opção repetida no select do
modal.

**Importa porque o seed é disparado à mão em produção.** Ele ficou deliberadamente **fora do
pipeline** justamente para não rodar a cada publicação; a contrapartida é que disparo manual
se repete por engano.

**Onde rodar mudou: o plano free do Render não tem shell nem one-off jobs.** O seed passou a ser
disparado **da máquina local**, apontando para o Supabase — e chamando o `seed.js` direto pelo
Node, nunca por `npx prisma db seed`:

```bash
# a partir de backend/
env -u DATABASE_URL node --env-file=.env.production.local prisma/seed.js
```

**Por que assim, e não do jeito mais curto.** Semear o banco errado é um erro silencioso, então
as três fontes possíveis de `DATABASE_URL` foram verificadas uma a uma:

- **Variável exportada no terminal — este é o risco real.** A documentação do Node diz que, se a
  variável existe no ambiente **e** no arquivo, *"the value from the environment takes
  precedence"*. Um `export DATABASE_URL=...` esquecido venceria o `--env-file` **em silêncio**.
  O `env -u DATABASE_URL` remove a variável antes de o Node iniciar; é ele a garantia, não a
  confiança em como o terminal está.
- **`backend/.env` (desenvolvimento) via `dotenv`: não acontece.** `seed.js` não importa
  `dotenv`. Quem importa é o `prisma.config.ts`, e ele só é carregado pelo **CLI do Prisma**.
  **É exatamente por isso que não se usa `npx prisma db seed`** — esse caminho colocaria o `.env`
  de dev na cadeia de resolução.
- **`.env` lido pelo Prisma Client: não acontece.** Verificado na sprint: carregar e instanciar
  `src/generated/prisma/client.ts` com `DATABASE_URL` indefinida deixa a variável indefinida.

Duas proteções a mais: se o arquivo não existir (nome digitado errado), **o Node aborta** em vez
de seguir sem a variável — falha fechada, diferente do `dotenv`, que ignora arquivo ausente sem
avisar; e a conferência do alvo antes de escrever qualquer coisa imprime só o host, sem a senha:

```bash
env -u DATABASE_URL node --env-file=.env.production.local \
  -e "console.log(new URL(process.env.DATABASE_URL).host)"
```

**`.env.production.local` está no `.gitignore`** — acrescentado nesta sprint, em commit isolado
**antes** de o arquivo existir, e conferido com `git check-ignore`. A ordem importa: criar
primeiro e ignorar depois é como uma credencial entra no histórico do git. O arquivo é apagado
depois do uso e recriado quando preciso (o outro uso previsto é um `prisma migrate resolve`).

---

#### Rewrite SPA na Vercel

`frontend/vercel.json` manda tudo para `/index.html`. Sem isso, `createBrowserRouter` usa
caminhos reais (`/contas`, `/movimentacoes`) e acessar um deles direto — ou dar F5 — devolve
404 da Vercel, porque não existe arquivo naquele caminho.

O padrão é `/(.*)`, sem exceção para `assets/`: a Vercel aplica `rewrites` **depois** da
checagem de filesystem, então os arquivos estáticos já são servidos antes de a regra valer.

---

#### `TRUST_PROXY_HOPS` no Render: 3, medido

**Valor final: `3`.** Não `1` (o palpite inicial — "só o proxy do Render") e nem `2` (a hipótese
seguinte, depois que `req.ip` apareceu como `10.x.x.x`). Continua sendo um **número de saltos**,
nunca `true`.

A escolha errada é assimétrica, e é isso que proíbe fechar o número por tentativa e erro:

- **Baixo demais:** usuários diferentes caem no mesmo contador. Erro de precisão.
- **Alto demais:** o cliente forja `X-Forwarded-For` e escapa do limitador. Erro de segurança.

**Topologia real, medida — não deduzida da documentação:**

```
cliente → Cloudflare (borda) → balanceador interno do Render → sidecar (loopback ::1) → app Node
```

São **3 saltos** entre o cliente real e o processo Node. O terceiro é o que nenhum diagrama
prevê: o sidecar entrega a requisição pelo **loopback**, então `req.socket.remoteAddress` é `::1`
e não um endereço de rede. Era o salto invisível que fazia a conta fechar em 2 e continuar errada.

**Por que a sonda pelo limitador não bastou.** Os dois testes abaixo continuam válidos, e foram
eles que provaram que `1` estava errado — mas eles respondem "errado, e para que lado", nunca
"qual é o certo":

1. **Anti-forja:** repetir `POST /auth/register` via `curl` com um `X-Forwarded-For` diferente a
   cada chamada. Tem que tomar 429 na 6ª. Se não tomar, o valor está alto demais.
2. **Agrupamento:** estourar o limite pelo Wi-Fi e tentar pelo 4G. Não pode estar bloqueado. Se
   estiver, o valor está baixo demais e todos aparecem com o IP do proxy.

Com o valor errado e sem saber o certo, a única saída seria incrementar até parar de doer — e o
caminho passa justamente pelo lado inseguro do erro. Por isso a cadeia foi **medida**.

**Como foi medido:** uma rota de debug temporária, `GET /debug-proxy`, sem autenticação,
devolvendo o `x-forwarded-for` cru, o `req.ip` já calculado, o `req.ips` e o
`req.socket.remoteAddress`. Com os componentes crus dá para refazer à mão a conta que o
`proxy-addr` faz por dentro, em vez de confiar no `ip` pronto:

```
addrs  = [socket.remoteAddress, ...xForwardedFor.reverso()]
req.ip = addrs[TRUST_PROXY_HOPS]
```

Daí a regra que fechou o número: **sem `X-Forwarded-For` enviado pelo cliente, o valor correto é
o número de IPs da cadeia.** A rota viveu um ciclo de deploy e saiu por `git revert` (commits
`18d2b3c` e `b3875d4`) — não podia ficar, porque expõe sem autenticação o IP do chamador e os
endereços internos da infraestrutura.

**Armadilha da medição:** o Render **acrescenta** ao `X-Forwarded-For` que o cliente mandar, em
vez de substituir. Medir com `curl -H "X-Forwarded-For: ..."` infla a cadeia em uma entrada e faz
contar um salto a mais — o erro do lado inseguro, de novo.

**Os dois testes finais, já com `3` aplicado:**

1. **Sem `X-Forwarded-For` forjado:** `req.ip` devolveu o IP real do cliente — nem o `10.x.x.x`
   interno, nem o `::1` do sidecar.
2. **Com um IP forjado acrescentado à cadeia:** o `req.ip` calculado **continuou sendo o real**.
   É a prova de resistência a forja: o valor é alto o bastante para atravessar a infraestrutura e
   baixo o bastante para não engolir o que o cliente inventa.

**Correção do que estava registrado aqui antes.** A versão anterior desta seção afirmava que
"não há proxy da Cloudflare no caminho". A parte sobre o **nosso** DNS continua certa —
`renzodev.com.br` é servido pelo DNS padrão do Registro.br (`a.auto.dns.br` / `b.auto.dns.br`),
que só resolve nomes, e não existe "nuvem cinza/laranja" nossa para configurar. O erro estava na
conclusão: a borda do **próprio Render** é Cloudflare, independente de onde o nosso DNS esteja.
Não configurar a Cloudflare não é o mesmo que não ter Cloudflare na frente — e foi essa confusão
que sustentou o `1`.

**Gatilho de revisão:** o `3` é específico desta topologia, não uma propriedade do projeto.
Trocar de plataforma de hospedagem, ou pôr uma Cloudflare nossa (proxy ligado) na frente,
**exige remedir** — pelo mesmo método, antes de aplicar o número.

---

#### Roteiro de teste de produção

Executado uma vez, no domínio próprio, depois que todos os painéis estiverem configurados.

1. Cadastro → o e-mail chega com link → `/verificar-email` confirma.
2. "Esqueci a senha" → link → `/redefinir-senha` → login com a senha nova.
3. Login → F5 mantém a sessão. **Repetir no Safari**: é o navegador que, com ITP, derrubaria a
   sessão sem erro visível se o cookie fosse tratado como de terceiros — é este passo que valida
   de fato a decisão do `sameSite=lax`.
4. Criar conta bancária → receita → despesa → transferência → movimentação futura.
5. Conferir saldo, resultado do período e "próximas movimentações" no dashboard.
6. Filtros e paginação no histórico; editar e excluir.
7. Acessar `/contas` direto na barra de endereço e dar F5 — valida o rewrite SPA do `vercel.json`.
8. Conferir nos logs do Render que as linhas saem em JSON e que `/health` **não** aparece.
9. Derrubar o serviço (Render → *Suspend*, depois *Resume*) e confirmar que o UptimeRobot
   **alerta de verdade** no canal configurado. **A queda precisa durar mais que um ciclo de 5
   min**: uma queda de um minuto pode passar entre duas checagens e não gerar alerta nenhum —
   o que pareceria "monitor funcionando" sendo o contrário.

---

#### Limitações registradas

- **Preview deployments da Vercel não conseguem chamar a API.** `app.js` aceita uma origem
  só (`FRONTEND_URL`), e cada preview tem URL `*.vercel.app` própria. É a opção segura —
  uma lista de origens ou regex abriria a API para qualquer subdomínio da Vercel.
- **Rate limiting com store em memória** zera a cada deploy e não é compartilhado entre
  réplicas. Com o monitor de 5 min mantendo o serviço acordado, ele deixa de zerar por
  *spin-down* — o que importava porque `register`, `password-reset` e `token` têm janela de
  1 hora e o serviço dormia depois de 15 min de silêncio. Continua zerando a cada deploy e nos
  *restarts* não programados que o plano free do Render admite acontecer a qualquer momento.
- **O Supabase free não tem backup automático** (a documentação deles reserva o backup diário
  aos planos pagos e recomenda export manual). Substitui a verificação de backup que a Railway
  exigiria: fazer `supabase db dump` / `pg_dump` periódico pelo session pooler e guardar fora da
  plataforma. Enquanto isso não existir, **o banco de produção não tem cópia**.
- **O projeto Supabase é pausado após ~7 dias de baixa atividade.** Hoje isso é evitado pelo
  monitor; se o monitor for desligado, a pausa volta a ser possível — e a restauração é manual,
  pelo painel.
- **A impressão digital de e-mail dos logs deriva de `JWT_ACCESS_SECRET`.** O segredo de
  produção é novo, então a correlação não atravessa dev↔produção — comportamento correto,
  mas vale saber ao comparar logs dos dois ambientes.

---

**Onde é aplicado:** `.gitignore`, `backend/package.json`, `backend/prisma.config.ts`,
`backend/prisma/seed.js`, `backend/src/config/env.js`, `backend/src/utils/mailer.js`,
`backend/src/services/auth.service.js`, `backend/src/controllers/auth.controller.js`,
`backend/src/middlewares/requestLogger.js`, `backend/.env.example`,
`backend/bruno/environments/Production.bru` (novo); `frontend/package.json`,
`frontend/vercel.json` (novo), `frontend/src/routes.jsx`, `frontend/src/pages/Login.jsx`,
`frontend/src/pages/VerifyEmail.jsx` (novo), `frontend/src/pages/ForgotPassword.jsx` (novo),
`frontend/src/pages/ResetPassword.jsx` (novo), `frontend/src/lib/authSchemas.js` (novo);
`.github/workflows/ci.yml` (novo); `README.md`.
**Sem migration** — nenhuma mudança em `schema.prisma`. **Suíte da Sprint 13 continua 27/27.**

### MoneyInput — entrada de valor estilo banco (pós-Sprint 16)

**Decisão: os campos de valor (movimentação e saldo inicial) passam a ser "estilo banco"** — só
dígitos, o número se forma da direita para a esquerda (1 → R$ 0,01 → 10 → R$ 0,10 → 100 → R$ 1,00).
Componente: `frontend/src/components/MoneyInput.jsx`.

**Por quê:** o campo livre dependia de `normalizeMoney` adivinhar se o ponto era decimal ou milhar —
a ambiguidade que causou o bug de 100x da Sprint 09 e que deixava `"1.234"` recusado sem solução
boa. Sem separador digitado, não há o que adivinhar: o formato inválido deixa de ser digitável.

**Como funciona:**

- **O valor do formulário é o formato canônico da API** (`"1234.56"`), ou `''` quando nada foi
  digitado. O contrato da API não mudou, a edição recebe o valor da API sem conversão (`"1000"`
  exibe R$ 1.000,00) e o regex dos schemas do frontend continua espelhando o do backend.
- **Centavos inteiros no meio do caminho.** A cada mudança, o texto do campo é reduzido aos seus
  dígitos, lido como centavos inteiros e convertido de volta com aritmética inteira
  (`lib/money.js`) — nunca por ponto flutuante.
- **A decisão é tomada no `onChange`, comparando os dígitos de antes e de depois, não no
  `onKeyDown`.** Teclados virtuais do Android mandam `key: "Unidentified"` (keyCode 229) no
  keydown; um campo baseado em tecla quebra justamente no celular. O mesmo caminho cobre colar e
  "selecionar tudo + digitar".
- **Vazio × zero pela contagem crua de dígitos** (antes de tirar zeros à esquerda). Sem dígitos →
  `''`. Dígitos diminuíram e o resultado é 0 centavos → `''` (sem isso o Backspace ficaria preso em
  R$ 0,00, que tem 3 dígitos na tela). Qualquer outro caso emite o valor, inclusive `"0.00"` —
  digitar 0 num campo vazio é um zero de verdade, e saldo inicial zero é válido (RN01).
- **Cursor sempre no fim** (`onSelect`), para o Backspace remover sempre o último dígito; uma
  seleção de verdade é respeitada.
- **Limite de 14 dígitos** (R$ 999.999.999.999,99), o mesmo do `NUMERIC(14,2)`. Não existia limite
  máximo em nenhuma das camadas Zod — só no banco, onde estourar daria erro do Postgres. O limite
  também mantém os centavos bem abaixo de `Number.MAX_SAFE_INTEGER`. O backend **não** foi
  alterado: valor acima do limite enviado direto à API continua sendo um caso não tratado.
- **Campo vazio mostra "R$ 0,00" como placeholder** e enviar vazio continua dando erro, como antes
  (decisão do desenvolvedor). A alternativa — começar em R$ 0,00 — faria uma conta ser criada com
  saldo zero sem que a pessoa digitasse nada.
- **Controller em vez de `register`** nesses dois campos. A Sprint 09 deixou campos de texto em
  `register` por ser mais barato; aqui o texto exibido (`"R$ 1.234,56"`) não é o valor do
  formulário (`"1234.56"`), e `register` leria o texto do DOM.

**Alternativa avaliada: `react-currency-input-field`.** Descartada: é um campo de digitação livre
com separadores — a mesma ambiguidade que se queria remover. Não tem modo "da direita para a
esquerda" durante a digitação (`fixedDecimalLength` só age no blur; `transformRawValue` exigiria
escrever a mesma lógica por cima da biblioteca). O argumento a favor de uma biblioteca — cursor
difícil de acertar à mão — quase desaparece no estilo banco, em que o cursor fica preso no fim.
Resultado: ~100 linhas próprias, sem dependência nova.

**Onde é aplicado:** `frontend/src/components/MoneyInput.jsx` (novo), `frontend/src/lib/money.js`
(`normalizeMoney` removido; `MAX_DIGITS`, `moneyStringToCents`, `centsToMoneyString`),
`frontend/src/lib/transactionSchemas.js`, `frontend/src/lib/accountSchemas.js`,
`frontend/src/components/transaction/TransactionModal.jsx`,
`frontend/src/components/account/AccountModal.jsx`. **Sem mudança no backend.**

## Decisões pendentes

Estas ainda não foram tomadas — devem ser avaliadas conforme o objetivo do projeto e o que o desenvolvedor quer aprender, não por preferência pessoal ou "melhor prática" genérica. Serão discutidas na sprint técnica correspondente.

- ~~Estratégia de cache.~~ **Resolvida na Sprint 15:** nenhuma camada de cache. A duplicação real foi removida por construção; ver o gatilho de revisão na seção da Sprint 15.
- ~~Provedor de serviço de e-mail.~~ **Resolvida na Sprint 16:** Resend, via `fetch` nativo.
- ~~Provedor de deploy / hospedagem.~~ **Resolvida na Sprint 16:** Vercel (frontend) + Render (backend) + Supabase (Postgres), sob `rossosoftware.com` (inicialmente `renzodev.com.br`; ver a atualização na seção do cookie de refresh). A Railway foi a primeira escolha e caiu por não ter mais tier gratuito.
- ~~CI/CD.~~ **Resolvida na Sprint 16:** CD nativo das plataformas; GitHub Actions só para CI em PR.
- ~~Estratégia de monitoramento/observabilidade.~~ **Resolvida na Sprint 16:** logs e métricas da plataforma, uptime externo em `/health`, logs de requisição em JSON. Sentry avaliado e adiado.
- Política de exclusão/anonimização de dados (LGPD, se relevante).

## Regra geral para novas decisões

Antes de decidir algo arquitetural importante que não está documentado:

1. Verificar se já foi decidido em algum arquivo de `/docs`.
2. Se sim, seguir a documentação.
3. Se não, e for uma decisão importante, explicar as opções e esperar confirmação do desenvolvedor.
4. Depois de decidido, atualizar este arquivo.
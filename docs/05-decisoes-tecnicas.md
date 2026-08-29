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

### IDs não sequenciais

**Decisão:** identificadores não devem ser previsíveis (ex: 1, 2, 3, 4). Usar identificadores aleatórios/fortes.

**Importante:** isso reduz a previsibilidade dos IDs expostos pela API, mas **não substitui autorização**. Mesmo com ID aleatório, o backend sempre valida se o recurso pertence ao usuário autenticado (ver `06-seguranca.md`). O tipo exato (UUID, ULID, etc.) será decidido na modelagem física.

## Decisões pendentes

Estas ainda não foram tomadas — devem ser avaliadas conforme o objetivo do projeto e o que o desenvolvedor quer aprender, não por preferência pessoal ou "melhor prática" genérica. Serão discutidas na sprint técnica correspondente.

- Estratégia de autenticação: sessão vs JWT (access/refresh token, expiração, rotação, armazenamento).
- Fluxo detalhado de verificação de e-mail e recuperação de senha.
- Estratégia de cache.
- Estratégia de rate limiting (mecanismo/lib específica).
- Provedor de serviço de e-mail.
- Provedor de deploy / hospedagem.
- CI/CD.
- Estratégia de monitoramento/observabilidade.
- Estratégia de testes (unitário, integração — ferramentas específicas).
- Tipos físicos exatos do Postgres, PKs, FKs, constraints, índices, enums, precisão do `NUMERIC` (ver `03-modelo-de-dados.md`).
- Política de exclusão/anonimização de dados (LGPD, se relevante).

## Regra geral para novas decisões

Antes de decidir algo arquitetural importante que não está documentado:

1. Verificar se já foi decidido em algum arquivo de `/docs`.
2. Se sim, seguir a documentação.
3. Se não, e for uma decisão importante, explicar as opções e esperar confirmação do desenvolvedor.
4. Depois de decidido, atualizar este arquivo.
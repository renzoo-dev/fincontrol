# 03 — Modelo de Dados

> Esta é a fonte única de verdade do modelo conceitual. A modelagem física (tipos exatos do Postgres, índices, schema Prisma) é o próximo passo, feito em conjunto — este documento define **o quê**, não ainda o **como físico**.

## Entidades (MVP)

Apenas quatro entidades. **Não existe `Bank` nem `Transfer`** (decisões registradas em `05-decisoes-tecnicas.md`).

```
User
Account
Transaction
Category
```

## User

```
User
├── id
├── name
├── email
├── emailVerified
├── passwordHash
├── createdAt
├── updatedAt
└── deletedAt
```

## Account

```
Account
├── id
├── userId
├── bankName        (lista fixa validada em código — ver backend/src/constants/banks.js e 05-decisoes-tecnicas.md; não é texto livre nem uma tabela `Bank`)
├── bankImg         (derivado automaticamente pelo backend a partir de bankName — nunca recebido do cliente; slug alinhado à lib @edusites/bancos-brasil, usada no frontend a partir da Sprint 09)
├── initialBalance
├── createdAt
├── updatedAt
└── deletedAt
```

Saldo atual **não é uma coluna** — é sempre calculado (ver RN02 em `02-regras-de-negocio.md`).

## Category

```
Category
├── id
├── name
├── description
├── type            (INCOME | EXPENSE)
├── createdAt
├── updatedAt
└── deletedAt
```

Pré-definidas pelo sistema no MVP (não há criação livre pelo usuário).

Exemplos de `INCOME`: Salário, Freelance, Venda, Investimentos, Benefícios, Outros.
Exemplos de `EXPENSE`: Alimentação, Transporte, Moradia, Educação, Saúde, Lazer, Compras, Assinaturas, Serviços, Outros.

## Transaction

```
Transaction
├── id
├── accountId
├── categoryId      (preenchido em receita/despesa, null em transferência)
├── transferId       (null em receita/despesa, preenchido em transferência)
├── amount           (sempre positivo)
├── direction         (IN | OUT)
├── description
├── date             (data financeira do evento)
├── createdAt        (quando o registro foi criado)
├── updatedAt
└── deletedAt
```

Não existe campo `status`. "Programada" vs "realizada" é derivado comparando `date` com a data atual (ver `05-decisoes-tecnicas.md`).

## Relacionamentos

```
User        1:N  Account
Account     1:N  Transaction
Category    1:N  Transaction
```

Regra central (RN06): `Transaction.categoryId XOR Transaction.transferId` — exatamente um dos dois, nunca ambos, nunca nenhum.

Transferência = duas `Transaction`s ligadas pelo mesmo `transferId`:

```
transferId
    │
    ├── Transaction (OUT, na conta de origem)
    └── Transaction (IN, na conta de destino)
```

## Dinheiro no banco

Valores monetários nunca usam `float`. Modelagem física usará tipo decimal exato do Postgres (`NUMERIC`) — precisão e escala exatas a definir na modelagem física.

## Modelagem física (Sprint 02 — concluída)

A modelagem física foi feita em `backend/prisma/schema.prisma`. Decisões e justificativas completas em `05-decisoes-tecnicas.md`. Resumo:

- Primary keys: `UUID` (`@db.Uuid`), geradas como UUID v7.
- Valores monetários (`amount`, `initialBalance`): `NUMERIC(14,2)`.
- Enums: `CategoryType` (`INCOME`/`EXPENSE`), `TransactionDirection` (`IN`/`OUT`).
- Check constraints (`amount > 0`, `initialBalance >= 0`, XOR entre `categoryId`/`transferId`): aplicados via SQL manual na migration, pois o Prisma não suporta `@@check` declarativo.
- Índices: um `@@index` em cada FK (`Account.userId`, `Transaction.accountId`, `Transaction.categoryId`, `Transaction.transferId`) e em `Transaction.date`.
- `Transaction.date`: `DATE` (data pura, sem hora) — alterado na Sprint 08. É a data financeira do evento, um dia do calendário; "programada vs. realizada" é derivado comparando esse dia com o dia atual no fuso `America/Sao_Paulo` (ver `05-decisoes-tecnicas.md`). `createdAt` continua sendo `TIMESTAMP` e é quem registra o instante do cadastro.

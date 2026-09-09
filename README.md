# FinControl

Sistema de controle financeiro pessoal (MVP). Projeto real e, ao mesmo tempo, peça de portfólio/estudo.

Veja a visão completa do produto e as regras de negócio em [`docs/`](./docs), e as diretrizes de como trabalhar neste repositório em [`CLAUDE.md`](./CLAUDE.md).

## Estrutura do repositório

```
FinControl/
├── CLAUDE.md       # Diretrizes de trabalho no projeto
├── docs/           # Documentação: visão, regras de negócio, modelo de dados, arquitetura, etc.
├── frontend/       # React + Vite
└── backend/        # Node + Express
```

Monorepo simples (um único repositório Git, sem ferramentas de workspace) — cada pasta (`frontend/`, `backend/`) é independente, com seu próprio `package.json`, lint e formatação.

## Setup

Pré-requisitos: Node.js 24+, PostgreSQL 16+ rodando localmente com um role e
um database criados para o projeto (ver `docs/05-decisoes-tecnicas.md`).

### Backend

```bash
cd backend
npm install
cp .env.example .env   # depois ajuste DATABASE_URL, JWT_SECRET
npm run dev             # http://localhost:3000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev              # abre a URL local do Vite
```

Ainda não há schema do banco (Sprint 02) nem rotas da API (Sprint 03) — por
enquanto o backend só sobe o servidor Express e o frontend só renderiza uma
tela placeholder.

## Testes

A suíte automatizada cobre as regras financeiras do backend (saldo, transferência,
exclusão, transações programadas e isolamento entre usuários). Runner: `node:test`
nativo — sem dependências extras.

Os testes rodam contra um **banco separado** (`fincontrol_test`), porque a suíte
limpa todas as tabelas antes de cada teste. O helper recusa rodar se o nome do
banco não terminar em `_test`.

```bash
cd backend

# 1. criar o banco de teste (uma vez; precisa de um role com permissão de CREATEDB)
sudo -u postgres createdb -O fincontrol fincontrol_test

# 2. configurar o ambiente de teste (uma vez)
cp .env.test.example .env.test   # ajuste DATABASE_URL e JWT_ACCESS_SECRET

# 3. aplicar as migrations no banco de teste (repetir a cada migration nova)
npm run test:db

# 4. rodar a suíte
npm test
```


## Convenções

### Commits

[Conventional Commits](https://www.conventionalcommits.org/), em inglês. Quando uma sprint tocar frontend e backend juntos, usar escopo para separar os commits, ex:

```
feat(frontend): add login form
feat(backend): add login endpoint
```

### Branches

- `main` é protegida.
- Uma branch por sprint: `feature/sprint-XX-nome`.
- Merge via Pull Request.

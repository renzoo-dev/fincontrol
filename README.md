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
cp .env.example .env   # depois ajuste DATABASE_URL e JWT_ACCESS_SECRET
npm run dev             # http://localhost:3000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev              # abre a URL local do Vite
```

Depois de instalar, aplique as migrations e o seed de categorias:

```bash
cd backend
npx prisma migrate deploy
npx prisma db seed     # idempotente: não faz nada se já houver categorias
```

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


## Deploy

| | Onde | Root directory |
|---|---|---|
| Frontend | Vercel — `fincontrol.rossosoftware.com` | `frontend/` |
| Backend | Render — `fincontrol-api.rossosoftware.com` | `backend/` |
| Postgres | Supabase (*session pooler*) | — |

O root directory é configuração de painel em cada plataforma, não de código.

**Publicação:** automática a cada push na `main` (CD nativo das duas plataformas).
O GitHub Actions (`.github/workflows/ci.yml`) roda lint e a suíte em cada PR, mas
não publica — nenhum token de deploy vive como secret no repositório.

**Migrations:** `npx prisma migrate deploy` dentro do *build command* do Render
(`npm ci && npx prisma migrate deploy`) — o plano free não tem pre-deploy command.
Build que falha cancela o deploy e mantém a versão anterior no ar. Nunca
`migrate dev` em produção. **Toda migration precisa ser compatível com o código
anterior**: o Render reverte o código, não o banco.

**Seed de categorias:** rodado **à mão, uma vez**, da máquina local — o plano free
do Render não tem shell:

```bash
# a partir de backend/, com .env.production.local (ignorado pelo git)
env -u DATABASE_URL node --env-file=.env.production.local prisma/seed.js
```

O `env -u` existe para uma `DATABASE_URL` já exportada no terminal não vencer o
arquivo em silêncio. Fora do pipeline de propósito — ver
`docs/05-decisoes-tecnicas.md`, Sprint 16.

**Banco:** usar sempre a string do *session pooler* do Supabase. A *direct
connection* resolve só para IPv6 e o Render não tem saída IPv6.

**Variáveis de produção:** ver `backend/.env.example`. Duas merecem atenção —
`TRUST_PROXY_HOPS=3` no Render (o `.env.example` mostra `0`, que é o valor de
desenvolvimento; deixar o de dev em produção faz o rate limiting por IP virar um
contador global) e `RESEND_API_KEY`/`MAIL_FROM`, sem as quais o boot é recusado
em produção. O `3` foi **medido**, não presumido, e é específico da topologia do
Render — em outra hospedagem precisa ser remedido. Método e resultado em
`docs/05-decisoes-tecnicas.md`, Sprint 16.

**Monitoramento:** logs e métricas das plataformas, mais UptimeRobot batendo em
`GET /health` a cada 5 min. O monitor não é opcional: ele impede o projeto do
Supabase de ser pausado por inatividade e mantém o serviço do Render acordado
(~730 h das 750 h grátis por mês — cota **da conta**, não do serviço).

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

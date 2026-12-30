# FinControl

[![CI](https://github.com/renzoo-silva/fincontrol/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/renzoo-silva/fincontrol/actions/workflows/ci.yml)

**Demo:** https://fincontrol.rossosoftware.com

**Stack:** React 19 + Vite + Tailwind CSS · Node.js 24 + Express 5 · Prisma 6 · PostgreSQL · Zod · GitHub Actions

## About this project

FinControl is a personal finance web app: users track income, expenses and
transfers across their own bank accounts, including future-dated entries.
It is a real, deployed product that also serves as a portfolio project.
The backend is a layered Express API on PostgreSQL; the frontend is a React SPA.
Business rules, architecture and every relevant technical decision are documented
in [`docs/`](./docs). The rest of this README is in Portuguese.

## Sobre o projeto

Sistema web de controle financeiro pessoal (MVP): registrar, organizar e consultar
as próprias movimentações sem a complexidade de um sistema contábil. É um projeto
real, em produção, que também serve como portfólio.

## Funcionalidades

- Criar conta com verificação de e-mail, entrar, sair e recuperar a senha.
- Cadastrar várias contas bancárias, cada uma com saldo inicial.
- Registrar receitas e despesas por categoria, e transferências entre as próprias contas.
- Programar movimentações futuras, que só entram no saldo quando a data chega.
- Ver no dashboard o saldo total e por conta, o resultado do mês, as últimas
  movimentações e as próximas programadas.
- Consultar o histórico com filtros (tipo, conta, categoria, período), ordenação e paginação.
- Editar e excluir movimentações, com o saldo sempre recalculado.
- Usar no desktop ou no celular, em tema claro, escuro ou do sistema.

## Screenshots

| Dashboard (claro) | Dashboard (escuro) |
|---|---|
| ![Dashboard no tema claro](./docs/screenshots/dashboard-light.png) | ![Dashboard no tema escuro](./docs/screenshots/dashboard-dark.png) |

| Histórico com filtros | Nova transferência |
|---|---|
| ![Histórico de movimentações com filtros aplicados](./docs/screenshots/transactions-filters.png) | ![Formulário de nova transferência entre contas](./docs/screenshots/new-transfer.png) |

| Contas | Celular |
|---|---|
| ![Lista de contas bancárias com saldos](./docs/screenshots/accounts.png) | ![Dashboard em tela de celular](./docs/screenshots/dashboard-mobile.png) |

## Destaques técnicos

- **Autenticação com JWT + refresh token opaco.** O access token dura 15 minutos e
  vive só em memória no cliente. O refresh token vai em cookie `httpOnly`, é guardado
  no banco apenas como hash SHA-256 e troca a cada uso.
- **Validação com Zod no backend.** Os schemas validam a entrada das rotas e também as
  variáveis de ambiente: configuração inválida impede o servidor de subir.
- **Transferência em duas pernas.** Cada transferência são duas transações (saída e
  entrada) ligadas por um `transferId` e gravadas de forma atômica. Ela não conta como
  receita nem despesa.
- **Corte de data por fuso (RN09).** "Programada" ou "realizada" é calculado na leitura,
  comparando a data com o dia atual em `America/Sao_Paulo`, sem job agendado e sem
  depender do relógio UTC do servidor.
- **Rate limiting por alvo.** Oito limitadores com janela e chave próprias: IP + e-mail
  no login e na recuperação de senha, usuário autenticado nas rotas protegidas.
- **Saltos de proxy medidos.** O `TRUST_PROXY_HOPS` de produção foi medido na
  infraestrutura real, para que um `X-Forwarded-For` forjado não burle os limites por IP.
- **Monorepo simples.** Frontend e backend no mesmo repositório, com dependências
  independentes e sem ferramenta de workspace.
- **Decisões documentadas.** O projeto foi construído por
  [sprints](./docs/07-plano-de-sprints.md), e as
  [decisões técnicas](./docs/05-decisoes-tecnicas.md) registram contexto, alternativas
  e motivo, no estilo ADR.

## Estrutura do repositório

```
FinControl/
├── CLAUDE.md       # Diretrizes de trabalho com o Claude Code
├── .github/        # Workflow de CI
├── docs/           # Visão, regras de negócio, modelo de dados, arquitetura, decisões
├── frontend/       # React + Vite
└── backend/        # Node + Express (e a coleção Bruno, em bruno/)
```

`frontend/` e `backend/` são independentes, cada um com seu próprio `package.json`,
lint e formatação.

## Setup

Pré-requisitos: Node.js 24 e PostgreSQL 16+ rodando localmente, com um role e um
database criados para o projeto.

### Backend

```bash
cd backend
cp .env.example .env       # ajuste DATABASE_URL e JWT_ACCESS_SECRET (mínimo de 32 caracteres)
npm install                # também gera o Prisma Client, por isso o .env vem antes
npx prisma migrate deploy  # aplica as migrations
npx prisma db seed         # categorias; não faz nada se já houver alguma
npm run dev                # http://localhost:3000
```

Em desenvolvimento nenhum e-mail é enviado: os links de verificação e de recuperação de
senha aparecem no console do backend.

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev                # http://localhost:5173
```

Para testar a API à mão, há uma coleção do Bruno em
[`backend/bruno/`](./backend/bruno/README.md).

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

O frontend não tem suíte automatizada; a verificação dele é lint e build:

```bash
cd frontend
npm run lint
npm run build
```

O backend também tem `npm run lint`. O CI roda tudo isso em cada pull request.

## Deploy

| | Onde | Root directory |
|---|---|---|
| Frontend | Vercel — `fincontrol.rossosoftware.com` | `frontend/` |
| Backend | Render — `fincontrol-api.rossosoftware.com` | `backend/` |
| Postgres | Supabase (*session pooler*) | — |

O root directory é configuração de painel em cada plataforma, não de código.

**Publicação:** automática a cada merge na `main` (CD nativo das duas plataformas).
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

[Conventional Commits](https://www.conventionalcommits.org/), em inglês. Quando uma
mudança tocar frontend e backend, usar escopo para separar os commits, ex:

```
feat(frontend): add login form
feat(backend): add login endpoint
```

### Branches

- `main` é protegida: toda mudança entra por pull request, com *rebase merge* e
  histórico linear. Force push e exclusão são bloqueados.
- Uma branch por mudança, com prefixo do tipo: `feature/`, `fix/`, `chore/`. As sprints
  do MVP usaram `feature/sprint-XX-nome`.

## Como a IA foi usada / How AI was used

**PT:** O Claude Code foi usado como par de programação, no planejamento e na
implementação. Cada mudança foi revisada, aprovada e commitada por mim, e as decisões
estão documentadas em [`docs/`](./docs). As regras dessa colaboração estão em
[`CLAUDE.md`](./CLAUDE.md).

**EN:** Claude Code was used as a pair programmer for planning and implementation. Every
change was reviewed, approved and committed by me, and the decisions are documented in
[`docs/`](./docs). The rules for that collaboration are in [`CLAUDE.md`](./CLAUDE.md).

## Autor

**Renzo Soares Silva** —
[LinkedIn](https://www.linkedin.com/in/renzoo-dev) ·
[GitHub](https://github.com/renzoo-silva) ·
[rossosoftware.com](https://rossosoftware.com)

## Licença

© Renzo Soares Silva. All rights reserved. This code is published for portfolio purposes only.

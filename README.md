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

Ainda não há projeto para rodar — a inicialização do Vite (frontend) e do Express (backend) é escopo da Sprint 01. Este README será atualizado com instruções de instalação e execução assim que isso existir.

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

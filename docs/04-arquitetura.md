# 04 — Arquitetura

## Stack

### Frontend: React + Vite

O desenvolvedor já tem familiaridade com React + Vite. A intenção é aprofundar numa stack em vez de trocar de tecnologia a cada projeto. **Next.js foi avaliado e descartado por enquanto** — fica como possível evolução futura, se o produto crescer e justificar SEO, maior complexidade de aplicação ou recursos específicos do framework. Não migrar sem necessidade real.

### Backend: Node.js + Express

O desenvolvedor já tem familiaridade com Node, Express, routes, controllers, middlewares, services e criação de APIs REST em geral.

### Banco de dados: PostgreSQL

Escolhido por: experiência prévia do desenvolvedor, facilidade relativa de criação/manipulação, adequação a domínio financeiro (banco relacional) e recursos de integridade/transações — essenciais para garantir a atomicidade de transferências (RN08).

### ORM: Prisma

Usado para estruturar a comunicação entre backend e PostgreSQL.

### TypeScript

O desenvolvedor ainda não tem domínio sólido de TS. Estratégia: aprender TS conforme os conceitos forem necessários no projeto, sem transformar o estudo completo da linguagem numa etapa bloqueante antes de começar a codar.

## Camadas do backend

```
Frontend
   ↓  HTTP Request
Route
   ↓
Middleware
   ↓
Controller
   ↓
Service
   ↓
Prisma / ORM
   ↓
PostgreSQL
```

- **Route:** define o endpoint e encaminha a requisição.
- **Middleware:** processamento intermediário — autenticação, autorização, validações, controles transversais.
- **Controller:** camada HTTP. Recebe a requisição, extrai dados, chama o Service, retorna resposta.
- **Service:** regras de negócio (ex: "uma transferência só pode ocorrer entre duas contas do mesmo usuário" é regra de negócio → pertence ao Service, não ao Controller).

## Repository: decisão consciente de não usar (por enquanto)

Não haverá camada de Repository no MVP. Foi avaliado o ganho de adicioná-la e concluído que, no tamanho e estágio atuais do projeto, seria uma abstração adicional sem benefício suficiente — o Prisma já abstrai o acesso a dados o bastante para essa escala.

Essa decisão pode ser revisada futuramente se a complexidade do projeto justificar. **Não adicionar Repository só porque é um padrão conhecido** — só se resolver um problema real que surgir.

## Princípio de arquitetura

O sistema deve ser simples o suficiente para o MVP, sem acoplamentos que dificultem evolução — mas sem antecipar toda a complexidade empresarial que pode nunca vir a ser necessária.

> Construir para o presente, projetar com o futuro em mente. Evitar decisões irreversíveis; não é preciso evitar toda simplicidade.

## O que não fazer (aplicável à arquitetura)

- Não adicionar Repository apenas por ser padrão conhecido.
- Não adicionar bibliotecas sem necessidade real.
- Não criar abstrações prematuras.
- Não criar funcionalidades fora do MVP sem motivo.
- Não fazer mudanças arquiteturais grandes sem documentar (atualizar `/docs`).

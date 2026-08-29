# 01 — Visão e Escopo

## Visão do produto

O FinControl é uma aplicação web de controle financeiro pessoal. Permite que uma pessoa registre e acompanhe suas movimentações financeiras (receitas, despesas, transferências entre contas próprias) de forma simples, organizada e visualmente agradável — sem virar um sistema contábil complexo.

> **Princípio do produto:** registrar, organizar, consultar e compreender as próprias movimentações financeiras sem complexidade desnecessária.

O projeto tem dois objetivos simultâneos:

1. Ser um produto real, utilizável por pessoas.
2. Ser um projeto público de portfólio/estudo, documentado e usado como conteúdo (ex: LinkedIn) mostrando funcionalidades, decisões técnicas, dificuldades e soluções.

Existe visão de longo prazo de evoluir para um SaaS, inclusive atendendo pequenas empresas — **isso está fora do MVP** e não deve influenciar decisões antecipadamente.

## Objetivos do MVP (produto)

- Cadastro e autenticação segura, com verificação de e-mail e recuperação de senha.
- Cadastro de múltiplas contas bancárias, com saldo inicial.
- Registro de receitas, despesas e transferências entre contas próprias.
- Suporte a transações realizadas e programadas (futuras).
- Cálculo automático de saldos (nunca editado manualmente).
- Dashboard financeiro e histórico de movimentações com filtros.
- Edição e exclusão de transações, com recálculo correto do saldo.
- Categorias pré-definidas pelo sistema (usuário não cria categoria própria no MVP).
- Isolamento total de dados entre usuários.

## Objetivos de engenharia (aprendizado)

O projeto deve demonstrar, de forma sólida e documentada: frontend moderno, backend e APIs, modelagem relacional, autenticação/autorização, segurança, validação de dados, testes, Git/GitHub, deploy, observabilidade básica e arquitetura preparada para evoluir sem ser over-engineered.

## Público-alvo

- **MVP:** pessoas físicas que querem controlar as próprias finanças.
- **Futuro (fora do MVP):** autônomos, freelancers, pequenos negócios, equipes financeiras.

Funcionalidades empresariais não são adicionadas antecipadamente — só quando (e se) o produto realmente evoluir nessa direção.

## Escopo do MVP

**Autenticação:** cadastro (e-mail + senha), login, logout, verificação de e-mail, recuperação de senha, sessão/credencial com expiração, hash seguro de senha, autorização em toda operação protegida.

**Usuário:** espaço financeiro isolado por usuário; nenhum usuário acessa dados de outro.

**Contas:** múltiplas contas por usuário (ex: Nubank, Itaú, carteira). Cada conta tem, no mínimo: id, usuário dono, nome do banco (texto), ícone do banco, saldo inicial, status (ativa/inativa via soft delete), data de criação. Saldo atual é sempre calculado, nunca editado diretamente.

**Transações — três tipos:**
- **Receita:** dinheiro entrando em uma conta.
- **Despesa:** dinheiro saindo de uma conta.
- **Transferência:** dinheiro movimentado entre duas contas do mesmo usuário — não conta como receita/despesa no resultado financeiro global.

**Transações programadas:** podem ser cadastradas com data futura. Antes da data, aparecem como programadas e não afetam o saldo atual; quando a data chega, passam a ser consideradas na composição do saldo.

**Categorias:** pré-definidas pelo sistema (INCOME ou EXPENSE). Usuário não cria categoria própria no MVP; lista pode evoluir com feedback.

**Dashboard:** saldo total, receitas/despesas do período, resultado do período, contas e saldos por conta, últimas movimentações, próximas movimentações programadas.

**Histórico:** listagem com filtros (período, tipo, categoria, conta), edição e exclusão (com recálculo de saldo).

## Fora do MVP

Cartão de crédito completo, controle de faturas, parcelamento, integração bancária / Open Finance, investimentos, IA financeira, metas financeiras, relatórios avançados, exportação avançada, notificações inteligentes, tudo que é empresarial (organizações, múltiplos usuários por conta, permissões, fluxo de aprovação, contabilidade), automações complexas, categorias personalizadas pelo usuário.

Isso não significa descartado — compõe o roadmap futuro.

## Roadmap conceitual

- **V1 (MVP):** controle financeiro pessoal básico e sólido.
- **V1.1:** melhorias por feedback — novas categorias, filtros, refinamentos de UX, pequenos relatórios.
- **V2:** análise financeira — gráficos, comparação entre meses, média de gastos, evolução de saldo, metas.
- **V3:** recursos avançados — cartão de crédito, faturas, parcelamentos, recorrências, previsões.
- **V4:** SaaS empresarial — organizações, equipes, papéis, permissões, planos, cobrança.

## Princípio central

> Simples o suficiente para ser desenvolvido e aprendido agora, mas estruturado o suficiente para evoluir depois.

Uma solução profissional não é a que tem mais camadas, padrões ou bibliotecas — é a que tem as abstrações necessárias para o problema que **realmente existe hoje**.

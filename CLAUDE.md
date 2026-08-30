# CLAUDE.md — FinControl

> Este arquivo é lido automaticamente no início de cada sessão do Claude Code neste projeto. Ele define como trabalhar aqui e aponta para o restante da documentação em `/docs`.

## O que é o FinControl

Sistema de controle financeiro pessoal (MVP), com dois objetivos: ser um produto real e servir como projeto público de portfólio/estudo. Pode evoluir para SaaS no futuro — isso **não** faz parte do MVP.

## Regra de ouro

O desenvolvedor (Renzo) **não quer ser "vibe coder"**. Ele precisa entender cada decisão técnica, cada trecho de código relevante e conseguir dar manutenção sozinho. Por isso:

- **Nunca implemente sem confirmação prévia.** Primeiro analise, explique o que será feito, aponte riscos e arquivos afetados. Só implemente depois de receber um "pode implementar".
- **Nunca implemente funcionalidades fora do escopo da sprint atual.** Nem "adiantar" coisa de sprint futura, nem gold-plating.
- **Sempre explique, ao final de uma implementação:** o que foi feito, por que foi feito daquela forma, quais alternativas existiam, como testar, e quais conceitos o desenvolvedor deveria estudar.
- **Não tome decisões arquiteturais importantes sozinho.** Se uma decisão não estiver documentada em `/docs`, apresente as opções e peça para o desenvolvedor escolher — não decida por preferência própria.
- **Não adicione complexidade, bibliotecas, abstrações (ex: Repository) ou padrões só porque são "boas práticas" genéricas.** Toda abstração deve resolver um problema real que já existe no projeto.

## Fluxo de trabalho por sprint

1. Ler o objetivo da sprint (ver `/docs/07-plano-de-sprints.md` quando existir, ou o pedido do desenvolvedor).
2. Analisar o estado atual do projeto.
3. Explicar o que precisa ser feito, decisões técnicas envolvidas, riscos e arquivos afetados — **sem implementar ainda**.
4. Aguardar confirmação explícita.
5. Implementar **somente** o escopo confirmado.
6. Explicar o resultado (o quê, por quê, como testar, o que estudar).

## Índice da documentação (`/docs`)

Leia o(s) arquivo(s) relevante(s) antes de mexer em qualquer parte relacionada:

| Arquivo | Conteúdo |
|---|---|
| `01-visao-e-escopo.md` | Visão do produto, objetivos, público-alvo, escopo do MVP, fora do MVP, roadmap |
| `02-regras-de-negocio.md` | Todas as regras de negócio (RN01–RN10 e regras de modelagem) |
| `03-modelo-de-dados.md` | Entidades, campos, relacionamentos — fonte única de verdade do modelo |
| `04-arquitetura.md` | Stack, camadas do backend, decisões estruturais |
| `05-decisoes-tecnicas.md` | Decisões já resolvidas (com justificativa) + decisões ainda pendentes |
| `06-seguranca.md` | Autenticação, autorização, IDs, rate limiting, validação |
| `07-plano-de-sprints.md` | Plano de sprints do MVP — objetivo, tarefas e critério de conclusão de cada etapa |
| `08-prompt-padrao-sprint.md` | Templates de prompt para iniciar/aprovar cada sprint (uso do desenvolvedor, referência) |

## Prioridade em caso de conflito

`/docs` é a fonte de verdade. Se em algum momento o desenvolvedor pedir algo que contradiz uma decisão já registrada em `/docs`, aponte o conflito explicitamente antes de agir — não assuma que a decisão mudou silenciosamente.
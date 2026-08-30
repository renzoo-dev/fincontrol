# 08 — Prompt Padrão por Sprint

> Modelo reutilizável pra iniciar e aprovar cada sprint com o Claude Code, mantendo o fluxo consistente (analisar → explicar → confirmar → implementar → não comitar sozinho).

## Antes de colar o prompt

1. Rode `/clear` no Claude Code (nova sprint = conversa nova; ver `05-decisoes-tecnicas.md`/histórico de decisões sobre por que isso economiza tokens).
2. Confirme que está na raiz do projeto (`FinControl/`) — é isso que garante o `CLAUDE.md` carregar.
3. Crie a branch da sprint **antes ou durante** o prompt (pode pedir pra ele criar, como já vem fazendo).

## Template 1 — Iniciar a sprint (só analisar, não implementar)

```
Estamos trabalhando no FinControl. Leia o CLAUDE.md e os arquivos relevantes de docs/ antes de responder.

Vamos trabalhar na Sprint [NÚMERO] — [NOME DA SPRINT, ex: "Banco de dados"] (docs/07-plano-de-sprints.md).

Antes de implementar, analise o estado atual do projeto e explique:
- o que precisa ser feito para cumprir o escopo desta sprint;
- decisões técnicas envolvidas e riscos;
- quais arquivos serão criados/alterados.

Não implemente ainda. Não crie nem altere nenhum arquivo nesta resposta — apenas análise e plano.
```

## Template 2 — Aprovar e implementar

Use só depois de revisar o plano e tirar suas dúvidas.

```
Pode implementar a Sprint [NÚMERO], conforme o plano que você apresentou.

Regras:
- Implemente somente o escopo desta sprint — nada de sprints futuras.
- Não rode git add nem git commit. Deixe as mudanças no working directory para eu revisar e comitar.
- Ao terminar, explique: o que foi feito, por que foi feito dessa forma, alternativas consideradas, como testar, e quais conceitos eu devo estudar.
```

## Variações úteis

**Se o plano trouxer uma decisão em aberto que não está em `/docs`:**
```
Antes de decidir [DECISÃO EM ABERTO] por conta própria, apresente as opções com prós/contras. Vou decidir e, se for uma decisão importante, atualizamos 05-decisoes-tecnicas.md juntos depois.
```

**Se quiser só uma sub-parte da sprint (sprint grande, dividir em pedaços menores):**
```
Dentro do plano da Sprint [NÚMERO], implemente apenas [SUBTAREFA ESPECÍFICA] por enquanto. Pare aí e explique antes de seguir para o resto.
```

**Se algo já implementado precisar de ajuste (não é sprint nova, é correção):**
```
Isso não é uma sprint nova. Estamos ajustando [O QUÊ] que já foi implementado na Sprint [NÚMERO]. Leia o código atual de [ARQUIVO/PASTA] antes de propor a mudança, e explique o plano antes de alterar.
```

## Por que o template é assim

- **"Leia o CLAUDE.md e docs/ antes de responder"**: reforça o carregamento correto mesmo que o `/clear` já tenha rodado — redundância barata contra esquecimento.
- **"Não implemente ainda" / "apenas análise"**: ativa o comportamento de Plan Mode mesmo em prompt de texto puro, caso você não tenha entrado no Plan Mode nativo (`Shift+Tab` duas vezes) manualmente.
- **"Não rode git add/commit"**: preserva a decisão de que commits são seus, pra aprendizado de Git.
- **Pedido de explicação final**: é a regra de aprendizado do `07-plano-de-sprints.md` aplicada automaticamente, sem você precisar lembrar de pedir toda vez.

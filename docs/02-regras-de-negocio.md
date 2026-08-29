# 02 — Regras de Negócio

Estas regras são centrais e não devem ser reinterpretadas ou contornadas sem discussão explícita com o desenvolvedor.

## RN01 — Saldo inicial

Toda conta possui um `initialBalance`, informado na criação. Representa o patrimônio inicial daquela conta dentro do sistema.

- Pode ser `0`.
- Nunca pode ser negativo.
- Não deve ser alterado posteriormente como forma de "ajustar" o saldo atual.

## RN02 — Saldo atual (sempre calculado, nunca editado)

O usuário nunca edita o saldo atual diretamente. Ele é sempre consequência das movimentações.

```
Saldo atual = initialBalance
            + receitas realizadas
            - despesas realizadas
            + transferências recebidas
            - transferências enviadas
```

Uma conta **pode** ficar com saldo atual negativo em decorrência das movimentações — isso é um estado válido e deve ser exibido claramente. O que **não é permitido** é `initialBalance` negativo.

## RN03 — Transferência não é receita nem despesa

Transferência entre contas próprias do mesmo usuário não entra no resultado financeiro global (não é receita, não é despesa). O dinheiro continua pertencendo ao usuário, só muda de conta.

Classificação por origem/destino (vale inclusive para PIX — o meio de pagamento não muda a classificação):

| Movimento | Classificação |
|---|---|
| Conta própria → conta própria | `TRANSFER` |
| Conta própria → outra pessoa | `EXPENSE` |
| Outra pessoa → conta própria | `INCOME` |

## RN04 — Conta obrigatória

Toda receita e despesa deve estar vinculada a uma `Account`. Toda transferência deve ter conta de origem e conta de destino, e **as duas devem ser diferentes** (não é permitido transferir de uma conta para ela mesma).

## RN05 — Categoria

Receita e despesa sempre têm categoria (`categoryId` obrigatório). Transferência nunca tem categoria (`categoryId` deve ser `null`).

A `Category` já carrega o tipo (`INCOME` ou `EXPENSE`), então não existe duplicação: uma categoria `INCOME` nunca pode ser usada numa despesa, e vice-versa.

## RN06 — Regra central do modelo: `categoryId` XOR `transferId`

Toda `Transaction` deve ter **exatamente um** dos dois campos preenchidos — nunca os dois, nunca nenhum.

- Receita/despesa → `categoryId` preenchido, `transferId` nulo.
- Transferência → `categoryId` nulo, `transferId` preenchido.

## RN07 — `amount` e `direction`

`amount` representa sempre o valor absoluto e **nunca deve ser negativo**. Quem determina o efeito no saldo é `direction`:

- `IN` → soma
- `OUT` → subtrai

Nunca representar uma despesa como `amount = -150`; correto é `amount = 150`, `direction = OUT`.

## RN08 — Transferência é uma operação atômica

Não existe entidade `Transfer`. Uma transferência é representada por **duas** `Transaction`s ligadas pelo mesmo `transferId` (mesmo `amount` e `date`):

- Origem: `direction = OUT`, `categoryId = null`
- Destino: `direction = IN`, `categoryId = null`

As duas devem ser salvas dentro de uma única transação de banco de dados. Nunca pode ocorrer só uma parte salva (`OUT` sem `IN`, ou vice-versa) — se uma falhar, a operação inteira sofre rollback.

## RN09 — Transações futuras (programadas)

O usuário pode cadastrar uma `Transaction` com `date` no futuro. Ela existe no banco desde o cadastro, mas **não afeta o saldo atual** até a data chegar. Quando a data é alcançada, a movimentação passa a participar do cálculo do saldo — isso é **calculado dinamicamente** (comparando `date` com a data atual), não é um campo de status gravado (ver `05-decisoes-tecnicas.md`).

`date` (data financeira do evento) é diferente de `createdAt` (quando o registro foi criado no sistema) — ex: cadastrado em 10/08 para ocorrer em 15/08.

## RN10 — Edição

Receita e despesa podem ser editadas (valor, categoria, descrição, data). Após qualquer edição, saldo e relatórios devem refletir o novo estado corretamente.

Transferência é tratada como operação única na edição/exclusão — as duas `Transaction`s relacionadas (`transferId`) precisam permanecer consistentes entre si.

## RN11 — Exclusão (soft delete)

Toda inativação usa `deletedAt` (timestamp). Não há exclusão física no fluxo normal do usuário.

Um registro com `deletedAt` preenchido:
- não aparece em consultas normais;
- não participa do cálculo de saldo;
- não participa de relatórios normais;
- permanece armazenado (permite recuperação administrativa futura — usuário comum não tem essa permissão por padrão).

Ao excluir uma movimentação realizada, seu impacto deve deixar de ser considerado no saldo imediatamente.

## RN12 — Isolamento entre usuários

Toda consulta ou alteração em recurso protegido deve validar que o recurso pertence ao usuário autenticado — **isso é responsabilidade do backend**, sempre, independentemente de o ID ser previsível ou não (ver `06-seguranca.md`).

## Defesa em camadas

As regras acima (de negócio) são responsabilidade do **Service**. O PostgreSQL protege a integridade **estrutural** em paralelo (não é redundância, são finalidades diferentes):

| Camada | Responsabilidade |
|---|---|
| Service (backend) | Regras de negócio: RN01–RN12 acima |
| PostgreSQL | `amount > 0`, `initialBalance >= 0`, foreign keys, campos obrigatórios, unicidade, constraints estruturais |

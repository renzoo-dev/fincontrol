-- RN09: `date` é a data financeira do evento — um dia do calendário, não um
-- instante. Como TIMESTAMP, "2026-09-15" era gravado em 2026-09-15T00:00:00Z e
-- comparado com o instante atual, o que fazia uma transação de "amanhã" contar
-- como realizada a partir das 21h no horário de Brasília. Ver
-- docs/05-decisoes-tecnicas.md (Sprint 08).
--
-- ALTER COLUMN (não drop/recreate) preserva os CHECK constraints da tabela,
-- que só existem no banco e não no schema.prisma. Os valores existentes já
-- estão em meia-noite UTC, então o cast é sem perda.
ALTER TABLE "Transaction" ALTER COLUMN "date" SET DATA TYPE DATE;

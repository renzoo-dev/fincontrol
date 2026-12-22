// Conversões do campo de valor monetário (MoneyInput).
//
// O campo é "estilo banco": a pessoa digita só dígitos e o número se forma da
// direita para a esquerda (1 → R$ 0,01, 10 → R$ 0,10, 100 → R$ 1,00). Não há
// separador para interpretar, então a ambiguidade do antigo `normalizeMoney`
// ("100.50" é decimal ou milhar?), que causou o bug de 100x da Sprint 09,
// deixa de existir. Ver docs/05-decisoes-tecnicas.md (MoneyInput).
//
// Enquanto se digita, o valor passa por centavos inteiros, e nunca por
// ponto flutuante: `0.1 + 0.2 !== 0.3` em JS, mas `10 + 20 === 30`. A conversão
// para o formato canônico que a API aceita ("1234.56") é feita só com
// aritmética inteira.

// NUMERIC(14,2) no banco: 14 dígitos no total, ou seja, até 999.999.999.999,99.
// O limite também mantém os centavos muito abaixo de Number.MAX_SAFE_INTEGER
// (16 dígitos) — sem ele, a partir do 17º dígito o inteiro perderia precisão.
const MAX_DIGITS = 14;

/**
 * Formato canônico da API → centavos inteiros.
 *
 * Aceita o que a API devolve, que o Prisma.Decimal corta zeros à direita
 * ("1000", "100.5"), e o que o próprio MoneyInput emite ("100.50").
 *
 * @param {string} value
 * @returns {number|null}  null para string vazia (nada digitado)
 */
function moneyStringToCents(value) {
  if (typeof value !== 'string' || value === '') return null;

  const [integerPart, fractionPart = ''] = value.split('.');

  return Number(integerPart) * 100 + Number(fractionPart.padEnd(2, '0'));
}

/**
 * Centavos inteiros → formato canônico da API, sempre com 2 casas ("100.50").
 *
 * @param {number} cents
 * @returns {string}
 */
function centsToMoneyString(cents) {
  const integerPart = Math.floor(cents / 100);
  const fractionPart = String(cents % 100).padStart(2, '0');

  return `${integerPart}.${fractionPart}`;
}

export { MAX_DIGITS, moneyStringToCents, centsToMoneyString };

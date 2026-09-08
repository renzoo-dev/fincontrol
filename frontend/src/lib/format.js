const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/**
 * Formata um valor monetário vindo da API.
 *
 * O backend serializa `NUMERIC(14,2)` como **string** (ex: "1234.50"). A string é
 * passada direto para o Intl, que aceita string desde o Intl.NumberFormat v3 e
 * formata a partir do decimal exato — sem virar `Number` no caminho. Isso mantém a
 * mesma disciplina do backend, que usa NUMERIC justamente para não representar
 * dinheiro em ponto flutuante.
 *
 * Formatar é a única coisa que o frontend faz com dinheiro: soma e subtração são
 * do backend (RN02 — saldo é sempre calculado lá).
 */
function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';

  return currencyFormatter.format(value);
}

/**
 * Formata a data financeira do evento ("YYYY-MM-DD") como "DD/MM/AAAA".
 *
 * A string é quebrada à mão, de propósito. `new Date("2026-09-15")` é interpretado
 * pelo navegador como meia-noite **UTC**, e ao exibir no horário de Brasília (UTC-3)
 * viraria 14/09 — um dia a menos. É exatamente o bug de fuso que a Sprint 08
 * corrigiu no backend (ver docs/05-decisoes-tecnicas.md); passar por `new Date`
 * aqui o traria de volta pela porta do frontend.
 *
 * `Transaction.date` é coluna DATE e nunca carrega hora, então não há informação
 * perdida ao tratar a data como três números.
 */
function formatDate(value) {
  if (!value) return '—';

  const [year, month, day] = String(value).slice(0, 10).split('-');

  if (!year || !month || !day) return '—';

  return `${day}/${month}/${year}`;
}

// O backend fixa o fuso do sistema em America/Sao_Paulo (backend/src/utils/date.js,
// decisão da Sprint 08). O "hoje" que o formulário sugere precisa ser o mesmo, senão
// um usuário viajando — ou um navegador com fuso diferente — sugeriria um dia que o
// backend não considera hoje. 'en-CA' é o atalho para o formato YYYY-MM-DD.
const monthFormatter = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const APP_TIMEZONE = 'America/Sao_Paulo';

const isoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Data de hoje no fuso do sistema, como "YYYY-MM-DD" (o formato que a API aceita). */
function todayISO() {
  return isoDateFormatter.format(new Date());
}

/**
 * Rótulo do mês de uma data "YYYY-MM-DD", ex: "setembro de 2026".
 *
 * Mesmo cuidado de `formatDate`: `new Date("2026-09-01")` é meia-noite UTC e, lido
 * no fuso de Brasília, cairia em 31/08 — o rótulo mostraria o mês errado bem no
 * primeiro dia do mês. Aqui as duas pontas ficam em UTC (`Date.UTC` na entrada,
 * `timeZone: 'UTC'` no formatador), então não há conversão possível no caminho.
 */
function formatMonthLabel(value) {
  const [year, month] = String(value).slice(0, 10).split('-');

  if (!year || !month) return '';

  return monthFormatter.format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
}

export { formatCurrency, formatDate, formatMonthLabel, todayISO };

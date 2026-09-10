// Normalização de valor monetário digitado.
//
// Quem digita "1.234,56" está escrevendo em português; a API espera o formato
// canônico "1234.56". A normalização acontece antes da validação, então o regex
// dos schemas é literalmente o mesmo do backend, sem precisar afrouxar para
// acomodar vírgula — e o que sai no payload é sempre o formato que a API aceita.
//
// O ponto só é tratado como separador de milhar quando existe uma vírgula na
// string. Sem essa condição, "100.50" (ponto como decimal, que é o que muita
// gente digita) viraria "10050" — R$ 100,50 enviado como R$ 10.050,00, um erro
// de 100x e silencioso. Foi um bug real, encontrado na Sprint 09.
//
// Fica ambíguo apenas "1.234" sem vírgula: pode ser mil duzentos e trinta e
// quatro ou 1,234. Deliberadamente NÃO adivinhamos — sem vírgula o ponto é
// decimal, então "1.234" tem 3 casas e é recusado pelo regex com mensagem
// clara. Errar em voz alta é melhor do que converter errado em silêncio.
//
// Mora aqui, e não em transactionSchemas.js, desde que o formulário de conta
// passou a precisar da mesma regra (Sprint 14) — é duplicação real surgindo
// pela 2ª vez, mesmo critério que levou `money` para common.schema.js no
// backend na Sprint 07.
function normalizeMoney(value) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();

  if (trimmed.includes(',')) {
    return trimmed.replace(/\./g, '').replace(',', '.');
  }

  return trimmed;
}

export { normalizeMoney };

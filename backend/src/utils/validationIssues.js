// Reduz as issues do Zod ao que o cliente precisa.
//
// Uma issue crua carrega detalhes internos da validação — o regex compilado de
// um `z.uuid()`, o tipo esperado, a origem — que não ajudam ninguém do outro
// lado e descrevem o funcionamento interno da API para quem só mandou um
// campo errado. O frontend usa exclusivamente `path` e `message`
// (frontend/src/lib/formErrors.js); `code` fica por ser um rótulo estável e
// útil para depuração.
function toValidationDetails(issues) {
  return issues.map((issue) => ({
    path: issue.path,
    message: issue.message,
    code: issue.code,
  }));
}

module.exports = { toValidationDetails };

// `meta` é irmão de `data`, não parte dele: é informação SOBRE a resposta
// (paginação), não o recurso em si. Só entra no JSON quando existe, para as
// respostas que não paginam continuarem exatamente com a mesma forma.
function sendSuccess(res, data, statusCode = 200, meta = null) {
  const body = { success: true, data };

  if (meta) {
    body.meta = meta;
  }

  res.status(statusCode).json(body);
}

function sendError(res, statusCode, message, details = null) {
  res.status(statusCode).json({ success: false, error: { message, details } });
}

module.exports = { sendSuccess, sendError };

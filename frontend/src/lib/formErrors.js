import { ApiError } from '@/lib/api';

/**
 * Leva um erro da API para dentro de um formulário do react-hook-form.
 *
 * O backend manda `details` em dois formatos diferentes (ver
 * backend/src/middlewares/errorHandler.js):
 *  - 400 de validação: o array de issues do Zod, cada uma com `path` e `message`;
 *  - 409 de duplicidade: `{ fields: ['email'] }`, sem mensagem por campo.
 * Qualquer coisa que não caia num campo conhecido vira erro do formulário
 * inteiro (`root`), para nunca sumir silenciosamente.
 */
function applyApiErrorToForm(error, setError, knownFields = []) {
  if (!(error instanceof ApiError)) {
    setError('root', { message: 'Não foi possível conectar ao servidor. Tente novamente.' });
    return;
  }

  const { details, message } = error;

  if (Array.isArray(details)) {
    let matched = false;

    for (const issue of details) {
      const field = issue.path?.join('.');

      if (field && knownFields.includes(field)) {
        setError(field, { message: issue.message });
        matched = true;
      }
    }

    if (matched) return;
  }

  if (details?.fields?.length) {
    const field = details.fields.find((name) => knownFields.includes(name));

    if (field) {
      setError(field, { message });
      return;
    }
  }

  setError('root', { message });
}

export { applyApiErrorToForm };

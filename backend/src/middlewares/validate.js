const ApiError = require('../utils/ApiError');
const { toValidationDetails } = require('../utils/validationIssues');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return next(new ApiError(400, 'Erro de validação', toValidationDetails(result.error.issues)));
    }

    // `req.query` é definido pelo Express 5 como getter sem setter: atribuir a
    // ele não lança erro nem tem efeito, e o dado já validado/coagido pelo Zod
    // seria descartado em silêncio (o controller receberia a string bruta). Por
    // isso o resultado de uma query vai para uma propriedade própria, e os
    // controllers dessas rotas leem de `req.validatedQuery`.
    if (source === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[source] = result.data;
    }

    next();
  };
}

module.exports = validate;

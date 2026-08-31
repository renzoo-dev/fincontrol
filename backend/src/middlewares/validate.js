const ApiError = require('../utils/ApiError');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return next(new ApiError(400, 'Erro de validação', result.error.issues));
    }

    req[source] = result.data;
    next();
  };
}

module.exports = validate;

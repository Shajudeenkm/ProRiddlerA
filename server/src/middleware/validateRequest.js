// server/src/middleware/validateRequest.js
const ApiError = require('../utils/apiError');

// ════════════════════════════════════════════════════
//  Joi schema runner.
//  Usage: router.post('/login', validate(loginSchema), controller)
//
//  By default validates req.body. Pass { source: 'params' }
//  or { source: 'query' } to validate other parts.
// ════════════════════════════════════════════════════

const validate = (schema, options = {}) => (req, res, next) => {
  const source = options.source || 'body';
  const data = req[source];

  const { value, error } = schema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    const details = error.details.map((d) => ({
      field: d.path.join('.'),
      message: d.message.replace(/['"]/g, '')
    }));
    return next(new ApiError(400, 'Validation failed', details));
  }

  // Replace req[source] with sanitised/coerced value
  // (Express 5 allows reassigning body & params, but not query)
  if (source !== 'query') {
    req[source] = value;
  } else {
    req.validatedQuery = value;
  }
  next();
};

module.exports = validate;
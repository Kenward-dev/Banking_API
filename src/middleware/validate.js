/**
 * Zod validation middleware factory.
 * Pass a zod schema to get a middleware that validates req.body.
 */
const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    try {
      const data = source === 'body' ? req.body : source === 'query' ? req.query : req.params;
      const parsed = schema.parse(data);

      if (source === 'body') req.body = parsed;
      else if (source === 'query') req.query = parsed;
      else req.params = parsed;

      next();
    } catch (err) {
      next(err); // ZodError will be caught by errorHandler
    }
  };
};

module.exports = { validate };

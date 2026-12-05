// Validate incoming request data before it reaches a controller.

import { ApiError } from '../utils/apiError.js';
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const { error, value } = schema.validate(
      req[source],
      { abortEarly: false, allowUnknown: false }
    );
    if (error) return next(new ApiError(
      400,
      'VALIDATION_ERROR',
      'Request validation failed',
      error.details.map((item) => ({ field: item.path.join('.'), message: item.message }))
    ));
    // Express 5 exposes req.query as a getter; keep validated values separately.
    req.validated ??= {};
    req.validated[source] = value;
    next();
  };
}

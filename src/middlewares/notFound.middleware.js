import { ApiError } from '../utils/apiError.js';
export function notFound(_req, _res, next) {
  next(new ApiError(404, 'ROUTE_NOT_FOUND', 'Route not found'));
}

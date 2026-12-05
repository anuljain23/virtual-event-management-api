// Restrict an endpoint to the required role after authentication.

import { ApiError } from '../utils/apiError.js';
export function requireRole(role) {
  return (req, _res, next) => {
    if (req.user.role !== role) throw new ApiError(403, 'FORBIDDEN', `${role} access required`);
    next();
  };
}

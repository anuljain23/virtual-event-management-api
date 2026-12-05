import { ApiError } from '../utils/apiError.js';
export function requireAuth(auth) {
  return (req, _res, next) => {
    const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '');
    if (!match) throw new ApiError(401, 'AUTH_REQUIRED', 'A Bearer access token is required');
    req.user = auth.authenticate(match[1]);
    next();
  };
}

// Authenticate the Bearer token and attach the verified user to the request.

import { ApiError } from '../utils/apiError.js';
export function requireAuth(auth) {
  return (req, _res, next) => {
    // Reject missing or malformed authorization headers before verifying the token.
    const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '');
    if (!match) throw new ApiError(401, 'AUTH_REQUIRED', 'A Bearer access token is required');
    req.user = auth.authenticate(match[1]);
    next();
  };
}

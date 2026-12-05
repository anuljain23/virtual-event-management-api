// Translate authentication service results into HTTP responses; credential handling stays in the service.

import { respond } from '../utils/apiResponse.js';
import { publicUser } from '../models/user.model.js';
export function createAuthController(auth) {
  return {
    async register(req, res) {
      return respond(
        res,
        201,
        'User registered successfully',
        await auth.register(req.validated.body)
      );
    },

    async login(req, res) {
      return respond(res, 200, 'Login successful', await auth.login(req.validated.body));
    },

    me(req, res) {
      return respond(res, 200, 'Profile retrieved', publicUser(req.user));
    }
  };
}

// Public registration and login routes, plus the authenticated profile endpoint.

import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';
export function createAuthRouter(controller, authenticate, limiter) {
  const router = Router();
  router.post('/register', limiter, validate(registerSchema), controller.register);
  router.post('/login', limiter, validate(loginSchema), controller.login);
  router.get('/me', authenticate, controller.me);
  return router;
}

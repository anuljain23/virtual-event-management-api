// Build an isolated Express application without opening a network listener. Tests can inject dependencies.

import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createStore } from './store/memory.store.js';
import { createAuthService } from './services/auth.service.js';
import { createEventService } from './services/event.service.js';
import { createEmailService } from './services/email.service.js';
import { createAuthController } from './controllers/auth.controller.js';
import { createEventController } from './controllers/event.controller.js';
import { requireAuth } from './middlewares/auth.middleware.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createEventRouter } from './routes/event.routes.js';
import { notFound } from './middlewares/notFound.middleware.js';
import { createErrorHandler } from './middlewares/error.middleware.js';
import { respond } from './utils/apiResponse.js';
import { createMailTransport } from './config/mail.js';

export function createApp({
  config,
  store = createStore(),
  clock = Date.now,
  emailService,
  logger = console,
  authRateLimit = 30
} = {}) {
  if (!config?.jwtSecret || Buffer.byteLength(config.jwtSecret) < 32)
    throw new Error('A JWT secret of at least 32 bytes is required');
  if (!Number.isInteger(config.bcryptRounds) || config.bcryptRounds < 10 || config.bcryptRounds > 15)
    throw new Error('Invalid bcrypt cost');

  // Configure common HTTP middleware before registering endpoints.
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '32kb' }));

  // Limit registration and login attempts.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: authRateLimit, standardHeaders: 'draft-7', legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ success: false, message: 'Too many authentication requests', code: 'RATE_LIMITED' })
  });

  // Construct the services once for this application instance.
  const auth = createAuthService(store, config, clock);
  const events = createEventService(store, clock);
  const email = emailService ?? createEmailService(createMailTransport(config), config);
  const authenticate = requireAuth(auth);

  // Register public and protected routes before the fallback handlers.
  app.get('/health', (_req, res) => respond(res, 200, 'Service healthy', { status: 'ok' }));
  app.use(createAuthRouter(createAuthController(auth), authenticate, limiter));
  app.use('/events', createEventRouter(createEventController(events, email, logger), authenticate));

  // Run the 404 handler after all routes, followed by the centralized error handler.
  app.use(notFound);
  app.use(createErrorHandler(logger));
  return app;
}
export default createApp;

// Provide deterministic test fixtures with a fresh store, fixed clock, and mocked mail service.

import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store/memory.store.js';
export const password = 'Example-password-123';

// Test-only settings: no external services or .env file required.
export const config = {
  jwtSecret: 'test-only-secret-not-for-production-0123456789',
  jwtExpiresIn: '1h',
  bcryptRounds: 10,
  mailMode: 'preview',
  mailFrom: 'events@example.com'
};
export const futureEvent = {
  title: 'AWS Workshop',
  description: 'Serverless development',
  date: '2030-12-20',
  time: '10:00',
  timezone: 'Asia/Kolkata'
};

// Every test gets independent state and an injectable clock and email service.
export function fixture(options = {}) {
  const store = createStore();
  const emailService = { sendRegistration: jest.fn().mockResolvedValue({ status: 'sent' }) };
  const logger = { error: jest.fn(), warn: jest.fn() };
  const app = createApp({
    config,
    store,
    clock: () => Date.parse('2030-01-01T00:00:00Z'),
    emailService,
    logger,
    ...options
  });
  const api = request(app);

  // Create an account and log in through the HTTP API for realistic authorization tests.
  async function account(role, label = role) {
    const input = { name: `${label} user`, email: `${label}@example.com`, password, role };
    const registration = await api.post('/register').send(input);
    if (registration.status !== 201)
      throw new Error(`Fixture signup failed: ${registration.status} ${JSON.stringify(registration.body)}`);
    const login = await api.post('/login').send({ email: input.email, password });
    if (login.status !== 200) throw new Error(`Fixture login failed: ${login.status}`);
    return { ...registration.body.data, token: login.body.data.token };
  }
  const auth = (req, user) => req.set('Authorization', `Bearer ${user.token}`);

  // Create events through the same public API used by clients.
  async function event(organizer, input = {}) {
    const result = await auth(api.post('/events'), organizer).send({ ...futureEvent, ...input });
    if (result.status !== 201)
      throw new Error(`Fixture event failed: ${result.status} ${JSON.stringify(result.body)}`);
    return result.body.data;
  }
  return { app, api, store, emailService, logger, account, auth, event };
}

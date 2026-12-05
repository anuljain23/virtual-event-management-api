// Exercise registration, login, token validation, password security, and authentication rate limits.

import { describe, test, expect, beforeEach } from '@jest/globals';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { fixture, password, config } from './setup.js';

describe('Authentication and security', () => {
  let f;
  beforeEach(() => {
    f = fixture();
  });
  const input = { name: 'Example User', email: 'example@example.com', password, role: 'attendee' };

  test('signup hashes the password and returns a safe profile', async () => {
    const r = await f.api.post('/register').send(input);
    expect(r.status).toBe(201);
    expect(r.body.data).not.toHaveProperty('passwordHash');
    const stored = f.store.users.get(r.body.data.id);
    expect(await bcrypt.compare(password, stored.passwordHash)).toBe(true);
    expect(bcrypt.getRounds(stored.passwordHash)).toBe(10);
  });

  test('organizer can sign up and login, token opens profile', async () => {
    const user = await f.account('organizer');
    const r = await f.auth(f.api.get('/me'), user);
    expect(r.status).toBe(200);
    expect(r.body.data.role).toBe('organizer');
    expect(r.body.data).not.toHaveProperty('passwordHash');
  });

  test('defaults to attendee', async () => {
    const { role: _role, ...body } = input;
    const r = await f.api.post('/register').send(body);
    expect(r.status).toBe(201);
    expect(r.body.data.role).toBe('attendee');
  });

  test('duplicate email is case-insensitive', async () => {
    await f.api.post('/register').send(input).expect(201);
    await f.api.post('/register').send({ ...input, email: 'EXAMPLE@example.com' }).expect(409);
  });

  test('concurrent signup cannot duplicate an email', async () => {
    const results = await Promise.all([f.api.post('/register').send(input), f.api.post('/register').send(input)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(f.store.users.size).toBe(1);
  });

  test.each([
    { password: '1234567' },
    { password: 'é'.repeat(37) },
    { email: 'bad-email' },
    { name: '' },
    { role: 'admin' },
    { passwordHash: 'injected' }
  ])('rejects invalid signup %j', async (patch) => {
    await f.api.post('/register').send({ ...input, ...patch }).expect(400);
  });

  test('rejects missing signup body', async () => {
    await f.api.post('/register').expect(400);
  });

  test('rejects wrong password and unknown account', async () => {
    await f.account('attendee');
    for (const email of ['attendee@example.com', 'unknown@example.com']) {
      const r = await f.api.post('/login').send({ email, password: 'wrong-password' });
      expect(r.status).toBe(401);
      expect(r.body.code).toBe('INVALID_CREDENTIALS');
    }
  });

  test('missing token', async () => {
    await f.api.get('/events').expect(401);
  });

  test('invalid token', async () => {
    await f.api.get('/events').set('Authorization', 'Bearer invalid').expect(401);
  });

  test('malformed authorization scheme', async () => {
    await f.api.get('/me').set('Authorization', 'Basic invalid').expect(401);
  });

  test('expired token', async () => {
    const user = await f.account('attendee');
    const token = jwt.sign(
      { sub: user.id },
      config.jwtSecret,
      { issuer: 'virtual-event-management-api', audience: 'virtual-event-users', expiresIn: -1 }
    );
    await f.auth(f.api.get('/me'), { token }).expect(401);
  });

  test('wrong issuer and missing users are rejected', async () => {
    for (const issuer of ['wrong', 'virtual-event-management-api']) {
      const token = jwt.sign(
        { sub: 'unknown' },
        config.jwtSecret,
        { issuer, audience: 'virtual-event-users' }
      );
      await f.auth(f.api.get('/me'), { token }).expect(401);
    }
  });

  test('authentication rate limiter returns structured 429', async () => {
    const limited = fixture({ authRateLimit: 1 });
    await limited.api.post('/login').send({}).expect(400);
    const r = await limited.api.post('/login').send({});
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('RATE_LIMITED');
  });

  test('isolated app instances do not share users', async () => {
    const user = await f.account('attendee');
    const isolated = fixture();
    await isolated.auth(isolated.api.get('/me'), user).expect(401);
  });
});

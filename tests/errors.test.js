// Check safe error responses, request limits, security headers, and startup validation.

import { test, expect } from '@jest/globals';
import { fixture } from './setup.js';
import { createApp } from '../src/app.js';

test('health check is public', async () => {
  const r = await fixture().api.get('/health').expect(200);
  expect(r.body.data.status).toBe('ok');
  expect(r.headers['x-powered-by']).toBeUndefined();
  expect(r.headers['x-content-type-options']).toBe('nosniff');
});

test('unknown route returns consistent 404', async () => {
  const f = fixture();
  for (const path of ['/missing', '/events/a/b/c']) {
    const r = await f.api.get(path).expect(404);
    expect(r.body).toMatchObject({ success: false, code: 'ROUTE_NOT_FOUND' });
  }
});

test('malformed JSON returns safe 400', async () => {
  const r = await fixture().api.post('/register').set('Content-Type', 'application/json').send('{invalid').expect(400);
  expect(r.body.code).toBe('INVALID_JSON');
});

test('large body returns 413', async () => {
  await fixture().api.post('/register').send({ name: 'a'.repeat(40000) }).expect(413);
});

test('unexpected exceptions return safe 500', async () => {
  const f = fixture();
  const organizer = await f.account('organizer');
  f.store.events.set('bad-record', null);
  const r = await f.auth(f.api.get('/events?search=bad'), organizer).expect(500);
  expect(r.body).toEqual({ success: false, message: 'Internal server error', code: 'INTERNAL_ERROR' });
  expect(f.logger.error).toHaveBeenCalledTimes(1);
});

test('missing JWT configuration fails fast', () => {
  expect(() => createApp()).toThrow('JWT secret');
});

// Exercise registration, duplicate prevention, cancellation, participant visibility, and email outcomes.

import { describe, test, expect, beforeEach } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { fixture } from './setup.js';

describe('Participant management and notification outcomes', () => {
  let f, organizer, attendee, event;
  beforeEach(async () => {
    f = fixture();
    organizer = await f.account('organizer');
    attendee = await f.account('attendee');
    event = await f.event(organizer);
  });
  const register = () => f.auth(f.api.post(`/events/${event.id}/register`), attendee);

  test('registers and invokes email service exactly once', async () => {
    const r = await register().expect(201);
    expect(r.body.data.registration.userId).toBe(attendee.id);
    expect(r.body.data.event.participantCount).toBe(1);
    expect(r.body.data.notification.status).toBe('sent');
    expect(f.emailService.sendRegistration).toHaveBeenCalledTimes(1);
    expect(f.emailService.sendRegistration).toHaveBeenCalledWith(
      expect.objectContaining({ email: attendee.email }),
      expect.objectContaining({ id: event.id })
    );
  });

  test('duplicate registration sends no additional email', async () => {
    await register().expect(201);
    await register().expect(409);
    expect(f.emailService.sendRegistration).toHaveBeenCalledTimes(1);
  });

  test('concurrent registrations are atomic', async () => {
    const results = await Promise.all([register(), register()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(f.store.events.get(event.id).participants).toHaveLength(1);
  });

  test('organizer cannot register as attendee', async () => {
    await f.auth(f.api.post(`/events/${event.id}/register`), organizer).expect(403);
  });

  test('missing event does not send email', async () => {
    await f.auth(f.api.post(`/events/${randomUUID()}/register`), attendee).expect(404);
    expect(f.emailService.sendRegistration).not.toHaveBeenCalled();
  });

  test('past event cannot be registered for', async () => {
    f.store.events.get(event.id).startsAt = '2029-12-31T00:00:00Z';
    await register().expect(400);
  });

  test('registration is retained if mail fails', async () => {
    f.emailService.sendRegistration.mockRejectedValueOnce(new Error('SMTP error'));
    const r = await register().expect(201);
    expect(r.body.data.notification.status).toBe('failed');
    expect(f.store.events.get(event.id).participants).toHaveLength(1);
    expect(f.logger.warn).toHaveBeenCalledTimes(1);
  });

  test('organizer sees participants without password hashes', async () => {
    await register().expect(201);
    const r = await f.auth(f.api.get(`/events/${event.id}/participants`), organizer).expect(200);
    expect(r.body.data[0]).toMatchObject({ userId: attendee.id, email: attendee.email });
    expect(r.body.data[0]).not.toHaveProperty('passwordHash');
  });

  test('participant list restricted to owner', async () => {
    const other = await f.account('organizer', 'other');
    await f.auth(f.api.get(`/events/${event.id}/participants`), other).expect(403);
    await f.auth(f.api.get(`/events/${event.id}/participants`), attendee).expect(403);
  });

  test('my registrations and cancellation', async () => {
    await register().expect(201);
    const r = await f.auth(f.api.get('/events/my-registrations'), attendee).expect(200);
    expect(r.body.data.map((e) => e.id)).toEqual([event.id]);
    await f.auth(f.api.delete(`/events/${event.id}/register`), attendee).expect(200);
    const empty = await f.auth(f.api.get('/events/my-registrations'), attendee).expect(200);
    expect(empty.body.data).toEqual([]);
    await f.auth(f.api.delete(`/events/${event.id}/register`), attendee).expect(404);
  });

  test('another attendee cannot cancel someone else registration', async () => {
    await register().expect(201);
    const other = await f.account('attendee', 'other');
    await f.auth(f.api.delete(`/events/${event.id}/register`), other).expect(404);
    expect(f.store.events.get(event.id).participants).toHaveLength(1);
  });

  test('deleting event removes registrations', async () => {
    await register().expect(201);
    await f.auth(f.api.delete(`/events/${event.id}`), organizer).expect(200);
    const r = await f.auth(f.api.get('/events/my-registrations'), attendee).expect(200);
    expect(r.body.data).toEqual([]);
  });

  test('organizer cannot list attendee registrations', async () => {
    await f.auth(f.api.get('/events/my-registrations'), organizer).expect(403);
  });
});
